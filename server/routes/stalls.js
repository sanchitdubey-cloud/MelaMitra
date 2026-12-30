import { db } from '../db.js';
import { accepting, today } from '../events.js';
import { booths, decide } from '../inventory.js';
import { sendNotification } from '../notify.js';
import { requireAuth, requireRole } from '../auth.js';
import { parseLayout } from '../utils.js';

export function stallRoutes(app) {
  // ---------- Stalls (Strictly VENDOR books; ORGANIZER manages own events only!) ----------
  app.post('/api/v1/stalls', requireAuth, requireRole('VENDOR'), async (req, res) => {
    const { eventId, stallName, category, description, spaceSize, needsPower, preferredFloor } = req.body || {};
    const event = db
      .prepare(
        `
      SELECT e.*, u.email AS org_email, u.full_name AS org_name,
        (SELECT COUNT(*) FROM stall_registrations s WHERE s.event_id = e.id AND s.status = 'APPROVED') AS approved_count
      FROM events e JOIN users u ON u.id = e.organizer_id WHERE e.id = ?
    `,
      )
      .get(Number(eventId));
    if (!event) return res.status(404).json({ error: 'Event not found.' });
    if (!accepting(event)) {
      return res.status(400).json({ error: 'This event is no longer accepting stall registrations.' });
    }
    if (event.deadline && event.deadline < today()) {
      return res.status(409).json({ error: 'The exhibitor deadline has passed.' });
    }
    if (event.inventory_review) {
      return res.status(409).json({ error: 'The organizer is reviewing this layout.' });
    }
    const waitlist =
      event.approved_count >= event.total_stalls || !booths(event.id).some((b) => !b.blocked && !b.registration_id);
    if (!stallName?.trim()) return res.status(400).json({ error: 'Stall / brand name is required.' });
    if (
      db
        .prepare('SELECT id FROM stall_registrations WHERE event_id = ? AND vendor_id = ?')
        .get(event.id, req.user.id)
    ) {
      return res.status(409).json({ error: 'You have already applied for a stall at this event.' });
    }

    const info = db
      .prepare(
        `
      INSERT INTO stall_registrations (event_id, vendor_id, stall_name, category, description, space_size, needs_power, preferred_floor, status, fee_paid)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'PENDING', ?)
    `,
      )
      .run(
        event.id,
        req.user.id,
        stallName.trim(),
        category?.trim() || req.user.category_focus || 'Handicrafts',
        description?.trim() || '',
        spaceSize || '10x10 ft',
        needsPower ? 1 : 0,
        preferredFloor?.trim() || '',
        event.stall_fee,
      );

    if (waitlist) db.prepare("UPDATE stall_registrations SET stage='WAITLISTED' WHERE id=?").run(info.lastInsertRowid);
    await sendNotification({
      to: req.user.email,
      name: req.user.full_name,
      subject: `Stall Application Received — ${event.title}`,
      body: `Namaste ${req.user.full_name}, your stall "${stallName}" for ${event.title} is ${waitlist ? 'on the waitlist' : 'pending organizer approval'}.`,
    });
    await sendNotification({
      to: event.org_email,
      name: event.org_name,
      subject: `New Stall Request: ${stallName} — ${event.title}`,
      body: `${req.user.full_name} applied to host "${stallName}" at ${event.title}.`,
    });

    res.status(201).json({ stall: db.prepare('SELECT * FROM stall_registrations WHERE id = ?').get(info.lastInsertRowid) });
  });

  app.get('/api/v1/stalls/mine', requireAuth, requireRole('VENDOR', 'ORGANIZER'), (req, res) => {
    if (req.user.role === 'VENDOR') {
      const stalls = db
        .prepare(
          `
        SELECT s.*, e.title AS event_title, e.city, e.state, e.venue, e.start_date, e.end_date, e.setup_time, e.teardown_time, e.deadline, e.status AS event_status, e.image_url, e.total_stalls, e.layout_json
        FROM stall_registrations s JOIN events e ON e.id = s.event_id
        WHERE s.vendor_id = ? ORDER BY s.created_at DESC
      `,
        )
        .all(req.user.id)
        .map((s) => ({ ...s, booths: booths(s.event_id), layout: parseLayout(s.layout_json, s.total_stalls) }));
      return res.json({ stalls });
    }
    const stalls = db
      .prepare(
        `
      SELECT s.*, e.title AS event_title, e.city, e.state, u.full_name AS vendor_name, u.email AS vendor_email, u.phone AS vendor_phone, u.gst_or_udyam
      FROM stall_registrations s JOIN events e ON e.id = s.event_id JOIN users u ON u.id = s.vendor_id
      WHERE e.organizer_id = ? ORDER BY s.created_at DESC
    `,
      )
      .all(req.user.id);
    res.json({ stalls });
  });

  // Organizer approves / rejects / REVOKES stalls ONLY on their own hosted events
  app.patch('/api/v1/stalls/:id', requireAuth, requireRole('ORGANIZER'), (req, res) => {
    res.json({ stall: decide(req.user, Number(req.params.id), req.body) });
  });

  app.post('/api/v1/stalls/:id/respond', requireAuth, requireRole('VENDOR'), (req, res) => {
    const row = db
      .prepare("SELECT * FROM stall_registrations WHERE id=? AND vendor_id=? AND status='PENDING'")
      .get(req.params.id, req.user.id);
    if (!row || !['OFFERED', 'NEEDS_INFO'].includes(row.stage) || !req.body.message?.trim()) {
      return res.status(409).json({ error: 'No open request or missing response.' });
    }
    db.prepare("UPDATE stall_registrations SET stage='RESPONDED', description=description||char(10)||? WHERE id=?").run(
      req.body.message.trim(),
      row.id,
    );
    res.json({ ok: true });
  });

  // Vendor withdraws their own PENDING stall application
  app.delete('/api/v1/stalls/:id', requireAuth, requireRole('VENDOR'), (req, res) => {
    const row = db.prepare('SELECT * FROM stall_registrations WHERE id = ?').get(Number(req.params.id));
    if (!row) return res.status(404).json({ error: 'Stall registration not found.' });
    if (row.vendor_id !== req.user.id) {
      return res.status(403).json({ error: 'You can only withdraw your own stall applications.' });
    }
    if (row.status !== 'PENDING') {
      return res.status(400).json({ error: 'Only PENDING stall applications can be withdrawn.' });
    }
    db.prepare('DELETE FROM stall_registrations WHERE id = ?').run(row.id);
    res.json({ ok: true });
  });
}
