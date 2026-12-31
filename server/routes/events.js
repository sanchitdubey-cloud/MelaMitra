import { db } from '../db.js';
import {
  accepting,
  applyChange,
  archiveEvent,
  checkDates,
  checkTransition,
  istDate,
  liveSql,
  openBoothSql,
  today,
  transaction,
} from '../events.js';
import { booths, changeBooth, syncBooths, validateLayout } from '../inventory.js';
import { isBrevoConfigured } from '../notify.js';
import { releaseState } from '../operations.js';
import { optionalAuth, requireAuth, requireRole } from '../auth.js';
import {
  MAX_LIMIT,
  MAX_PAGE,
  MAX_QUERY_LEN,
  canVendorSeeCustomerCount,
  isValidCoord,
  isValidIsoDate,
  parseLayout,
  parsePositiveInt,
  slugify,
} from '../utils.js';

export function eventRoutes(app) {
  // ---------- Public Health, Settings & Stats ----------
  app.get('/api/v1/health', (_req, res) => {
    res.json({
      status: 'ok',
      service: 'MelaMitra API',
      emailTransport: isBrevoConfigured() ? 'BREVO_HTTPS' : 'IN_APP_LOG_ONLY',
      timestamp: new Date().toISOString(),
    });
  });

  app.get('/api/v1/settings', (_req, res) => {
    const rows = db.prepare('SELECT key, value FROM site_settings').all();
    res.json({ settings: Object.fromEntries(rows.map((r) => [r.key, r.value])) });
  });

  app.get('/api/v1/stats', (_req, res) => {
    res.json({
      totalEvents: db.prepare(`SELECT COUNT(*) AS c FROM events e WHERE ${liveSql}`).get().c,
      totalStalls: db
        .prepare(
          `SELECT COUNT(*) AS c FROM stall_registrations s JOIN events e ON e.id=s.event_id WHERE s.status='APPROVED' AND ${liveSql}`,
        )
        .get().c,
      totalPasses: db
        .prepare(
          `SELECT COUNT(*) AS c FROM passes p JOIN events e ON e.id=p.event_id WHERE p.status='ACTIVE' AND ${liveSql}`,
        )
        .get().c,
      totalStates: db.prepare(`SELECT COUNT(DISTINCT state) AS c FROM events e WHERE ${liveSql}`).get().c,
    });
  });

  // ---------- Events (Public read, strict visibility for vendor customer counts!) ----------
  app.get('/api/v1/events', optionalAuth, (req, res) => {
    const rawQ = String(req.query.q || '').trim();
    if (rawQ.length > MAX_QUERY_LEN) {
      return res.status(400).json({ error: `Search query must be ${MAX_QUERY_LEN} characters or fewer.` });
    }
    const q = rawQ.toLowerCase();
    const state = String(req.query.state || '').trim();
    const category = String(req.query.category || '').trim();
    const sort = String(req.query.sort || 'date_asc');
    const page = parsePositiveInt(req.query.page, 1, MAX_PAGE);
    const limit = parsePositiveInt(req.query.limit, 9, MAX_LIMIT);

    const where = [liveSql];
    const params = [];
    if (q) {
      where.push(`(LOWER(e.title || ' ' || e.city || ' ' || e.state || ' ' || e.category || ' ' || e.description) LIKE ?
      OR EXISTS (SELECT 1 FROM stall_registrations s JOIN users m ON m.id=s.vendor_id
        WHERE s.event_id=e.id AND s.status='APPROVED'
        AND LOWER(s.stall_name || ' ' || s.category || ' ' || s.description || ' ' || coalesce(m.business_name,'') || ' ' || coalesce((SELECT products FROM maker_products WHERE vendor_id=m.id),'')) LIKE ?))`);
      params.push('%' + q + '%', '%' + q + '%');
    }
    if (req.query.from) {
      const from = String(req.query.from);
      if (!isValidIsoDate(from)) return res.status(400).json({ error: 'Invalid start date filter (use YYYY-MM-DD).' });
      where.push('e.end_date >= ?');
      params.push(from);
    }
    if (req.query.to) {
      const to = String(req.query.to);
      if (!isValidIsoDate(to)) return res.status(400).json({ error: 'Invalid end date filter (use YYYY-MM-DD).' });
      where.push('e.start_date <= ?');
      params.push(to);
    }
    if (req.query.available === '1') where.push(openBoothSql);
    if (req.query.lat !== undefined || req.query.lng !== undefined) {
      const lat = Number(req.query.lat);
      const lng = Number(req.query.lng);
      if (!isValidCoord(lat, lng)) return res.status(400).json({ error: 'Invalid location coordinates.' });
      where.push('((e.latitude-?)*(e.latitude-?)+(e.longitude-?)*(e.longitude-?)*?) <= ?');
      params.push(lat, lat, lng, lng, Math.cos((lat * Math.PI) / 180) ** 2, (50 / 111) ** 2);
    }
    if (state && state !== 'ALL') {
      where.push('e.state = ?');
      params.push(state);
    }
    if (category && category !== 'ALL') {
      where.push('e.category = ?');
      params.push(category);
    }
    if (req.query.featured === '1') where.push('e.featured=1');

    const whereSql = where.length ? `WHERE ${where.join(' AND ')}` : '';
    const orderSql =
      {
        date_asc: 'e.start_date ASC',
        date_desc: 'e.start_date DESC',
        price_asc: 'e.pass_price ASC',
        price_desc: 'e.pass_price DESC',
        stalls_desc: 'e.total_stalls DESC',
      }[sort] || 'e.featured DESC, e.start_date ASC';

    const total = db.prepare(`SELECT COUNT(*) AS c FROM events e ${whereSql}`).get(...params).c;
    const rawRows = db
      .prepare(
        `
      SELECT e.*, u.full_name AS organizer_name, u.organization_name AS organizer_org,
        (SELECT COUNT(*) FROM stall_registrations s WHERE s.event_id = e.id AND s.status = 'APPROVED') AS booked_stalls,
        (SELECT COUNT(*) FROM passes p WHERE p.event_id = e.id AND p.status = 'ACTIVE') AS passes_issued
      FROM events e JOIN users u ON u.id = e.organizer_id
      ${whereSql} ORDER BY ${orderSql} LIMIT ? OFFSET ?
    `,
      )
      .all(...params, limit, (page - 1) * limit);

    const allowVendorCount = canVendorSeeCustomerCount();
    const isVendor = req.user?.role === 'VENDOR';

    const events = rawRows.map((ev) => ({
      ...ev,
      layout: parseLayout(ev.layout_json, ev.total_stalls),
      passes_issued: isVendor && !allowVendorCount ? null : ev.passes_issued,
      customer_count_hidden: isVendor && !allowVendorCount,
    }));

    res.json({
      events,
      allowVendorSeeCustomerCount: allowVendorCount,
      pagination: { page, limit, total, totalPages: Math.max(1, Math.ceil(total / limit)) },
      filters: {
        states: db
          .prepare(`SELECT DISTINCT state FROM events e WHERE ${liveSql} ORDER BY state ASC`)
          .all()
          .map((r) => r.state),
        categories: db
          .prepare(`SELECT DISTINCT category FROM events e WHERE ${liveSql} ORDER BY category ASC`)
          .all()
          .map((r) => r.category),
      },
    });
  });

  app.get('/api/v1/events/:idOrSlug', optionalAuth, (req, res) => {
    const key = req.params.idOrSlug;
    const isNum = /^\d+$/.test(key);
    const ev = db
      .prepare(
        `
      SELECT e.*, u.full_name AS organizer_name, u.organization_name AS organizer_org, u.review_state AS organizer_review, u.phone AS organizer_phone, u.email AS organizer_email,
        (SELECT COUNT(*) FROM stall_registrations s WHERE s.event_id = e.id AND s.status = 'APPROVED') AS booked_stalls,
        (SELECT COUNT(*) FROM passes p WHERE p.event_id = e.id AND p.status = 'ACTIVE') AS passes_issued
      FROM events e JOIN users u ON u.id = e.organizer_id
      WHERE ${isNum ? 'e.id = ?' : 'e.slug = ?'}
    `,
      )
      .get(isNum ? Number(key) : key);

    if (!ev || ev.visibility !== 'PUBLIC') return res.status(404).json({ error: 'Event not found' });

    const allowVendorCount = canVendorSeeCustomerCount();
    const isVendor = req.user?.role === 'VENDOR';

    const stalls = db
      .prepare(
        `
      SELECT s.id, s.vendor_id, s.stall_name, s.category, s.description, s.space_size, s.stall_number, s.status, u.full_name AS vendor_name, u.city AS vendor_city
      FROM stall_registrations s JOIN users u ON u.id = s.vendor_id
      WHERE s.event_id = ? AND s.status = 'APPROVED'
      ORDER BY s.stall_number ASC
    `,
      )
      .all(ev.id);

    res.json({
      event: {
        ...ev,
        application: isVendor
          ? db
              .prepare(
                `SELECT status, stage, stall_number, rejection_reason
            FROM stall_registrations WHERE event_id=? AND vendor_id=?`,
              )
              .get(ev.id, req.user.id)
          : undefined,
        saved:
          !!req.user &&
          !!db.prepare('SELECT 1 FROM saved_events WHERE event_id=? AND customer_id=?').get(ev.id, req.user.id),
        layout: parseLayout(ev.layout_json, ev.total_stalls),
        booths: booths(ev.id),
        accepting: accepting(ev),
        passes_issued: isVendor && !allowVendorCount ? null : ev.passes_issued,
        customer_count_hidden: isVendor && !allowVendorCount,
      },
      stalls,
      allowVendorSeeCustomerCount: allowVendorCount,
    });
  });

  // Organizer creates OWN event (strictly ORGANIZER role)
  app.post('/api/v1/events', requireAuth, requireRole('ORGANIZER'), (req, res) => {
    const {
      title,
      tagline,
      category,
      description,
      city,
      state,
      venue,
      startDate,
      endDate,
      totalStalls,
      stallFee,
      passPrice,
      imageUrl,
      heritageTheme,
      layout,
    } = req.body || {};

    if (!title?.trim() || !category?.trim() || !city?.trim() || !state?.trim() || !venue?.trim() || !startDate || !endDate) {
      return res.status(400).json({ error: 'Please fill in all required event details.' });
    }
    if (!checkDates(startDate, endDate)) {
      return res.status(400).json({ error: 'End date cannot be earlier than start date.' });
    }
    if (!req.body.draft && endDate < today()) {
      return res.status(400).json({ error: 'Choose current or future dates.' });
    }
    if (!layout && (!Number.isSafeInteger(Number(totalStalls ?? 40)) || Number(totalStalls ?? 40) < 1)) {
      return res.status(400).json({ error: 'Choose a positive whole number of stalls.' });
    }
    const incoming = layout?.floors ? layout : parseLayout(JSON.stringify(layout), Number(totalStalls ?? 40));
    const floors = validateLayout(incoming).floors;
    const slots = floors.reduce((n, f) => n + f.stalls, 0);
    const layoutJson = JSON.stringify(incoming);
    const created = transaction(() => {
      const info = db
        .prepare(
          `
        INSERT INTO events (slug, title, tagline, category, description, city, state, venue, start_date, end_date, total_stalls, stall_fee, pass_price, image_url, heritage_theme, layout_json, status, featured, organizer_id, visibility)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'OPEN', 0, ?, ?)
      `,
        )
        .run(
          slugify(title),
          title.trim(),
          tagline?.trim() || 'Celebrating India’s Finest Makers',
          category.trim(),
          description?.trim() || '',
          city.trim(),
          state.trim(),
          venue.trim(),
          startDate,
          endDate,
          slots,
          Number(stallFee || 4500),
          Number(passPrice || 199),
          imageUrl || '/images/event-textiles.jpg',
          heritageTheme?.trim() || 'Swadeshi Heritage',
          layoutJson,
          req.user.id,
          req.body.draft ? 'DRAFT' : releaseState(),
        );
      syncBooths(info.lastInsertRowid, JSON.parse(layoutJson));
      return db.prepare('SELECT * FROM events WHERE id = ?').get(info.lastInsertRowid);
    });
    res.status(201).json({ event: { ...created, layout: parseLayout(created.layout_json, created.total_stalls) } });
  });

  // Organizer updates ONLY THEIR OWN event (slots, details, floor layout)
  app.put('/api/v1/events/:id', requireAuth, requireRole('ORGANIZER'), (req, res) => {
    const ev = db.prepare('SELECT * FROM events WHERE id = ?').get(Number(req.params.id));
    if (!ev) return res.status(404).json({ error: 'Event not found.' });
    if (ev.organizer_id !== req.user.id) {
      return res.status(403).json({ error: 'You can only edit events that you personally hosted.' });
    }

    const {
      title,
      tagline,
      venue,
      city,
      state,
      startDate,
      endDate,
      totalStalls,
      stallFee,
      passPrice,
      status,
      description,
      layout,
      imageUrl,
    } = req.body || {};

    if (layout && (!Array.isArray(layout.floors) || !layout.floors.length)) {
      return res.status(400).json({ error: 'Provide at least one floor.' });
    }
    if (req.body.deadline && req.body.deadline > (endDate || ev.end_date)) {
      return res.status(400).json({ error: 'The application deadline must be within or before the event.' });
    }
    if (req.body.setup_time && req.body.teardown_time && req.body.setup_time >= req.body.teardown_time) {
      return res.status(400).json({ error: 'Dismantling must follow setup.' });
    }
    const nextLayout =
      layout && Array.isArray(layout.floors) && layout.floors.length >= 1
        ? {
            ...layout,
            floors: layout.floors.map((f, i) => ({
              id: f.id || `F-${i + 1}`,
              name: f.name || `Floor ${i + 1}`,
              color: f.color || '#E85D04',
              stalls: Math.max(1, Number(f.stalls || 1)),
            })),
          }
        : null;
    const computedSlots = nextLayout
      ? nextLayout.floors.reduce((sum, f) => sum + f.stalls, 0)
      : totalStalls !== undefined
        ? Math.max(1, Number(totalStalls))
        : ev.total_stalls;
    const nextLayoutJson = nextLayout ? JSON.stringify(nextLayout) : ev.layout_json;
    const nextStatus = ['OPEN', 'UPCOMING', 'COMPLETED', 'CANCELLED'].includes(status) ? status : ev.status;

    const schedule = 'publishAt' in (req.body || {}) ? req.body.publishAt || null : ev.publish_at;
    if (
      schedule &&
      (!Number.isFinite(Date.parse(schedule)) ||
        new Date(schedule).toISOString() !== schedule ||
        istDate(Date.parse(schedule)) > (endDate || ev.end_date))
    ) {
      return res.status(400).json({ error: 'Choose a publication time before the festival ends.' });
    }
    if (['REVIEW', 'SCHEDULED'].includes(ev.visibility) && !req.body.withdraw) {
      return res.status(409).json({ error: 'Withdraw to drafts before editing.' });
    }
    const visibility =
      req.body.withdraw && ['REVIEW', 'SCHEDULED'].includes(ev.visibility)
        ? 'DRAFT'
        : req.body.publish && ev.visibility === 'DRAFT'
          ? releaseState(schedule)
          : ev.visibility;
    const problem = checkTransition(ev, nextStatus, visibility, startDate || ev.start_date, endDate || ev.end_date);
    if (problem) return res.status(409).json({ error: problem });
    const updated = transaction(() => {
      if (nextLayout) {
        if (ev.inventory_review) {
          const assigned = db
            .prepare("SELECT stall_number FROM stall_registrations WHERE event_id=? AND status='APPROVED'")
            .all(ev.id);
          if (
            assigned.length > computedSlots ||
            new Set(assigned.map((s) => s.stall_number)).size !== assigned.length ||
            assigned.some((s) => !s.stall_number)
          ) {
            throw Object.assign(new Error('Remove conflicting assignments or increase capacity first.'), { status: 409 });
          }
          db.prepare('UPDATE events SET inventory_review=0 WHERE id=?').run(ev.id);
        }
        syncBooths(ev.id, nextLayout);
      } else if (computedSlots !== ev.total_stalls) {
        throw Object.assign(new Error('Resize the floors to change capacity.'), { status: 409 });
      }
      if (
        req.body.categoryCap > 0 &&
        db
          .prepare(
            "SELECT 1 FROM stall_registrations WHERE event_id=? AND status='APPROVED' GROUP BY category HAVING COUNT(*)>?",
          )
          .get(ev.id, req.body.categoryCap)
      ) {
        throw Object.assign(new Error('An approved category already exceeds this limit.'), { status: 409 });
      }
      if (req.body.categoryCap !== undefined) {
        db.prepare('UPDATE events SET category_cap=? WHERE id=?').run(
          Math.max(0, Math.trunc(Number(req.body.categoryCap))),
          ev.id,
        );
      }
      db.prepare(
        `
        UPDATE events SET title=?, tagline=?, venue=?, city=?, state=?, start_date=?, end_date=?,
          total_stalls=?, stall_fee=?, pass_price=?, status=?, description=?, layout_json=?, image_url=?, visibility=?, category=?
        WHERE id=?
      `,
      ).run(
        title?.trim() || ev.title,
        tagline?.trim() ?? ev.tagline,
        venue?.trim() || ev.venue,
        city?.trim() || ev.city,
        state?.trim() || ev.state,
        startDate || ev.start_date,
        endDate || ev.end_date,
        computedSlots,
        stallFee !== undefined ? Number(stallFee) : ev.stall_fee,
        passPrice !== undefined ? Number(passPrice) : ev.pass_price,
        nextStatus,
        description?.trim() ?? ev.description,
        nextLayoutJson,
        imageUrl?.trim() || ev.image_url,
        visibility,
        req.body.category?.trim() || ev.category,
        ev.id,
      );

      db.prepare('UPDATE events SET publish_at=?,setup_time=?,teardown_time=?,deadline=? WHERE id=?').run(
        schedule,
        req.body.setup_time ?? ev.setup_time,
        req.body.teardown_time ?? ev.teardown_time,
        req.body.deadline ?? ev.deadline,
        ev.id,
      );
      if (nextLayout?.entryGate?.trim()) {
        db.prepare("UPDATE passes SET entry_gate=? WHERE event_id=? AND status='ACTIVE'").run(
          nextLayout.entryGate,
          ev.id,
        );
      }
      if ('latitude' in req.body && 'longitude' in req.body) {
        const { latitude, longitude } = req.body;
        if (
          (latitude === null && longitude === null) ||
          (Number.isFinite(latitude) && Math.abs(latitude) <= 90 && Number.isFinite(longitude) && Math.abs(longitude) <= 180)
        ) {
          db.prepare('UPDATE events SET latitude=?,longitude=? WHERE id=?').run(latitude, longitude, ev.id);
        }
      }
      return applyChange(ev);
    });
    res.json({ event: { ...updated, layout: parseLayout(updated.layout_json, updated.total_stalls) } });
  });

  // Organizer deletes or duplicates ONLY their own hosted event
  app.delete('/api/v1/events/:id', requireAuth, requireRole('ORGANIZER'), (req, res) => {
    const ev = db.prepare('SELECT * FROM events WHERE id = ?').get(Number(req.params.id));
    if (!ev) return res.status(404).json({ error: 'Event not found.' });
    if (ev.organizer_id !== req.user.id) {
      return res.status(403).json({ error: 'You can only delete events that you personally hosted.' });
    }
    return archiveEvent(ev.id, res);
  });

  app.post('/api/v1/events/:id/duplicate', requireAuth, requireRole('ORGANIZER'), (req, res) => {
    const ev = db.prepare('SELECT * FROM events WHERE id = ?').get(Number(req.params.id));
    if (!ev) return res.status(404).json({ error: 'Event not found.' });
    if (ev.organizer_id !== req.user.id) {
      return res.status(403).json({ error: 'You can only duplicate events that you personally hosted.' });
    }
    const newTitle = `${ev.title} (Copy)`;
    const created = transaction(() => {
      const info = db
        .prepare(
          `
        INSERT INTO events (slug, title, tagline, category, description, city, state, venue, start_date, end_date, total_stalls, stall_fee, pass_price, image_url, heritage_theme, layout_json, status, featured, organizer_id, visibility, copied_start)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'UPCOMING', 0, ?, 'DRAFT', ?)
      `,
        )
        .run(
          slugify(newTitle),
          newTitle,
          ev.tagline,
          ev.category,
          ev.description,
          ev.city,
          ev.state,
          ev.venue,
          ev.start_date,
          ev.end_date,
          ev.total_stalls,
          ev.stall_fee,
          ev.pass_price,
          ev.image_url,
          ev.heritage_theme,
          ev.layout_json,
          req.user.id,
          ev.start_date,
        );
      syncBooths(info.lastInsertRowid, parseLayout(ev.layout_json, ev.total_stalls));
      db.prepare(
        `UPDATE booths AS dest SET (size,power,blocked)=(SELECT size,power,blocked FROM booths src
          WHERE src.event_id=? AND src.floor_id=dest.floor_id AND src.position=dest.position)
          WHERE dest.event_id=? AND EXISTS (SELECT 1 FROM booths src WHERE src.event_id=? AND src.floor_id=dest.floor_id AND src.position=dest.position)`,
      ).run(ev.id, info.lastInsertRowid, ev.id);
      db.prepare('UPDATE events SET latitude=?,longitude=?,category_cap=?,previous_event_id=? WHERE id=?').run(
        ev.latitude,
        ev.longitude,
        ev.category_cap,
        ev.id,
        info.lastInsertRowid,
      );
      return db.prepare('SELECT * FROM events WHERE id = ?').get(info.lastInsertRowid);
    });
    res.status(201).json({ event: { ...created, layout: parseLayout(created.layout_json, created.total_stalls) } });
  });

  app.patch('/api/v1/events/:id/booths/:label', requireAuth, requireRole('ORGANIZER'), (req, res) => {
    const ev = db.prepare('SELECT * FROM events WHERE id=? AND organizer_id=?').get(req.params.id, req.user.id);
    if (!ev || ev.visibility === 'ARCHIVED') return res.status(409).json({ error: 'Choose an editable event.' });
    res.json({ booths: changeBooth(ev.id, req.params.label, req.body) });
  });
}
