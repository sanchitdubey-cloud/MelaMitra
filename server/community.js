import QRCode from 'qrcode';
import { db } from './db.js';
import { liveSql, openBoothSql, today } from './events.js';
import { sendNotification } from './notify.js';

export function initCommunity() {
  db.exec(`
    CREATE TABLE IF NOT EXISTS maker_products (
      vendor_id INTEGER PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
      logo TEXT NOT NULL, products TEXT NOT NULL, views INTEGER NOT NULL DEFAULT 0
    );
    CREATE TABLE IF NOT EXISTS follows (
      customer_id INTEGER REFERENCES users(id) ON DELETE CASCADE,
      vendor_id INTEGER REFERENCES users(id) ON DELETE CASCADE, PRIMARY KEY(customer_id,vendor_id)
    );
    CREATE TABLE IF NOT EXISTS saved_events (
      customer_id INTEGER REFERENCES users(id) ON DELETE CASCADE,
      event_id INTEGER REFERENCES events(id) ON DELETE CASCADE, reminded_for TEXT, PRIMARY KEY(customer_id,event_id)
    );
    CREATE TABLE IF NOT EXISTS feedback (
      customer_id INTEGER REFERENCES users(id) ON DELETE CASCADE,
      vendor_id INTEGER REFERENCES users(id) ON DELETE CASCADE,
      event_id INTEGER REFERENCES events(id) ON DELETE CASCADE, rating INTEGER NOT NULL, comment TEXT NOT NULL,
      PRIMARY KEY(customer_id,vendor_id,event_id)
    );
    CREATE TABLE IF NOT EXISTS enquiries (
      customer_id INTEGER REFERENCES users(id) ON DELETE CASCADE,
      vendor_id INTEGER REFERENCES users(id) ON DELETE CASCADE, message TEXT NOT NULL,
      created TEXT DEFAULT CURRENT_TIMESTAMP
    );
  `);
}

const vendorById = (id) =>
  db
    .prepare(
      `SELECT u.id,u.business_name,u.bio,u.city,u.state,u.website,u.category_focus,
  u.make_in_india_pledge,p.logo,p.products,u.review_state FROM users u LEFT JOIN maker_products p ON p.vendor_id=u.id
  WHERE u.role='VENDOR' AND u.active=1 AND u.id=?`,
    )
    .get(id);

export function alertFollowers(vendorId, event) {
  const people = db
    .prepare(
      'SELECT u.email,u.full_name FROM follows f JOIN users u ON u.id=f.customer_id WHERE f.vendor_id=? AND u.active=1',
    )
    .all(vendorId);
  const brand = vendorById(vendorId)?.business_name || 'A maker you follow';
  for (const person of people)
    void sendNotification({
      to: person.email,
      name: person.full_name,
      subject: brand + ' at ' + event.title,
      body: event.city + ' · ' + event.start_date + ' · /events/' + event.slug,
    });
}

function safeLink(value) {
  if (!value) return '';
  try {
    const url = new URL(String(value));
    return url.protocol === 'https:' ? url.href : '';
  } catch {
    return '';
  }
}

export function communityRoutes(app, { requireAuth: auth, requireRole: role, optionalAuth }) {
  app.get('/api/v1/makers/:id', optionalAuth, async (req, res) => {
    const id = Number(req.params.id);
    const maker = vendorById(id);
    if (!maker) return res.status(404).json({ error: 'Maker unavailable.' });
    const userId = req.user?.id || 0;
    if (id !== userId)
      db.prepare(
        `INSERT INTO maker_products(vendor_id,logo,products,views) VALUES (?,'','[]',1)
      ON CONFLICT(vendor_id) DO UPDATE SET views=views+1`,
      ).run(id);
    const appearances = db
      .prepare(
        `SELECT e.id,e.slug,e.title,e.city,e.start_date,e.end_date,e.status,e.visibility,s.stall_number,
      EXISTS (SELECT 1 FROM passes p WHERE p.customer_id=? AND p.event_id=e.id AND p.admitted>0) AS attended
      FROM stall_registrations s JOIN events e ON e.id=s.event_id WHERE s.vendor_id=? AND s.status='APPROVED'
      AND e.visibility IN ('PUBLIC','ARCHIVED') AND e.status!='CANCELLED' ORDER BY e.start_date DESC`,
      )
      .all(userId, id);
    const reviews = db
      .prepare(
        `SELECT f.rating,f.comment,e.title FROM feedback f JOIN events e ON e.id=f.event_id
      WHERE f.vendor_id=? ORDER BY f.rowid DESC LIMIT 40`,
      )
      .all(id);
    const following = !!db.prepare('SELECT 1 FROM follows WHERE customer_id=? AND vendor_id=?').get(userId, id);
    const base = process.env.APP_BASE_URL || req.protocol + '://' + req.get('host');
    const qr = await QRCode.toDataURL(base + '/makers/' + id, { width: 280 });
    res.json({
      maker: { ...maker, website: safeLink(maker.website), products: JSON.parse(maker.products || '[]') },
      appearances,
      following,
      qr,
      reviews,
    });
  });

  app.put('/api/v1/profile', auth, role('VENDOR'), (req, res) => {
    const { businessName, bio, website, logo, products, category } = req.body;
    if (!businessName?.trim() || !Array.isArray(products) || products.length > 12)
      return res.status(400).json({ error: 'Enter a brand and up to 12 products.' });
    const catalog = products
      .map((p) => ({
        title: String(p.title || '')
          .trim()
          .slice(0, 100),
        image: safeLink(p.image),
      }))
      .filter((p) => p.title);
    if (
      (website && !safeLink(website)) ||
      (logo && !safeLink(logo)) ||
      products.some((p) => p.image && !safeLink(p.image))
    ) {
      return res.status(400).json({ error: 'Use complete https links for images and websites.' });
    }
    db.prepare('UPDATE users SET business_name=?,bio=?,website=?,category_focus=? WHERE id=?').run(
      businessName.trim(),
      String(bio || '').slice(0, 2000),
      safeLink(website),
      String(category || ''),
      req.user.id,
    );
    db.prepare(
      `INSERT INTO maker_products(vendor_id,logo,products) VALUES (?,?,?)
      ON CONFLICT(vendor_id) DO UPDATE SET logo=excluded.logo,products=excluded.products`,
    ).run(req.user.id, safeLink(logo), JSON.stringify(catalog));
    res.json({ ok: true });
  });

  app.get('/api/v1/profile', auth, role('VENDOR'), (req, res) => {
    const id = req.user.id;
    const maker = vendorById(id);
    const followers = db.prepare('SELECT count(*) AS n FROM follows WHERE vendor_id=?').get(id).n;
    const enquiries = db
      .prepare(
        `SELECT u.full_name,u.email,q.message,q.created FROM enquiries q JOIN users u ON u.id=q.customer_id WHERE q.vendor_id=? ORDER BY q.rowid DESC`,
      )
      .all(id);
    const views = db.prepare('SELECT views FROM maker_products WHERE vendor_id=?').get(id)?.views || 0;
    const activity = db
      .prepare(
        `SELECT count(*) AS applications, count(*) FILTER(WHERE status='APPROVED') AS approvals
      FROM stall_registrations WHERE vendor_id=?`,
      )
      .get(id);
    res.json({
      maker: { ...maker, products: JSON.parse(maker.products || '[]') },
      followers,
      enquiries,
      views,
      activity,
    });
  });

  app.put('/api/v1/makers/:id/follow', auth, role('CUSTOMER'), (req, res) => {
    if (!vendorById(req.params.id)) return res.status(404).json({ error: 'Unknown maker.' });
    db.prepare(
      req.body.follow
        ? 'INSERT OR IGNORE INTO follows VALUES (?,?)'
        : 'DELETE FROM follows WHERE customer_id=? AND vendor_id=?',
    ).run(req.user.id, req.params.id);
    res.json({ following: !!req.body.follow });
  });
  app.post('/api/v1/makers/:id/enquiries', auth, role('CUSTOMER'), (req, res) => {
    const id = Number(req.params.id);
    const message = String(req.body.message || '')
      .trim()
      .slice(0, 600);
    if (!vendorById(id) || !message) return res.status(400).json({ error: 'Choose a maker and enter a message.' });
    db.prepare('INSERT INTO enquiries(customer_id,vendor_id,message) VALUES(?,?,?)').run(req.user.id, id, message);
    res.json({ ok: true });
  });
  app.put('/api/v1/makers/:id/review', auth, role('CUSTOMER'), (req, res) => {
    const { eventId, rating, comment } = req.body;
    const attended = db
      .prepare(
        `SELECT 1 FROM passes p JOIN stall_registrations s ON p.event_id=s.event_id
      WHERE p.customer_id=? AND p.event_id=? AND p.admitted>0 AND s.vendor_id=? AND s.status='APPROVED'`,
      )
      .get(req.user.id, eventId, req.params.id);
    if (!attended || ![1, 2, 3, 4, 5].includes(rating))
      return res.status(400).json({ error: 'Rate a maker at a festival you attended.' });
    db.prepare('INSERT OR REPLACE INTO feedback VALUES (?,?,?,?,?)').run(
      req.user.id,
      req.params.id,
      eventId,
      rating,
      String(comment || '').slice(0, 500),
    );
    res.json({ ok: true });
  });
  app.put('/api/v1/saved/:event', auth, role('CUSTOMER'), (req, res) => {
    const id = req.params.event;
    if (!db.prepare("SELECT 1 FROM events WHERE id=? AND visibility='PUBLIC'").get(id))
      return res.status(404).json({ error: 'Unknown festival.' });
    db.prepare(
      req.body.save
        ? 'INSERT OR IGNORE INTO saved_events(customer_id,event_id) VALUES(?,?)'
        : 'DELETE FROM saved_events WHERE customer_id=? AND event_id=?',
    ).run(req.user.id, id);
    res.json({ saved: !!req.body.save });
  });

  app.get('/api/v1/collection', auth, role('VENDOR', 'CUSTOMER'), (req, res) => {
    const user = req.user;
    const makers = db
      .prepare(
        'SELECT u.id,u.business_name FROM users u JOIN follows f ON u.id=f.vendor_id WHERE f.customer_id=? AND u.active=1',
      )
      .all(user.id);
    const saved = db
      .prepare(
        'SELECT e.slug,e.title,e.start_date,e.status,e.id FROM saved_events s JOIN events e ON s.event_id=e.id WHERE s.customer_id=?',
      )
      .all(user.id);
    const suggested = db
      .prepare(
        `SELECT e.slug,e.title,e.start_date,e.city,e.category,
      EXISTS(SELECT 1 FROM follows f JOIN stall_registrations s ON s.vendor_id=f.vendor_id WHERE f.customer_id=? AND s.event_id=e.id AND s.status='APPROVED') AS following
      FROM events e WHERE ${liveSql}
      AND (?!='VENDOR' OR (${openBoothSql}))
      AND NOT EXISTS (SELECT 1 FROM stall_registrations r WHERE r.event_id=e.id AND r.vendor_id=?)
      ORDER BY following DESC,(e.city=?) DESC,(e.category=?) DESC,e.start_date LIMIT 4`,
      )
      .all(user.id, user.role, user.id, user.city, user.category_focus);
    res.json({ makers, saved, suggested });
  });
}

export function sendReminders() {
  const tomorrow = new Date(Date.parse(today()) + 86400000).toISOString().slice(0, 10);
  const rows = db
    .prepare(
      `SELECT s.customer_id,e.id,e.start_date,e.title,e.venue,u.full_name,u.email FROM saved_events s
    JOIN users u ON u.id=s.customer_id JOIN events e ON e.id=s.event_id
    WHERE ${liveSql} AND e.start_date=? AND s.reminded_for IS NOT e.start_date AND u.active=1`,
    )
    .all(tomorrow);
  for (const r of rows) {
    db.prepare('UPDATE saved_events SET reminded_for=? WHERE customer_id=? AND event_id=?').run(
      r.start_date,
      r.customer_id,
      r.id,
    );
    void sendNotification({
      to: r.email,
      name: r.full_name,
      subject: 'Tomorrow · ' + r.title,
      body: r.venue + ' · ' + r.start_date,
    });
  }
}
