import 'dotenv/config';
import { pathToFileURL } from 'node:url';
import { accepting, applyChange, archiveEvent, checkDates, checkTransition, liveSql, openBoothSql, today, transaction } from './events.js';
import express from 'express';
import cors from 'cors';
import crypto from 'node:crypto';
import path from 'node:path';
import fs from 'node:fs';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import QRCode from 'qrcode';
import {
  ALL_ADMIN_PERMISSIONS,
  DEFAULT_SITE_SETTINGS,
  db,
  getSetting,
  initDatabase,
  logAudit,
} from './db.js';
import { isBrevoConfigured, sendNotification, flushNotifications } from './notify.js';

import { initInventory, importInventory, syncBooths, booths, changeBooth, decide, validateLayout } from './inventory.js';
import { initAdmission, gateRoutes, inspect, admit } from './admission.js';
import { initCommunity, communityRoutes, sendReminders } from './community.js';
import { initOperations, operationsRoutes, releaseScheduled, releaseState } from './operations.js';
initDatabase();
initInventory();
initAdmission();
initCommunity();
initOperations();
transaction(() => {
  for (const e of db.prepare('SELECT * FROM events WHERE NOT EXISTS (SELECT 1 FROM booths WHERE event_id=events.id)').all()) {
    try {
      importInventory(e, parseLayout(e.layout_json, e.total_stalls));
    } catch (err) {
      if (err.status!==409) throw err;
      db.prepare('UPDATE events SET inventory_review=1 WHERE id=?').run(e.id);
    }
  }
});

export const app = express();
const PORT = Number(process.env.PORT || 3001);
const JWT_SECRET = process.env.JWT_SECRET || 'melamitra-dev-secret-2026';

app.use(cors({ origin: true, credentials: true }));
app.use(express.json({ limit: '10mb' }));

// ---------- Helpers ----------
function signToken(user) {
  return jwt.sign(
    { id: user.id, email: user.email, role: user.role, fullName: user.full_name },
    JWT_SECRET,
    { expiresIn: '7d' }
  );
}

function getUserPermissions(user) {
  if (!user || user.role !== 'ADMIN') return [];
  if (user.admin_access_level === 'SUPER_ADMIN') return ALL_ADMIN_PERMISSIONS.map((p) => p.key);
  return db.prepare('SELECT permission FROM admin_permissions WHERE user_id = ?').all(user.id).map((r) => r.permission);
}

function publicUser(u) {
  if (!u) return null;
  const { password_hash, ...rest } = u;
  return { ...rest, permissions: getUserPermissions(u) };
}

function optionalAuth(req, _res, next) {
  const auth = req.headers.authorization || '';
  const token = auth.startsWith('Bearer ') ? auth.slice(7) : null;
  if (!token) return next();
  try {
    const payload = jwt.verify(token, JWT_SECRET);
    const user = db.prepare('SELECT * FROM users WHERE id = ?').get(payload.id);
    if (user && user.active !== 0) req.user = user;
  } catch { /* ignore invalid optional token */ }
  next();
}

function requireAuth(req, res, next) {
  const auth = req.headers.authorization || '';
  const token = auth.startsWith('Bearer ') ? auth.slice(7) : null;
  if (!token) return res.status(401).json({ error: 'Authentication required' });
  try {
    const payload = jwt.verify(token, JWT_SECRET);
    const user = db.prepare('SELECT * FROM users WHERE id = ?').get(payload.id);
    if (!user) return res.status(401).json({ error: 'User not found' });
    if (user.active === 0) return res.status(403).json({ error: 'Your account has been disabled by an administrator.' });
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
      return res.status(403).json({ error: `Access denied. Requires role: ${roles.join(' or ')}.` });
    }
    next();
  };
}

function requireAdminPerm(permission) {
  return (req, res, next) => {
    if (!req.user || req.user.role !== 'ADMIN') {
      return res.status(403).json({ error: 'Admin Console access required.' });
    }
    const perms = getUserPermissions(req.user);
    if (!perms.includes(permission)) {
      return res.status(403).json({ error: `Missing admin permission: ${permission}` });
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
  return `MM-PASS-${today().slice(0,4)}-${suffix}`;
}

function parseLayout(raw, totalStalls = 40) {
  let parsed;
  try { parsed=JSON.parse(raw || '{}'); } catch { parsed={}; }
  if (totalStalls === 1 && parsed?.floors?.length !== 1) {
    return { cols: 1, entryGate: 'Main gate', stageLabel: 'Stage', floors: [{ id: 'F-1', name: 'Ground floor', color: '#0D7A5F', stalls: 1 }], notes: '' };
  }
  try {
    // Normalize older zone-based layouts.
    if (parsed && Array.isArray(parsed.floors) && parsed.floors.length > 0) return parsed;
    if (parsed && Array.isArray(parsed.zones) && parsed.zones.length > 0) {
      return {
        ...parsed,
        floors: parsed.zones.map((z, i) => ({
          id: z.id || `F-${i + 1}`,
          name: z.name || `Floor ${i + 1}`,
          color: z.color || '#E85D04',
          stalls: Math.max(1, Number(z.slots || z.stalls || 1)),
        })),
      };
    }
  } catch { /* fallback */ }
  const f1 = Math.max(1, Math.ceil(totalStalls * 0.55));
  const f2 = Math.max(1, totalStalls - f1);
  return {
    cols: Math.max(4, Math.min(8, Math.ceil(Math.sqrt(totalStalls / 2)))),
    entryGate: 'Main Heritage Arch (Gate A)',
    stageLabel: 'Main Cultural Stage',
    floors: [
      { id: 'F-1', name: 'Ground Floor — Royal Crafts', color: '#E85D04', stalls: f1 },
      { id: 'F-2', name: 'First Floor — Handloom & Eco', color: '#0D7A5F', stalls: f2 },
    ],
    notes: '',
  };
}

function canVendorSeeCustomerCount() {
  return getSetting('allow_vendor_see_customer_count', 'true') === 'true';
}

// Lightweight in-memory rate limiter for auth endpoints (per IP)
const authRateMap = new Map();
function rateLimitAuth(maxRequests = 20, windowMs = 60_000) {
  return (req, res, next) => {
    const key = `${req.ip}:${req.path}`;
    const now = Date.now();
    const entry = authRateMap.get(key) || { count: 0, resetAt: now + windowMs };
    if (now > entry.resetAt) {
      entry.count = 0;
      entry.resetAt = now + windowMs;
    }
    entry.count += 1;
    authRateMap.set(key, entry);
    if (entry.count > maxRequests) {
      return res.status(429).json({ error: 'Too many attempts. Please wait a minute and try again.' });
    }
    next();
  };
}

function toCsv(rows) {
  if (!rows.length) return '';
  const headers = Object.keys(rows[0]);
  const esc = (v) => {
    let s = String(v ?? '');
    // Neutralize CSV formula injection (Excel / Sheets)
    if (/^[=+\-@\t\r]/.test(s)) s = `'${s}`;
    return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  return [headers.join(','), ...rows.map((r) => headers.map((h) => esc(r[h])).join(','))].join('\n');
}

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
    totalStalls: db.prepare(`SELECT COUNT(*) AS c FROM stall_registrations s JOIN events e ON e.id=s.event_id WHERE s.status='APPROVED' AND ${liveSql}`).get().c,
    totalPasses: db.prepare(`SELECT COUNT(*) AS c FROM passes p JOIN events e ON e.id=p.event_id WHERE p.status='ACTIVE' AND ${liveSql}`).get().c,
    totalStates: db.prepare(`SELECT COUNT(DISTINCT state) AS c FROM events e WHERE ${liveSql}`).get().c,
  });
});

// ---------- PUBLIC Auth (Organizer / Vendor / Customer ONLY — NO Admin login here!) ----------
app.post('/api/v1/auth/signup', async (req, res) => {
  const {
    fullName, email, password, role, phone, city, state,
    organizationName, businessName, gstOrUdyam, categoryFocus, website, bio, makeInIndiaPledge,
  } = req.body || {};

  if (!fullName?.trim() || !email?.trim() || !password || password.length < 6) {
    return res.status(400).json({ error: 'Full name, valid email, and password (min 6 chars) are required.' });
  }
  const phoneDigits = String(phone || '').replace(/^\+91\s*/, '').replace(/\D/g, '');
  if (phone && phoneDigits.length !== 10) {
    return res.status(400).json({ error: 'Mobile number must be exactly 10 digits (excluding +91).' });
  }
  const allowedRoles = ['ORGANIZER', 'VENDOR', 'CUSTOMER'];
  const normalizedRole = allowedRoles.includes(String(role).toUpperCase()) ? String(role).toUpperCase() : null;
  if (!normalizedRole) {
    return res.status(400).json({ error: 'Please select Organizer, Vendor, or Customer.' });
  }

  const cleanEmail = email.trim().toLowerCase();
  // Allow the SAME email to sign up separately as Organizer, Vendor, AND Customer!
  if (db.prepare('SELECT id FROM users WHERE email = ? AND role = ?').get(cleanEmail, normalizedRole)) {
    return res.status(409).json({ error: `A ${normalizedRole} account with this email already exists.` });
  }

  const info = db.prepare(`
    INSERT INTO users (full_name, email, password_hash, role, phone, city, state, organization_name, business_name, gst_or_udyam, category_focus, website, bio, make_in_india_pledge, active, admin_access_level)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, 'NONE')
  `).run(
    fullName.trim(), cleanEmail, bcrypt.hashSync(password, 10), normalizedRole,
    phone?.trim() || '', city?.trim() || '', state?.trim() || '',
    organizationName?.trim() || null, businessName?.trim() || null,
    gstOrUdyam?.trim() || null, categoryFocus?.trim() || null,
    website?.trim() || null, bio?.trim() || null,
    makeInIndiaPledge ? 1 : 0
  );

  const user = db.prepare('SELECT * FROM users WHERE id = ?').get(info.lastInsertRowid);
  await sendNotification({
    to: user.email,
    name: user.full_name,
    subject: `Welcome to MelaMitra — ${normalizedRole} Account Ready`,
    body: `Namaste ${user.full_name}!\nYour ${normalizedRole} account is now active on MelaMitra.`,
  });

  res.status(201).json({ token: signToken(user), user: publicUser(user) });
});

app.post('/api/v1/auth/login', rateLimitAuth(20, 60_000), (req, res) => {
  const { email, password, expectedRole } = req.body || {};
  if (!email || !password) return res.status(400).json({ error: 'Email and password are required.' });

  const cleanEmail = email.trim().toLowerCase();
  const roleKey = expectedRole && ['ORGANIZER', 'VENDOR', 'CUSTOMER'].includes(String(expectedRole).toUpperCase())
    ? String(expectedRole).toUpperCase()
    : null;

  const user = roleKey
    ? db.prepare('SELECT * FROM users WHERE email = ? AND role = ?').get(cleanEmail, roleKey)
    : db.prepare('SELECT * FROM users WHERE email = ?').get(cleanEmail);

  if (!user || !bcrypt.compareSync(password, user.password_hash)) {
    return res.status(401).json({
      error: roleKey
        ? `Invalid email or password for the ${roleKey} portal.`
        : 'Invalid email or password.',
    });
  }
  if (user.active === 0) {
    return res.status(403).json({ error: 'Your account has been disabled by an administrator.' });
  }
  // Strictly separate Admin login — Admin CANNOT sign in from the public modal!
  if (user.role === 'ADMIN') {
    return res.status(403).json({
      error: 'Administrators must sign in through the dedicated Admin Console portal.',
    });
  }
  res.json({ token: signToken(user), user: publicUser(user) });
});

// Dedicated Admin Console Login (ONLY endpoint that allows ADMIN login)
app.post('/api/v1/admin/login', rateLimitAuth(10, 60_000), (req, res) => {
  const { email, password } = req.body || {};
  if (!email || !password) return res.status(400).json({ error: 'Admin email and password are required.' });
  const user = db.prepare("SELECT * FROM users WHERE email = ? AND role = 'ADMIN'").get(email.trim().toLowerCase());
  if (!user || !bcrypt.compareSync(password, user.password_hash)) {
    return res.status(401).json({ error: 'Invalid administrator credentials.' });
  }
  if (user.active === 0) {
    return res.status(403).json({ error: 'This administrator account is disabled.' });
  }
  logAudit(user, 'ADMIN_LOGIN', 'USER', user.id, 'Signed in via dedicated Admin Console.');
  res.json({ token: signToken(user), user: publicUser(user) });
});

app.get('/api/v1/auth/me', requireAuth, (req, res) => {
  res.json({ user: publicUser(req.user) });
});

app.post('/api/v1/auth/forgot-password', rateLimitAuth(8, 60_000), async (req, res) => {
  const cleanEmail = String(req.body?.email || '').trim().toLowerCase();
  const roleKey = ['ORGANIZER', 'VENDOR', 'CUSTOMER'].includes(String(req.body?.role || '').toUpperCase())
    ? String(req.body.role).toUpperCase()
    : null;
  if (!cleanEmail) return res.status(400).json({ error: 'Please enter your registered email address.' });
  const user = roleKey
    ? db.prepare('SELECT * FROM users WHERE email = ? AND role = ?').get(cleanEmail, roleKey)
    : db.prepare("SELECT * FROM users WHERE email = ? AND role != 'ADMIN'").get(cleanEmail);
  if (!user) return res.status(404).json({ error: roleKey ? `No ${roleKey} account found with that email.` : 'No account found with that email address.' });

  const otp = String(crypto.randomInt(100000, 999999));
  const token = crypto.randomBytes(24).toString('hex');
  const expiresAt = new Date(Date.now() + 30 * 60 * 1000).toISOString();
  db.prepare('INSERT INTO password_resets (user_id, email, role, otp, token, expires_at) VALUES (?, ?, ?, ?, ?, ?)').run(
    user.id, user.email, user.role, otp, token, expiresAt
  );

  const mailResult = await sendNotification({
    to: user.email,
    name: user.full_name,
    subject: `MelaMitra — Password Reset OTP (${user.role})`,
    body: `Namaste ${user.full_name},\nYour 6-digit password reset OTP for your ${user.role} account is: ${otp}\nThis code expires in 30 minutes.`,
  }, { immediate:true });

  res.json({
    message: mailResult.channel === 'BREVO_HTTPS'
      ? 'OTP sent to your email via Brevo.'
      : 'OTP generated (dev preview shown below until BREVO_API_KEY is set).',
    email: user.email,
    role: user.role,
    demoOtp: mailResult.channel === 'BREVO_HTTPS' ? undefined : otp,
  });
});

app.post('/api/v1/auth/reset-password-otp', rateLimitAuth(12, 60_000), (req, res) => {
  const { email, role, otp, newPassword, confirmPassword } = req.body || {};
  const cleanEmail = String(email || '').trim().toLowerCase();
  const roleKey = ['ORGANIZER', 'VENDOR', 'CUSTOMER'].includes(String(role || '').toUpperCase())
    ? String(role).toUpperCase()
    : null;
  const cleanOtp = String(otp || '').trim();
  if (!cleanEmail || !cleanOtp) return res.status(400).json({ error: 'Email and 6-digit OTP are required.' });
  if (!newPassword || newPassword.length < 6) return res.status(400).json({ error: 'New password must be at least 6 characters.' });
  if (newPassword !== confirmPassword) return res.status(400).json({ error: 'New password and confirm password do not match.' });

  const record = roleKey
    ? db.prepare('SELECT * FROM password_resets WHERE email = ? AND role = ? AND used = 0 ORDER BY id DESC LIMIT 1').get(cleanEmail, roleKey)
    : db.prepare('SELECT * FROM password_resets WHERE email = ? AND used = 0 ORDER BY id DESC LIMIT 1').get(cleanEmail);
  if (!record || record.otp !== cleanOtp) return res.status(400).json({ error: 'Invalid OTP code. Please try again.' });
  if (new Date(record.expires_at).getTime() < Date.now()) return res.status(400).json({ error: 'This OTP has expired.' });

  db.prepare('UPDATE users SET password_hash = ? WHERE id = ?').run(bcrypt.hashSync(newPassword, 10), record.user_id);
  db.prepare('UPDATE password_resets SET used = 1 WHERE id = ?').run(record.id);
  res.json({ message: 'Password updated successfully! You can now sign in.' });
});

// ---------- Events (Public read, strict visibility for vendor customer counts!) ----------
app.get('/api/v1/events', optionalAuth, (req, res) => {
  const q = String(req.query.q || '').trim().toLowerCase();
  const state = String(req.query.state || '').trim();
  const category = String(req.query.category || '').trim();
  const sort = String(req.query.sort || 'date_asc');
  const page = Math.max(1, Number(req.query.page || 1));
  const limit = Math.min(24, Math.max(1, Number(req.query.limit || 9)));

  const where = [liveSql];
  const params = [];
  if (q) {
    where.push(`(LOWER(e.title || ' ' || e.city || ' ' || e.state || ' ' || e.category || ' ' || e.description) LIKE ?
      OR EXISTS (SELECT 1 FROM stall_registrations s JOIN users m ON m.id=s.vendor_id
        WHERE s.event_id=e.id AND s.status='APPROVED'
        AND LOWER(s.stall_name || ' ' || s.category || ' ' || s.description || ' ' || coalesce(m.business_name,'') || ' ' || coalesce((SELECT products FROM maker_products WHERE vendor_id=m.id),'')) LIKE ?))`);
    params.push('%'+q+'%', '%'+q+'%');
  }
  if (req.query.from) {where.push('e.end_date >= ?');params.push(req.query.from);}
  if (req.query.to) {where.push('e.start_date <= ?');params.push(req.query.to);}
  if (req.query.available==='1') where.push(openBoothSql);
  if (req.query.lat && req.query.lng) {
    const lat=Number(req.query.lat), lng=Number(req.query.lng);
    if (!Number.isFinite(lat) || !Number.isFinite(lng)) return res.status(400).json({error:'Invalid location.'});
    where.push('((e.latitude-?)*(e.latitude-?)+(e.longitude-?)*(e.longitude-?)*?) <= ?');
    params.push(lat,lat,lng,lng,Math.cos(lat*Math.PI/180)**2,(50/111)**2);
  }
  if (state && state !== 'ALL') { where.push('e.state = ?'); params.push(state); }
  if (category && category !== 'ALL') { where.push('e.category = ?'); params.push(category); }

  if (req.query.featured === '1') where.push("e.featured=1");
  const whereSql = where.length ? `WHERE ${where.join(' AND ')}` : '';
  const orderSql = ({
    date_asc: 'e.start_date ASC',
    date_desc: 'e.start_date DESC',
    price_asc: 'e.pass_price ASC',
    price_desc: 'e.pass_price DESC',
    stalls_desc: 'e.total_stalls DESC',
  })[sort] || 'e.featured DESC, e.start_date ASC';

  const total = db.prepare(`SELECT COUNT(*) AS c FROM events e ${whereSql}`).get(...params).c;
  const rawRows = db.prepare(`
    SELECT e.*, u.full_name AS organizer_name, u.organization_name AS organizer_org,
      (SELECT COUNT(*) FROM stall_registrations s WHERE s.event_id = e.id AND s.status = 'APPROVED') AS booked_stalls,
      (SELECT COUNT(*) FROM passes p WHERE p.event_id = e.id AND p.status = 'ACTIVE') AS passes_issued
    FROM events e JOIN users u ON u.id = e.organizer_id
    ${whereSql} ORDER BY ${orderSql} LIMIT ? OFFSET ?
  `).all(...params, limit, (page - 1) * limit);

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
      states: db.prepare(`SELECT DISTINCT state FROM events e WHERE ${liveSql} ORDER BY state ASC`).all().map((r) => r.state),
      categories: db.prepare(`SELECT DISTINCT category FROM events e WHERE ${liveSql} ORDER BY category ASC`).all().map((r) => r.category),
    },
  });
});

app.get('/api/v1/events/:idOrSlug', optionalAuth, (req, res) => {
  const key = req.params.idOrSlug;
  const isNum = /^\d+$/.test(key);
  const ev = db.prepare(`
    SELECT e.*, u.full_name AS organizer_name, u.organization_name AS organizer_org, u.review_state AS organizer_review, u.phone AS organizer_phone, u.email AS organizer_email,
      (SELECT COUNT(*) FROM stall_registrations s WHERE s.event_id = e.id AND s.status = 'APPROVED') AS booked_stalls,
      (SELECT COUNT(*) FROM passes p WHERE p.event_id = e.id AND p.status = 'ACTIVE') AS passes_issued
    FROM events e JOIN users u ON u.id = e.organizer_id
    WHERE ${isNum ? 'e.id = ?' : 'e.slug = ?'}
  `).get(isNum ? Number(key) : key);

  if (!ev || ev.visibility !== 'PUBLIC') return res.status(404).json({ error: 'Event not found' });

  const allowVendorCount = canVendorSeeCustomerCount();
  const isVendor = req.user?.role === 'VENDOR';

  const stalls = db.prepare(`
    SELECT s.id, s.vendor_id, s.stall_name, s.category, s.description, s.space_size, s.stall_number, s.status, u.full_name AS vendor_name, u.city AS vendor_city
    FROM stall_registrations s JOIN users u ON u.id = s.vendor_id
    WHERE s.event_id = ? AND s.status = 'APPROVED'
    ORDER BY s.stall_number ASC
  `).all(ev.id);

  res.json({
    event: {
      ...ev,
      application: isVendor ? db.prepare(`SELECT status, stage, stall_number, rejection_reason
        FROM stall_registrations WHERE event_id=? AND vendor_id=?`).get(ev.id,req.user.id) : undefined,
      saved: !!req.user && !!db.prepare('SELECT 1 FROM saved_events WHERE event_id=? AND customer_id=?').get(ev.id,req.user.id),
      layout: parseLayout(ev.layout_json, ev.total_stalls), booths: booths(ev.id), accepting: accepting(ev),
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
    title, tagline, category, description, city, state, venue,
    startDate, endDate, totalStalls, stallFee, passPrice, imageUrl, heritageTheme, layout,
  } = req.body || {};

  if (!title?.trim() || !category?.trim() || !city?.trim() || !state?.trim() || !venue?.trim() || !startDate || !endDate) {
    return res.status(400).json({ error: 'Please fill in all required event details.' });
  }
  if (!checkDates(startDate, endDate)) {
    return res.status(400).json({ error: 'End date cannot be earlier than start date.' });
  }
  if (!req.body.draft && endDate < today()) return res.status(400).json({ error: 'Choose current or future dates.' });
  if (!layout && (!Number.isSafeInteger(Number(totalStalls??40)) || Number(totalStalls??40)<1)) return res.status(400).json({error:'Choose a positive whole number of stalls.'});
  const incoming = layout?.floors ? layout : parseLayout(JSON.stringify(layout), Number(totalStalls ?? 40));
  const floors = validateLayout(incoming).floors;
  const slots = floors.reduce((n,f) => n + f.stalls,0);
  const layoutJson = JSON.stringify(incoming);
  const created = transaction(() => {

  const info = db.prepare(`
    INSERT INTO events (slug, title, tagline, category, description, city, state, venue, start_date, end_date, total_stalls, stall_fee, pass_price, image_url, heritage_theme, layout_json, status, featured, organizer_id, visibility)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'OPEN', 0, ?, ?)
  `).run(
    slugify(title), title.trim(), tagline?.trim() || 'Celebrating India’s Finest Makers',
    category.trim(), description?.trim() || '', city.trim(), state.trim(), venue.trim(),
    startDate, endDate, slots, Number(stallFee || 4500), Number(passPrice || 199),
    imageUrl || '/images/event-textiles.jpg', heritageTheme?.trim() || 'Swadeshi Heritage',
    layoutJson, req.user.id, req.body.draft ? 'DRAFT' : releaseState()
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
    title, tagline, venue, city, state, startDate, endDate,
    totalStalls, stallFee, passPrice, status, description, layout, imageUrl,
  } = req.body || {};

  if (layout && (!Array.isArray(layout.floors) || !layout.floors.length)) return res.status(400).json({error:'Provide at least one floor.'});
  if (req.body.deadline && req.body.deadline>(endDate || ev.end_date)) return res.status(400).json({error:'The application deadline must be within or before the event.'});
  if (req.body.setup_time && req.body.teardown_time && req.body.setup_time>=req.body.teardown_time) return res.status(400).json({error:'Dismantling must follow setup.'});
  const nextLayout = layout && Array.isArray(layout.floors) && layout.floors.length >= 1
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
    : (totalStalls !== undefined ? Math.max(1, Number(totalStalls)) : ev.total_stalls);
  const nextLayoutJson = nextLayout ? JSON.stringify(nextLayout) : ev.layout_json;
  const nextStatus = ['OPEN', 'UPCOMING', 'COMPLETED', 'CANCELLED'].includes(status) ? status : ev.status;

  const schedule=req.body.publishAt || null;
  if (schedule && (!Number.isFinite(Date.parse(schedule)) || new Date(schedule).toISOString() !== schedule ||
    new Date(Date.parse(schedule)+330*60000).toISOString().slice(0,10) > (endDate || ev.end_date))) {
    return res.status(400).json({error:'Choose a publication time before the festival ends.'});
  }
  if (['REVIEW','SCHEDULED'].includes(ev.visibility) && !req.body.withdraw) return res.status(409).json({error:'Withdraw to drafts before editing.'});
  const visibility = req.body.withdraw && ['REVIEW','SCHEDULED'].includes(ev.visibility) ? 'DRAFT' :
    req.body.publish && ev.visibility==='DRAFT' ? releaseState(schedule) : ev.visibility;
  const problem = checkTransition(ev, nextStatus, visibility, startDate || ev.start_date, endDate || ev.end_date);
  if (problem) return res.status(409).json({ error: problem });
  const updated = transaction(() => {
    if (nextLayout) {
      if (ev.inventory_review) {
        const assigned = db.prepare("SELECT stall_number FROM stall_registrations WHERE event_id=? AND status='APPROVED'").all(ev.id);
        if (assigned.length>computedSlots || new Set(assigned.map(s=>s.stall_number)).size!==assigned.length || assigned.some(s=>!s.stall_number)) {
          throw Object.assign(new Error('Remove conflicting assignments or increase capacity first.'),{status:409});
        }
        db.prepare('UPDATE events SET inventory_review=0 WHERE id=?').run(ev.id);
      }
      syncBooths(ev.id,nextLayout);
    }

    else if (computedSlots !== ev.total_stalls) throw Object.assign(new Error('Resize the floors to change capacity.'), { status: 409 });
    if (req.body.categoryCap > 0 && db.prepare("SELECT 1 FROM stall_registrations WHERE event_id=? AND status='APPROVED' GROUP BY category HAVING COUNT(*)>?").get(ev.id,req.body.categoryCap)) throw Object.assign(new Error('An approved category already exceeds this limit.'), {status:409});
    if (req.body.categoryCap !== undefined) db.prepare('UPDATE events SET category_cap=? WHERE id=?').run(Math.max(0, Math.trunc(Number(req.body.categoryCap))),ev.id);
  db.prepare(`
    UPDATE events SET title=?, tagline=?, venue=?, city=?, state=?, start_date=?, end_date=?,
      total_stalls=?, stall_fee=?, pass_price=?, status=?, description=?, layout_json=?, image_url=?, visibility=?, category=?
    WHERE id=?
  `).run(
    title?.trim() || ev.title, tagline?.trim() ?? ev.tagline, venue?.trim() || ev.venue,
    city?.trim() || ev.city, state?.trim() || ev.state, startDate || ev.start_date, endDate || ev.end_date,
    computedSlots, stallFee !== undefined ? Number(stallFee) : ev.stall_fee,
    passPrice !== undefined ? Number(passPrice) : ev.pass_price, nextStatus,
    description?.trim() ?? ev.description, nextLayoutJson,
    imageUrl?.trim() || ev.image_url, visibility, req.body.category?.trim() || ev.category, ev.id
  );

    db.prepare('UPDATE events SET publish_at=?,setup_time=?,teardown_time=?,deadline=? WHERE id=?')
      .run(schedule,req.body.setup_time??ev.setup_time,req.body.teardown_time??ev.teardown_time,req.body.deadline??ev.deadline,ev.id);
    if (nextLayout?.entryGate?.trim()) db.prepare("UPDATE passes SET entry_gate=? WHERE event_id=? AND status='ACTIVE'").run(nextLayout.entryGate,ev.id);
    if ('latitude' in req.body && 'longitude' in req.body) {
      const {latitude,longitude}=req.body;
      if (latitude===null && longitude===null || Number.isFinite(latitude) && Math.abs(latitude)<=90 && Number.isFinite(longitude) && Math.abs(longitude)<=180) {
        db.prepare('UPDATE events SET latitude=?,longitude=? WHERE id=?').run(latitude,longitude,ev.id);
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
  const info = db.prepare(`
    INSERT INTO events (slug, title, tagline, category, description, city, state, venue, start_date, end_date, total_stalls, stall_fee, pass_price, image_url, heritage_theme, layout_json, status, featured, organizer_id, visibility, copied_start)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'UPCOMING', 0, ?, 'DRAFT', ?)
  `).run(
    slugify(newTitle), newTitle, ev.tagline, ev.category, ev.description,
    ev.city, ev.state, ev.venue, ev.start_date, ev.end_date,
    ev.total_stalls, ev.stall_fee, ev.pass_price, ev.image_url,
    ev.heritage_theme, ev.layout_json, req.user.id, ev.start_date
  );
  syncBooths(info.lastInsertRowid, parseLayout(ev.layout_json,ev.total_stalls));
  db.prepare(`UPDATE booths AS dest SET (size,power,blocked)=(SELECT size,power,blocked FROM booths src
      WHERE src.event_id=? AND src.floor_id=dest.floor_id AND src.position=dest.position)
      WHERE dest.event_id=? AND EXISTS (SELECT 1 FROM booths src WHERE src.event_id=? AND src.floor_id=dest.floor_id AND src.position=dest.position)`).run(ev.id,info.lastInsertRowid,ev.id);
  db.prepare('UPDATE events SET latitude=?,longitude=?,category_cap=?,previous_event_id=? WHERE id=?').run(ev.latitude,ev.longitude,ev.category_cap,ev.id,info.lastInsertRowid);
  return db.prepare('SELECT * FROM events WHERE id = ?').get(info.lastInsertRowid);
  });
  res.status(201).json({ event: { ...created, layout: parseLayout(created.layout_json, created.total_stalls) } });
});

// ---------- Stalls (Strictly VENDOR books; ORGANIZER manages own events only!) ----------
app.post('/api/v1/stalls', requireAuth, requireRole('VENDOR'), async (req, res) => {
  const { eventId, stallName, category, description, spaceSize, needsPower, preferredFloor } = req.body || {};
  const event = db.prepare(`
    SELECT e.*, u.email AS org_email, u.full_name AS org_name,
      (SELECT COUNT(*) FROM stall_registrations s WHERE s.event_id = e.id AND s.status = 'APPROVED') AS approved_count
    FROM events e JOIN users u ON u.id = e.organizer_id WHERE e.id = ?
  `).get(Number(eventId));
  if (!event) return res.status(404).json({ error: 'Event not found.' });
  if (!accepting(event)) {
    return res.status(400).json({ error: 'This event is no longer accepting stall registrations.' });
  }
  if (event.deadline && event.deadline<today()) return res.status(409).json({error:'The exhibitor deadline has passed.'});
  if(event.inventory_review) return res.status(409).json({error:"The organizer is reviewing this layout."});
  const waitlist = event.approved_count >= event.total_stalls || !booths(event.id).some(b=>!b.blocked && !b.registration_id);
  if (!stallName?.trim()) return res.status(400).json({ error: 'Stall / brand name is required.' });
  if (db.prepare('SELECT id FROM stall_registrations WHERE event_id = ? AND vendor_id = ?').get(event.id, req.user.id)) {
    return res.status(409).json({ error: 'You have already applied for a stall at this event.' });
  }

  const info = db.prepare(`
    INSERT INTO stall_registrations (event_id, vendor_id, stall_name, category, description, space_size, needs_power, preferred_floor, status, fee_paid)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'PENDING', ?)
  `).run(event.id, req.user.id, stallName.trim(), category?.trim() || req.user.category_focus || 'Handicrafts', description?.trim() || '', spaceSize || '10x10 ft', needsPower ? 1 : 0, preferredFloor?.trim() || '', event.stall_fee);

  if (waitlist) db.prepare("UPDATE stall_registrations SET stage='WAITLISTED' WHERE id=?").run(info.lastInsertRowid);
  await sendNotification({
    to: req.user.email, name: req.user.full_name,
    subject: `Stall Application Received — ${event.title}`,
    body: `Namaste ${req.user.full_name}, your stall "${stallName}" for ${event.title} is ${waitlist ? 'on the waitlist' : 'pending organizer approval'}.`,
  });
  await sendNotification({
    to: event.org_email, name: event.org_name,
    subject: `New Stall Request: ${stallName} — ${event.title}`,
    body: `${req.user.full_name} applied to host "${stallName}" at ${event.title}.`,
  });

  res.status(201).json({ stall: db.prepare('SELECT * FROM stall_registrations WHERE id = ?').get(info.lastInsertRowid) });
});

app.get('/api/v1/stalls/mine', requireAuth, requireRole('VENDOR', 'ORGANIZER'), (req, res) => {
  if (req.user.role === 'VENDOR') {
    const stalls = db.prepare(`
      SELECT s.*, e.title AS event_title, e.city, e.state, e.venue, e.start_date, e.end_date, e.setup_time, e.teardown_time, e.deadline, e.status AS event_status, e.image_url, e.total_stalls, e.layout_json
      FROM stall_registrations s JOIN events e ON e.id = s.event_id
      WHERE s.vendor_id = ? ORDER BY s.created_at DESC
    `).all(req.user.id).map((s) => ({ ...s, booths: booths(s.event_id), layout: parseLayout(s.layout_json, s.total_stalls) }));
    return res.json({ stalls });
  }
  const stalls = db.prepare(`
    SELECT s.*, e.title AS event_title, e.city, e.state, u.full_name AS vendor_name, u.email AS vendor_email, u.phone AS vendor_phone, u.gst_or_udyam
    FROM stall_registrations s JOIN events e ON e.id = s.event_id JOIN users u ON u.id = s.vendor_id
    WHERE e.organizer_id = ? ORDER BY s.created_at DESC
  `).all(req.user.id);
  res.json({ stalls });
});

// Organizer approves / rejects / REVOKES stalls ONLY on their own hosted events
app.patch('/api/v1/stalls/:id', requireAuth, requireRole('ORGANIZER'), (req, res) => {
  res.json({ stall: decide(req.user, Number(req.params.id), req.body) });
});

app.post('/api/v1/stalls/:id/respond', requireAuth, requireRole('VENDOR'), (req, res) => {
  const row = db.prepare("SELECT * FROM stall_registrations WHERE id=? AND vendor_id=? AND status='PENDING'").get(req.params.id,req.user.id);
  if (!row || !['OFFERED','NEEDS_INFO'].includes(row.stage) || !req.body.message?.trim()) return res.status(409).json({error:'No open request or missing response.'});
  db.prepare("UPDATE stall_registrations SET stage='RESPONDED', description=description||char(10)||? WHERE id=?").run(req.body.message.trim(),row.id);
  res.json({ok:true});
});

app.patch('/api/v1/events/:id/booths/:label', requireAuth, requireRole('ORGANIZER'), (req,res) => {
  const ev = db.prepare('SELECT * FROM events WHERE id=? AND organizer_id=?').get(req.params.id, req.user.id);
  if (!ev || ev.visibility==='ARCHIVED') return res.status(409).json({error:'Choose an editable event.'});
  res.json({booths:changeBooth(ev.id,req.params.label,req.body)});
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

// ---------- Passes (Strictly CUSTOMER books passes!) ----------
const PASS_TIERS = {
  GENERAL: { mult: 1.0, gate: 'Gate A — Main Heritage Arch', label: 'General Entry' },
  FAMILY: { mult: 3.0, gate: 'Gate B — Swadeshi Family Lane', label: 'Family Pass (4 Members)' },
  VIP_ARTISAN: { mult: 4.5, gate: 'Gate V — Royal Artisan Lounge', label: 'VIP Artisan Lounge' },
};

app.post('/api/v1/passes', requireAuth, requireRole('CUSTOMER'), async (req, res) => {
  const { eventId, passType, holderName, holderPhone } = req.body || {};
  const event = db.prepare(`
    SELECT e.*, u.email AS org_email, u.full_name AS org_name
    FROM events e JOIN users u ON u.id = e.organizer_id WHERE e.id = ?
  `).get(Number(eventId));
  if (!event) return res.status(404).json({ error: 'Event not found.' });

  if (!accepting(event)) return res.status(409).json({ error: 'This event is closed.' });
  const tierKey = PASS_TIERS[passType] ? passType : 'GENERAL';
  const tier = { ...PASS_TIERS[tierKey], gate: parseLayout(event.layout_json,event.total_stalls).entryGate || 'Main gate' };
  const amount = Math.round(event.pass_price * tier.mult);
  const passCode = generatePassCode();

  const info = db.prepare(`
    INSERT INTO passes (pass_code, event_id, customer_id, holder_name, holder_email, holder_phone, pass_type, entry_gate, amount_paid, status)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'ACTIVE')
  `).run(passCode, event.id, req.user.id, holderName?.trim() || req.user.full_name, req.user.email, holderPhone?.trim() || req.user.phone || '', tierKey, tier.gate, amount);

  const verifyUrl = `${process.env.APP_BASE_URL || 'http://localhost:3001'}/#verify/${passCode}`;
  const qrDataUrl = await QRCode.toDataURL(verifyUrl, { width: 320, margin: 1, color: { dark: '#171933', light: '#FBF6EC' } });

  await sendNotification({
    to: req.user.email, name: holderName || req.user.full_name,
    subject: `MelaMitra Digital ID Pass Confirmed (${passCode})`,
    body: `Namaste ${holderName || req.user.full_name}! Your ${tier.label} for ${event.title} is confirmed. Pass ID: ${passCode}. Gate: ${tier.gate}.`,
  });
  await sendNotification({
    to: event.org_email, name: event.org_name,
    subject: `New Pass Issued (${passCode}) — ${event.title}`,
    body: `${holderName || req.user.full_name} booked a ${tier.label} (₹${amount}) for ${event.title}.`,
  });

  const pass = db.prepare(`
    SELECT p.*, e.title AS event_title, e.city, e.state, e.venue, e.start_date, e.end_date, e.heritage_theme, e.image_url,
      e.organizer_id, u.full_name AS organizer_name, u.organization_name AS organizer_org
    FROM passes p JOIN events e ON e.id = p.event_id JOIN users u ON u.id = e.organizer_id WHERE p.id = ?
  `).get(info.lastInsertRowid);
  res.status(201).json({ pass: { ...pass, qrDataUrl } });
});

app.get('/api/v1/passes/mine', requireAuth, requireRole('CUSTOMER'), async (req, res) => {
  const rows = db.prepare(`
    SELECT p.*, e.title AS event_title, e.city, e.state, e.venue, e.start_date, e.end_date, e.heritage_theme, e.image_url, e.total_stalls, e.layout_json, e.status AS event_status, e.visibility,
      e.organizer_id, u.full_name AS organizer_name, u.organization_name AS organizer_org
    FROM passes p JOIN events e ON e.id = p.event_id JOIN users u ON u.id = e.organizer_id
    WHERE p.customer_id = ? ORDER BY p.created_at DESC
  `).all(req.user.id);
  const passes = await Promise.all(rows.map(async (p) => {
    const verifyUrl = `${process.env.APP_BASE_URL || 'http://localhost:3001'}/#verify/${p.pass_code}`;
    const qrDataUrl = p.status==='ACTIVE' && !p.checked_in && accepting({visibility:p.visibility,status:p.event_status,end_date:p.end_date}) ? await QRCode.toDataURL(verifyUrl, { width: 280, margin: 1, color: { dark: '#171933', light: '#FBF6EC' } }) : undefined;
    return { ...p, booths: booths(p.event_id), layout: parseLayout(p.layout_json, p.total_stalls), qrDataUrl };
  }));
  res.json({ passes });
});

gateRoutes(app, requireAuth, requireRole);
app.get('/api/v1/verify/:passCode', requireAuth, requireRole('ORGANIZER','ADMIN'), (req,res) =>
  inspect(req.params.passCode,req.user,req.query.eventId,res));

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

app.post('/api/v1/verify/:passCode/checkin', requireAuth, requireRole('ORGANIZER','ADMIN'), (req,res) =>
  admit(req.params.passCode,req.user,req.body || {},res));

// ---------- Organizer Dashboard (ONLY their own hosted events!) ----------
app.get('/api/v1/organizer/overview', requireAuth, requireRole('ORGANIZER'), (req, res) => {
  const rawEvents = db.prepare(`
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
  `).all(req.user.id);

  const events = rawEvents.map((ev) => ({ ...ev, layout: parseLayout(ev.layout_json, ev.total_stalls), booths: booths(ev.id) }));
  const stalls = db.prepare(`
    SELECT s.*, e.title AS event_title, e.status AS event_status, e.setup_time, e.teardown_time, e.deadline, u.full_name AS vendor_name, u.email AS vendor_email, u.phone AS vendor_phone, u.gst_or_udyam
    FROM stall_registrations s JOIN events e ON e.id = s.event_id JOIN users u ON u.id = s.vendor_id
    WHERE e.organizer_id = ? ORDER BY s.created_at DESC
  `).all(req.user.id);
  const passes = db.prepare(`
    SELECT p.*, e.title AS event_title FROM passes p JOIN events e ON e.id = p.event_id
    WHERE e.organizer_id = ? ORDER BY p.created_at DESC LIMIT 80
  `).all(req.user.id);

  res.json({ events, stalls, passes });
});

// ---------- Notifications Inbox ----------
app.get('/api/v1/notifications/mine', requireAuth, (req, res) => {
  const rows = req.user.role === 'ADMIN'
    ? db.prepare('SELECT * FROM notifications ORDER BY id DESC LIMIT 40').all()
    : db.prepare('SELECT * FROM notifications WHERE recipient_email = ? ORDER BY id DESC LIMIT 100').all(req.user.email);
  const unread=db.prepare('SELECT count(*) n FROM notifications WHERE recipient_email=? AND read_at IS NULL').get(req.user.email).n;
  res.json({ notifications: rows, unread });
});

// ---------- CSV Exports (Role-scoped!) ----------
app.get('/api/v1/export/:type', requireAuth, requireRole('ORGANIZER', 'ADMIN'), (req, res) => {
  const type = req.params.type;
  const isOrg = req.user.role === 'ORGANIZER';
  let rows = [];
  if (type === 'events') {
    rows = isOrg
      ? db.prepare('SELECT id, title, category, city, state, venue, start_date, end_date, total_stalls, stall_fee, pass_price, status FROM events WHERE organizer_id = ?').all(req.user.id)
      : db.prepare('SELECT id, title, category, city, state, venue, start_date, end_date, total_stalls, stall_fee, pass_price, status FROM events').all();
  } else if (type === 'stalls') {
    rows = isOrg
      ? db.prepare('SELECT s.id, s.stall_name, s.category, s.space_size, s.stall_number, s.status, s.fee_paid, e.title AS event_title, u.full_name AS vendor_name, u.email AS vendor_email FROM stall_registrations s JOIN events e ON e.id = s.event_id JOIN users u ON u.id = s.vendor_id WHERE e.organizer_id = ?').all(req.user.id)
      : db.prepare('SELECT s.id, s.stall_name, s.category, s.space_size, s.stall_number, s.status, s.fee_paid, e.title AS event_title, u.full_name AS vendor_name, u.email AS vendor_email FROM stall_registrations s JOIN events e ON e.id = s.event_id JOIN users u ON u.id = s.vendor_id').all();
  } else if (type === 'passes') {
    rows = isOrg
      ? db.prepare('SELECT p.pass_code, p.holder_name, p.holder_email, p.pass_type, p.entry_gate, p.amount_paid, p.status, p.checked_in, e.title AS event_title, p.created_at FROM passes p JOIN events e ON e.id = p.event_id WHERE e.organizer_id = ?').all(req.user.id)
      : db.prepare('SELECT p.pass_code, p.holder_name, p.holder_email, p.pass_type, p.entry_gate, p.amount_paid, p.status, p.checked_in, e.title AS event_title, p.created_at FROM passes p JOIN events e ON e.id = p.event_id').all();
  } else if (type === 'users' && req.user.role === 'ADMIN') {
    rows = db.prepare('SELECT id, full_name, email, role, active, phone, city, state, organization_name, business_name, gst_or_udyam, created_at FROM users').all();
  } else if (type === 'audit' && req.user.role === 'ADMIN') {
    rows = db.prepare('SELECT id, actor_email, action, target_type, target_id, details, created_at FROM admin_audit_logs ORDER BY id DESC').all();
  } else if (type === 'notifications' && req.user.role === 'ADMIN') {
    rows = db.prepare('SELECT id, recipient_email, recipient_name, channel, subject, status, created_at FROM notifications ORDER BY id DESC').all();
  } else {
    return res.status(403).json({ error: 'Unknown export type or insufficient permissions.' });
  }
  res.setHeader('Content-Type', 'text/csv; charset=utf-8');
  res.setHeader('Content-Disposition', `attachment; filename="melamitra-${type}.csv"`);
  res.send(toCsv(rows));
});

// =========================================================================
// COMPLETE ADMIN CONSOLE API (Replicated from vm_vendorMart AdminController)
// =========================================================================
app.get('/api/v1/admin/overview', requireAuth, requireRole('ADMIN'), (req, res) => {
  const users = db.prepare('SELECT id, full_name, email, role, active, review_state, admin_access_level, phone, city, state, organization_name, business_name, gst_or_udyam, category_focus, created_at FROM users ORDER BY id DESC').all()
    .map((u) => ({ ...u, permissions: getUserPermissions(u) }));
  const events = db.prepare(`
    SELECT e.*, u.full_name AS organizer_name,
      (SELECT COUNT(*) FROM stall_registrations s WHERE s.event_id = e.id AND s.status = 'APPROVED') AS approved_stalls,
      (SELECT COUNT(*) FROM passes p WHERE p.event_id = e.id AND p.status = 'ACTIVE') AS passes_issued
    FROM events e JOIN users u ON u.id = e.organizer_id ORDER BY e.id DESC
  `).all().map((e) => ({ ...e, layout: parseLayout(e.layout_json, e.total_stalls) }));
  const stalls = db.prepare('SELECT s.*, e.title AS event_title, u.full_name AS vendor_name, u.email AS vendor_email FROM stall_registrations s JOIN events e ON e.id = s.event_id JOIN users u ON u.id = s.vendor_id ORDER BY s.id DESC').all();
  const passes = db.prepare('SELECT p.*, e.title AS event_title FROM passes p JOIN events e ON e.id = p.event_id ORDER BY p.id DESC').all();
  const banners = db.prepare('SELECT * FROM banner_assets ORDER BY id DESC').all();
  const auditLogs = db.prepare('SELECT * FROM admin_audit_logs ORDER BY id DESC LIMIT 100').all();
  const notifications = db.prepare('SELECT * FROM notifications ORDER BY id DESC LIMIT 50').all();
  const settings = Object.fromEntries(db.prepare('SELECT key, value FROM site_settings').all().map((r) => [r.key, r.value]));

  res.json({
    me: publicUser(req.user),
    allPermissions: ALL_ADMIN_PERMISSIONS,
    kpis: {
      totalEvents: events.length,
      totalOrganizers: users.filter((u) => u.role === 'ORGANIZER').length,
      totalVendors: users.filter((u) => u.role === 'VENDOR').length,
      totalCustomers: users.filter((u) => u.role === 'CUSTOMER').length,
      totalAdmins: users.filter((u) => u.role === 'ADMIN').length,
      totalStalls: stalls.length,
      totalPasses: passes.length,
      totalBanners: banners.length,
    },
    users, events, stalls, passes, banners, auditLogs, notifications, settings,
  });
});

// Banner & Photo Studio
app.post('/api/v1/admin/banners/hero', requireAuth, requireAdminPerm('MANAGE_BANNERS'), (req, res) => {
  const { imageUrl } = req.body || {};
  if (!imageUrl?.trim()) return res.status(400).json({ error: 'Provide an image URL or upload.' });
  db.prepare("INSERT OR REPLACE INTO site_settings (key, value, updated_at) VALUES ('hero_banner_url', ?, datetime('now'))").run(imageUrl.trim());
  logAudit(req.user, 'UPDATE_HERO_BANNER', 'BANNER', 'hero_banner_url', `Updated hero banner image.`);
  res.json({ heroBannerUrl: imageUrl.trim() });
});

app.post('/api/v1/admin/banners/assets', requireAuth, requireAdminPerm('MANAGE_BANNERS'), (req, res) => {
  const { title, imageUrl } = req.body || {};
  if (!title?.trim() || !imageUrl?.trim()) return res.status(400).json({ error: 'Title and image URL/data are required.' });
  const info = db.prepare('INSERT INTO banner_assets (title, image_url, uploaded_by) VALUES (?, ?, ?)').run(title.trim(), imageUrl.trim(), req.user.email);
  logAudit(req.user, 'UPLOAD_BANNER', 'BANNER', info.lastInsertRowid, `Added banner asset "${title.trim()}"`);
  res.status(201).json({ asset: db.prepare('SELECT * FROM banner_assets WHERE id = ?').get(info.lastInsertRowid) });
});

app.delete('/api/v1/admin/banners/assets/:id', requireAuth, requireAdminPerm('MANAGE_BANNERS'), (req, res) => {
  db.prepare('DELETE FROM banner_assets WHERE id = ?').run(Number(req.params.id));
  logAudit(req.user, 'DELETE_BANNER', 'BANNER', req.params.id, `Deleted banner asset #${req.params.id}`);
  res.json({ ok: true });
});

app.patch('/api/v1/admin/banners/events/:id', requireAuth, requireAdminPerm('MANAGE_BANNERS'), (req, res) => {
  const { imageUrl } = req.body || {};
  if (!imageUrl?.trim()) return res.status(400).json({ error: 'Image URL is required.' });
  db.prepare('UPDATE events SET image_url = ? WHERE id = ?').run(imageUrl.trim(), Number(req.params.id));
  logAudit(req.user, 'UPDATE_EVENT_BANNER', 'EVENT', req.params.id, `Updated cover image for event #${req.params.id}`);
  res.json({ ok: true });
});

// Events Management (Admin)
app.put('/api/v1/admin/events/:id', requireAuth, requireAdminPerm('MANAGE_EVENTS'), (req, res) => {
  const ev = db.prepare('SELECT * FROM events WHERE id = ?').get(Number(req.params.id));
  if (!ev) return res.status(404).json({ error: 'Event not found.' });
  const { title, city, state, venue, totalStalls, stallFee, passPrice, status } = req.body || {};
  if (totalStalls !== undefined && Number(totalStalls)!==ev.total_stalls) return res.status(409).json({ error: 'Use the organizer layout editor to change capacity.' });
  const problem = checkTransition(ev, status || ev.status, ev.visibility, ev.start_date, ev.end_date);
  if (problem) return res.status(409).json({ error: problem });
  transaction(() => {
  db.prepare('UPDATE events SET title=?, city=?, state=?, venue=?, total_stalls=?, stall_fee=?, pass_price=?, status=? WHERE id=?').run(
    title?.trim() || ev.title, city?.trim() || ev.city, state?.trim() || ev.state, venue?.trim() || ev.venue,
    totalStalls !== undefined ? Number(totalStalls) : ev.total_stalls,
    stallFee !== undefined ? Number(stallFee) : ev.stall_fee,
    passPrice !== undefined ? Number(passPrice) : ev.pass_price,
    status || ev.status, ev.id
  );
    applyChange(ev);
  });
  logAudit(req.user, 'EDIT_EVENT', 'EVENT', ev.id, `Edited event "${title || ev.title}"`);
  res.json({ ok: true });
});

app.delete('/api/v1/admin/events/:id', requireAuth, requireAdminPerm('MANAGE_EVENTS'), (req, res) => {
  archiveEvent(Number(req.params.id), res);
  if (res.statusCode === 200) logAudit(req.user, 'ARCHIVE_EVENT', 'EVENT', req.params.id, 'Archived festival');
});

// Users Management (Admin)
app.patch('/api/v1/admin/users/:id/toggle', requireAuth, requireAdminPerm('MANAGE_USERS'), (req, res) => {
  const target = db.prepare('SELECT * FROM users WHERE id = ?').get(Number(req.params.id));
  if (!target) return res.status(404).json({ error: 'User not found.' });
  if (target.id === req.user.id) return res.status(400).json({ error: 'You cannot disable your own account.' });
  const next = target.active ? 0 : 1;
  db.prepare('UPDATE users SET active = ? WHERE id = ?').run(next, target.id);
  logAudit(req.user, next ? 'ENABLE_USER' : 'DISABLE_USER', 'USER', target.id, `${next ? 'Enabled' : 'Disabled'} ${target.email}`);
  res.json({ active: next });
});

app.delete('/api/v1/admin/users/:id', requireAuth, requireAdminPerm('MANAGE_USERS'), (req, res) => {
  const target = db.prepare('SELECT * FROM users WHERE id = ?').get(Number(req.params.id));
  if (!target) return res.status(404).json({ error: 'User not found.' });
  if (target.id === req.user.id) return res.status(400).json({ error: 'You cannot delete your own account.' });
  if (db.prepare('SELECT 1 FROM events WHERE organizer_id=? UNION SELECT 1 FROM passes WHERE customer_id=? UNION SELECT 1 FROM stall_registrations WHERE vendor_id=?').get(target.id, target.id, target.id)) {
    return res.status(409).json({ error: 'This account has festival history. Disable it instead.' });
  }
  if (db.prepare('SELECT 1 FROM support_requests WHERE user_id=?').get(target.id)) return res.status(409).json({error:'Disable accounts with support history instead.'});
  db.prepare('DELETE FROM users WHERE id = ?').run(target.id);
  logAudit(req.user, 'DELETE_USER', 'USER', target.id, `Deleted user ${target.email}`);
  res.json({ ok: true });
});

// Registrations (Stalls & Passes — Admin)
app.patch('/api/v1/admin/stalls/:id', requireAuth, requireAdminPerm('MANAGE_STALLS_PASSES'), (req, res) => {
  res.json({ stall: decide(req.user, Number(req.params.id), req.body, true) });
});

app.patch('/api/v1/admin/passes/:id', requireAuth, requireAdminPerm('MANAGE_STALLS_PASSES'), (req, res) => {
  const { status, checkedIn } = req.body || {};
  const row = db.prepare('SELECT * FROM passes WHERE id = ?').get(Number(req.params.id));
  if (!row) return res.status(404).json({ error: 'Pass not found.' });
  if (checkedIn) return admit(row.pass_code,req.user,req.body,res);
  if (row.admitted || status !== 'CANCELLED') return res.status(409).json({error:'Only unused passes can be cancelled.'});
  db.prepare("UPDATE passes SET status='CANCELLED' WHERE id=?").run(row.id);
  logAudit(req.user, 'CANCEL_PASS', 'PASS', row.id, 'Cancelled pass');
  res.json({ ok: true });
});

// UI & Visibility Settings (Admin)
app.put('/api/v1/admin/settings', requireAuth, requireAdminPerm('MANAGE_UI_SETTINGS'), (req, res) => {
  const updates = req.body || {};
  const stmt = db.prepare("INSERT OR REPLACE INTO site_settings (key, value, updated_at) VALUES (?, ?, datetime('now'))");
  for (const [k, v] of Object.entries(updates)) {
    if (v !== undefined && v !== null) stmt.run(k, String(v).trim());
  }
  logAudit(req.user, 'UPDATE_UI_SETTINGS', 'SETTINGS', 'site_settings', `Updated keys: ${Object.keys(updates).join(', ')}`);
  res.json({ settings: Object.fromEntries(db.prepare('SELECT key, value FROM site_settings').all().map((r) => [r.key, r.value])) });
});

app.post('/api/v1/admin/settings/reset', requireAuth, requireAdminPerm('MANAGE_UI_SETTINGS'), (req, res) => {
  const stmt = db.prepare("INSERT OR REPLACE INTO site_settings (key, value, updated_at) VALUES (?, ?, datetime('now'))");
  for (const [k, v] of Object.entries(DEFAULT_SITE_SETTINGS)) stmt.run(k, v);
  logAudit(req.user, 'RESET_UI_SETTINGS', 'SETTINGS', 'site_settings', 'Reset all UI & visibility settings to defaults.');
  res.json({ settings: DEFAULT_SITE_SETTINGS });
});

// Sub-Admins & Granular Permissions
app.post('/api/v1/admin/admins', requireAuth, requireAdminPerm('MANAGE_ADMINS'), (req, res) => {
  const { fullName, email, password, permissions = [] } = req.body || {};
  if (!fullName?.trim() || !email?.trim() || !password || password.length < 6) {
    return res.status(400).json({ error: 'Name, email, and password (min 6 chars) are required.' });
  }
  const cleanEmail = email.trim().toLowerCase();
  if (db.prepare("SELECT id FROM users WHERE email = ? AND role = 'ADMIN'").get(cleanEmail)) {
    return res.status(409).json({ error: 'An admin account with this email already exists.' });
  }
  const info = db.prepare(`
    INSERT INTO users (full_name, email, password_hash, role, active, admin_access_level)
    VALUES (?, ?, ?, 'ADMIN', 1, 'CUSTOM_ADMIN')
  `).run(fullName.trim(), cleanEmail, bcrypt.hashSync(password, 10));
  const permStmt = db.prepare('INSERT OR IGNORE INTO admin_permissions (user_id, permission) VALUES (?, ?)');
  for (const p of permissions) permStmt.run(info.lastInsertRowid, p);
  logAudit(req.user, 'CREATE_SUB_ADMIN', 'ADMIN', info.lastInsertRowid, `Created sub-admin ${cleanEmail} with ${permissions.length} permissions.`);
  res.status(201).json({ id: info.lastInsertRowid });
});

app.put('/api/v1/admin/admins/:id/permissions', requireAuth, requireAdminPerm('MANAGE_ADMINS'), (req, res) => {
  const targetId = Number(req.params.id);
  const { permissions = [] } = req.body || {};
  db.prepare('DELETE FROM admin_permissions WHERE user_id = ?').run(targetId);
  const permStmt = db.prepare('INSERT OR IGNORE INTO admin_permissions (user_id, permission) VALUES (?, ?)');
  for (const p of permissions) permStmt.run(targetId, p);
  logAudit(req.user, 'UPDATE_ADMIN_PERMS', 'ADMIN', targetId, `Updated permissions (${permissions.join(', ')})`);
  res.json({ ok: true });
});

app.post('/api/v1/admin/admins/promote', requireAuth, requireAdminPerm('MANAGE_ADMINS'), (req, res) => {
  const userId = Number(req.body?.userId);
  const target = db.prepare('SELECT * FROM users WHERE id = ?').get(userId);
  if (!target) return res.status(404).json({ error: 'User not found.' });
  db.prepare("UPDATE users SET role = 'ADMIN', admin_access_level = 'CUSTOM_ADMIN' WHERE id = ?").run(userId);
  db.prepare('INSERT OR IGNORE INTO admin_permissions (user_id, permission) VALUES (?, ?)').run(userId, 'VIEW_OVERVIEW');
  logAudit(req.user, 'PROMOTE_TO_ADMIN', 'ADMIN', userId, `Promoted ${target.email} to Sub-Admin.`);
  res.json({ ok: true });
});

app.use((error, _req, res, next) => {
  if (error.status === 409) return res.status(409).json({ error: error.message });
  next(error);
});

communityRoutes(app,{requireAuth, requireRole, optionalAuth});

operationsRoutes(app, {requireAuth,requireRole,requireAdminPerm});

// Serve built frontend in production
const distDir = path.resolve(process.cwd(), 'dist');
app.get('/favicon.ico', (_req, res) => {
  res.setHeader('Content-Type', 'image/svg+xml');
  res.sendFile(path.join(process.cwd(), 'public', 'images', 'melamitra-icon.svg'));
});
if (fs.existsSync(distDir)) {
  app.use(express.static(distDir));
  app.get('/{*splat}', (_req, res) => {
    res.sendFile(path.join(distDir, 'index.html'));
  });
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) app.listen(PORT, () => {
  setInterval(()=>flushNotifications().catch(e=>console.error('Notification worker',e.message)), 5000).unref();
  releaseScheduled();
  setInterval(releaseScheduled, 60_000).unref();
  sendReminders();
  setInterval(sendReminders, 30 * 60_000).unref();
  console.log(`🪔 MelaMitra API server running at http://localhost:${PORT} (Email: ${isBrevoConfigured() ? 'Brevo HTTPS API' : 'In-App Log'})`);
});
