import { DatabaseSync } from 'node:sqlite';
import fs from 'node:fs';
import path from 'node:path';
import bcrypt from 'bcryptjs';

const dbPath = path.resolve(process.cwd(), process.env.DB_PATH || './data/melamitra.db');
fs.mkdirSync(path.dirname(dbPath), { recursive: true });

export const db = new DatabaseSync(dbPath);
db.exec('PRAGMA journal_mode = WAL;');
db.exec('PRAGMA foreign_keys = ON;');

export function initDatabase() {
  db.exec(`
    CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      full_name TEXT NOT NULL,
      email TEXT UNIQUE NOT NULL,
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
      status TEXT NOT NULL DEFAULT 'PENDING' CHECK(status IN ('PENDING','APPROVED','REJECTED')),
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

  seedIfEmpty();
}

function seedIfEmpty() {
  const count = db.prepare('SELECT COUNT(*) AS c FROM users').get().c;
  if (count > 0) return;

  const hash = (pw) => bcrypt.hashSync(pw, 10);

  const insertUser = db.prepare(`
    INSERT INTO users (full_name, email, password_hash, role, phone, city, state, organization_name, business_name, gst_or_udyam, category_focus, website, bio, make_in_india_pledge)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);

  const adminId = insertUser.run(
    'Aarav Sharma', 'admin@melamitra.in', hash('Admin@123'), 'ADMIN',
    '+91 98100 00001', 'New Delhi', 'Delhi', 'MelaMitra National Desk', null,
    'UDYAM-DL-01-0001122', 'Platform Administration', 'https://melamitra.in',
    'Curating India’s most vibrant Make in India brand festivals.', 1
  ).lastInsertRowid;

  const org1Id = insertUser.run(
    'Meera Deshmukh', 'organizer@melamitra.in', hash('Organizer@123'), 'ORGANIZER',
    '+91 98201 44556', 'Jaipur', 'Rajasthan', 'KalaSetu Heritage Festivals', null,
    '08AABCK4421E1Z5', 'Handicrafts & Heritage Expos', 'https://kalasetu.in',
    'Connecting 1,200+ regional Indian artisans with modern urban shoppers.', 1
  ).lastInsertRowid;

  const org2Id = insertUser.run(
    'Rohan Nair', 'rohan@swadeshievents.in', hash('Organizer@123'), 'ORGANIZER',
    '+91 98450 99812', 'Kochi', 'Kerala', 'Swadeshi Utsav Collective', null,
    '32AABCS9918F1Z2', 'Spices, Wellness & Eco Startups', 'https://swadeshiutsav.in',
    'Showcasing sustainable southern & northeastern Indian brands.', 1
  ).lastInsertRowid;

  const vendor1Id = insertUser.run(
    'Ananya Verma', 'vendor@melamitra.in', hash('Vendor@123'), 'VENDOR',
    '+91 99350 77881', 'Varanasi', 'Uttar Pradesh', null, 'Kashi Looms & Zari House',
    'UDYAM-UP-75-0084210', 'Handloom & Textiles', 'https://kashilooms.in',
    'Third-generation Banarasi weavers bringing pure mulberry silk direct from looms.', 1
  ).lastInsertRowid;

  const vendor2Id = insertUser.run(
    'Vikram Rathore', 'vikram@neelapottery.in', hash('Vendor@123'), 'VENDOR',
    '+91 94140 22334', 'Jaipur', 'Rajasthan', null, 'Neela Blue Pottery Studio',
    'UDYAM-RJ-17-0041908', 'Pottery & Home Decor', null,
    'Quartz-free eco blue pottery crafted by women-led artisan collectives.', 1
  ).lastInsertRowid;

  const custId = insertUser.run(
    'Priya Kulkarni', 'customer@melamitra.in', hash('Customer@123'), 'CUSTOMER',
    '+91 98670 33112', 'Mumbai', 'Maharashtra', null, null, null,
    'Artisan Shopping & Cultural Events', null, 'Passionate supporter of homegrown Indian brands.', 1
  ).lastInsertRowid;

  const insertEvent = db.prepare(`
    INSERT INTO events (slug, title, tagline, category, description, city, state, venue, start_date, end_date, total_stalls, stall_fee, pass_price, image_url, heritage_theme, status, featured, organizer_id)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);

  const ev1 = insertEvent.run(
    'royal-rajputana-craft-mela',
    'Royal Rajputana Pottery & Brass Mela',
    'Where cobalt blue ceramics meet centuries of Jaipur brasswork',
    'Pottery & Decor',
    'A three-day twilight courtyard festival celebrating Rajasthan’s finest blue pottery, terracotta diyas, hammered brassware, and miniature painters. Includes live potter’s wheel demos, folk Manganiyar music, and direct-from-maker pricing.',
    'Jaipur', 'Rajasthan', 'Jawahar Kala Kendra Courtyard',
    '2027-01-16', '2027-01-18', 60, 4800, 199,
    '/images/event-pottery.jpg', 'Rajasthani Haveli Heritage', 'OPEN', 1, org1Id
  ).lastInsertRowid;

  const ev2 = insertEvent.run(
    'kashi-banarasi-silk-utsav',
    'Kashi & Bandhani Handloom Utsav',
    'Pure threads, living looms, timeless Indian couture',
    'Handloom & Textiles',
    'Step into a luminous pavilion dedicated to GI-tagged Indian weaves — Banarasi brocades, Kutchi Bandhani, Chanderi cottons, and Khadi Gramodyog startups. Meet master weavers and experience live handloom weaving.',
    'Varanasi', 'Uttar Pradesh', 'Namo Ghat Heritage Arena',
    '2027-01-24', '2027-01-26', 80, 5500, 249,
    '/images/event-textiles.jpg', 'Silk Route of Bharat', 'OPEN', 1, org1Id
  ).lastInsertRowid;

  const ev3 = insertEvent.run(
    'malabar-spice-wellness-haat',
    'Malabar Spice & Ayurveda Haat',
    'Farm-direct spices, botanicals & conscious wellness',
    'Spices & Wellness',
    'An aromatic night market along the Kochi backwaters uniting organic spice growers, Ayurvedic apothecaries, cold-pressed oil makers, and sustainable wellness D2C brands under glowing brass lanterns.',
    'Kochi', 'Kerala', 'Fort Kochi Parade Grounds',
    '2027-02-05', '2027-02-07', 45, 3800, 149,
    '/images/event-spices.jpg', 'Coastal Spice Heritage', 'OPEN', 1, org2Id
  ).lastInsertRowid;

  const ev4 = insertEvent.run(
    'northeast-bamboo-startup-expo',
    'Purvottar Bamboo & Eco Startup Expo',
    'Zero-plastic design crafted from India’s greenest forests',
    'Eco & Bamboo',
    'Discover sculptural bamboo lighting, cane homeware, organic Assam teas, and award-winning sustainable startups from all Eight Sisters of Northeast India.',
    'Guwahati', 'Assam', 'Shilpgram Cultural Complex',
    '2027-02-14', '2027-02-16', 50, 3200, 129,
    '/images/event-bamboo.jpg', 'Northeast Green Craft', 'OPEN', 1, org2Id
  ).lastInsertRowid;

  const ev5 = insertEvent.run(
    'dilli-jewellery-tribal-bazaar',
    'Dilli Shahi Jewellery & Tribal Haat',
    'Oxidized silver, kundan heritage & bold tribal adornment',
    'Jewellery & Art',
    'From Bastar Dokra brass to Jaipur kundan and Kutch silver, explore 70+ independent jewellery designers and tribal art collectives inside an illuminated evening courtyard.',
    'New Delhi', 'Delhi', 'Dilli Haat INA Grand Pavilion',
    '2027-02-22', '2027-02-24', 70, 6200, 299,
    '/images/event-jewellery.jpg', 'Royal Adornment', 'UPCOMING', 0, org1Id
  ).lastInsertRowid;

  const ev6 = insertEvent.run(
    'swadeshi-makers-summit-2027',
    'Make in India Makers Courtyard',
    'Flagship multi-state showcase for emerging Indian brands',
    'Multi-Craft Festival',
    'Our signature pan-India brand festival bringing together 100+ small businesses across textiles, ceramics, gourmet food, decor, and artisan fashion with live founder talks and buyer matchmaking.',
    'Mumbai', 'Maharashtra', 'BKC Heritage Amphitheatre',
    '2027-03-06', '2027-03-08', 100, 7500, 299,
    '/images/melamitra-hero.jpg', 'National Swadeshi Summit', 'OPEN', 1, org1Id
  ).lastInsertRowid;

  const insertStall = db.prepare(`
    INSERT INTO stall_registrations (event_id, vendor_id, stall_name, category, description, space_size, needs_power, stall_number, status, fee_paid)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);

  insertStall.run(ev1, vendor2Id, 'Neela Blue Pottery Studio', 'Pottery & Decor', 'Hand-painted Jaipur vases, planters & festive diyas.', '10x10 ft', 1, 'A-12', 'APPROVED', 4800);
  insertStall.run(ev2, vendor1Id, 'Kashi Looms & Zari House', 'Handloom & Textiles', 'GI-tagged Banarasi silk sarees, dupattas & stoles.', '12x12 ft', 1, 'B-04', 'APPROVED', 5500);
  insertStall.run(ev6, vendor1Id, 'Kashi Looms Flagship', 'Handloom & Textiles', 'Curated festive handloom showcase for Mumbai buyers.', '12x12 ft', 1, null, 'PENDING', 7500);
  insertStall.run(ev3, vendor2Id, 'Neela Clay Tableware', 'Pottery & Decor', 'Ceramic spice bowls and artisan serving platters.', '10x10 ft', 0, 'C-07', 'APPROVED', 3800);

  const insertPass = db.prepare(`
    INSERT INTO passes (pass_code, event_id, customer_id, holder_name, holder_email, holder_phone, pass_type, entry_gate, amount_paid, checked_in)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);

  insertPass.run('MM-PASS-2026-K8R4M2', ev1, custId, 'Priya Kulkarni', 'customer@melamitra.in', '+91 98670 33112', 'VIP_ARTISAN', 'Gate A — Royal Mehrab Arch', 899, 0);
  insertPass.run('MM-PASS-2026-J3N7P5', ev2, custId, 'Priya Kulkarni', 'customer@melamitra.in', '+91 98670 33112', 'GENERAL', 'Gate B — Swadeshi Weaver Lane', 249, 1);

  const insertSetting = db.prepare(`INSERT OR REPLACE INTO site_settings (key, value) VALUES (?, ?)`);
  const defaults = {
    brand_name: 'MelaMitra',
    hero_badge: 'MAKE IN INDIA · SWADESHI BRAND FESTIVAL',
    hero_title: 'Open the Gate to India’s Finest Makers',
    hero_subtitle: 'Where small businesses, master artisans, event organizers, and curious shoppers unite inside living heritage courtyards.',
    social_facebook: 'https://facebook.com',
    social_instagram: 'https://instagram.com',
    social_whatsapp: 'https://wa.me/919810000001',
    social_x: 'https://x.com',
    support_email: 'namaste@melamitra.in',
  };
  for (const [k, v] of Object.entries(defaults)) insertSetting.run(k, v);

  db.prepare(`
    INSERT INTO notifications (recipient_email, recipient_name, channel, subject, body, status)
    VALUES (?, ?, ?, ?, ?, ?)
  `).run(
    'customer@melamitra.in', 'Priya Kulkarni', 'EMAIL_LOG',
    'Your MelaMitra Digital ID Pass is Ready (MM-PASS-2026-K8R4M2)',
    'Namaste Priya! Your VIP Artisan Lounge Pass for Royal Rajputana Pottery & Brass Mela is confirmed. Show your QR ID card at Gate A — Royal Mehrab Arch.',
    'DELIVERED'
  );
  // Suppress unused warning
  void adminId; void ev4; void ev5;
}
