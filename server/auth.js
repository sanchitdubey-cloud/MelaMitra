import crypto from 'node:crypto';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { ALL_ADMIN_PERMISSIONS, db, logAudit } from './db.js';
import { sendNotification } from './notify.js';

const JWT_SECRET = process.env.JWT_SECRET || 'melamitra-dev-secret-2026';

export function signToken(user) {
  return jwt.sign(
    { id: user.id, email: user.email, role: user.role, fullName: user.full_name },
    JWT_SECRET,
    { expiresIn: '7d' },
  );
}

export function getUserPermissions(user) {
  if (!user || user.role !== 'ADMIN') return [];
  if (user.admin_access_level === 'SUPER_ADMIN') return ALL_ADMIN_PERMISSIONS.map((p) => p.key);
  return db
    .prepare('SELECT permission FROM admin_permissions WHERE user_id = ?')
    .all(user.id)
    .map((r) => r.permission);
}

export function publicUser(u) {
  if (!u) return null;
  const { password_hash, ...rest } = u;
  return { ...rest, permissions: getUserPermissions(u) };
}

export function optionalAuth(req, _res, next) {
  const auth = req.headers.authorization || '';
  const token = auth.startsWith('Bearer ') ? auth.slice(7) : null;
  if (!token) return next();
  try {
    const payload = jwt.verify(token, JWT_SECRET);
    const user = db.prepare('SELECT * FROM users WHERE id = ?').get(payload.id);
    if (user && user.active !== 0) req.user = user;
  } catch {
    /* ignore invalid optional token */
  }
  next();
}

export function requireAuth(req, res, next) {
  const auth = req.headers.authorization || '';
  const token = auth.startsWith('Bearer ') ? auth.slice(7) : null;
  if (!token) return res.status(401).json({ error: 'Authentication required' });
  try {
    const payload = jwt.verify(token, JWT_SECRET);
    const user = db.prepare('SELECT * FROM users WHERE id = ?').get(payload.id);
    if (!user) return res.status(401).json({ error: 'User not found' });
    if (user.active === 0) {
      return res.status(403).json({ error: 'Your account has been disabled by an administrator.' });
    }
    req.user = user;
    next();
  } catch {
    return res.status(401).json({ error: 'Invalid or expired session token' });
  }
}

export function requireRole(...roles) {
  return (req, res, next) => {
    if (!req.user) return res.status(401).json({ error: 'Authentication required' });
    if (!roles.includes(req.user.role)) {
      return res.status(403).json({ error: `Access denied. Requires role: ${roles.join(' or ')}.` });
    }
    next();
  };
}

export function requireAdminPerm(permission) {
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

// Lightweight in-memory rate limiter for auth endpoints (per IP + path)
const authRateMap = new Map();
export function rateLimitAuth(maxRequests = 20, windowMs = 60_000) {
  return (req, res, next) => {
    const key = `${req.ip}:${req.path}`;
    const now = Date.now();
    if (authRateMap.size > 5000) {
      for (const [k, v] of authRateMap) {
        if (now > v.resetAt) authRateMap.delete(k);
      }
    }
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

export function authRoutes(app) {
  // ---------- PUBLIC Auth (Organizer / Vendor / Customer ONLY — NO Admin login here!) ----------
  app.post('/api/v1/auth/signup', async (req, res) => {
    const {
      fullName,
      email,
      password,
      role,
      phone,
      city,
      state,
      organizationName,
      businessName,
      gstOrUdyam,
      categoryFocus,
      website,
      bio,
      makeInIndiaPledge,
    } = req.body || {};

    if (!fullName?.trim() || !email?.trim() || !password || password.length < 6) {
      return res.status(400).json({ error: 'Full name, valid email, and password (min 6 chars) are required.' });
    }
    const phoneDigits = String(phone || '')
      .replace(/^\+91\s*/, '')
      .replace(/\D/g, '');
    if (phone && phoneDigits.length !== 10) {
      return res.status(400).json({ error: 'Mobile number must be exactly 10 digits (excluding +91).' });
    }
    const allowedRoles = ['ORGANIZER', 'VENDOR', 'CUSTOMER'];
    const normalizedRole = allowedRoles.includes(String(role).toUpperCase())
      ? String(role).toUpperCase()
      : null;
    if (!normalizedRole) {
      return res.status(400).json({ error: 'Please select Organizer, Vendor, or Customer.' });
    }

    const cleanEmail = email.trim().toLowerCase();
    // Allow the SAME email to sign up separately as Organizer, Vendor, AND Customer!
    if (db.prepare('SELECT id FROM users WHERE email = ? AND role = ?').get(cleanEmail, normalizedRole)) {
      return res.status(409).json({ error: `A ${normalizedRole} account with this email already exists.` });
    }

    const info = db
      .prepare(
        `
      INSERT INTO users (full_name, email, password_hash, role, phone, city, state, organization_name, business_name, gst_or_udyam, category_focus, website, bio, make_in_india_pledge, active, admin_access_level)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, 'NONE')
    `,
      )
      .run(
        fullName.trim(),
        cleanEmail,
        bcrypt.hashSync(password, 10),
        normalizedRole,
        phone?.trim() || '',
        city?.trim() || '',
        state?.trim() || '',
        organizationName?.trim() || null,
        businessName?.trim() || null,
        gstOrUdyam?.trim() || null,
        categoryFocus?.trim() || null,
        website?.trim() || null,
        bio?.trim() || null,
        makeInIndiaPledge ? 1 : 0,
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
    const roleKey =
      expectedRole && ['ORGANIZER', 'VENDOR', 'CUSTOMER'].includes(String(expectedRole).toUpperCase())
        ? String(expectedRole).toUpperCase()
        : null;

    const user = roleKey
      ? db.prepare('SELECT * FROM users WHERE email = ? AND role = ?').get(cleanEmail, roleKey)
      : db.prepare('SELECT * FROM users WHERE email = ?').get(cleanEmail);

    if (!user || !bcrypt.compareSync(password, user.password_hash)) {
      return res.status(401).json({
        error: roleKey ? `Invalid email or password for the ${roleKey} portal.` : 'Invalid email or password.',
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
    const user = db
      .prepare("SELECT * FROM users WHERE email = ? AND role = 'ADMIN'")
      .get(email.trim().toLowerCase());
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
    if (!user) {
      return res.status(404).json({
        error: roleKey ? `No ${roleKey} account found with that email.` : 'No account found with that email address.',
      });
    }

    const otp = String(crypto.randomInt(100000, 999999));
    const token = crypto.randomBytes(24).toString('hex');
    const expiresAt = new Date(Date.now() + 30 * 60 * 1000).toISOString();
    db.prepare(
      'INSERT INTO password_resets (user_id, email, role, otp, token, expires_at) VALUES (?, ?, ?, ?, ?, ?)',
    ).run(user.id, user.email, user.role, otp, token, expiresAt);

    const mailResult = await sendNotification(
      {
        to: user.email,
        name: user.full_name,
        subject: `MelaMitra — Password Reset OTP (${user.role})`,
        body: `Namaste ${user.full_name},\nYour 6-digit password reset OTP for your ${user.role} account is: ${otp}\nThis code expires in 30 minutes.`,
      },
      { immediate: true },
    );

    res.json({
      message:
        mailResult.channel === 'BREVO_HTTPS'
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
    if (!newPassword || newPassword.length < 6) {
      return res.status(400).json({ error: 'New password must be at least 6 characters.' });
    }
    if (newPassword !== confirmPassword) {
      return res.status(400).json({ error: 'New password and confirm password do not match.' });
    }

    const record = roleKey
      ? db
          .prepare('SELECT * FROM password_resets WHERE email = ? AND role = ? AND used = 0 ORDER BY id DESC LIMIT 1')
          .get(cleanEmail, roleKey)
      : db.prepare('SELECT * FROM password_resets WHERE email = ? AND used = 0 ORDER BY id DESC LIMIT 1').get(cleanEmail);
    if (!record || record.otp !== cleanOtp) {
      return res.status(400).json({ error: 'Invalid OTP code. Please try again.' });
    }
    if (new Date(record.expires_at).getTime() < Date.now()) {
      return res.status(400).json({ error: 'This OTP has expired.' });
    }

    db.prepare('UPDATE users SET password_hash = ? WHERE id = ?').run(
      bcrypt.hashSync(newPassword, 10),
      record.user_id,
    );
    db.prepare('UPDATE password_resets SET used = 1 WHERE id = ?').run(record.id);
    res.json({ message: 'Password updated successfully! You can now sign in.' });
  });
}
