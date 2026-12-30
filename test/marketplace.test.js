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
after(() => { server.close(); db.close(); });

async function api(path, user, method = 'GET', body, expected = 200) {
  const headers = { 'Content-Type': 'application/json' };
  if (user) headers.Authorization = 'Bearer ' + user.token;
  const response = await fetch('http://127.0.0.1:' + server.address().port + '/api/v1/' + path,
    { method, headers, body: JSON.stringify(body) });
  const data = await response.json();
  assert.equal(response.status, expected, path + ' ' + (data.error || ''));
  return data;
}
const signup = (role, name) => api('auth/signup', null, 'POST', {
  role, email: name + '@example.test', password: randomUUID(), fullName: name, businessName: name,
}, 201);
const org = await signup('ORGANIZER', 'Exhibitions');
const visitor = await signup('CUSTOMER','Visitor');
const maker = await signup('VENDOR', 'Neela');
const maker2 = await signup('VENDOR','Weaver');
const admin = await signup('ORGANIZER','Manager');
db.prepare("UPDATE users SET role='ADMIN',admin_access_level='SUPER_ADMIN' WHERE id=?").run(admin.user.id);

const create = async (props = {}) => (await api('events',org,'POST',{
  title: 'Jaipur exhibition', venue: 'Hall 1', city:'Jaipur', state:'Rajasthan', category:'Art',
  startDate: today(), endDate: '2099-10-10', totalStalls: 1, ...props
},201)).event;
const book = async (eventId, passType = 'GENERAL') =>
  (await api('passes', visitor, 'POST', { eventId, passType }, 201)).pass;
const edit = (id, body, code) => api('events/' + id, org, 'PUT', body, code);

test('copies stay private until published with a new date', async () => {
  const original = await create();
  const { event } = await api('events/' + original.id + '/duplicate', org, 'POST', {},201);
  assert.equal(event.visibility, 'DRAFT');
  await api('events/'+event.slug,null,'GET',undefined,404);
  await api('passes', visitor, 'POST',{eventId:event.id},409);
  await edit(event.id,{ publish:true },409);
  await edit(event.id,{ publish:true, startDate:'2099-01-01',title:'Next edition' });
  assert.equal((await api('events/'+event.slug)).event.title,'Next edition');
});

test('cancel and archive retain history and close registration',async () => {
  const event = await create();
  const pass = await book(event.id);
  await api('events/'+event.id,org,'DELETE',undefined,409);
  await edit(event.id,{status:'CANCELLED'});
  await api('passes',visitor,'POST',{eventId:event.id},409);
  assert.equal((await api('verify/'+pass.pass_code,org)).valid,false);
  await api('events/'+event.id,org,'DELETE');
  assert.equal(db.prepare('SELECT status FROM passes WHERE id=?').get(pass.id).status,'CANCELLED');
  await api('events/'+event.slug,null,'GET',undefined,404);
});

const apply = async (eventId,user,props={}) => (await api('stalls',user,'POST',{
  eventId,stallName:user.user.full_name,category:'Pottery', ...props
},201)).stall;
const decision = (id, status='APPROVED', body={},code=200,by=org) =>
  api((by===admin?'admin/':'')+'stalls/'+id,by,'PATCH',{status,...body},code);

test('one stall can have just one assignment across both decision paths',async()=>{
  const event=await create();
  assert.equal(event.layout.floors.length,1);
  const a=await apply(event.id,maker), b=await apply(event.id,maker2);
  const {stall}=await decision(a.id);
  await decision(b.id,'APPROVED',{},409,admin);
  await decision(b.id,'PENDING',{stage:'WAITLISTED'});
  const detail=await api('events/'+event.slug);
  assert.equal(detail.event.booths[0].label,stall.stall_number);
  assert.equal(detail.event.booths[0].stall_name,'Neela');
  await decision(a.id,'REVOKED');
  assert.equal((await api('stalls/mine',maker2)).stalls.find(s=>s.id===b.id).stage,'OFFERED');
  await decision(b.id);
});

test('floor preference, power and capacity are preserved',async()=>{
  const floors = [{id:'G',name:'Ground',stalls:1},{id:'U',name:'Upper',stalls:1}];
  const event=await create({ layout:{floors} });
  const a=await apply(event.id,maker,{preferredFloor:'Upper',needsPower:true});
  assert.equal((await decision(a.id)).stall.stall_number,'B-01');
  await edit(event.id,{layout:{floors:floors.slice(0,1)}},409);
  await api('events/'+event.id+'/booths/A-01',org,'PATCH',{power:false});
  const b=await apply(event.id,maker2,{needsPower:true});
  await decision(b.id,'APPROVED',{},409);
});
