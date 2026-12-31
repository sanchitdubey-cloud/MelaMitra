import { db } from './db.js';
import { sendNotification } from './notify.js';

export const istDate = (timestamp = Date.now()) => new Date(timestamp + 330 * 60_000).toISOString().slice(0, 10);
export const today = () => istDate();
export const liveSql =
  "e.visibility='PUBLIC' AND e.status IN ('OPEN','UPCOMING') AND e.end_date >= date('now','+330 minutes')";
export const openBoothSql = `e.inventory_review=0 AND (e.deadline IS NULL OR e.deadline='' OR e.deadline>=date('now','+330 minutes')) AND EXISTS (SELECT 1 FROM booths b WHERE b.event_id=e.id AND b.blocked=0
    AND NOT EXISTS (SELECT 1 FROM stall_registrations s WHERE s.event_id=e.id AND s.stall_number=b.label AND s.status='APPROVED'))`;
export function accepting(event) {
  return event.visibility === 'PUBLIC' && ['OPEN', 'UPCOMING'].includes(event.status) && event.end_date >= today();
}

export function checkDates(start, end) {
  const valid = (d) =>
    /^\d{4}-\d{2}-\d{2}$/.test(d) &&
    Number.isFinite(Date.parse(d)) &&
    new Date(d).toISOString().slice(0, 10) === d;
  return valid(start) && valid(end) && start <= end;
}

export function transaction(work) {
  db.exec('BEGIN IMMEDIATE');
  try {
    const result = work();
    db.exec('COMMIT');
    return result;
  } catch (e) {
    db.exec('ROLLBACK');
    throw e;
  }
}

export function checkTransition(ev, status, visibility, start, end) {
  if (ev.visibility === 'ARCHIVED') return 'Archived events are read only.';
  if (!checkDates(start, end)) return 'Please choose valid start and end dates in order.';
  if (ev.status === 'CANCELLED' && status !== 'CANCELLED') return 'Duplicate a cancelled event to start again.';
  if (visibility !== 'DRAFT' && ev.visibility === 'DRAFT') {
    if (end < today() || !['OPEN', 'UPCOMING'].includes(status))
      return 'Publish with a current or future schedule.';
    if (ev.copied_start === start) return 'Choose a new start date for this edition.';
  }
  if (
    visibility !== ev.visibility &&
    ev.visibility !== 'DRAFT' &&
    !(['REVIEW', 'SCHEDULED'].includes(ev.visibility) && visibility === 'DRAFT')
  ) {
    return 'Published events can only be cancelled or archived.';
  }
}

export function notifyParticipants(event, subject, body) {
  const people = db
    .prepare(
      `
    SELECT u.email, min(u.full_name) AS full_name FROM users u WHERE u.id IN (
      SELECT customer_id FROM passes WHERE event_id=? AND status='ACTIVE'
      UNION SELECT vendor_id FROM stall_registrations WHERE event_id=? AND status IN ('PENDING','APPROVED')
    ) GROUP BY u.email`,
    )
    .all(event.id, event.id);
  for (const person of people) {
    void sendNotification({
      to: person.email,
      name: person.full_name,
      subject: subject + ' · ' + event.title,
      body,
    }).catch((e) => console.error('Event notice failed', e.message));
  }
}

function gateLabel(event) {
  try {
    return JSON.parse(event.layout_json).entryGate;
  } catch {
    return '';
  }
}

// Call from the same transaction as the change to the event.
export function applyChange(previous) {
  const current = db.prepare('SELECT * FROM events WHERE id=?').get(previous.id);
  if (previous.status !== current.status && current.status === 'CANCELLED') {
    notifyParticipants(
      current,
      'Festival cancelled',
      'The organizer cancelled this festival. Please do not travel to the venue.',
    );
    db.prepare("UPDATE passes SET status='CANCELLED' WHERE event_id=? AND checked_in=0").run(current.id);
  } else if (
    previous.visibility === 'PUBLIC' &&
    (['venue', 'city', 'state', 'start_date', 'end_date', 'setup_time', 'teardown_time'].some(
      (k) => (previous[k] || '') !== (current[k] || ''),
    ) ||
      gateLabel(previous) !== gateLabel(current))
  ) {
    notifyParticipants(
      current,
      'Festival details changed',
      current.venue +
        ', ' +
        current.city +
        ' · ' +
        current.start_date +
        ' to ' +
        current.end_date +
        ' · /events/' +
        current.slug,
    );
  }
  return current;
}

export function archiveEvent(eventId, res) {
  const event = db.prepare('SELECT * FROM events WHERE id=?').get(eventId);
  if (!event) return res.status(404).json({ error: 'Festival not found.' });
  if (accepting(event)) return res.status(409).json({ error: 'Cancel this festival before archiving it.' });
  db.prepare("UPDATE events SET visibility='ARCHIVED' WHERE id=?").run(eventId);
  return res.json({ ok: true, archived: true });
}
