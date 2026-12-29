import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import crypto from 'node:crypto';
import path from 'node:path';
import fs from 'node:fs';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import QRCode from 'qrcode';
import { db, initDatabase } from './db.js';
import { sendNotification, isBrevoConfigured } from './notify.js';

initDatabase();

const app = express();
const PORT = Number(process.env.PORT || 3001);
const JWT_SECRET = process.env.JWT_SECRET || 'utsavhaat-dev-secret-2026';

app.use(cors({ origin: true, credentials: true }));
app.use(express.json({ limit: '5mb' }));

// ---------- Helpers ----------
function signToken(user) {
  return jwt.sign(
    { id: user.id, email: user.email, role: user.role, fullName: user.full_name },
    JWT_SECRET,
    { expiresIn: '7d' }
  );
}

function publicUser(u) {
  if (!u) return null;
  const { password_hash, ...rest } = u;
  return rest;
}

function requireAuth(req, res, next) {
  const auth = req.headers.authorization || '';
  const token = auth.startsWith('Bearer ') ? auth.slice(7) : null;
  if (!token) return res.status(401).json({ error: 'Authentication required' });
  try {
    const payload = jwt.verify(token, JWT_SECRET);
    const user = db.prepare('SELECT * FROM users WHERE id = ?').get(payload.id);
    if (!user) return res.status(401).json({ error: 'User not found' });
    req.user = user;
    next();
  } catch {
    return res.status(401).json({ error: 'Invalid or expired session token' });
  }
}

function requireRole(...roles) {
  return (req, res, next) => {
    if (!req.user) return res.status(401).json({ error: 'Authentication required' });
    if (!roles.includes(req.user.role)) {
      return res.status(403).json({ error: `Requires role: ${roles.join(' or ')}` });
    }
    next();
  };
}

function slugify(text) {
  return text.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') + '-' + crypto.randomBytes(2).toString('hex');
}

function generatePassCode() {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let suffix = '';
  for (let i = 0; i < 6; i++) suffix += chars[crypto.randomInt(chars.length)];
  return `MM-PASS-2026-${suffix}`;
}

function toCsv(rows) {
  if (!rows.length) return '';
  const headers = Object.keys(rows[0]);
  const esc = (v) => {
    const s = String(v ?? '');
    return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  return [headers.join(','), ...rows.map((r) => headers.map((h) => esc(r[h])).join(','))].join('\n');
}

// ---------- Public Health & Settings ----------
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
  const settings = Object.fromEntries(rows.map((r) => [r.key, r.value]));
  res.json({ settings });
});

app.get('/api/v1/stats', (_req, res) => {
  const totalEvents = db.prepare('SELECT COUNT(*) AS c FROM events').get().c;
  const totalStalls = db.prepare('SELECT COUNT(*) AS c FROM stall_registrations').get().c;
  const totalPasses = db.prepare('SELECT COUNT(*) AS c FROM passes').get().c;
  const totalStates = db.prepare('SELECT COUNT(DISTINCT state) AS c FROM events').get().c;
  const totalUsers = db.prepare('SELECT COUNT(*) AS c FROM users').get().c;
  res.json({ totalEvents, totalStalls, totalPasses, totalStates, totalUsers });
});

// ---------- Auth ----------
app.post('/api/v1/auth/signup', async (req, res) => {
  const {
    fullName, email, password, role, phone, city, state,
    organizationName, businessName, gstOrUdyam, categoryFocus, website, bio, makeInIndiaPledge,
  } = req.body || {};

  if (!fullName?.trim() || !email?.trim() || !password || password.length < 6) {
    return res.status(400).json({ error: 'Full name, valid email, and password (min 6 chars) are required.' });
  }
  const allowedRoles = ['ORGANIZER', 'VENDOR', 'CUSTOMER'];
  const normalizedRole = allowedRoles.includes(String(role).toUpperCase()) ? String(role).toUpperCase() : 'CUSTOMER';
  const cleanEmail = email.trim().toLowerCase();

  const existing = db.prepare('SELECT id FROM users WHERE email = ?').get(cleanEmail);
  if (existing) return res.status(409).json({ error: 'An account with this email already exists.' });

  const hash = bcrypt.hashSync(password, 10);
  const info = db.prepare(`
    INSERT INTO users (full_name, email, password_hash, role, phone, city, state, organization_name, business_name, gst_or_udyam, category_focus, website, bio, make_in_india_pledge)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(
    fullName.trim(), cleanEmail, hash, normalizedRole,
    phone?.trim() || '', city?.trim() || '', state?.trim() || '',
    organizationName?.trim() || null, businessName?.trim() || null,
    gstOrUdyam?.trim() || null, categoryFocus?.trim() || null,
    website?.trim() || null, bio?.trim() || null,
    makeInIndiaPledge ? 1 : 1
  );

  const user = db.prepare('SELECT * FROM users WHERE id = ?').get(info.lastInsertRowid);
  const token = signToken(user);

  await sendNotification({
    to: user.email,
    name: user.full_name,
    subject: `Welcome to MelaMitra — ${normalizedRole} Account Ready`,
    body: `Namaste ${user.full_name}!\nYour ${normalizedRole} account is now active on MelaMitra. Together let's champion Make in India artisans and small businesses.`,
  });

  res.status(201).json({ token, user: publicUser(user) });
});

app.post('/api/v1/auth/login', (req, res) => {
  const { email, password, expectedRole } = req.body || {};
  if (!email || !password) return res.status(400).json({ error: 'Email and password are required.' });
  const user = db.prepare('SELECT * FROM users WHERE email = ?').get(email.trim().toLowerCase());
  if (!user || !bcrypt.compareSync(password, user.password_hash)) {
    return res.status(401).json({ error: 'Invalid email or password.' });
  }
  if (expectedRole && ['ORGANIZER', 'VENDOR', 'CUSTOMER'].includes(String(expectedRole).toUpperCase())) {
    if (user.role !== String(expectedRole).toUpperCase() && user.role !== 'ADMIN') {
      return res.status(403).json({
        error: `This account is registered as ${user.role}. Please switch to the ${user.role} portal to sign in.`,
      });
    }
  }
  const token = signToken(user);
  res.json({ token, user: publicUser(user) });
});

app.get('/api/v1/auth/me', requireAuth, (req, res) => {
  res.json({ user: publicUser(req.user) });
});

app.post('/api/v1/auth/forgot-password', async (req, res) => {
  const { email } = req.body || {};
  const cleanEmail = String(email || '').trim().toLowerCase();
  if (!cleanEmail) return res.status(400).json({ error: 'Please enter your registered email address.' });

  const user = db.prepare('SELECT * FROM users WHERE email = ?').get(cleanEmail);
  if (!user) {
    return res.status(404).json({ error: 'No account found with that email address.' });
  }

  const otp = String(crypto.randomInt(100000, 999999));
  const token = crypto.randomBytes(24).toString('hex');
  const expiresAt = new Date(Date.now() + 30 * 60 * 1000).toISOString();

  db.prepare('INSERT INTO password_resets (user_id, email, otp, token, expires_at) VALUES (?, ?, ?, ?, ?)').run(
    user.id, user.email, otp, token, expiresAt
  );

  const mailResult = await sendNotification({
    to: user.email,
    name: user.full_name,
    subject: 'MelaMitra — Password Reset OTP & Link',
    body: `Namaste ${user.full_name},\nYour 6-digit password reset OTP is: ${otp}\nThis code expires in 30 minutes.\nReset link token: ${token}`,
  });

  res.json({
    message: mailResult.channel === 'BREVO_HTTPS'
      ? 'OTP sent to your email address via Brevo.'
      : 'OTP generated and logged in our Notification Inbox (dev preview shown below).',
    email: user.email,
    demoOtp: mailResult.channel === 'BREVO_HTTPS' ? undefined : otp,
    expiresInMinutes: 30,
  });
});

app.post('/api/v1/auth/reset-password-otp', (req, res) => {
  const { email, otp, newPassword, confirmPassword } = req.body || {};
  const cleanEmail = String(email || '').trim().toLowerCase();
  const cleanOtp = String(otp || '').trim();

  if (!cleanEmail || !cleanOtp) {
    return res.status(400).json({ error: 'Email and 6-digit OTP are required.' });
  }
  if (!newPassword || newPassword.length < 6) {
    return res.status(400).json({ error: 'New password must be at least 6 characters.' });
  }
  if (newPassword !== confirmPassword) {
    return res.status(400).json({ error: 'New password and confirm password do not match.' });
  }

  const record = db.prepare(`
    SELECT * FROM password_resets
    WHERE email = ? AND used = 0
    ORDER BY id DESC LIMIT 1
  `).get(cleanEmail);

  if (!record || record.otp !== cleanOtp) {
    return res.status(400).json({ error: 'Invalid OTP code. Please double-check and try again.' });
  }
  if (new Date(record.expires_at).getTime() < Date.now()) {
    return res.status(400).json({ error: 'This OTP has expired. Please request a new one.' });
  }

  const hash = bcrypt.hashSync(newPassword, 10);
  db.prepare('UPDATE users SET password_hash = ? WHERE id = ?').run(hash, record.user_id);
  db.prepare('UPDATE password_resets SET used = 1 WHERE id = ?').run(record.id);

  res.json({ message: 'Password updated successfully! You can now sign in with your new password.' });
});

// ---------- Events ----------
app.get('/api/v1/events', (req, res) => {
  const q = String(req.query.q || '').trim().toLowerCase();
  const state = String(req.query.state || '').trim();
  const category = String(req.query.category || '').trim();
  const sort = String(req.query.sort || 'date_asc');
  const page = Math.max(1, Number(req.query.page || 1));
  const limit = Math.min(24, Math.max(1, Number(req.query.limit || 9)));

  const where = [];
  const params = [];

  if (q) {
    where.push('(LOWER(e.title) LIKE ? OR LOWER(e.city) LIKE ? OR LOWER(e.state) LIKE ? OR LOWER(e.category) LIKE ? OR LOWER(e.description) LIKE ?)');
    const like = `%${q}%`;
    params.push(like, like, like, like, like);
  }
  if (state && state !== 'ALL') {
    where.push('e.state = ?');
    params.push(state);
  }
  if (category && category !== 'ALL') {
    where.push('e.category = ?');
    params.push(category);
  }

  const whereSql = where.length ? `WHERE ${where.join(' AND ')}` : '';
  const orderMap = {
    date_asc: 'e.start_date ASC',
    date_desc: 'e.start_date DESC',
    price_asc: 'e.pass_price ASC',
    price_desc: 'e.pass_price DESC',
    stalls_desc: 'e.total_stalls DESC',
  };
  const orderSql = orderMap[sort] || 'e.featured DESC, e.start_date ASC';

  const total = db.prepare(`SELECT COUNT(*) AS c FROM events e ${whereSql}`).get(...params).c;
  const rows = db.prepare(`
    SELECT e.*,
      u.full_name AS organizer_name,
      u.organization_name AS organizer_org,
      (SELECT COUNT(*) FROM stall_registrations s WHERE s.event_id = e.id AND s.status != 'REJECTED') AS booked_stalls,
      (SELECT COUNT(*) FROM passes p WHERE p.event_id = e.id) AS passes_issued
    FROM events e
    JOIN users u ON u.id = e.organizer_id
    ${whereSql}
    ORDER BY ${orderSql}
    LIMIT ? OFFSET ?
  `).all(...params, limit, (page - 1) * limit);

  const states = db.prepare('SELECT DISTINCT state FROM events ORDER BY state ASC').all().map((r) => r.state);
  const categories = db.prepare('SELECT DISTINCT category FROM events ORDER BY category ASC').all().map((r) => r.category);

  res.json({
    events: rows,
    pagination: { page, limit, total, totalPages: Math.max(1, Math.ceil(total / limit)) },
    filters: { states, categories },
  });
});

app.get('/api/v1/events/:idOrSlug', (req, res) => {
  const key = req.params.idOrSlug;
  const isNum = /^\d+$/.test(key);
  const event = db.prepare(`
    SELECT e.*,
      u.full_name AS organizer_name,
      u.organization_name AS organizer_org,
      u.phone AS organizer_phone,
      u.email AS organizer_email,
      (SELECT COUNT(*) FROM stall_registrations s WHERE s.event_id = e.id AND s.status != 'REJECTED') AS booked_stalls,
      (SELECT COUNT(*) FROM passes p WHERE p.event_id = e.id) AS passes_issued
    FROM events e
    JOIN users u ON u.id = e.organizer_id
    WHERE ${isNum ? 'e.id = ?' : 'e.slug = ?'}
  `).get(isNum ? Number(key) : key);

  if (!event) return res.status(404).json({ error: 'Event not found' });

  const stalls = db.prepare(`
    SELECT s.id, s.stall_name, s.category, s.description, s.space_size, s.stall_number, s.status, u.full_name AS vendor_name, u.city AS vendor_city
    FROM stall_registrations s
    JOIN users u ON u.id = s.vendor_id
    WHERE s.event_id = ? AND s.status = 'APPROVED'
    ORDER BY s.stall_number ASC
  `).all(event.id);

  res.json({ event, stalls });
});

app.post('/api/v1/events', requireAuth, requireRole('ORGANIZER', 'ADMIN'), (req, res) => {
  const {
    title, tagline, category, description, city, state, venue,
    startDate, endDate, totalStalls, stallFee, passPrice, imageUrl, heritageTheme,
  } = req.body || {};

  if (!title?.trim() || !category?.trim() || !city?.trim() || !state?.trim() || !venue?.trim() || !startDate || !endDate) {
    return res.status(400).json({ error: 'Please fill in all required event details.' });
  }

  const allowedImages = [
    '/images/hero-courtyard.jpg',
    '/images/event-textiles.jpg',
    '/images/event-pottery.jpg',
    '/images/event-spices.jpg',
    '/images/event-bamboo.jpg',
    '/images/event-jewellery.jpg',
  ];
  const img = allowedImages.includes(imageUrl) ? imageUrl : allowedImages[Math.floor(Math.random() * allowedImages.length)];

  const info = db.prepare(`
    INSERT INTO events (slug, title, tagline, category, description, city, state, venue, start_date, end_date, total_stalls, stall_fee, pass_price, image_url, heritage_theme, status, featured, organizer_id)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'OPEN', 0, ?)
  `).run(
    slugify(title), title.trim(), tagline?.trim() || 'Celebrating India’s Finest Makers',
    category.trim(), description?.trim() || 'Join us for a vibrant Make in India craft & brand festival.',
    city.trim(), state.trim(), venue.trim(), startDate, endDate,
    Number(totalStalls || 40), Number(stallFee || 4500), Number(passPrice || 199),
    img, heritageTheme?.trim() || 'Swadeshi Heritage', req.user.id
  );

  const event = db.prepare('SELECT * FROM events WHERE id = ?').get(info.lastInsertRowid);
  res.status(201).json({ event });
});

// ---------- Stalls (Vendor & Organizer) ----------
app.post('/api/v1/stalls', requireAuth, requireRole('VENDOR', 'ADMIN'), async (req, res) => {
  const { eventId, stallName, category, description, spaceSize, needsPower } = req.body || {};
  const event = db.prepare(`
    SELECT e.*, u.email AS org_email, u.full_name AS org_name
    FROM events e JOIN users u ON u.id = e.organizer_id WHERE e.id = ?
  `).get(Number(eventId));
  if (!event) return res.status(404).json({ error: 'Event not found' });
  if (!stallName?.trim()) return res.status(400).json({ error: 'Stall / brand name is required.' });

  const exists = db.prepare('SELECT id FROM stall_registrations WHERE event_id = ? AND vendor_id = ?').get(event.id, req.user.id);
  if (exists) return res.status(409).json({ error: 'You have already registered a stall for this event.' });

  const info = db.prepare(`
    INSERT INTO stall_registrations (event_id, vendor_id, stall_name, category, description, space_size, needs_power, status, fee_paid)
    VALUES (?, ?, ?, ?, ?, ?, ?, 'PENDING', ?)
  `).run(
    event.id, req.user.id, stallName.trim(), category?.trim() || req.user.category_focus || 'Handicrafts',
    description?.trim() || '', spaceSize || '10x10 ft', needsPower ? 1 : 0, event.stall_fee
  );

  await sendNotification({
    to: req.user.email,
    name: req.user.full_name,
    subject: `Stall Application Received — ${event.title}`,
    body: `Namaste ${req.user.full_name}, your stall "${stallName}" for ${event.title} (${event.city}) is pending organizer approval.`,
  });
  await sendNotification({
    to: event.org_email,
    name: event.org_name,
    subject: `New Stall Request: ${stallName} — ${event.title}`,
    body: `${req.user.full_name} applied to host "${stallName}" (${spaceSize || '10x10 ft'}) at ${event.title}. Review it inside your Organizer Dashboard.`,
  });

  const stall = db.prepare('SELECT * FROM stall_registrations WHERE id = ?').get(info.lastInsertRowid);
  res.status(201).json({ stall });
});

app.get('/api/v1/stalls/mine', requireAuth, (req, res) => {
  if (req.user.role === 'VENDOR') {
    const stalls = db.prepare(`
      SELECT s.*, e.title AS event_title, e.city, e.state, e.venue, e.start_date, e.end_date, e.image_url
      FROM stall_registrations s
      JOIN events e ON e.id = s.event_id
      WHERE s.vendor_id = ?
      ORDER BY s.created_at DESC
    `).all(req.user.id);
    return res.json({ stalls });
  }
  const stalls = db.prepare(`
    SELECT s.*, e.title AS event_title, e.city, e.state, u.full_name AS vendor_name, u.email AS vendor_email, u.phone AS vendor_phone, u.gst_or_udyam
    FROM stall_registrations s
    JOIN events e ON e.id = s.event_id
    JOIN users u ON u.id = s.vendor_id
    WHERE e.organizer_id = ? OR ? = 'ADMIN'
    ORDER BY s.created_at DESC
  `).all(req.user.id, req.user.role);
  res.json({ stalls });
});

app.patch('/api/v1/stalls/:id', requireAuth, requireRole('ORGANIZER', 'ADMIN'), async (req, res) => {
  const { status, stallNumber } = req.body || {};
  if (!['APPROVED', 'REJECTED', 'PENDING'].includes(status)) {
    return res.status(400).json({ error: 'Invalid status value.' });
  }
  const row = db.prepare(`
    SELECT s.*, e.title AS event_title, e.organizer_id, u.email AS vendor_email, u.full_name AS vendor_name
    FROM stall_registrations s
    JOIN events e ON e.id = s.event_id
    JOIN users u ON u.id = s.vendor_id
    WHERE s.id = ?
  `).get(Number(req.params.id));
  if (!row) return res.status(404).json({ error: 'Stall registration not found' });
  if (req.user.role !== 'ADMIN' && row.organizer_id !== req.user.id) {
    return res.status(403).json({ error: 'Not authorized to manage this event stall.' });
  }

  const assignedNo = status === 'APPROVED' ? (stallNumber?.trim() || `H-${row.id + 10}`) : null;
  db.prepare('UPDATE stall_registrations SET status = ?, stall_number = ? WHERE id = ?').run(status, assignedNo, row.id);

  await sendNotification({
    to: row.vendor_email,
    name: row.vendor_name,
    subject: `Stall ${status}: ${row.stall_name} — ${row.event_title}`,
    body: status === 'APPROVED'
      ? `Congratulations ${row.vendor_name}! Your stall "${row.stall_name}" is APPROVED for ${row.event_title}. Assigned Stall Number: ${assignedNo}.`
      : `Update on your stall "${row.stall_name}" for ${row.event_title}: status is now ${status}.`,
  });

  const updated = db.prepare('SELECT * FROM stall_registrations WHERE id = ?').get(row.id);
  res.json({ stall: updated });
});

// ---------- Passes & QR Verification ----------
const PASS_TIERS = {
  GENERAL: { mult: 1.0, gate: 'Gate A — Main Heritage Arch', label: 'General Entry' },
  FAMILY: { mult: 3.0, gate: 'Gate B — Swadeshi Family Lane', label: 'Family Pass (4 Members)' },
  VIP_ARTISAN: { mult: 4.5, gate: 'Gate V — Royal Artisan Lounge', label: 'VIP Artisan Lounge' },
};

app.post('/api/v1/passes', requireAuth, async (req, res) => {
  const { eventId, passType, holderName, holderPhone } = req.body || {};
  const event = db.prepare(`
    SELECT e.*, u.email AS org_email, u.full_name AS org_name
    FROM events e JOIN users u ON u.id = e.organizer_id WHERE e.id = ?
  `).get(Number(eventId));
  if (!event) return res.status(404).json({ error: 'Event not found' });

  const tierKey = PASS_TIERS[passType] ? passType : 'GENERAL';
  const tier = PASS_TIERS[tierKey];
  const amount = Math.round(event.pass_price * tier.mult);
  const passCode = generatePassCode();

  const info = db.prepare(`
    INSERT INTO passes (pass_code, event_id, customer_id, holder_name, holder_email, holder_phone, pass_type, entry_gate, amount_paid)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(
    passCode, event.id, req.user.id,
    holderName?.trim() || req.user.full_name,
    req.user.email,
    holderPhone?.trim() || req.user.phone || '',
    tierKey, tier.gate, amount
  );

  const verifyUrl = `${process.env.APP_BASE_URL || 'http://localhost:5173'}/#verify/${passCode}`;
  const qrDataUrl = await QRCode.toDataURL(verifyUrl, {
    width: 320,
    margin: 1,
    color: { dark: '#171933', light: '#FBF6EC' },
  });

  await sendNotification({
    to: req.user.email,
    name: holderName || req.user.full_name,
    subject: `MelaMitra Digital ID Pass Confirmed (${passCode})`,
    body: `Namaste ${holderName || req.user.full_name}! Your ${tier.label} for ${event.title} is confirmed. Pass ID: ${passCode}. Entry Gate: ${tier.gate}.`,
  });
  await sendNotification({
    to: event.org_email,
    name: event.org_name,
    subject: `New Pass Issued (${passCode}) — ${event.title}`,
    body: `${holderName || req.user.full_name} booked a ${tier.label} (₹${amount}) for ${event.title}.`,
  });

  const pass = db.prepare(`
    SELECT p.*, e.title AS event_title, e.city, e.state, e.venue, e.start_date, e.end_date, e.heritage_theme, e.image_url
    FROM passes p JOIN events e ON e.id = p.event_id WHERE p.id = ?
  `).get(info.lastInsertRowid);

  res.status(201).json({ pass: { ...pass, qrDataUrl } });
});

app.get('/api/v1/passes/mine', requireAuth, async (req, res) => {
  const rows = db.prepare(`
    SELECT p.*, e.title AS event_title, e.city, e.state, e.venue, e.start_date, e.end_date, e.heritage_theme, e.image_url
    FROM passes p JOIN events e ON e.id = p.event_id
    WHERE p.customer_id = ?
    ORDER BY p.created_at DESC
  `).all(req.user.id);

  const passes = await Promise.all(
    rows.map(async (p) => {
      const verifyUrl = `${process.env.APP_BASE_URL || 'http://localhost:5173'}/#verify/${p.pass_code}`;
      const qrDataUrl = await QRCode.toDataURL(verifyUrl, {
        width: 280,
        margin: 1,
        color: { dark: '#171933', light: '#FBF6EC' },
      });
      return { ...p, qrDataUrl };
    })
  );
  res.json({ passes });
});

app.get('/api/v1/verify/:passCode', async (req, res) => {
  const code = String(req.params.passCode || '').trim().toUpperCase();
  const pass = db.prepare(`
    SELECT p.*, e.title AS event_title, e.city, e.state, e.venue, e.start_date, e.end_date, e.heritage_theme, e.image_url
    FROM passes p JOIN events e ON e.id = p.event_id
    WHERE UPPER(p.pass_code) = ?
  `).get(code);

  if (!pass) return res.status(404).json({ valid: false, error: 'Pass ID not found in UtsavHaat registry.' });

  const verifyUrl = `${process.env.APP_BASE_URL || 'http://localhost:5173'}/#verify/${pass.pass_code}`;
  const qrDataUrl = await QRCode.toDataURL(verifyUrl, {
    width: 260,
    margin: 1,
    color: { dark: '#171933', light: '#FBF6EC' },
  });
  res.json({ valid: true, pass: { ...pass, qrDataUrl } });
});

app.post('/api/v1/verify/:passCode/checkin', requireAuth, requireRole('ORGANIZER', 'ADMIN'), (req, res) => {
  const code = String(req.params.passCode || '').trim().toUpperCase();
  const pass = db.prepare('SELECT * FROM passes WHERE UPPER(pass_code) = ?').get(code);
  if (!pass) return res.status(404).json({ error: 'Pass not found.' });
  db.prepare(`UPDATE passes SET checked_in = 1, checked_in_at = datetime('now') WHERE id = ?`).run(pass.id);
  const updated = db.prepare('SELECT * FROM passes WHERE id = ?').get(pass.id);
  res.json({ pass: updated });
});

// ---------- Organizer Dashboard Data ----------
app.get('/api/v1/organizer/overview', requireAuth, requireRole('ORGANIZER', 'ADMIN'), (req, res) => {
  const isAdmin = req.user.role === 'ADMIN';
  const events = db.prepare(`
    SELECT e.*,
      (SELECT COUNT(*) FROM stall_registrations s WHERE s.event_id = e.id AND s.status = 'APPROVED') AS approved_stalls,
      (SELECT COUNT(*) FROM stall_registrations s WHERE s.event_id = e.id AND s.status = 'PENDING') AS pending_stalls,
      (SELECT COUNT(*) FROM passes p WHERE p.event_id = e.id) AS passes_issued,
      (SELECT COALESCE(SUM(p.amount_paid), 0) FROM passes p WHERE p.event_id = e.id) AS pass_revenue
    FROM events e
    WHERE ${isAdmin ? '1=1' : 'e.organizer_id = ?'}
    ORDER BY e.created_at DESC
  `).all(...(isAdmin ? [] : [req.user.id]));

  const stalls = db.prepare(`
    SELECT s.*, e.title AS event_title, u.full_name AS vendor_name, u.email AS vendor_email, u.phone AS vendor_phone, u.gst_or_udyam
    FROM stall_registrations s
    JOIN events e ON e.id = s.event_id
    JOIN users u ON u.id = s.vendor_id
    WHERE ${isAdmin ? '1=1' : 'e.organizer_id = ?'}
    ORDER BY s.created_at DESC
  `).all(...(isAdmin ? [] : [req.user.id]));

  const passes = db.prepare(`
    SELECT p.*, e.title AS event_title
    FROM passes p
    JOIN events e ON e.id = p.event_id
    WHERE ${isAdmin ? '1=1' : 'e.organizer_id = ?'}
    ORDER BY p.created_at DESC LIMIT 50
  `).all(...(isAdmin ? [] : [req.user.id]));

  res.json({ events, stalls, passes });
});

// ---------- Admin Console ----------
app.get('/api/v1/admin/overview', requireAuth, requireRole('ADMIN'), (_req, res) => {
  const users = db.prepare('SELECT id, full_name, email, role, phone, city, state, organization_name, business_name, gst_or_udyam, created_at FROM users ORDER BY id DESC').all();
  const events = db.prepare('SELECT e.*, u.full_name AS organizer_name FROM events e JOIN users u ON u.id = e.organizer_id ORDER BY e.id DESC').all();
  const stalls = db.prepare('SELECT s.*, e.title AS event_title, u.full_name AS vendor_name FROM stall_registrations s JOIN events e ON e.id = s.event_id JOIN users u ON u.id = s.vendor_id ORDER BY s.id DESC').all();
  const passes = db.prepare('SELECT p.*, e.title AS event_title FROM passes p JOIN events e ON e.id = p.event_id ORDER BY p.id DESC').all();
  const notifications = db.prepare('SELECT * FROM notifications ORDER BY id DESC LIMIT 40').all();
  const settingsRows = db.prepare('SELECT key, value FROM site_settings').all();
  const settings = Object.fromEntries(settingsRows.map((r) => [r.key, r.value]));
  res.json({ users, events, stalls, passes, notifications, settings });
});

app.put('/api/v1/admin/settings', requireAuth, requireRole('ADMIN'), (req, res) => {
  const updates = req.body || {};
  const stmt = db.prepare(`INSERT OR REPLACE INTO site_settings (key, value, updated_at) VALUES (?, ?, datetime('now'))`);
  for (const [k, v] of Object.entries(updates)) {
    if (typeof v === 'string') stmt.run(k, v.trim());
  }
  const rows = db.prepare('SELECT key, value FROM site_settings').all();
  res.json({ settings: Object.fromEntries(rows.map((r) => [r.key, r.value])) });
});

// ---------- Notifications Inbox (authenticated or admin) ----------
app.get('/api/v1/notifications/mine', requireAuth, (req, res) => {
  const rows = req.user.role === 'ADMIN'
    ? db.prepare('SELECT * FROM notifications ORDER BY id DESC LIMIT 30').all()
    : db.prepare('SELECT * FROM notifications WHERE recipient_email = ? ORDER BY id DESC LIMIT 20').all(req.user.email);
  res.json({ notifications: rows });
});

// ---------- CSV Exports ----------
app.get('/api/v1/export/:type', requireAuth, requireRole('ORGANIZER', 'ADMIN'), (req, res) => {
  const type = req.params.type;
  let rows = [];
  if (type === 'events') {
    rows = db.prepare('SELECT id, title, category, city, state, venue, start_date, end_date, total_stalls, stall_fee, pass_price, status FROM events').all();
  } else if (type === 'stalls') {
    rows = db.prepare('SELECT s.id, s.stall_name, s.category, s.space_size, s.stall_number, s.status, s.fee_paid, e.title AS event_title, u.full_name AS vendor_name, u.email AS vendor_email FROM stall_registrations s JOIN events e ON e.id = s.event_id JOIN users u ON u.id = s.vendor_id').all();
  } else if (type === 'passes') {
    rows = db.prepare('SELECT p.pass_code, p.holder_name, p.holder_email, p.pass_type, p.entry_gate, p.amount_paid, p.checked_in, e.title AS event_title, p.created_at FROM passes p JOIN events e ON e.id = p.event_id').all();
  } else if (type === 'users' && req.user.role === 'ADMIN') {
    rows = db.prepare('SELECT id, full_name, email, role, phone, city, state, organization_name, business_name, gst_or_udyam, created_at FROM users').all();
  } else {
    return res.status(400).json({ error: 'Unknown export type or insufficient permissions.' });
  }
  const csv = toCsv(rows);
  res.setHeader('Content-Type', 'text/csv; charset=utf-8');
  res.setHeader('Content-Disposition', `attachment; filename="melamitra-${type}.csv"`);
  res.send(csv);
});

// ---------- Serve built frontend in production ----------
const distDir = path.resolve(process.cwd(), 'dist');
if (fs.existsSync(distDir)) {
  app.use(express.static(distDir));
  app.get('/{*splat}', (_req, res) => {
    res.sendFile(path.join(distDir, 'index.html'));
  });
}

app.listen(PORT, () => {
  console.log(`🪔 MelaMitra API server running at http://localhost:${PORT} (Email: ${isBrevoConfigured() ? 'Brevo HTTPS API' : 'In-App Log'})`);
});
