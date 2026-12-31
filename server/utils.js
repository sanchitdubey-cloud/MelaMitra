import crypto from 'node:crypto';
import { getSetting } from './db.js';
import { today } from './events.js';

export const PASS_TIERS = {
  GENERAL: { mult: 1.0, gate: 'Gate A — Main Heritage Arch', label: 'General Entry' },
  FAMILY: { mult: 3.0, gate: 'Gate B — Swadeshi Family Lane', label: 'Family Pass (4 Members)' },
  VIP_ARTISAN: { mult: 4.5, gate: 'Gate V — Royal Artisan Lounge', label: 'VIP Artisan Lounge' },
};

export function slugify(text) {
  return (
    text
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '') +
    '-' +
    crypto.randomBytes(2).toString('hex')
  );
}

export function generatePassCode() {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let suffix = '';
  for (let i = 0; i < 6; i++) suffix += chars[crypto.randomInt(chars.length)];
  return `MM-PASS-${today().slice(0, 4)}-${suffix}`;
}

export function parseLayout(raw, totalStalls = 40) {
  let parsed;
  try {
    parsed = JSON.parse(raw || '{}');
  } catch {
    parsed = {};
  }
  if (totalStalls === 1 && parsed?.floors?.length !== 1) {
    return {
      cols: 1,
      entryGate: 'Main gate',
      stageLabel: 'Stage',
      floors: [{ id: 'F-1', name: 'Ground floor', color: '#0D7A5F', stalls: 1 }],
      notes: '',
    };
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
  } catch {
    /* fallback */
  }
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

export function canVendorSeeCustomerCount() {
  return getSetting('allow_vendor_see_customer_count', 'true') === 'true';
}

export const MAX_PAGE = 1000;
export const MAX_LIMIT = 24;
export const MAX_QUERY_LEN = 120;

export function parsePositiveInt(value, fallback, max = Number.MAX_SAFE_INTEGER) {
  const n = Number(value);
  if (!Number.isFinite(n) || n < 1) return fallback;
  return Math.min(max, Math.trunc(n));
}

export function isValidIsoDate(value) {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const d = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === value;
}

export function isValidCoord(lat, lng) {
  return (
    Number.isFinite(lat) &&
    Number.isFinite(lng) &&
    lat >= -90 &&
    lat <= 90 &&
    lng >= -180 &&
    lng <= 180
  );
}

export function isValidPositiveId(value) {
  return /^\d+$/.test(String(value ?? '')) && Number(value) >= 1 && Number(value) <= Number.MAX_SAFE_INTEGER;
}

export function toCsv(rows) {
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
