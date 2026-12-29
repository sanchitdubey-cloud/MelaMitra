import { db } from './db.js';

const BREVO_API_URL = 'https://api.brevo.com/v3/smtp/email';

export function isBrevoConfigured() {
  return Boolean(process.env.BREVO_API_KEY && process.env.BREVO_API_KEY.trim());
}

/**
 * Dual-mode MelaMitra email notification service:
 * 1) Sends real branded HTML emails via Brevo HTTPS API (port 443) when BREVO_API_KEY is set.
 *    (Works everywhere including Railway, Render, Fly.io where outbound SMTP ports are blocked.)
 * 2) Always logs every message into SQLite `notifications` table for the in-app inbox.
 */
function escapeHtml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export async function sendNotification({ to, name = '', subject, body }) {
  let channel = 'EMAIL_LOG';
  let status = 'LOGGED_NO_API_KEY';

  const apiKey = (process.env.BREVO_API_KEY || '').trim();
  const fromEmail = (process.env.MAIL_FROM || 'no-reply@melamitra.in').trim();
  const fromName = (process.env.MAIL_FROM_NAME || 'MelaMitra').trim();

  if (apiKey) {
    try {
      const resp = await fetch(BREVO_API_URL, {
        method: 'POST',
        headers: {
          accept: 'application/json',
          'content-type': 'application/json',
          'api-key': apiKey,
        },
        body: JSON.stringify({
          sender: { name: fromName, email: fromEmail },
          to: [{ email: to, name: name || to }],
          subject,
          textContent: body,
          htmlContent: `
            <div style="font-family:'Plus Jakarta Sans',Arial,sans-serif;max-width:580px;margin:0 auto;background:#fbf6ec;border:1px solid #d4a03744;border-radius:16px;overflow:hidden;">
              <div style="background:#0f1020;padding:22px 28px;border-bottom:3px solid #e85d04;">
                <h1 style="margin:0;color:#f4d06f;font-size:22px;letter-spacing:1px;">MelaMitra</h1>
                <p style="margin:4px 0 0;color:#fbf6ec99;font-size:11px;text-transform:uppercase;letter-spacing:2px;">Celebrate Craft · Make in India</p>
              </div>
              <div style="padding:26px 28px;color:#171933;font-size:14px;line-height:1.65;">
                <h2 style="margin-top:0;color:#e85d04;font-size:18px;">${escapeHtml(subject)}</h2>
                <p style="white-space:pre-line;">${escapeHtml(body)}</p>
                <hr style="border:none;border-top:1px solid #d4a03744;margin:24px 0;" />
                <p style="margin:0;font-size:12px;color:#17193399;">Namaste from the <strong>MelaMitra</strong> team. Supporting independent Indian artisans &amp; small businesses.</p>
              </div>
            </div>
          `,
        }),
      });
      if (resp.ok) {
        const respData = await resp.json().catch(() => ({}));
        const msgId = respData?.messageId || 'accepted';
        channel = 'BREVO_HTTPS';
        status = `SENT (${msgId})`;
        console.log(`[MelaMitra Email] Sent via Brevo HTTPS API: "${subject}" -> ${to} | from=${fromEmail} | messageId=${msgId}`);
      } else {
        const errText = await resp.text().catch(() => '');
        channel = 'EMAIL_LOG_FALLBACK';
        status = `BREVO_HTTP_${resp.status}`;
        console.warn(`[MelaMitra Email] Brevo API error (${resp.status}): ${errText}`);
      }
    } catch (err) {
      channel = 'EMAIL_LOG_FALLBACK';
      status = 'FALLBACK_NETWORK_ERROR';
      console.warn(`[MelaMitra Email] Brevo request failed: ${err?.message || err}`);
    }
  } else {
    console.log(`[MelaMitra Email NO-OP] Set BREVO_API_KEY in .env to send live emails. Logged: "${subject}" -> ${to}`);
  }

  db.prepare(`
    INSERT INTO notifications (recipient_email, recipient_name, channel, subject, body, status)
    VALUES (?, ?, ?, ?, ?, ?)
  `).run(to, name, channel, subject, body, status);

  return { channel, status };
}
