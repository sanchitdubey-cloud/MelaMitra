import bcrypt from 'bcryptjs';
import { ALL_ADMIN_PERMISSIONS, DEFAULT_SITE_SETTINGS, db, logAudit } from '../db.js';
import { applyChange, archiveEvent, checkTransition, transaction } from '../events.js';
import { decide } from '../inventory.js';
import { admit } from '../admission.js';
import { getUserPermissions, publicUser, requireAdminPerm, requireAuth, requireRole } from '../auth.js';
import { parseLayout } from '../utils.js';

export function adminRoutes(app) {
  // =========================================================================
  // COMPLETE ADMIN CONSOLE API
  // =========================================================================
  app.get('/api/v1/admin/overview', requireAuth, requireRole('ADMIN'), (req, res) => {
    const users = db
      .prepare(
        'SELECT id, full_name, email, role, active, review_state, admin_access_level, phone, city, state, organization_name, business_name, gst_or_udyam, category_focus, created_at FROM users ORDER BY id DESC',
      )
      .all()
      .map((u) => ({ ...u, permissions: getUserPermissions(u) }));
    const events = db
      .prepare(
        `
      SELECT e.*, u.full_name AS organizer_name,
        (SELECT COUNT(*) FROM stall_registrations s WHERE s.event_id = e.id AND s.status = 'APPROVED') AS approved_stalls,
        (SELECT COUNT(*) FROM passes p WHERE p.event_id = e.id AND p.status = 'ACTIVE') AS passes_issued
      FROM events e JOIN users u ON u.id = e.organizer_id ORDER BY e.id DESC
    `,
      )
      .all()
      .map((e) => ({ ...e, layout: parseLayout(e.layout_json, e.total_stalls) }));
    const stalls = db
      .prepare(
        'SELECT s.*, e.title AS event_title, u.full_name AS vendor_name, u.email AS vendor_email FROM stall_registrations s JOIN events e ON e.id = s.event_id JOIN users u ON u.id = s.vendor_id ORDER BY s.id DESC',
      )
      .all();
    const passes = db
      .prepare('SELECT p.*, e.title AS event_title FROM passes p JOIN events e ON e.id = p.event_id ORDER BY p.id DESC')
      .all();
    const banners = db.prepare('SELECT * FROM banner_assets ORDER BY id DESC').all();
    const auditLogs = db.prepare('SELECT * FROM admin_audit_logs ORDER BY id DESC LIMIT 100').all();
    const notifications = db.prepare('SELECT * FROM notifications ORDER BY id DESC LIMIT 50').all();
    const settings = Object.fromEntries(
      db
        .prepare('SELECT key, value FROM site_settings')
        .all()
        .map((r) => [r.key, r.value]),
    );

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
      users,
      events,
      stalls,
      passes,
      banners,
      auditLogs,
      notifications,
      settings,
    });
  });

  // Banner & Photo Studio
  app.post('/api/v1/admin/banners/hero', requireAuth, requireAdminPerm('MANAGE_BANNERS'), (req, res) => {
    const { imageUrl } = req.body || {};
    if (!imageUrl?.trim()) return res.status(400).json({ error: 'Provide an image URL or upload.' });
    db.prepare("INSERT OR REPLACE INTO site_settings (key, value, updated_at) VALUES ('hero_banner_url', ?, datetime('now'))").run(
      imageUrl.trim(),
    );
    logAudit(req.user, 'UPDATE_HERO_BANNER', 'BANNER', 'hero_banner_url', 'Updated hero banner image.');
    res.json({ heroBannerUrl: imageUrl.trim() });
  });

  app.post('/api/v1/admin/banners/assets', requireAuth, requireAdminPerm('MANAGE_BANNERS'), (req, res) => {
    const { title, imageUrl } = req.body || {};
    if (!title?.trim() || !imageUrl?.trim()) {
      return res.status(400).json({ error: 'Title and image URL/data are required.' });
    }
    const info = db
      .prepare('INSERT INTO banner_assets (title, image_url, uploaded_by) VALUES (?, ?, ?)')
      .run(title.trim(), imageUrl.trim(), req.user.email);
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
    logAudit(
      req.user,
      'UPDATE_EVENT_BANNER',
      'EVENT',
      req.params.id,
      `Updated cover image for event #${req.params.id}`,
    );
    res.json({ ok: true });
  });

  // Events Management (Admin)
  app.put('/api/v1/admin/events/:id', requireAuth, requireAdminPerm('MANAGE_EVENTS'), (req, res) => {
    const ev = db.prepare('SELECT * FROM events WHERE id = ?').get(Number(req.params.id));
    if (!ev) return res.status(404).json({ error: 'Event not found.' });
    const { title, city, state, venue, totalStalls, stallFee, passPrice, status } = req.body || {};
    if (totalStalls !== undefined && Number(totalStalls) !== ev.total_stalls) {
      return res.status(409).json({ error: 'Use the organizer layout editor to change capacity.' });
    }
    const problem = checkTransition(ev, status || ev.status, ev.visibility, ev.start_date, ev.end_date);
    if (problem) return res.status(409).json({ error: problem });
    transaction(() => {
      db.prepare(
        'UPDATE events SET title=?, city=?, state=?, venue=?, total_stalls=?, stall_fee=?, pass_price=?, status=? WHERE id=?',
      ).run(
        title?.trim() || ev.title,
        city?.trim() || ev.city,
        state?.trim() || ev.state,
        venue?.trim() || ev.venue,
        totalStalls !== undefined ? Number(totalStalls) : ev.total_stalls,
        stallFee !== undefined ? Number(stallFee) : ev.stall_fee,
        passPrice !== undefined ? Number(passPrice) : ev.pass_price,
        status || ev.status,
        ev.id,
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
    logAudit(
      req.user,
      next ? 'ENABLE_USER' : 'DISABLE_USER',
      'USER',
      target.id,
      `${next ? 'Enabled' : 'Disabled'} ${target.email}`,
    );
    res.json({ active: next });
  });

  app.delete('/api/v1/admin/users/:id', requireAuth, requireAdminPerm('MANAGE_USERS'), (req, res) => {
    const target = db.prepare('SELECT * FROM users WHERE id = ?').get(Number(req.params.id));
    if (!target) return res.status(404).json({ error: 'User not found.' });
    if (target.id === req.user.id) return res.status(400).json({ error: 'You cannot delete your own account.' });
    if (
      db
        .prepare(
          'SELECT 1 FROM events WHERE organizer_id=? UNION SELECT 1 FROM passes WHERE customer_id=? UNION SELECT 1 FROM stall_registrations WHERE vendor_id=?',
        )
        .get(target.id, target.id, target.id)
    ) {
      return res.status(409).json({ error: 'This account has festival history. Disable it instead.' });
    }
    if (db.prepare('SELECT 1 FROM support_requests WHERE user_id=?').get(target.id)) {
      return res.status(409).json({ error: 'Disable accounts with support history instead.' });
    }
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
    if (checkedIn) return admit(row.pass_code, req.user, req.body, res);
    if (row.admitted || status !== 'CANCELLED') {
      return res.status(409).json({ error: 'Only unused passes can be cancelled.' });
    }
    db.prepare("UPDATE passes SET status='CANCELLED' WHERE id=?").run(row.id);
    logAudit(req.user, 'CANCEL_PASS', 'PASS', row.id, 'Cancelled pass');
    res.json({ ok: true });
  });

  // UI & Visibility Settings (Admin)
  app.put('/api/v1/admin/settings', requireAuth, requireAdminPerm('MANAGE_UI_SETTINGS'), (req, res) => {
    const updates = req.body || {};
    const stmt = db.prepare(
      "INSERT OR REPLACE INTO site_settings (key, value, updated_at) VALUES (?, ?, datetime('now'))",
    );
    for (const [k, v] of Object.entries(updates)) {
      if (v !== undefined && v !== null) stmt.run(k, String(v).trim());
    }
    logAudit(
      req.user,
      'UPDATE_UI_SETTINGS',
      'SETTINGS',
      'site_settings',
      `Updated keys: ${Object.keys(updates).join(', ')}`,
    );
    res.json({
      settings: Object.fromEntries(
        db
          .prepare('SELECT key, value FROM site_settings')
          .all()
          .map((r) => [r.key, r.value]),
      ),
    });
  });

  app.post('/api/v1/admin/settings/reset', requireAuth, requireAdminPerm('MANAGE_UI_SETTINGS'), (req, res) => {
    const stmt = db.prepare(
      "INSERT OR REPLACE INTO site_settings (key, value, updated_at) VALUES (?, ?, datetime('now'))",
    );
    for (const [k, v] of Object.entries(DEFAULT_SITE_SETTINGS)) stmt.run(k, v);
    logAudit(
      req.user,
      'RESET_UI_SETTINGS',
      'SETTINGS',
      'site_settings',
      'Reset all UI & visibility settings to defaults.',
    );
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
    const info = db
      .prepare(
        `
      INSERT INTO users (full_name, email, password_hash, role, active, admin_access_level)
      VALUES (?, ?, ?, 'ADMIN', 1, 'CUSTOM_ADMIN')
    `,
      )
      .run(fullName.trim(), cleanEmail, bcrypt.hashSync(password, 10));
    const permStmt = db.prepare('INSERT OR IGNORE INTO admin_permissions (user_id, permission) VALUES (?, ?)');
    for (const p of permissions) permStmt.run(info.lastInsertRowid, p);
    logAudit(
      req.user,
      'CREATE_SUB_ADMIN',
      'ADMIN',
      info.lastInsertRowid,
      `Created sub-admin ${cleanEmail} with ${permissions.length} permissions.`,
    );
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
    db.prepare('INSERT OR IGNORE INTO admin_permissions (user_id, permission) VALUES (?, ?)').run(
      userId,
      'VIEW_OVERVIEW',
    );
    logAudit(req.user, 'PROMOTE_TO_ADMIN', 'ADMIN', userId, `Promoted ${target.email} to Sub-Admin.`);
    res.json({ ok: true });
  });
}
