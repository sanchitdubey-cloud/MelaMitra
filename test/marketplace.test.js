import { after, test } from 'node:test';
import { once } from 'node:events';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';

process.env.DB_PATH = ':memory:';
process.env.SEED_DEMO = 'false';
process.env.BREVO_API_KEY = '';
process.env.JWT_SECRET = randomUUID();
const { app } = await import('../server/index.js');
const { db } = await import('../server/db.js');
const { today } = await import('../server/events.js');
const server = app.listen(0, '127.0.0.1');
await once(server, 'listening');
after(() => {
  server.close();
  db.close();
});

async function api(path, user, method = 'GET', body, expected = 200) {
  const headers = { 'Content-Type': 'application/json' };
  if (user) headers.Authorization = 'Bearer ' + user.token;
  const response = await fetch('http://127.0.0.1:' + server.address().port + '/api/v1/' + path, {
    method,
    headers,
    body: JSON.stringify(body),
  });
  const data = await response.json();
  assert.equal(response.status, expected, path + ' ' + (data.error || ''));
  return data;
}
const signup = (role, name) =>
  api(
    'auth/signup',
    null,
    'POST',
    {
      role,
      email: name + '@example.test',
      password: randomUUID(),
      fullName: name,
      businessName: name,
    },
    201,
  );
const org = await signup('ORGANIZER', 'Exhibitions');
const visitor = await signup('CUSTOMER', 'Visitor');
const maker = await signup('VENDOR', 'Neela');
const maker2 = await signup('VENDOR', 'Weaver');
const admin = await signup('ORGANIZER', 'Manager');
db.prepare("UPDATE users SET role='ADMIN',admin_access_level='SUPER_ADMIN' WHERE id=?").run(admin.user.id);

const create = async (props = {}) =>
  (
    await api(
      'events',
      org,
      'POST',
      {
        title: 'Jaipur exhibition',
        venue: 'Hall 1',
        city: 'Jaipur',
        state: 'Rajasthan',
        category: 'Art',
        startDate: today(),
        endDate: '2099-10-10',
        totalStalls: 1,
        ...props,
      },
      201,
    )
  ).event;
const book = async (eventId, passType = 'GENERAL') =>
  (await api('passes', visitor, 'POST', { eventId, passType }, 201)).pass;
const edit = (id, body, code) => api('events/' + id, org, 'PUT', body, code);

test('copies stay private until published with a new date', async () => {
  const original = await create();
  const { event } = await api('events/' + original.id + '/duplicate', org, 'POST', {}, 201);
  assert.equal(event.visibility, 'DRAFT');
  await api('events/' + event.slug, null, 'GET', undefined, 404);
  await api('passes', visitor, 'POST', { eventId: event.id }, 409);
  await edit(event.id, { publish: true }, 409);
  await edit(event.id, { publish: true, startDate: '2099-01-01', title: 'Next edition' });
  assert.equal((await api('events/' + event.slug)).event.title, 'Next edition');
});

test('cancel and archive retain history and close registration', async () => {
  const event = await create();
  const pass = await book(event.id);
  await api('events/' + event.id, org, 'DELETE', undefined, 409);
  await edit(event.id, { status: 'CANCELLED' });
  await api('passes', visitor, 'POST', { eventId: event.id }, 409);
  assert.equal((await api('verify/' + pass.pass_code, org)).valid, false);
  await api('events/' + event.id, org, 'DELETE');
  assert.equal(db.prepare('SELECT status FROM passes WHERE id=?').get(pass.id).status, 'CANCELLED');
  await api('events/' + event.slug, null, 'GET', undefined, 404);
});

const apply = async (eventId, user, props = {}) =>
  (
    await api(
      'stalls',
      user,
      'POST',
      {
        eventId,
        stallName: user.user.full_name,
        category: 'Pottery',
        ...props,
      },
      201,
    )
  ).stall;
const decision = (id, status = 'APPROVED', body = {}, code = 200, by = org) =>
  api((by === admin ? 'admin/' : '') + 'stalls/' + id, by, 'PATCH', { status, ...body }, code);

test('one stall can have just one assignment across both decision paths', async () => {
  const event = await create();
  assert.equal(event.layout.floors.length, 1);
  const a = await apply(event.id, maker),
    b = await apply(event.id, maker2);
  const { stall } = await decision(a.id);
  await decision(b.id, 'APPROVED', {}, 409, admin);
  await decision(b.id, 'PENDING', { stage: 'WAITLISTED' });
  const detail = await api('events/' + event.slug);
  assert.equal(detail.event.booths[0].label, stall.stall_number);
  assert.equal(detail.event.booths[0].stall_name, 'Neela');
  await decision(a.id, 'REVOKED');
  assert.equal((await api('stalls/mine', maker2)).stalls.find((s) => s.id === b.id).stage, 'OFFERED');
  await decision(b.id);
});

test('floor preference, power and capacity are preserved', async () => {
  const floors = [
    { id: 'G', name: 'Ground', stalls: 1 },
    { id: 'U', name: 'Upper', stalls: 1 },
  ];
  const event = await create({ layout: { floors } });
  const a = await apply(event.id, maker, { preferredFloor: 'Upper', needsPower: true });
  assert.equal((await decision(a.id)).stall.stall_number, 'B-01');
  await edit(event.id, { layout: { floors: floors.slice(0, 1) } }, 409);
  await api('events/' + event.id + '/booths/A-01', org, 'PATCH', { power: false });
  const b = await apply(event.id, maker2, { needsPower: true });
  await decision(b.id, 'APPROVED', {}, 409);
});

test('gate staff check in a family in two groups, never twice', async () => {
  const event = await create({
    layout: { floors: [{ id: 'G', name: 'Ground', stalls: 2 }], entryGate: 'West door' },
  });
  const pass = await book(event.id, 'FAMILY');
  assert.equal(pass.entry_gate, 'West door');
  const staff = await signup('ORGANIZER', 'Gate');
  await api('events/' + event.id + '/staff', org, 'POST', { email: staff.user.email });
  const url = 'verify/' + pass.pass_code;
  assert.equal((await api(url + '?eventId=999', staff)).decision, 'Wrong event');
  assert.equal((await api(url + '/checkin', staff, 'POST', { count: 2 })).remaining, 2);
  await api(url + '/checkin', org, 'POST', { count: 3 }, 409);
  await api('admin/passes/' + pass.id, admin, 'PATCH', { checkedIn: true, count: 2 });
  const result = await api(url, org);
  assert.equal(result.valid, false);
  assert.ok(result.pass.checked_in_at);
  await api(url + '/checkin', org, 'POST', {}, 409);
  assert.equal((await api('gates', staff)).events[0].arrivals, 4);
});

test('cancelled wallet has no active QR and wrong-day entry is stopped', async () => {
  const event = await create({ startDate: '2099-01-05' });
  const p = await book(event.id);
  await api('verify/' + p.pass_code + '/checkin', org, 'POST', {}, 409);
  await api('passes/' + p.id + '/cancel', visitor, 'PATCH', {});
  assert.ok(!(await api('passes/mine', visitor)).passes.find((row) => row.id === p.id).qrDataUrl);
});

test('discovery includes approved makers, products, location, dates and actual availability', async () => {
  const event = await create({ title: 'Discover me' });
  const row = await apply(event.id, maker, { description: 'Cobalt vases' });
  await edit(event.id, { latitude: 26.91, longitude: 75.78 });
  const has = async (q) => (await api('events?' + q)).events.some((e) => e.id === event.id);
  assert.equal(await has('q=cobalt'), false);
  await decision(row.id);
  assert.ok(await has('q=cobalt&lat=26.90&lng=75.70'));
  assert.equal(await has('q=cobalt&available=1'), false);
  assert.equal(await has('q=cobalt&from=2100-01-01'), false);
  assert.equal(await has('q=cobalt&lat=12&lng=70'), false);
});

test('maker profiles connect followers, portfolio, product search, enquiries and attendance reviews', async () => {
  const id = maker.user.id;
  const path = 'makers/' + id;
  await api('profile', maker, 'PUT', {
    businessName: 'Neela',
    bio: 'Studio',
    products: [{ title: 'Terracotta bowl' }],
  });
  await api(path + '/follow', visitor, 'PUT', { follow: true });
  const event = await create();
  await decision((await apply(event.id, maker)).id);
  assert.ok((await api('events?q=terracotta')).events.find((x) => x.id === event.id));
  await api('saved/' + event.id, visitor, 'PUT', { save: true });
  assert.ok((await api('collection', visitor)).saved.some((e) => e.id === event.id));
  await api(path + '/enquiries', visitor, 'POST', { message: 'Where are you next?' });
  const rating = { eventId: event.id, rating: 5, comment: 'Fantastic' };
  await api(path + '/review', visitor, 'PUT', rating, 400);
  const pass = await book(event.id);
  await api('verify/' + pass.pass_code + '/checkin', org, 'POST', {});
  await api(path + '/review', visitor, 'PUT', rating);
  const data = await api(path, visitor);
  assert.equal(data.following, true);
  assert.equal(data.reviews[0].rating, 5);
  assert.ok(data.appearances.find((a) => a.id === event.id));
  assert.equal((await api('profile', maker)).enquiries.length, 1);
});

test('moderated editions stay private during review and can be curated and invited to', async () => {
  await api('admin/settings', admin, 'PUT', { moderate_events: 'true' });
  const e = await create();
  assert.equal(e.visibility, 'REVIEW');
  await api('events/' + e.id, null, 'GET', undefined, 404);
  await api('admin/publication/' + e.id, admin, 'PATCH', { action: 'approve' });
  await api('admin/publication/' + e.id, admin, 'PATCH', { action: 'feature', featured: true });
  assert.ok((await api('events?featured=1')).events.find((r) => r.id === e.id));
  const invite = () =>
    api('events/' + e.id + '/outreach', org, 'POST', { kind: 'invite', emails: [maker.user.email] });
  assert.equal((await invite()).invited, 1);
  assert.equal((await invite()).invited, 0);
  await api('admin/settings', admin, 'PUT', { moderate_events: 'false' });
});

test('scheduled release and support notifications', async () => {
  const event = await create({ draft: true });
  const publishAt = new Date(Date.now() + 3600000).toISOString();
  await edit(event.id, { publishAt, publish: true });
  await api('events/' + event.id, null, 'GET', undefined, 404);
  const { releaseScheduled } = await import('../server/operations.js');
  db.prepare("UPDATE events SET publish_at='2000-01-01' WHERE id=?").run(event.id);
  releaseScheduled();
  assert.equal((await api('events/' + event.id)).event.visibility, 'PUBLIC');
  const ticket = await api('support', visitor, 'POST', { message: 'Venue update?' });
  await api('admin/support/' + ticket.number, admin, 'PATCH', { response: 'No changes.' });
  const inbox = await api('notifications/mine', visitor);
  assert.ok(inbox.unread);
  await api('notifications/read', visitor, 'POST', { through: inbox.notifications[0].id });
  assert.equal((await api('counts', visitor)).unread, 0);
});

test('legacy A-12 maps to its actual position and conflicting legacy data can be repaired', async () => {
  const { importInventory, booths } = await import('../server/inventory.js');
  const event = await create({ totalStalls: 30 });
  const s = await apply(event.id, maker);
  await decision(s.id, 'APPROVED', { stallNumber: 'A-12' });
  db.prepare('DELETE FROM booths WHERE event_id=?').run(event.id);
  importInventory(event, event.layout);
  assert.equal(booths(event.id).find((b) => b.stall_name)?.position, 12);
  assert.ok(!booths(event.id).some((b) => b.label === 'A-12-1'));
  db.prepare('DELETE FROM booths WHERE event_id=?').run(event.id);
  const other = await apply(event.id, maker2);
  db.prepare("UPDATE stall_registrations SET status='APPROVED', stall_number='A-12' WHERE id=?").run(other.id);
  importInventory(event, event.layout);
  assert.equal(db.prepare('SELECT inventory_review FROM events WHERE id=?').get(event.id).inventory_review, 1);
  await edit(event.id, { layout: event.layout }, 409);
  await decision(other.id, 'REVOKED');
  await edit(event.id, { layout: event.layout });
  assert.equal(booths(event.id).filter((b) => b.stall_name).length, 1);
});

test('stall editing, duplication and category limits persist without copying assignments', async () => {
  const event = await create({ totalStalls: 4 });
  const update = (body) => api('events/' + event.id + '/booths/A-01', org, 'PATCH', body);
  await update({ size: '8x8 ft', blocked: true });
  await update({ swap: 'A-02' });
  await edit(event.id, { categoryCap: 1 });
  await decision((await apply(event.id, maker)).id);
  await decision((await apply(event.id, maker2)).id, 'APPROVED', {}, 409);
  const copy = (await api('events/' + event.id + '/duplicate', org, 'POST', {}, 201)).event;
  const rows = db.prepare('SELECT * FROM booths WHERE event_id=?').all(copy.id);
  assert.equal(rows.find((b) => b.blocked).position, 2);
  assert.equal(copy.category_cap, 1);
  assert.equal(db.prepare('SELECT count(*) n FROM stall_registrations WHERE event_id=?').get(copy.id).n, 0);
});

test('vendor suggestions track inventory and application status survives reopening', async () => {
  const vendor = await signup('VENDOR', 'BagMaker');
  const event = await create({ category: 'Custom bags' });
  await api('profile', vendor, 'PUT', { businessName: 'BagMaker', category: 'Custom bags', products: [] });
  const recommended = async () => (await api('collection', vendor)).suggested.some((e) => e.slug === event.slug);
  assert.ok(await recommended());
  const first = await apply(event.id, maker2);
  await decision(first.id);
  assert.equal(await recommended(), false);
  await apply(event.id, vendor);
  const get = async (user) => (await api('events/' + event.slug, user)).event.application;
  assert.equal((await get(vendor)).stage, 'WAITLISTED');
  assert.equal((await get(maker2)).status, 'APPROVED');
  assert.equal(await get(visitor), undefined);
  assert.equal(await get(maker), undefined);
  assert.deepEqual((await api('profile', vendor)).activity, { applications: 1, approvals: 0 });
  await decision(first.id, 'REVOKED');
  assert.equal((await get(vendor)).stage, 'OFFERED');
  assert.equal(await recommended(), false);
});

test('copied editions track actual admissions, previous exhibitors and invitation take-up', async () => {
  const event = await create({ totalStalls: 2 });
  const pass = await book(event.id, 'FAMILY');
  await api('verify/' + pass.pass_code + '/checkin', org, 'POST', { count: 3 });
  await decision((await apply(event.id, maker)).id);
  await decision((await apply(event.id, maker2)).id);
  const { event: copy } = await api('events/' + event.id + '/duplicate', org, 'POST', {}, 201);
  const outreach = (code = 200) =>
    api('events/' + copy.id + '/outreach', org, 'POST', { kind: 'returning' }, code);
  await outreach(409);
  await edit(copy.id, { publish: true, startDate: '2099-08-22' });
  await apply(copy.id, maker2);
  assert.equal((await outreach()).invited, 1);
  assert.equal((await outreach()).invited, 0);
  await decision((await apply(copy.id, maker)).id);
  const editions = (await api('organizer/overview', org)).events;
  const latest = editions.find((e) => e.id === copy.id);
  assert.equal(latest.previous_event_id, event.id);
  assert.equal(latest.returning_vendors, 1);
  assert.equal(latest.invited_applied, 1);
  assert.equal(latest.invited, 1);
  assert.equal(latest.arrivals, 0);
  assert.equal(editions.find((e) => e.id === event.id).arrivals, 3);
});

test('two reminder sweeps produce one notice and skip removed or cancelled events', async () => {
  const { sendReminders } = await import('../server/community.js');
  const startDate = new Date(Date.parse(today()) + 86400000).toISOString().slice(0, 10);
  const attending = await create({ title: 'Looms tomorrow', startDate });
  const removed = await create({ title: 'Removed tomorrow', startDate });
  const cancelled = await create({ title: 'Cancelled tomorrow', startDate });
  for (const event of [attending, removed, cancelled]) {
    await api('saved/' + event.id, visitor, 'PUT', { save: true });
  }
  await api('saved/' + removed.id, visitor, 'PUT', { save: false });
  await edit(cancelled.id, { status: 'CANCELLED' });
  sendReminders();
  sendReminders();
  const notices = db
    .prepare("SELECT subject FROM notifications WHERE recipient_email=? AND subject LIKE 'Tomorrow · %'")
    .all(visitor.user.email);
  assert.deepEqual(notices.map((n) => n.subject), ['Tomorrow · Looms tomorrow']);
});

test('venue changes and cancellations notify each affected person once', async () => {
  const event = await create({ title: 'Weaving weekend' });
  await book(event.id);
  await apply(event.id, maker);
  await edit(event.id, { venue: 'North hall' });
  await edit(event.id, { venue: 'North hall' });
  await edit(event.id, { status: 'CANCELLED' });
  for (const subject of ['Festival details changed', 'Festival cancelled']) {
    const recipients = db
      .prepare('SELECT recipient_email FROM notifications WHERE subject=?')
      .all(subject + ' · ' + event.title);
    assert.deepEqual(
      recipients.map((r) => r.recipient_email).sort(),
      [visitor.user.email, maker.user.email].sort(),
    );
  }
});

test('a transient mail failure retries the same delivery without duplicating the inbox', async () => {
  const { sendNotification, flushNotifications } = await import('../server/notify.js');
  process.env.BREVO_API_KEY = 'unused-in-this-test';
  await sendNotification({ to: 'fixture@example.test', subject: 'Gate change', body: 'North gate' });
  process.env.BREVO_API_KEY = '';
  const receipt = () => db.prepare("SELECT * FROM notifications WHERE subject='Gate change'").all();
  assert.equal(receipt()[0].status, 'QUEUED');
  await flushNotifications(async () => ({ channel: 'EMAIL_LOG_FALLBACK', status: 'FALLBACK_NETWORK_ERROR' }));
  assert.ok(receipt()[0].retry_at);
  db.prepare("UPDATE notifications SET retry_at=NULL WHERE subject='Gate change'").run();
  await flushNotifications(async () => ({ channel: 'BREVO_HTTPS', status: 'SENT' }));
  assert.equal(receipt().length, 1);
  assert.equal(receipt()[0].attempts, 2);
  assert.equal(receipt()[0].status, 'SENT');
});
