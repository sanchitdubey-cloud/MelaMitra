import 'dotenv/config';
import { pathToFileURL } from 'node:url';
import path from 'node:path';
import fs from 'node:fs';
import express from 'express';
import cors from 'cors';

import { db, initDatabase } from './db.js';
import { transaction } from './events.js';
import { initInventory, importInventory } from './inventory.js';
import { initAdmission } from './admission.js';
import { initCommunity, communityRoutes, sendReminders } from './community.js';
import { initOperations, operationsRoutes, releaseScheduled } from './operations.js';
import { isBrevoConfigured, flushNotifications } from './notify.js';
import { authRoutes, optionalAuth, requireAdminPerm, requireAuth, requireRole } from './auth.js';
import { eventRoutes } from './routes/events.js';
import { stallRoutes } from './routes/stalls.js';
import { passAndPortalRoutes } from './routes/passes.js';
import { adminRoutes } from './routes/admin.js';
import { parseLayout } from './utils.js';

initDatabase();
initInventory();
initAdmission();
initCommunity();
initOperations();

transaction(() => {
  for (const e of db
    .prepare('SELECT * FROM events WHERE NOT EXISTS (SELECT 1 FROM booths WHERE event_id=events.id)')
    .all()) {
    try {
      importInventory(e, parseLayout(e.layout_json, e.total_stalls));
    } catch (err) {
      if (err.status !== 409) throw err;
      db.prepare('UPDATE events SET inventory_review=1 WHERE id=?').run(e.id);
    }
  }
});

export const app = express();
const PORT = Number(process.env.PORT || 3001);

app.use(cors({ origin: true, credentials: true }));
app.use(express.json({ limit: '10mb' }));

// Register all domain route modules
authRoutes(app);
eventRoutes(app);
stallRoutes(app);
passAndPortalRoutes(app);
adminRoutes(app);
communityRoutes(app, { requireAuth, requireRole, optionalAuth });
operationsRoutes(app, { requireAuth, requireRole, requireAdminPerm });

// Return JSON 404 for unknown API routes instead of falling through to SPA HTML
app.all('/api/{*splat}', (_req, res) => {
  res.status(404).json({ error: 'API endpoint not found.' });
});

// Centralized error handler mounted AFTER all routes
app.use((error, _req, res, _next) => {
  if (error?.status === 409) return res.status(409).json({ error: error.message });
  console.error('[MelaMitra API Error]', error);
  res.status(error?.status || 500).json({ error: 'Internal server error.' });
});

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

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const server = app.listen(PORT, () => {
    setInterval(() => flushNotifications().catch((e) => console.error('Notification worker', e.message)), 5000).unref();
    releaseScheduled();
    setInterval(releaseScheduled, 60_000).unref();
    sendReminders();
    setInterval(sendReminders, 30 * 60_000).unref();
    console.log(
      `🪔 MelaMitra API server running at http://localhost:${PORT} (Email: ${isBrevoConfigured() ? 'Brevo HTTPS API' : 'In-App Log'})`,
    );
  });

  const shutdown = (signal) => {
    console.log(`[MelaMitra] Received ${signal}, shutting down gracefully...`);
    server.close(() => {
      db.close();
      process.exit(0);
    });
  };
  process.on('SIGINT', () => shutdown('SIGINT'));
  process.on('SIGTERM', () => shutdown('SIGTERM'));
}
