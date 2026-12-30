import { db, logAudit } from './db.js';
import { today, transaction } from './events.js';

export function initAdmission() {
  db.exec(`CREATE TABLE IF NOT EXISTS gate_staff (
    event_id INTEGER REFERENCES events(id) ON DELETE CASCADE,
    user_id INTEGER REFERENCES users(id) ON DELETE CASCADE, PRIMARY KEY(event_id,user_id)
  );
  UPDATE passes SET admitted=CASE WHEN pass_type='FAMILY' THEN 4 ELSE 1 END
    WHERE checked_in=1 AND admitted=0;`);
}

export function gateRoutes(app, auth, role) {
  app.get('/api/v1/gates', auth, role('ORGANIZER', 'ADMIN'), (req, res) => {
    const events = db
      .prepare(
        `SELECT e.id,e.title,e.city,e.start_date,e.end_date,
      coalesce(sum(p.admitted),0) AS arrivals,
      sum(CASE WHEN p.status='ACTIVE' THEN CASE WHEN p.pass_type='FAMILY' THEN 4 ELSE 1 END ELSE 0 END) AS reserved
      FROM events e LEFT JOIN passes p ON e.id=p.event_id
      WHERE e.visibility='PUBLIC' AND (e.organizer_id=? OR ?='ADMIN' OR e.id IN (SELECT event_id FROM gate_staff WHERE user_id=?))
      GROUP BY e.id ORDER BY e.start_date`,
      )
      .all(req.user.id, req.user.role, req.user.id);
    res.json({ events });
  });
  app.post('/api/v1/events/:id/staff', auth, role('ORGANIZER'), (req, res) => {
    const event = db.prepare('SELECT * FROM events WHERE id=? AND organizer_id=?').get(req.params.id, req.user.id);
    const staff = db
      .prepare("SELECT id FROM users WHERE email=? AND role='ORGANIZER'")
      .get(String(req.body.email).trim().toLowerCase());
    if (!event || !staff || staff.id === req.user.id)
      return res.status(400).json({ error: 'Choose another registered organizer account.' });
    db.prepare(
      req.body.remove
        ? 'DELETE FROM gate_staff WHERE event_id=? AND user_id=?'
        : 'INSERT OR IGNORE INTO gate_staff(event_id,user_id) VALUES (?,?)',
    ).run(event.id, staff.id);
    res.json({ ok: true });
  });
}

function lookup(code, user, eventId) {
  const p = db
    .prepare(
      `SELECT p.*,e.title AS event_title,e.organizer_id,e.start_date,e.end_date,
    e.status AS event_status,e.visibility,e.city,e.venue FROM passes p JOIN events e ON e.id=p.event_id
    WHERE p.pass_code=?`,
    )
    .get(code.trim().toUpperCase());
  if (
    !p ||
    (user.role !== 'ADMIN' &&
      p.organizer_id !== user.id &&
      !db.prepare('SELECT 1 FROM gate_staff WHERE event_id=? AND user_id=?').get(p.event_id, user.id))
  ) {
    return { error: 'No pass found for your events.' };
  }
  const remaining = (p.pass_type === 'FAMILY' ? 4 : 1) - p.admitted;
  let decision = 'Admit';
  if (eventId && Number(eventId) !== p.event_id) decision = 'Wrong event';
  else if (p.status === 'CANCELLED' || p.event_status === 'CANCELLED') decision = 'Cancelled';
  else if (!remaining) decision = 'Already used';
  else if (p.visibility !== 'PUBLIC' || p.event_status === 'COMPLETED') decision = 'Event closed';
  else if (today() < p.start_date || today() > p.end_date) decision = 'Outside event dates';
  return { valid: decision === 'Admit', decision, remaining, pass: p };
}

export function inspect(code, user, eventId, res) {
  const result = lookup(code, user, eventId);
  return res.status(result.error ? 404 : 200).json(result);
}

export function admit(code, user, { eventId, count }, res) {
  const result = transaction(() => {
    const info = lookup(code, user, eventId);
    if (!info.valid) return { error: info.error || info.decision };
    const n = count ?? info.remaining;
    if (!Number.isInteger(n) || n < 1 || n > info.remaining) return { error: 'Check how many entries remain.' };
    db.prepare("UPDATE passes SET admitted=admitted+?,checked_in=?,checked_in_at=datetime('now') WHERE id=?").run(
      n,
      n === info.remaining ? 1 : 0,
      info.pass.id,
    );
    logAudit(
      user,
      'ADMIT',
      'PASS',
      info.pass.id,
      JSON.stringify({ gate: info.pass.entry_gate, count: n, event: info.pass.event_id }),
    );
    return lookup(code, user, eventId);
  });
  return res.status(result.error ? 409 : 200).json(result);
}
