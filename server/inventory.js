import { alertFollowers } from './community.js';
import { db, logAudit } from './db.js';
import { accepting, transaction } from './events.js';
import { sendNotification } from './notify.js';

export function initInventory() {
  db.exec(`CREATE TABLE IF NOT EXISTS booths (
    event_id INTEGER REFERENCES events(id) ON DELETE CASCADE, floor_id TEXT NOT NULL,
    position INTEGER NOT NULL, label TEXT NOT NULL, size TEXT NOT NULL DEFAULT '',
    power INTEGER NOT NULL DEFAULT 1, blocked INTEGER NOT NULL DEFAULT 0,
    PRIMARY KEY(event_id, floor_id, position), UNIQUE(event_id,label)
  )`);
}

function invalid(message) {
  throw Object.assign(new Error(message), { status: 409 });
}

export function validateLayout(layout) {
  const floors = layout.floors;
  if (
    !Array.isArray(floors) ||
    !floors.length ||
    new Set(floors.map((f) => f.id)).size !== floors.length ||
    floors.some(
      (f) =>
        !f.id || typeof f.id !== 'string' || !f.name?.trim() || !Number.isSafeInteger(f.stalls) || f.stalls < 1,
    ) ||
    floors.reduce((n, f) => n + f.stalls, 0) > 5000
  )
    invalid('Use distinct floors and between 1 and 5,000 stalls in total.');
  return layout;
}

export function booths(id) {
  return db
    .prepare(
      `SELECT b.*, s.id AS registration_id, s.stall_name, s.category
    FROM booths b LEFT JOIN stall_registrations s ON b.event_id=s.event_id
    AND b.label=s.stall_number AND s.status='APPROVED' WHERE b.event_id=? ORDER BY b.floor_id,b.position`,
    )
    .all(id);
}

// Keep legacy labels and existing floor positions stable when floors are renamed or reordered.
export function syncBooths(id, layout) {
  validateLayout(layout);
  const current = booths(id);
  const positions = new Set();
  const used = new Set(current.map((b) => b.label));
  for (const b of current) {
    const floor = layout.floors.find((f) => f.id === b.floor_id);
    if (!floor || b.position > floor.stalls) {
      if (b.registration_id) invalid('Move the vendor at ' + b.label + ' before removing that stall.');
      db.prepare('DELETE FROM booths WHERE event_id=? AND label=?').run(id, b.label);
    } else positions.add(JSON.stringify([b.floor_id, b.position]));
  }
  const existing = db
    .prepare("SELECT stall_number FROM stall_registrations WHERE event_id=? AND status='APPROVED' ORDER BY id")
    .all(id);
  const legacy = existing.map((s) => s.stall_number).filter((n) => n && !used.has(n));
  const natural = new Set();
  const stemFor = (i, pos) =>
    (i < 26 ? String.fromCharCode(65 + i) : 'F' + (i + 1)) + '-' + String(pos).padStart(2, '0');
  layout.floors.forEach((floor, i) => {
    for (let pos = 1; pos <= floor.stalls; pos++) {
      if (!positions.has(JSON.stringify([floor.id, pos]))) natural.add(stemFor(i, pos));
    }
  });
  const extra = legacy.filter((n) => !natural.has(n));
  const reserved = new Set(legacy);
  const insert = db.prepare('INSERT INTO booths (event_id,floor_id,position,label) VALUES (?,?,?,?)');
  layout.floors.forEach((floor, i) => {
    for (let pos = 1; pos <= floor.stalls; pos++) {
      if (positions.has(JSON.stringify([floor.id, pos]))) continue;
      const stem = stemFor(i, pos);
      let label = reserved.has(stem) ? stem : extra.shift();
      if (!label) {
        label = stem;
        let suffix = 1;
        while (used.has(label) || reserved.has(label)) label = stem + '-' + suffix++;
      }
      if (used.has(label)) invalid('Resolve duplicate existing stall ' + label + ' before editing this venue.');
      used.add(label);
      insert.run(id, floor.id, pos, label);
    }
  });
  if (legacy.some((n) => !used.has(n))) invalid('This layout has fewer stalls than existing assignments.');
}

// Preserve inconsistent legacy assignments for manual review, without blocking unrelated events.
export function importInventory(event, layout) {
  const assigned = db
    .prepare("SELECT stall_number FROM stall_registrations WHERE event_id=? AND status='APPROVED'")
    .all(event.id);
  const labels = new Set(assigned.map((s) => s.stall_number));
  const conflict =
    labels.size !== assigned.length || labels.has(null) || labels.has('') || assigned.length > event.total_stalls;
  if (conflict) {
    console.warn('Venue needs assignment review for event', event.id);
    db.prepare('UPDATE events SET inventory_review=1 WHERE id=?').run(event.id);
    return;
  }
  syncBooths(event.id, layout);
}

export function changeBooth(eventId, label, { swap, size, power, blocked }) {
  return transaction(() => {
    const all = booths(eventId);
    const from = all.find((b) => b.label === label);
    if (!from) invalid('Unknown stall.');
    if (swap) {
      const to = all.find((b) => b.label === swap && b.floor_id === from.floor_id);
      if (!to) invalid('Choose a stall on the same floor.');
      const move = db.prepare('UPDATE booths SET position=? WHERE event_id=? AND label=?');
      move.run(0, eventId, label);
      move.run(from.position, eventId, swap);
      move.run(to.position, eventId, label);
    } else {
      if (from.registration_id) invalid('Move the assigned vendor first.');
      db.prepare('UPDATE booths SET size=?, power=?, blocked=? WHERE event_id=? AND label=?').run(
        String(size || '').slice(0, 50),
        power ? 1 : 0,
        blocked ? 1 : 0,
        eventId,
        label,
      );
    }
    return booths(eventId);
  });
}

export function decide(user, id, data, admin = false) {
  const { status, stallNumber, stage = '', reason = '' } = data;
  if (
    !['APPROVED', 'REVOKED', 'REJECTED', 'PENDING'].includes(status) ||
    (status === 'PENDING' && !['SHORTLISTED', 'WAITLISTED', 'NEEDS_INFO'].includes(stage))
  )
    invalid('Choose a valid decision.');
  if ((status === 'REJECTED' || stage === 'NEEDS_INFO') && !reason.trim())
    invalid('Please give the vendor a reason.');
  const result = transaction(() => {
    const s = db
      .prepare(
        `SELECT s.*,u.email,u.full_name FROM stall_registrations s JOIN users u ON u.id=s.vendor_id WHERE s.id=?`,
      )
      .get(id);
    if (!s) invalid('Application not found.');
    const event = db.prepare('SELECT * FROM events WHERE id=?').get(s.event_id);
    if (!admin && event.organizer_id !== user.id) invalid('Select one of your festivals.');
    if (!accepting(event)) invalid('This festival is closed.');
    if (s.status === 'REJECTED' && !admin) invalid('The application has already been rejected.');
    if (s.status === 'REJECTED' && admin && !reason.trim()) invalid('Provide the reason for this override.');
    if (status === 'PENDING' && s.status !== 'PENDING') invalid('Only pending applications can be moved.');
    let label = null;
    if (status === 'APPROVED') {
      if (event.inventory_review) invalid('Resolve legacy assignments and save the layout before approving.');
      const confirmed = db
        .prepare("SELECT COUNT(*) AS n FROM stall_registrations WHERE event_id=? AND status='APPROVED' AND id<>?")
        .get(event.id, id).n;
      if (confirmed >= event.total_stalls) invalid('The festival is full. Use the waitlist.');
      const candidates = booths(event.id).filter(
        (b) =>
          !b.blocked &&
          (!b.registration_id || b.registration_id === id) &&
          (!b.size || b.size === s.space_size) &&
          (!s.needs_power || b.power),
      );
      const preferred = JSON.parse(event.layout_json).floors?.find(
        (f) => f.name === s.preferred_floor || f.id === s.preferred_floor,
      );
      const desired = stallNumber || s.stall_number;
      const selected = desired
        ? candidates.find((b) => b.label === desired)
        : candidates.find((b) => b.floor_id === preferred?.id) || candidates[0];
      if (!selected) invalid('No matching stall available. Choose a different booth or use the waitlist.');
      if (
        event.category_cap > 0 &&
        db
          .prepare(
            "SELECT count(*) AS n FROM stall_registrations WHERE event_id=? AND category=? AND status='APPROVED' AND id<>?",
          )
          .get(event.id, s.category, id).n >= event.category_cap
      )
        invalid('Category limit reached. Waitlist this vendor.');
      label = selected.label;
    }
    db.prepare('UPDATE stall_registrations SET status=?,stage=?,stall_number=?,rejection_reason=? WHERE id=?').run(
      status,
      status === 'PENDING' ? stage : '',
      label,
      ['REJECTED', 'PENDING'].includes(status) ? reason.trim() : '',
      id,
    );
    logAudit(
      user,
      'STALL_DECISION',
      'STALL',
      id,
      JSON.stringify({ from: s.status, to: status, stage, label, reason }),
    );
    const next =
      s.status === 'APPROVED' &&
      status !== 'APPROVED' &&
      db
        .prepare(
          `SELECT s.id,u.email,u.full_name FROM stall_registrations s
      JOIN users u ON u.id=s.vendor_id JOIN booths b ON b.event_id=s.event_id AND b.label=?
      WHERE s.event_id=? AND s.stage='WAITLISTED' AND (b.size='' OR b.size=s.space_size)
        AND (b.power=1 OR s.needs_power=0) AND u.active=1
        AND (?=0 OR (SELECT count(*) FROM stall_registrations x WHERE x.event_id=s.event_id AND x.status='APPROVED' AND x.category=s.category)<?)
      ORDER BY s.id LIMIT 1`,
        )
        .get(s.stall_number, event.id, event.category_cap, event.category_cap);
    if (next) db.prepare("UPDATE stall_registrations SET stage='OFFERED' WHERE id=?").run(next.id);
    return { event, s, label, next };
  });
  const { s, event, label, next } = result;
  if (status === 'APPROVED' && s.status !== 'APPROVED') alertFollowers(s.vendor_id, event);
  const action = status === 'PENDING' ? stage : status;
  void sendNotification({
    to: s.email,
    name: s.full_name,
    subject: event.title + ' · ' + action,
    body: s.stall_name + ' · ' + action + (label ? ' · Stall ' + label : '') + (reason ? ' · ' + reason : ''),
  });
  if (next)
    void sendNotification({
      to: next.email,
      name: next.full_name,
      subject: 'Stall opening · ' + event.title,
      body: 'A stall opened. Confirm interest from your vendor dashboard. Final assignment requires organizer approval.',
    });
  return db.prepare('SELECT * FROM stall_registrations WHERE id=?').get(id);
}
