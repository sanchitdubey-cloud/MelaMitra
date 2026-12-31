import { DatabaseSync } from 'node:sqlite';
import fs from 'node:fs';
import path from 'node:path';
import bcrypt from 'bcryptjs';

const dbPath = process.env.DB_PATH === ':memory:' ? ':memory:' : path.resolve(process.cwd(), process.env.DB_PATH || './data/melamitra.db');
fs.mkdirSync(path.dirname(dbPath), { recursive: true });

export const db = new DatabaseSync(dbPath);
db.exec('PRAGMA journal_mode = WAL;');
db.exec('PRAGMA foreign_keys = ON;');

export const ALL_ADMIN_PERMISSIONS = [
  { key: 'VIEW_OVERVIEW', label: 'View Overview Dashboard' },
  { key: 'MANAGE_BANNERS', label: 'Manage Banners & Photos' },
  { key: 'MANAGE_EVENTS', label: 'Manage All Events' },
  { key: 'MANAGE_USERS', label: 'Manage Users' },
  { key: 'MANAGE_STALLS_PASSES', label: 'Manage Stalls & Passes' },
  { key: 'MANAGE_UI_SETTINGS', label: 'Manage UI & Visibility Settings' },
  { key: 'MANAGE_ADMINS', label: 'Manage Sub-Admins & Roles' },
  { key: 'VIEW_AUDIT_LOGS', label: 'View Audit Logs' },
];

export const DEFAULT_SITE_SETTINGS = {
  brand_name: 'MelaMitra',
  moderate_events: 'false',
  announcement: '',
  show_featured: 'true',
  show_stats: 'true',
  categories: 'Handloom & Textiles,Pottery & Decor,Spices & Wellness,Eco & Bamboo,Jewellery & Art,Multi-Craft Festival',
  hero_badge: 'MAKE IN INDIA · STARTUP & BRAND SHOWCASE',
  hero_title: 'Open the Gate to India’s Rising Brands',
  hero_subtitle: 'Where growing Indian startups, D2C brands, event organizers, and curious visitors unite in one vibrant exhibition marketplace.',
  hero_banner_url: '/images/melamitra-hero.jpg',
  allow_vendor_see_customer_count: 'true',
  social_facebook: 'https://facebook.com',
  social_instagram: 'https://instagram.com',
  social_whatsapp: 'https://wa.me/919810000001',
  social_x: 'https://x.com',
  support_email: 'namaste@melamitra.in',
};

function defaultLayout(totalStalls = 40) {
  const f1 = Math.max(1, Math.ceil(totalStalls * 0.55));
  const f2 = Math.max(1, totalStalls - f1);
  return JSON.stringify({
    cols: Math.max(4, Math.min(8, Math.ceil(Math.sqrt(totalStalls / 2)))),
    entryGate: 'South Heritage Arch (Gate A)',
    stageLabel: 'Main Folk & Maker Stage',
    floors: [
      { id: 'F-1', name: 'Ground Floor — Royal Crafts & Silk', color: '#E85D04', stalls: f1 },
      { id: 'F-2', name: 'First Floor — Spices, Eco & Jewellery', color: '#0D7A5F', stalls: f2 },
    ],
    zones: [
      { id: 'F-1', name: 'Ground Floor — Royal Crafts & Silk', color: '#E85D04', slots: f1 },
      { id: 'F-2', name: 'First Floor — Spices, Eco & Jewellery', color: '#0D7A5F', slots: f2 },
    ],
    notes: 'Updated by Organizer. Live multi-floor layout & entry gate guidance for visitors and vendors.',
  });
}

function migrateUsersUniqueConstraint() {
  const row = db.prepare("SELECT sql FROM sqlite_master WHERE type = 'table' AND name = 'users'").get();
  if (!row?.sql) return;
  // Already migrated if schema contains UNIQUE(email, role)
  if (/UNIQUE\s*\(\s*email\s*,\s*role\s*\)/i.test(row.sql)) return;

  console.log('[MelaMitra DB] Migrating users table from UNIQUE(email) -> UNIQUE(email, role)...');
  db.exec('PRAGMA foreign_keys = OFF;');
  db.exec('BEGIN TRANSACTION;');
  try {
    db.exec(`
      CREATE TABLE users_new (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        full_name TEXT NOT NULL,
        email TEXT NOT NULL,
        password_hash TEXT NOT NULL,
        role TEXT NOT NULL CHECK(role IN ('ADMIN','ORGANIZER','VENDOR','CUSTOMER')),
        phone TEXT NOT NULL DEFAULT '',
        city TEXT NOT NULL DEFAULT '',
        state TEXT NOT NULL DEFAULT '',
        organization_name TEXT,
        business_name TEXT,
        gst_or_udyam TEXT,
        category_focus TEXT,
        website TEXT,
        bio TEXT,
        make_in_india_pledge INTEGER NOT NULL DEFAULT 1,
        active INTEGER NOT NULL DEFAULT 1,
        admin_access_level TEXT NOT NULL DEFAULT 'SUPER_ADMIN',
        created_at TEXT NOT NULL DEFAULT (datetime('now')),
        UNIQUE(email, role)
      );
      INSERT INTO users_new (id, full_name, email, password_hash, role, phone, city, state, organization_name, business_name, gst_or_udyam, category_focus, website, bio, make_in_india_pledge, active, admin_access_level, created_at)
      SELECT id, full_name, email, password_hash, role, phone, city, state, organization_name, business_name, gst_or_udyam, category_focus, website, bio, make_in_india_pledge, COALESCE(active, 1), COALESCE(admin_access_level, 'SUPER_ADMIN'), created_at FROM users;
      DROP TABLE users;
      ALTER TABLE users_new RENAME TO users;
    `);
    db.exec('COMMIT;');
    console.log('[MelaMitra DB] Migration complete — existing users preserved!');
  } catch (err) {
    db.exec('ROLLBACK;');
    throw err;
  } finally {
    db.exec('PRAGMA foreign_keys = ON;');
  }
}

function migrateStallsStatusConstraint() {
  const row = db.prepare("SELECT sql FROM sqlite_master WHERE type = 'table' AND name = 'stall_registrations'").get();
  if (!row?.sql) return;
  if (row.sql.includes("'REVOKED'")) return;

  console.log("[MelaMitra DB] Migrating stall_registrations status CHECK to include 'REVOKED'...");
  const hasPreferredFloor = db.prepare('PRAGMA table_info(stall_registrations)').all().some((c) => c.name === 'preferred_floor');
  db.exec('PRAGMA foreign_keys = OFF;');
  db.exec('BEGIN TRANSACTION;');
  try {
    db.exec(`
      CREATE TABLE stall_registrations_new (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        event_id INTEGER NOT NULL,
        vendor_id INTEGER NOT NULL,
        stall_name TEXT NOT NULL,
        category TEXT NOT NULL,
        description TEXT NOT NULL DEFAULT '',
        space_size TEXT NOT NULL DEFAULT '10x10 ft',
        needs_power INTEGER NOT NULL DEFAULT 1,
        preferred_floor TEXT NOT NULL DEFAULT '',
        stall_number TEXT,
        status TEXT NOT NULL DEFAULT 'PENDING' CHECK(status IN ('PENDING','APPROVED','REJECTED','REVOKED')),
        fee_paid REAL NOT NULL DEFAULT 0,
        created_at TEXT NOT NULL DEFAULT (datetime('now')),
        UNIQUE(event_id, vendor_id),
        FOREIGN KEY (event_id) REFERENCES events(id) ON DELETE CASCADE,
        FOREIGN KEY (vendor_id) REFERENCES users(id) ON DELETE CASCADE
      );
      INSERT INTO stall_registrations_new (id, event_id, vendor_id, stall_name, category, description, space_size, needs_power, preferred_floor, stall_number, status, fee_paid, created_at)
      SELECT id, event_id, vendor_id, stall_name, category, description, space_size, needs_power, ${hasPreferredFloor ? "COALESCE(preferred_floor, '')" : "''"}, stall_number, status, fee_paid, created_at FROM stall_registrations;
      DROP TABLE stall_registrations;
      ALTER TABLE stall_registrations_new RENAME TO stall_registrations;
    `);
    db.exec('COMMIT;');
    console.log('[MelaMitra DB] stall_registrations migration complete — existing stalls preserved!');
  } catch (err) {
    db.exec('ROLLBACK;');
    throw err;
  } finally {
    db.exec('PRAGMA foreign_keys = ON;');
  }
}

function safeAddColumn(table, column, definition) {
  const cols = db.prepare(`PRAGMA table_info(${table})`).all().map((c) => c.name);
  if (!cols.includes(column)) {
    db.exec(`ALTER TABLE ${table} ADD COLUMN ${column} ${definition}`);
  }
}

export function initDatabase() {
  db.exec(`
    CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      full_name TEXT NOT NULL,
      email TEXT NOT NULL,
      password_hash TEXT NOT NULL,
      role TEXT NOT NULL CHECK(role IN ('ADMIN','ORGANIZER','VENDOR','CUSTOMER')),
      phone TEXT NOT NULL DEFAULT '',
      city TEXT NOT NULL DEFAULT '',
      state TEXT NOT NULL DEFAULT '',
      organization_name TEXT,
      business_name TEXT,
      gst_or_udyam TEXT,
      category_focus TEXT,
      website TEXT,
      bio TEXT,
      make_in_india_pledge INTEGER NOT NULL DEFAULT 1,
      active INTEGER NOT NULL DEFAULT 1,
      admin_access_level TEXT NOT NULL DEFAULT 'SUPER_ADMIN',
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      UNIQUE(email, role)
    );

    CREATE TABLE IF NOT EXISTS admin_permissions (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL,
      permission TEXT NOT NULL,
      UNIQUE(user_id, permission),
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS admin_audit_logs (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      actor_id INTEGER,
      actor_email TEXT NOT NULL,
      action TEXT NOT NULL,
      target_type TEXT NOT NULL,
      target_id TEXT NOT NULL,
      details TEXT NOT NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS banner_assets (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      title TEXT NOT NULL,
      image_url TEXT NOT NULL,
      uploaded_by TEXT NOT NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS password_resets (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL,
      email TEXT NOT NULL,
      otp TEXT NOT NULL,
      token TEXT UNIQUE NOT NULL,
      expires_at TEXT NOT NULL,
      used INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS events (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      slug TEXT UNIQUE NOT NULL,
      title TEXT NOT NULL,
      tagline TEXT NOT NULL DEFAULT '',
      category TEXT NOT NULL,
      description TEXT NOT NULL,
      city TEXT NOT NULL,
      state TEXT NOT NULL,
      venue TEXT NOT NULL,
      start_date TEXT NOT NULL,
      end_date TEXT NOT NULL,
      total_stalls INTEGER NOT NULL DEFAULT 40,
      stall_fee REAL NOT NULL DEFAULT 4500,
      pass_price REAL NOT NULL DEFAULT 199,
      image_url TEXT NOT NULL,
      heritage_theme TEXT NOT NULL DEFAULT 'Swadeshi Craft',
      layout_json TEXT NOT NULL DEFAULT '{}',
      status TEXT NOT NULL DEFAULT 'OPEN' CHECK(status IN ('OPEN','UPCOMING','COMPLETED','CANCELLED')),
      featured INTEGER NOT NULL DEFAULT 0,
      organizer_id INTEGER NOT NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (organizer_id) REFERENCES users(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS stall_registrations (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      event_id INTEGER NOT NULL,
      vendor_id INTEGER NOT NULL,
      stall_name TEXT NOT NULL,
      category TEXT NOT NULL,
      description TEXT NOT NULL DEFAULT '',
      space_size TEXT NOT NULL DEFAULT '10x10 ft',
      needs_power INTEGER NOT NULL DEFAULT 1,
      stall_number TEXT,
      status TEXT NOT NULL DEFAULT 'PENDING' CHECK(status IN ('PENDING','APPROVED','REJECTED','REVOKED')),
      fee_paid REAL NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      UNIQUE(event_id, vendor_id),
      FOREIGN KEY (event_id) REFERENCES events(id) ON DELETE CASCADE,
      FOREIGN KEY (vendor_id) REFERENCES users(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS passes (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      pass_code TEXT UNIQUE NOT NULL,
      event_id INTEGER NOT NULL,
      customer_id INTEGER NOT NULL,
      holder_name TEXT NOT NULL,
      holder_email TEXT NOT NULL,
      holder_phone TEXT NOT NULL DEFAULT '',
      pass_type TEXT NOT NULL CHECK(pass_type IN ('GENERAL','FAMILY','VIP_ARTISAN')),
      entry_gate TEXT NOT NULL,
      amount_paid REAL NOT NULL,
      status TEXT NOT NULL DEFAULT 'ACTIVE' CHECK(status IN ('ACTIVE','CANCELLED')),
      checked_in INTEGER NOT NULL DEFAULT 0,
      checked_in_at TEXT,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (event_id) REFERENCES events(id) ON DELETE CASCADE,
      FOREIGN KEY (customer_id) REFERENCES users(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS notifications (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      recipient_email TEXT NOT NULL,
      recipient_name TEXT NOT NULL DEFAULT '',
      channel TEXT NOT NULL DEFAULT 'EMAIL_LOG',
      subject TEXT NOT NULL,
      body TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'DELIVERED',
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS site_settings (
      key TEXT PRIMARY KEY,
      value TEXT NOT NULL,
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );
  `);

  // Auto-migrate legacy `users` table that had `email UNIQUE` instead of `UNIQUE(email, role)`
  migrateUsersUniqueConstraint();
  // Auto-migrate legacy `stall_registrations` table missing `'REVOKED'` in status CHECK
  migrateStallsStatusConstraint();

  // Safe migrations for existing databases
  safeAddColumn('users', 'active', 'INTEGER NOT NULL DEFAULT 1');
  safeAddColumn('users', 'admin_access_level', "TEXT NOT NULL DEFAULT 'SUPER_ADMIN'");
  safeAddColumn('events', 'layout_json', "TEXT NOT NULL DEFAULT '{}'");
  safeAddColumn('passes', 'status', "TEXT NOT NULL DEFAULT 'ACTIVE'");
  safeAddColumn('stall_registrations', 'preferred_floor', "TEXT NOT NULL DEFAULT ''");
  safeAddColumn('stall_registrations', 'rejection_reason', "TEXT NOT NULL DEFAULT ''");
  safeAddColumn('password_resets', 'role', "TEXT NOT NULL DEFAULT ''");

  safeAddColumn('events', 'visibility', "TEXT NOT NULL DEFAULT 'PUBLIC'");
  safeAddColumn('events', 'copied_start', "TEXT");
  safeAddColumn('stall_registrations', 'stage', "TEXT NOT NULL DEFAULT ''");
  safeAddColumn('events', 'category_cap', "INTEGER NOT NULL DEFAULT 0");
  safeAddColumn('passes', 'admitted', "INTEGER NOT NULL DEFAULT 0");
  safeAddColumn('events', 'latitude', "REAL");
  safeAddColumn('events', 'longitude', "REAL");
  safeAddColumn('users', 'review_state', "TEXT NOT NULL DEFAULT 'UNREVIEWED'");
  safeAddColumn('events', 'publish_at', "TEXT");
  safeAddColumn('events', 'setup_time', "TEXT");
  safeAddColumn('events', 'teardown_time', "TEXT");
  safeAddColumn('events', 'deadline', "TEXT");
  safeAddColumn('notifications', 'read_at', "TEXT");
  safeAddColumn('events', 'inventory_review', "INTEGER NOT NULL DEFAULT 0");
  safeAddColumn('notifications', 'attempts', "INTEGER NOT NULL DEFAULT 0");
  safeAddColumn('notifications', 'retry_at', "TEXT");
  safeAddColumn('events', 'previous_event_id', "INTEGER REFERENCES events(id) ON DELETE SET NULL");
  // Performance indexes for foreign keys and hot filters
  db.exec(`
    CREATE INDEX IF NOT EXISTS idx_events_organizer ON events(organizer_id);
    CREATE INDEX IF NOT EXISTS idx_events_state ON events(state);
    CREATE INDEX IF NOT EXISTS idx_events_category ON events(category);
    CREATE INDEX IF NOT EXISTS idx_events_status ON events(status);
    CREATE INDEX IF NOT EXISTS idx_stalls_event ON stall_registrations(event_id);
    CREATE INDEX IF NOT EXISTS idx_stalls_vendor ON stall_registrations(vendor_id);
    CREATE INDEX IF NOT EXISTS idx_stalls_status ON stall_registrations(status);
    CREATE INDEX IF NOT EXISTS idx_passes_event ON passes(event_id);
    CREATE INDEX IF NOT EXISTS idx_passes_customer ON passes(customer_id);
    CREATE INDEX IF NOT EXISTS idx_passes_status ON passes(status);
    CREATE INDEX IF NOT EXISTS idx_notifications_email ON notifications(recipient_email);
    CREATE INDEX IF NOT EXISTS idx_resets_email_role ON password_resets(email, role);
  `);

  // Ensure empty layout_json gets a sensible default layout
  const emptyLayouts = db.prepare("SELECT id, total_stalls FROM events WHERE layout_json IS NULL OR layout_json = '{}' OR layout_json = ''").all();
  const updLayout = db.prepare('UPDATE events SET layout_json = ? WHERE id = ?');
  for (const row of emptyLayouts) updLayout.run(defaultLayout(row.total_stalls), row.id);

  // Ensure all default site settings exist
  const insertSetting = db.prepare('INSERT OR IGNORE INTO site_settings (key, value) VALUES (?, ?)');
  for (const [k, v] of Object.entries(DEFAULT_SITE_SETTINGS)) insertSetting.run(k, v);

  if (process.env.SEED_DEMO === 'true' || (process.env.NODE_ENV !== 'production' && process.env.SEED_DEMO !== 'false')) {
    seedIfEmpty();
    ensureDemoAccounts();
  }
}

/**
 * Idempotently ensures demo accounts exist for ALL roles and Admin access levels,
 * even when running against an already-initialized database.
 */
function ensureDemoAccounts() {
  const hash = (pw) => bcrypt.hashSync(pw, 10);
  const exists = db.prepare('SELECT id FROM users WHERE email = ? AND role = ?');
  const insertUser = db.prepare(`
    INSERT INTO users (full_name, email, password_hash, role, phone, city, state, organization_name, business_name, gst_or_udyam, category_focus, website, bio, make_in_india_pledge, active, admin_access_level)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, ?)
  `);
  const insertPerm = db.prepare('INSERT OR IGNORE INTO admin_permissions (user_id, permission) VALUES (?, ?)');

  const extraAccounts = [
    // Primary Demo Accounts (100% synced with all 4 "Fill Demo" buttons)
    {
      name: 'Aarav Sharma', email: 'admin@melamitra.in', pw: 'Admin@123', role: 'ADMIN',
      phone: '+91 98100 00001', city: 'New Delhi', state: 'Delhi',
      org: 'MelaMitra National Desk', biz: null, gst: 'UDYAM-DL-01-0001122', focus: 'Platform Administration',
      bio: 'Super Admin overseeing MelaMitra festivals, banners, users, and governance.',
      level: 'SUPER_ADMIN',
      perms: ALL_ADMIN_PERMISSIONS.map((p) => p.key),
    },
    {
      name: 'Meera Deshmukh', email: 'organizer@melamitra.in', pw: 'Organizer@123', role: 'ORGANIZER',
      phone: '+91 98201 44556', city: 'Jaipur', state: 'Rajasthan',
      org: 'KalaSetu Heritage Festivals', biz: null, gst: '08AABCK4421E1Z5', focus: 'Handicrafts & Heritage Expos',
      bio: 'Connecting 1,200+ regional Indian artisans with modern urban shoppers.',
      level: 'NONE', perms: [],
    },
    {
      name: 'Ananya Verma', email: 'vendor@melamitra.in', pw: 'Vendor@123', role: 'VENDOR',
      phone: '+91 99350 77881', city: 'Varanasi', state: 'Uttar Pradesh',
      org: null, biz: 'Kashi Looms & Zari House', gst: 'UDYAM-UP-75-0084210', focus: 'Handloom & Textiles',
      bio: 'Third-generation Banarasi weavers bringing pure mulberry silk direct from looms.',
      level: 'NONE', perms: [],
    },
    {
      name: 'Priya Kulkarni', email: 'customer@melamitra.in', pw: 'Customer@123', role: 'CUSTOMER',
      phone: '+91 98670 33112', city: 'Mumbai', state: 'Maharashtra',
      org: null, biz: null, gst: null, focus: 'Artisan Shopping & Cultural Events',
      bio: 'Passionate supporter of homegrown Indian brands.',
      level: 'NONE', perms: [],
    },
    // Sub-Admin Level 1: Content & Banner Admin
    {
      name: 'Neha Joshi', email: 'banners.admin@melamitra.in', pw: 'Banner@123', role: 'ADMIN',
      phone: '+91 98100 00002', city: 'Pune', state: 'Maharashtra',
      org: 'MelaMitra Creative Desk', biz: null, gst: null, focus: 'Banners & Brand UI',
      bio: 'Content Sub-Admin managing hero banners, photo assets, and UI settings.',
      level: 'CUSTOM_ADMIN',
      perms: ['VIEW_OVERVIEW', 'MANAGE_BANNERS', 'MANAGE_UI_SETTINGS'],
    },
    // Sub-Admin Level 2: Operations & Support Admin
    {
      name: 'Karan Mehta', email: 'ops.admin@melamitra.in', pw: 'Ops@123', role: 'ADMIN',
      phone: '+91 98100 00003', city: 'Ahmedabad', state: 'Gujarat',
      org: 'MelaMitra Operations Desk', biz: null, gst: null, focus: 'Events, Users & Moderation',
      bio: 'Operations Sub-Admin moderating events, users, stalls, passes, and audit logs.',
      level: 'CUSTOM_ADMIN',
      perms: ['VIEW_OVERVIEW', 'MANAGE_EVENTS', 'MANAGE_USERS', 'MANAGE_STALLS_PASSES', 'VIEW_AUDIT_LOGS'],
    },
    // Second Organizer
    {
      name: 'Priyanka Iyer', email: 'organizer2@melamitra.in', pw: 'Organizer@123', role: 'ORGANIZER',
      phone: '+91 98401 22334', city: 'Chennai', state: 'Tamil Nadu',
      org: 'Dakshina Craft Collective', biz: null, gst: '33AABCD5544E1Z9', focus: 'Spices & Wellness',
      bio: 'Curating South Indian heritage, silk, and organic spice festivals.',
      level: 'NONE', perms: [],
    },
    // Second Vendor
    {
      name: 'Arjun Patel', email: 'vendor2@melamitra.in', pw: 'Vendor@123', role: 'VENDOR',
      phone: '+91 98250 66778', city: 'Bhuj', state: 'Gujarat',
      org: null, biz: 'Kutch Bandhani Guild', gst: 'UDYAM-GJ-08-0091234', focus: 'Handloom & Textiles',
      bio: 'Authentic hand-tied Kutchi Bandhani textiles by rural artisans.',
      level: 'NONE', perms: [],
    },
    // Second Customer
    {
      name: 'Siddharth Rao', email: 'customer2@melamitra.in', pw: 'Customer@123', role: 'CUSTOMER',
      phone: '+91 99001 44556', city: 'Bengaluru', state: 'Karnataka',
      org: null, biz: null, gst: null, focus: 'Pottery & Decor',
      bio: 'Collector of handmade Indian pottery, brass lamps, and regional crafts.',
      level: 'NONE', perms: [],
    },
  ];

  for (const a of extraAccounts) {
    if (exists.get(a.email, a.role)) continue;
    const info = insertUser.run(
      a.name, a.email, hash(a.pw), a.role, a.phone, a.city, a.state,
      a.org, a.biz, a.gst, a.focus, null, a.bio, 1, a.level
    );
    for (const p of a.perms) insertPerm.run(info.lastInsertRowid, p);
  }
}

function seedIfEmpty() {
  const count = db.prepare('SELECT COUNT(*) AS c FROM users').get().c;
  if (count > 0) return;

  const hash = (pw) => bcrypt.hashSync(pw, 10);

  const insertUser = db.prepare(`
    INSERT INTO users (full_name, email, password_hash, role, phone, city, state, organization_name, business_name, gst_or_udyam, category_focus, website, bio, make_in_india_pledge, active, admin_access_level)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, ?)
  `);

  const adminId = insertUser.run(
    'Aarav Sharma', 'admin@melamitra.in', hash('Admin@123'), 'ADMIN',
    '+91 98100 00001', 'New Delhi', 'Delhi', 'MelaMitra National Desk', null,
    'UDYAM-DL-01-0001122', 'Platform Administration', 'https://melamitra.in',
    'Super Admin overseeing MelaMitra festivals, banners, users, and governance.', 1, 'SUPER_ADMIN'
  ).lastInsertRowid;

  const permStmt = db.prepare('INSERT OR IGNORE INTO admin_permissions (user_id, permission) VALUES (?, ?)');
  for (const p of ALL_ADMIN_PERMISSIONS) permStmt.run(adminId, p.key);

  const org1Id = insertUser.run(
    'Meera Deshmukh', 'organizer@melamitra.in', hash('Organizer@123'), 'ORGANIZER',
    '+91 98201 44556', 'Bengaluru', 'Karnataka', 'BharatLaunch Expos', null,
    '29AABCK4421E1Z5', 'Startup & D2C Brand Expos', 'https://bharatlaunch.in',
    'Connecting 1,200+ growing Indian startups and D2C brands with high-intent urban shoppers.', 1, 'NONE'
  ).lastInsertRowid;

  const org2Id = insertUser.run(
    'Rohan Nair', 'rohan@swadeshievents.in', hash('Organizer@123'), 'ORGANIZER',
    '+91 98450 99812', 'Mumbai', 'Maharashtra', 'Rising Brands Collective', null,
    '27AABCS9918F1Z2', 'Consumer Tech, Food & Sustainable Brands', 'https://risingbrands.in',
    'Curating pop-up showcases for India’s fastest-growing consumer startups.', 1, 'NONE'
  ).lastInsertRowid;

  const vendor1Id = insertUser.run(
    'Ananya Verma', 'vendor@melamitra.in', hash('Vendor@123'), 'VENDOR',
    '+91 99350 77881', 'Mumbai', 'Maharashtra', null, 'Nivi Raas',
    'UDYAM-MH-19-0084210', 'Handloom & Textiles', 'https://niviraas.in',
    'Contemporary Indian occasionwear and festive essentials designed for modern shoppers.', 1, 'NONE'
  ).lastInsertRowid;

  const vendor2Id = insertUser.run(
    'Vikram Rathore', 'vikram@zestcircuit.in', hash('Vendor@123'), 'VENDOR',
    '+91 94140 22334', 'Bengaluru', 'Karnataka', null, 'Zest Circuit',
    'UDYAM-KR-03-0041908', 'Multi-Craft Festival', 'https://zestcircuit.in',
    'Next-gen Indian consumer audio brand building headphones and smart speakers.', 1, 'NONE'
  ).lastInsertRowid;

  const custId = insertUser.run(
    'Priya Kulkarni', 'customer@melamitra.in', hash('Customer@123'), 'CUSTOMER',
    '+91 98670 33112', 'Mumbai', 'Maharashtra', null, null, null,
    'Indian Startups & D2C Shopping', null, 'Passionate supporter of growing Indian startups and brands.', 1, 'NONE'
  ).lastInsertRowid;

  const insertEvent = db.prepare(`
    INSERT INTO events (slug, title, tagline, category, description, city, state, venue, start_date, end_date, total_stalls, stall_fee, pass_price, image_url, heritage_theme, layout_json, status, featured, organizer_id)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);

  const ev1 = insertEvent.run(
    'startup-bharat-d2c-expo-2027',
    'Startup Bharat D2C Expo 2027',
    'Audio tech, everyday carry & breakthrough Indian consumer brands',
    'Multi-Craft Festival',
    'India’s flagship launchpad bringing together breakout D2C startups across audio tech, wooden toys, musical instruments, and modern accessories.',
    'Bengaluru', 'Karnataka', 'BIEC Exhibition Pavilion, Hall 3',
    '2027-02-12', '2027-02-14', 60, 6500, 249,
    '/images/stalls/zest-circuit.webp', 'Rising Indian Brands', defaultLayout(60), 'OPEN', 1, org1Id
  ).lastInsertRowid;

  const ev2 = insertEvent.run(
    'modanext-fashion-apparel-week',
    'ModaNext Fashion & Apparel Week',
    'Homegrown labels, footwear, knitwear & festive couture',
    'Handloom & Textiles',
    'Step into a curated fashion showcase featuring India’s fastest-growing apparel, Himalayan knitwear, and handcrafted footwear startups.',
    'Mumbai', 'Maharashtra', 'Jio World Convention Centre, Courtyard B',
    '2027-02-20', '2027-02-22', 80, 7000, 299,
    '/images/stalls/nivi-raas.webp', 'New-Age Indian Fashion', defaultLayout(80), 'OPEN', 1, org1Id
  ).lastInsertRowid;

  const ev3 = insertEvent.run(
    'vitalroots-food-wellness-summit',
    'VitalRoots Food & Wellness Summit',
    'Specialty coffee, gourmet condiments & clean-label nutrition',
    'Spices & Wellness',
    'Taste and discover India’s standout food and wellness startups — from small-batch pickles and hot sauces to mountain coffee and botanical skincare.',
    'Hyderabad', 'Telangana', 'HITEX Exhibition Arena, Hall 2',
    '2027-03-05', '2027-03-07', 45, 5500, 199,
    '/images/stalls/aam-gali.webp', 'Wellness & Clean Label', defaultLayout(45), 'OPEN', 1, org2Id
  ).lastInsertRowid;

  const ev4 = insertEvent.run(
    'greenleaf-eco-sustainable-popup',
    'GreenLeaf Eco & Sustainable Pop-Up',
    'Bamboo living, eco stationery & zero-waste Indian startups',
    'Eco & Bamboo',
    'Purpose-driven Indian brands transforming homeware, stationery, and everyday packaging with sustainable bamboo, recycled paper, and plant-based care.',
    'New Delhi', 'Delhi', 'NSIC Exhibition Grounds, Pavilion 1',
    '2027-03-19', '2027-03-21', 50, 4800, 149,
    '/images/stalls/baans-and-co.webp', 'Sustainable Startups', defaultLayout(50), 'OPEN', 1, org2Id
  ).lastInsertRowid;

  const ev5 = insertEvent.run(
    'aura-living-home-design-show',
    'Aura Living & Home Design Show',
    'Modern ceramics, luxury fragrance & contemporary wall art',
    'Pottery & Decor',
    'Explore design-first Indian home brands crafting terracotta tableware, scented candles, and gallery-worthy framed art for modern spaces.',
    'Pune', 'Maharashtra', 'Auto Cluster Exhibition Hall',
    '2027-04-02', '2027-04-04', 50, 5200, 199,
    '/images/stalls/mitti-noon.webp', 'Modern Home Startups', defaultLayout(50), 'OPEN', 1, org1Id
  ).lastInsertRowid;

  const ev6 = insertEvent.run(
    'sparkle-studio-accessories-fair',
    'Sparkle & Studio Accessories Fair',
    'Indie eyewear, leather bags & studio silver jewellery',
    'Jewellery & Art',
    'Meet the founders behind India’s coolest accessory labels — sunglasses, handcrafted leather satchels, and minimalist silver jewellery.',
    'Gurugram', 'Haryana', 'CyberHub Atrium & Lawn',
    '2027-04-16', '2027-04-18', 40, 6000, 199,
    '/images/stalls/dhoop-drift.webp', 'Studio Design Brands', defaultLayout(40), 'OPEN', 1, org2Id
  ).lastInsertRowid;

  const insertStall = db.prepare(`
    INSERT INTO stall_registrations (event_id, vendor_id, stall_name, category, description, space_size, needs_power, stall_number, status, fee_paid)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);

  const brandStalls = [
    // Event 1: Startup Bharat D2C Expo 2027 (Bengaluru)
    { ev: ev1, fee: 6500, stall: 'A-01', name: 'Zest Circuit', owner: 'Vikram Rathore', email: 'vikram@zestcircuit.in', existingId: vendor2Id, city: 'Bengaluru', state: 'Karnataka', cat: 'Multi-Craft Festival', desc: 'Wireless headphones, portable speakers & smart audio gear engineered in India.' },
    { ev: ev1, fee: 6500, stall: 'A-02', name: 'Taal Tinkers', owner: 'Arjun Menon', email: 'taaltinkers@melamitra.in', city: 'Kochi', state: 'Kerala', cat: 'Multi-Craft Festival', desc: 'Eco-friendly wooden educational toys and tactile learning kits for kids.' },
    { ev: ev1, fee: 6500, stall: 'A-03', name: 'Sur Aangan', owner: 'Devika Rao', email: 'suraangan@melamitra.in', city: 'Kolkata', state: 'West Bengal', cat: 'Multi-Craft Festival', desc: 'Modernised Indian acoustic instruments including sitars, tablas & studio accessories.' },
    // Event 2: ModaNext Fashion & Apparel Week (Mumbai)
    { ev: ev2, fee: 7000, stall: 'A-01', name: 'Nivi Raas', owner: 'Ananya Verma', email: 'vendor@melamitra.in', existingId: vendor1Id, city: 'Mumbai', state: 'Maharashtra', cat: 'Handloom & Textiles', desc: 'Contemporary festive couture and elevated Indian occasionwear.' },
    { ev: ev2, fee: 7000, stall: 'A-02', name: 'Kesar Dori', owner: 'Riya Malhotra', email: 'kesardori@melamitra.in', city: 'Jaipur', state: 'Rajasthan', cat: 'Handloom & Textiles', desc: 'Founder-led apparel label blending minimal silhouettes with vibrant Indian hues.' },
    { ev: ev2, fee: 7000, stall: 'A-03', name: 'Rang Tana', owner: 'Karthik Iyer', email: 'rangtana@melamitra.in', city: 'Surat', state: 'Gujarat', cat: 'Handloom & Textiles', desc: 'Statement woven separates, co-ord sets & breathable everyday wear.' },
    { ev: ev2, fee: 7000, stall: 'A-04', name: 'Himspun', owner: 'Tenzin Norbu', email: 'himspun@melamitra.in', city: 'Shimla', state: 'Himachal Pradesh', cat: 'Handloom & Textiles', desc: 'Warm Himalayan wool knitwear, scarves & mountain-ready outerwear.' },
    { ev: ev2, fee: 7000, stall: 'A-05', name: 'Neel Steps', owner: 'Simran Kaur', email: 'neelsteps@melamitra.in', city: 'Chandigarh', state: 'Punjab', cat: 'Handloom & Textiles', desc: 'Cushioned handcrafted footwear and modern embroidered juttis.' },
    // Event 3: VitalRoots Food & Wellness Summit (Hyderabad)
    { ev: ev3, fee: 5500, stall: 'A-01', name: 'Aam Gali', owner: 'Pooja Desai', email: 'aamgali@melamitra.in', city: 'Hyderabad', state: 'Telangana', cat: 'Spices & Wellness', desc: 'Small-batch gourmet Indian pickles, chutneys & tasting bar.' },
    { ev: ev3, fee: 5500, stall: 'A-02', name: 'Mirch Mile', owner: 'Siddharth Reddy', email: 'mirchmile@melamitra.in', city: 'Guntur', state: 'Andhra Pradesh', cat: 'Spices & Wellness', desc: 'Regional chilli oils, hot sauces & bold pantry condiments.' },
    { ev: ev3, fee: 5500, stall: 'A-03', name: 'Pahaad Brew', owner: 'Nikhil Bisht', email: 'pahaadbrew@melamitra.in', city: 'Dehradun', state: 'Uttarakhand', cat: 'Spices & Wellness', desc: 'Single-origin mountain coffee roasters & cold-brew concentrates.' },
    // Event 4: GreenLeaf Eco & Sustainable Pop-Up (New Delhi)
    { ev: ev4, fee: 4800, stall: 'A-01', name: 'Baans & Co.', owner: 'Manish Gogoi', email: 'baansco@melamitra.in', city: 'Guwahati', state: 'Assam', cat: 'Eco & Bamboo', desc: 'Modern bamboo homeware, lighting & plastic-free kitchen essentials.' },
    { ev: ev4, fee: 4800, stall: 'A-02', name: 'Paper Peepal', owner: 'Shreya Jain', email: 'paperpeepal@melamitra.in', city: 'New Delhi', state: 'Delhi', cat: 'Eco & Bamboo', desc: 'Recycled seed-paper stationery, journals & eco corporate gifting.' },
    { ev: ev4, fee: 4800, stall: 'A-03', name: 'Vanika Leaf', owner: 'Kavya Nair', email: 'vanikaleaf@melamitra.in', city: 'Kochi', state: 'Kerala', cat: 'Eco & Bamboo', desc: 'Botanical skincare, cold-pressed oils & zero-waste personal care.' },
    // Event 5: Aura Living & Home Design Show (Pune)
    { ev: ev5, fee: 5200, stall: 'A-01', name: 'Mitti Noon', owner: 'Neha Joshi', email: 'mittinoon@melamitra.in', city: 'Pune', state: 'Maharashtra', cat: 'Pottery & Decor', desc: 'Architectural terracotta tableware, planters & dining ceramics.' },
    { ev: ev5, fee: 5200, stall: 'A-02', name: 'Gul Dhoop', owner: 'Aisha Khan', email: 'guldhoop@melamitra.in', city: 'Lucknow', state: 'Uttar Pradesh', cat: 'Pottery & Decor', desc: 'Small-batch soy candles, reed diffusers & floral home fragrance.' },
    { ev: ev5, fee: 5200, stall: 'A-03', name: 'Katha Kaar', owner: 'Raghav Mishra', email: 'kathakaar@melamitra.in', city: 'Ahmedabad', state: 'Gujarat', cat: 'Pottery & Decor', desc: 'Contemporary framed Indian art prints & curated gallery walls.' },
    // Event 6: Sparkle & Studio Accessories Fair (Gurugram)
    { ev: ev6, fee: 6000, stall: 'A-01', name: 'Dhoop Drift', owner: 'Kabir Mehta', email: 'dhoopdrift@melamitra.in', city: 'Gurugram', state: 'Haryana', cat: 'Jewellery & Art', desc: 'Trend-forward UV-protective sunglasses & indie optical frames.' },
    { ev: ev6, fee: 6000, stall: 'A-02', name: 'Raahi Hide', owner: 'Farhan Ali', email: 'raahihide@melamitra.in', city: 'Kanpur', state: 'Uttar Pradesh', cat: 'Jewellery & Art', desc: 'Full-grain leather satchels, laptop bags & rugged travel goods.' },
    { ev: ev6, fee: 6000, stall: 'A-03', name: 'Chandi Bagh', owner: 'Ishita Sen', email: 'chandibagh@melamitra.in', city: 'Jaipur', state: 'Rajasthan', cat: 'Jewellery & Art', desc: 'Minimalist sterling silver jewellery & everyday demi-fine pieces.' },
  ];

  for (const b of brandStalls) {
    const uid =
      b.existingId ||
      insertUser.run(
        b.owner, b.email, hash('Vendor@123'), 'VENDOR',
        '+91 98111 00000', b.city, b.state, null, b.name,
        null, b.cat, null, b.desc, 1, 'NONE'
      ).lastInsertRowid;
    insertStall.run(b.ev, uid, b.name, b.cat, b.desc, '10x10 ft', 1, b.stall, 'APPROVED', b.fee);
  }

  const insertPass = db.prepare(`
    INSERT INTO passes (pass_code, event_id, customer_id, holder_name, holder_email, holder_phone, pass_type, entry_gate, amount_paid, status, checked_in)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'ACTIVE', ?)
  `);
  insertPass.run('MM-PASS-2026-K8R4M2', ev1, custId, 'Priya Kulkarni', 'customer@melamitra.in', '+91 98670 33112', 'VIP_ARTISAN', 'Gate A — Main Expo Arch', 899, 0);
  insertPass.run('MM-PASS-2026-J3N7P5', ev2, custId, 'Priya Kulkarni', 'customer@melamitra.in', '+91 98670 33112', 'GENERAL', 'Gate B — Brand Showcase Wing', 299, 1);

  db.prepare(`
    INSERT INTO banner_assets (title, image_url, uploaded_by)
    VALUES (?, ?, ?), (?, ?, ?), (?, ?, ?)
  `).run(
    'Startup Bharat D2C Expo — Zest Circuit', '/images/stalls/zest-circuit.webp', 'admin@melamitra.in',
    'ModaNext Fashion Week — Nivi Raas', '/images/stalls/nivi-raas.webp', 'admin@melamitra.in',
    'VitalRoots Food & Wellness — Aam Gali', '/images/stalls/aam-gali.webp', 'admin@melamitra.in'
  );

  db.prepare(`
    INSERT INTO admin_audit_logs (actor_id, actor_email, action, target_type, target_id, details)
    VALUES (?, ?, ?, ?, ?, ?)
  `).run(adminId, 'admin@melamitra.in', 'BOOTSTRAP_PLATFORM', 'SYSTEM', 'init', 'Initialized MelaMitra platform with 6 startup exhibitions and 20 brand stalls.');

  db.prepare(`
    INSERT INTO notifications (recipient_email, recipient_name, channel, subject, body, status)
    VALUES (?, ?, ?, ?, ?, ?)
  `).run(
    'customer@melamitra.in', 'Priya Kulkarni', 'EMAIL_LOG',
    'Your MelaMitra Digital ID Pass is Ready (MM-PASS-2026-K8R4M2)',
    'Namaste Priya! Your VIP Founder Lounge Pass for Startup Bharat D2C Expo 2027 is confirmed. Show your QR ID card at Gate A — Main Expo Arch.',
    'DELIVERED'
  );
}

export function getSetting(key, fallback = '') {
  const row = db.prepare('SELECT value FROM site_settings WHERE key = ?').get(key);
  return row ? row.value : fallback;
}

export function logAudit(actor, action, targetType, targetId, details) {
  db.prepare(`
    INSERT INTO admin_audit_logs (actor_id, actor_email, action, target_type, target_id, details)
    VALUES (?, ?, ?, ?, ?, ?)
  `).run(actor?.id || null, actor?.email || 'system', action, targetType, String(targetId), details);
}
