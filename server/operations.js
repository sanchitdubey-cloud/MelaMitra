import { db, getSetting, logAudit } from './db.js';
import { notifyParticipants, accepting, today } from './events.js';
import { sendNotification } from './notify.js';

export function initOperations() {
  db.exec(`CREATE TABLE IF NOT EXISTS support_requests (
    id INTEGER PRIMARY KEY, user_id INTEGER REFERENCES users(id), message TEXT NOT NULL,
    created TEXT DEFAULT CURRENT_TIMESTAMP, response TEXT DEFAULT '', closed INTEGER DEFAULT 0
  );
  CREATE TABLE IF NOT EXISTS invitations (
    vendor_id INTEGER REFERENCES users(id) ON DELETE CASCADE, event_id INTEGER REFERENCES events(id) ON DELETE CASCADE,
    PRIMARY KEY(vendor_id,event_id)
  );
  CREATE INDEX IF NOT EXISTS unread_notifications ON notifications(recipient_email,read_at);`);
}

export function releaseScheduled() {
  db.prepare(
    `UPDATE events SET visibility='PUBLIC',publish_at=NULL WHERE visibility='SCHEDULED'
    AND publish_at<=? AND end_date>=? AND status IN ('OPEN','UPCOMING')`,
  ).run(new Date().toISOString(), today());
}

export function releaseState(schedule) {
  if (getSetting('moderate_events', 'false') === 'true') return 'REVIEW';
  return schedule && schedule > new Date().toISOString() ? 'SCHEDULED' : 'PUBLIC';
}

export function operationsRoutes(app, { requireAuth: auth, requireRole: role, requireAdminPerm: perm }) {
  app.get('/api/v1/counts', auth, (req, res) => {
    const u = req.user;
    const sql = {
      CUSTOMER: "SELECT COUNT(*) n FROM passes WHERE customer_id=? AND status='ACTIVE'",
      VENDOR: "SELECT COUNT(*) n FROM stall_registrations WHERE vendor_id=? AND status IN ('PENDING','APPROVED')",
      ORGANIZER: "SELECT COUNT(*) n FROM events WHERE organizer_id=? AND visibility!='ARCHIVED'",
    }[u.role];
    const unread = db
      .prepare('SELECT count(*) n FROM notifications WHERE recipient_email=? AND read_at IS NULL')
      .get(u.email).n;
    res.json({ unread, items: sql ? db.prepare(sql).get(u.id).n : 0 });
  });
  app.post('/api/v1/notifications/read', auth, (req, res) => {
    db.prepare(
      "UPDATE notifications SET read_at=datetime('now') WHERE recipient_email=? AND read_at IS NULL AND id<=?",
    ).run(req.user.email, Number(req.body.through));
    res.json({ ok: true });
  });
  app.post('/api/v1/support', auth, (req, res) => {
    const message = String(req.body.message || '')
      .trim()
      .slice(0, 1500);
    if (!message) return res.status(400).json({ error: 'Describe the issue.' });
    const receipt = db
      .prepare('INSERT INTO support_requests(user_id,message) VALUES (?,?)')
      .run(req.user.id, message);
    res.json({ number: receipt.lastInsertRowid });
  });
  app.get('/api/v1/admin/support', auth, perm('MANAGE_USERS'), (req, res) => {
    res.json({
      tickets: db
        .prepare(
          'SELECT t.*,u.full_name FROM support_requests t JOIN users u ON u.id=t.user_id ORDER BY t.closed,t.id DESC',
        )
        .all(),
    });
  });
  app.patch('/api/v1/admin/support/:id', auth, perm('MANAGE_USERS'), (req, res) => {
    const ticket = db
      .prepare(
        'SELECT t.*,u.full_name,u.email FROM support_requests t JOIN users u ON u.id=t.user_id WHERE t.id=? AND t.closed=0',
      )
      .get(req.params.id);
    const response = String(req.body.response || '').trim();
    if (!ticket || !response) return res.status(400).json({ error: 'Choose an open ticket and enter a reply.' });
    db.prepare('UPDATE support_requests SET closed=1,response=? WHERE id=?').run(response, ticket.id);
    void sendNotification({
      to: ticket.email,
      name: ticket.full_name,
      subject: 'Support request #' + ticket.id + ' resolved',
      body: response,
    });
    logAudit(req.user, 'SUPPORT_RESOLVED', 'REQUEST', ticket.id, 'Reply sent');
    res.json({ ok: true });
  });
  app.patch('/api/v1/admin/review/:id', auth, perm('MANAGE_USERS'), (req, res) => {
    const state = req.body.state;
    const target = db
      .prepare("SELECT * FROM users WHERE id=? AND role IN ('VENDOR','ORGANIZER')")
      .get(req.params.id);
    if (!target || !['VERIFIED', 'DECLINED', 'UNREVIEWED'].includes(state))
      return res.status(400).json({ error: 'Choose an organizer or maker.' });
    db.prepare('UPDATE users SET review_state=? WHERE id=?').run(state, target.id);
    logAudit(req.user, 'PROFILE_REVIEW', 'USER', target.id, state);
    void sendNotification({
      to: target.email,
      name: target.full_name,
      subject: 'MelaMitra profile review',
      body: state,
    });
    res.json({ ok: true });
  });
  app.patch('/api/v1/admin/publication/:id', auth, perm('MANAGE_EVENTS'), (req, res) => {
    const e = db.prepare('SELECT * FROM events WHERE id=?').get(req.params.id);
    if (!e) return res.status(404).json({ error: 'Festival not found.' });
    if (e.visibility === 'REVIEW' && ['approve', 'return'].includes(req.body.action)) {
      const visibility =
        req.body.action === 'return'
          ? 'DRAFT'
          : e.publish_at && e.publish_at > new Date().toISOString()
            ? 'SCHEDULED'
            : 'PUBLIC';
      if (visibility !== 'DRAFT' && e.end_date < today())
        return res.status(409).json({ error: 'Return this expired edition for new dates.' });
      db.prepare('UPDATE events SET visibility=? WHERE id=?').run(visibility, e.id);
      const host = db.prepare('SELECT email,full_name FROM users WHERE id=?').get(e.organizer_id);
      void sendNotification({
        to: host.email,
        name: host.full_name,
        subject: e.title + ' · ' + visibility,
        body: req.body.note || 'Publication updated.',
      });
    } else if (e.visibility === 'PUBLIC' && req.body.action === 'feature') {
      db.prepare('UPDATE events SET featured=? WHERE id=?').run(req.body.featured ? 1 : 0, e.id);
    } else return res.status(409).json({ error: 'Refresh festival status.' });
    logAudit(req.user, 'PUBLICATION', 'EVENT', e.id, req.body.action);
    res.json({ ok: true });
  });
  app.post('/api/v1/events/:id/outreach', auth, role('ORGANIZER'), (req, res) => {
    const e = db.prepare('SELECT * FROM events WHERE id=? AND organizer_id=?').get(req.params.id, req.user.id);
    if (!e || !accepting(e)) return res.status(409).json({ error: 'Select a published, active festival.' });
    const { kind, emails = [], message } = req.body;
    if (kind === 'invite' || kind === 'returning') {
      if (e.inventory_review || (e.deadline && e.deadline < today())) {
        return res.status(409).json({ error: 'Reopen applications before inviting vendors.' });
      }
      const targets =
        kind === 'returning'
          ? db
              .prepare(
                `SELECT u.email FROM users u
        JOIN stall_registrations s ON s.vendor_id=u.id
        JOIN events prior ON prior.id=s.event_id
        WHERE prior.id=? AND prior.organizer_id=? AND s.status='APPROVED' AND u.active=1
        AND NOT EXISTS (SELECT 1 FROM stall_registrations r WHERE r.event_id=? AND r.vendor_id=s.vendor_id)
        AND NOT EXISTS (SELECT 1 FROM invitations i WHERE i.event_id=? AND i.vendor_id=s.vendor_id)
        ORDER BY s.id LIMIT 100`,
              )
              .all(e.previous_event_id, req.user.id, e.id, e.id)
              .map((row) => row.email)
          : emails;
      if (!Array.isArray(targets) || targets.length > 100)
        return res.status(400).json({ error: 'Invite up to 100 vendors per batch.' });
      let invited = 0;
      for (const email of new Set(targets)) {
        const u = db
          .prepare("SELECT * FROM users WHERE role='VENDOR' AND active=1 AND email=?")
          .get(String(email).trim().toLowerCase());
        if (!u || !db.prepare('INSERT OR IGNORE INTO invitations VALUES(?,?)').run(u.id, e.id).changes) continue;
        invited++;
        void sendNotification({
          to: u.email,
          name: u.full_name,
          subject: 'Invitation · ' + e.title,
          body: e.city + ' · ' + e.start_date + ' · /events/' + e.slug,
        });
      }
      return res.json({ invited });
    }
    if (!message?.trim()) return res.status(400).json({ error: 'Enter your announcement.' });
    notifyParticipants(e, kind === 'urgent' ? 'Urgent update' : 'Organizer update', message.trim().slice(0, 1500));
    res.json({ ok: true });
  });
}
