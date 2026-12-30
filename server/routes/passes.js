import QRCode from 'qrcode';
import { db } from '../db.js';
import { accepting } from '../events.js';
import { booths } from '../inventory.js';
import { admit, gateRoutes, inspect } from '../admission.js';
import { sendNotification } from '../notify.js';
import { requireAuth, requireRole } from '../auth.js';
import { generatePassCode, parseLayout, PASS_TIERS, toCsv } from '../utils.js';

export function passAndPortalRoutes(app) {
  // ---------- Passes (Strictly CUSTOMER books passes!) ----------
  app.post('/api/v1/passes', requireAuth, requireRole('CUSTOMER'), async (req, res) => {
    const { eventId, passType, holderName, holderPhone } = req.body || {};
    const event = db
      .prepare(
        `
      SELECT e.*, u.email AS org_email, u.full_name AS org_name
      FROM events e JOIN users u ON u.id = e.organizer_id WHERE e.id = ?
    `,
      )
      .get(Number(eventId));
    if (!event) return res.status(404).json({ error: 'Event not found.' });

    if (!accepting(event)) return res.status(409).json({ error: 'This event is closed.' });
    const tierKey = PASS_TIERS[passType] ? passType : 'GENERAL';
    const tier = {
      ...PASS_TIERS[tierKey],
      gate: parseLayout(event.layout_json, event.total_stalls).entryGate || 'Main gate',
    };
    const amount = Math.round(event.pass_price * tier.mult);
    const passCode = generatePassCode();

    const info = db
      .prepare(
        `
      INSERT INTO passes (pass_code, event_id, customer_id, holder_name, holder_email, holder_phone, pass_type, entry_gate, amount_paid, status)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'ACTIVE')
    `,
      )
      .run(
        passCode,
        event.id,
        req.user.id,
        holderName?.trim() || req.user.full_name,
        req.user.email,
        holderPhone?.trim() || req.user.phone || '',
        tierKey,
        tier.gate,
        amount,
      );

    const verifyUrl = `${process.env.APP_BASE_URL || 'http://localhost:3001'}/#verify/${passCode}`;
    const qrDataUrl = await QRCode.toDataURL(verifyUrl, {
      width: 320,
      margin: 1,
      color: { dark: '#171933', light: '#FBF6EC' },
    });

    await sendNotification({
      to: req.user.email,
      name: holderName || req.user.full_name,
      subject: `MelaMitra Digital ID Pass Confirmed (${passCode})`,
      body: `Namaste ${holderName || req.user.full_name}! Your ${tier.label} for ${event.title} is confirmed. Pass ID: ${passCode}. Gate: ${tier.gate}.`,
    });
    await sendNotification({
      to: event.org_email,
      name: event.org_name,
      subject: `New Pass Issued (${passCode}) — ${event.title}`,
      body: `${holderName || req.user.full_name} booked a ${tier.label} (₹${amount}) for ${event.title}.`,
    });

    const pass = db
      .prepare(
        `
      SELECT p.*, e.title AS event_title, e.city, e.state, e.venue, e.start_date, e.end_date, e.heritage_theme, e.image_url,
        e.organizer_id, u.full_name AS organizer_name, u.organization_name AS organizer_org
      FROM passes p JOIN events e ON e.id = p.event_id JOIN users u ON u.id = e.organizer_id WHERE p.id = ?
    `,
      )
      .get(info.lastInsertRowid);
    res.status(201).json({ pass: { ...pass, qrDataUrl } });
  });

  app.get('/api/v1/passes/mine', requireAuth, requireRole('CUSTOMER'), async (req, res) => {
    const rows = db
      .prepare(
        `
      SELECT p.*, e.title AS event_title, e.city, e.state, e.venue, e.start_date, e.end_date, e.heritage_theme, e.image_url, e.total_stalls, e.layout_json, e.status AS event_status, e.visibility,
        e.organizer_id, u.full_name AS organizer_name, u.organization_name AS organizer_org
      FROM passes p JOIN events e ON e.id = p.event_id JOIN users u ON u.id = e.organizer_id
      WHERE p.customer_id = ? ORDER BY p.created_at DESC
    `,
      )
      .all(req.user.id);
    const passes = await Promise.all(
      rows.map(async (p) => {
        const verifyUrl = `${process.env.APP_BASE_URL || 'http://localhost:3001'}/#verify/${p.pass_code}`;
        const qrDataUrl =
          p.status === 'ACTIVE' &&
          !p.checked_in &&
          accepting({ visibility: p.visibility, status: p.event_status, end_date: p.end_date })
            ? await QRCode.toDataURL(verifyUrl, {
                width: 280,
                margin: 1,
                color: { dark: '#171933', light: '#FBF6EC' },
              })
            : undefined;
        return { ...p, booths: booths(p.event_id), layout: parseLayout(p.layout_json, p.total_stalls), qrDataUrl };
      }),
    );
    res.json({ passes });
  });

  gateRoutes(app, requireAuth, requireRole);
  app.get('/api/v1/verify/:passCode', requireAuth, requireRole('ORGANIZER', 'ADMIN'), (req, res) =>
    inspect(req.params.passCode, req.user, req.query.eventId, res),
  );

  // Customer cancels their own pass (before check-in)
  app.patch('/api/v1/passes/:id/cancel', requireAuth, requireRole('CUSTOMER'), (req, res) => {
    const row = db.prepare('SELECT * FROM passes WHERE id = ?').get(Number(req.params.id));
    if (!row) return res.status(404).json({ error: 'Pass not found.' });
    if (row.customer_id !== req.user.id) {
      return res.status(403).json({ error: 'You can only cancel your own passes.' });
    }
    if (row.admitted) {
      return res.status(400).json({ error: 'Checked-in passes cannot be cancelled.' });
    }
    db.prepare("UPDATE passes SET status = 'CANCELLED' WHERE id = ?").run(row.id);
    res.json({ ok: true, status: 'CANCELLED' });
  });

  app.post('/api/v1/verify/:passCode/checkin', requireAuth, requireRole('ORGANIZER', 'ADMIN'), (req, res) =>
    admit(req.params.passCode, req.user, req.body || {}, res),
  );

  // ---------- Organizer Dashboard (ONLY their own hosted events!) ----------
  app.get('/api/v1/organizer/overview', requireAuth, requireRole('ORGANIZER'), (req, res) => {
    const rawEvents = db
      .prepare(
        `
      SELECT e.*,
        (SELECT COUNT(*) FROM stall_registrations s WHERE s.event_id = e.id AND s.status = 'APPROVED') AS approved_stalls,
        (SELECT COUNT(*) FROM stall_registrations s WHERE s.event_id = e.id AND s.status = 'PENDING') AS pending_stalls,
        (SELECT count(*) FROM stall_registrations prior JOIN stall_registrations current
          ON current.vendor_id=prior.vendor_id AND current.event_id=e.id AND current.status='APPROVED'
          WHERE prior.event_id=e.previous_event_id AND prior.status='APPROVED') AS returning_vendors,
        (SELECT count(*) FROM invitations i WHERE i.event_id=e.id) AS invited,
        (SELECT count(*) FROM invitations i JOIN stall_registrations s
          ON s.event_id=i.event_id AND s.vendor_id=i.vendor_id WHERE i.event_id=e.id) AS invited_applied,
        (SELECT coalesce(sum(admitted),0) FROM passes p WHERE p.event_id=e.id) AS arrivals,
        (SELECT COUNT(*) FROM passes p WHERE p.event_id = e.id AND p.status = 'ACTIVE') AS passes_issued,
        (SELECT COALESCE(SUM(p.amount_paid), 0) FROM passes p WHERE p.event_id = e.id AND p.status = 'ACTIVE') AS pass_revenue
      FROM events e WHERE e.organizer_id = ? ORDER BY e.created_at DESC
    `,
      )
      .all(req.user.id);

    const events = rawEvents.map((ev) => ({
      ...ev,
      layout: parseLayout(ev.layout_json, ev.total_stalls),
      booths: booths(ev.id),
    }));
    const stalls = db
      .prepare(
        `
      SELECT s.*, e.title AS event_title, e.status AS event_status, e.setup_time, e.teardown_time, e.deadline, u.full_name AS vendor_name, u.email AS vendor_email, u.phone AS vendor_phone, u.gst_or_udyam
      FROM stall_registrations s JOIN events e ON e.id = s.event_id JOIN users u ON u.id = s.vendor_id
      WHERE e.organizer_id = ? ORDER BY s.created_at DESC
    `,
      )
      .all(req.user.id);
    const passes = db
      .prepare(
        `
      SELECT p.*, e.title AS event_title FROM passes p JOIN events e ON e.id = p.event_id
      WHERE e.organizer_id = ? ORDER BY p.created_at DESC LIMIT 80
    `,
      )
      .all(req.user.id);

    res.json({ events, stalls, passes });
  });

  // ---------- Notifications Inbox ----------
  app.get('/api/v1/notifications/mine', requireAuth, (req, res) => {
    const rows =
      req.user.role === 'ADMIN'
        ? db.prepare('SELECT * FROM notifications ORDER BY id DESC LIMIT 40').all()
        : db
            .prepare('SELECT * FROM notifications WHERE recipient_email = ? ORDER BY id DESC LIMIT 100')
            .all(req.user.email);
    const unread = db
      .prepare('SELECT count(*) n FROM notifications WHERE recipient_email=? AND read_at IS NULL')
      .get(req.user.email).n;
    res.json({ notifications: rows, unread });
  });

  // ---------- CSV Exports (Role-scoped!) ----------
  app.get('/api/v1/export/:type', requireAuth, requireRole('ORGANIZER', 'ADMIN'), (req, res) => {
    const type = req.params.type;
    const isOrg = req.user.role === 'ORGANIZER';
    let rows = [];
    if (type === 'events') {
      rows = isOrg
        ? db
            .prepare(
              'SELECT id, title, category, city, state, venue, start_date, end_date, total_stalls, stall_fee, pass_price, status FROM events WHERE organizer_id = ?',
            )
            .all(req.user.id)
        : db
            .prepare(
              'SELECT id, title, category, city, state, venue, start_date, end_date, total_stalls, stall_fee, pass_price, status FROM events',
            )
            .all();
    } else if (type === 'stalls') {
      rows = isOrg
        ? db
            .prepare(
              'SELECT s.id, s.stall_name, s.category, s.space_size, s.stall_number, s.status, s.fee_paid, e.title AS event_title, u.full_name AS vendor_name, u.email AS vendor_email FROM stall_registrations s JOIN events e ON e.id = s.event_id JOIN users u ON u.id = s.vendor_id WHERE e.organizer_id = ?',
            )
            .all(req.user.id)
        : db
            .prepare(
              'SELECT s.id, s.stall_name, s.category, s.space_size, s.stall_number, s.status, s.fee_paid, e.title AS event_title, u.full_name AS vendor_name, u.email AS vendor_email FROM stall_registrations s JOIN events e ON e.id = s.event_id JOIN users u ON u.id = s.vendor_id',
            )
            .all();
    } else if (type === 'passes') {
      rows = isOrg
        ? db
            .prepare(
              'SELECT p.pass_code, p.holder_name, p.holder_email, p.pass_type, p.entry_gate, p.amount_paid, p.status, p.checked_in, e.title AS event_title, p.created_at FROM passes p JOIN events e ON e.id = p.event_id WHERE e.organizer_id = ?',
            )
            .all(req.user.id)
        : db
            .prepare(
              'SELECT p.pass_code, p.holder_name, p.holder_email, p.pass_type, p.entry_gate, p.amount_paid, p.status, p.checked_in, e.title AS event_title, p.created_at FROM passes p JOIN events e ON e.id = p.event_id',
            )
            .all();
    } else if (type === 'users' && req.user.role === 'ADMIN') {
      rows = db
        .prepare(
          'SELECT id, full_name, email, role, active, phone, city, state, organization_name, business_name, gst_or_udyam, created_at FROM users',
        )
        .all();
    } else if (type === 'audit' && req.user.role === 'ADMIN') {
      rows = db
        .prepare('SELECT id, actor_email, action, target_type, target_id, details, created_at FROM admin_audit_logs ORDER BY id DESC')
        .all();
    } else if (type === 'notifications' && req.user.role === 'ADMIN') {
      rows = db
        .prepare(
          'SELECT id, recipient_email, recipient_name, channel, subject, status, created_at FROM notifications ORDER BY id DESC',
        )
        .all();
    } else {
      return res.status(403).json({ error: 'Unknown export type or insufficient permissions.' });
    }
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', `attachment; filename="melamitra-${type}.csv"`);
    res.send(toCsv(rows));
  });
}
