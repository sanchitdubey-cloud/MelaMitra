import { db } from './db.js';

/**
 * Logs every notification in the SQLite outbox so users & admins can inspect
 * live booking confirmations and OTP dispatches. If BREVO_API_KEY is set,
 * also dispatches via Brevo HTTPS API (port 443).
 */
export async function sendNotification({ to, name = '', subject, body }) {
  let channel = 'EMAIL_LOG';
  let status = 'DELIVERED';

  const apiKey = process.env.BREVO_API_KEY;
  if (apiKey && apiKey.trim()) {
    try {
      const resp = await fetch('https://api.brevo.com/v3/smtp/email', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'api-key': apiKey.trim(),
        },
        body: JSON.stringify({
          sender: {
            email: process.env.MAIL_FROM || 'no-reply@utsavhaat.in',
            name: process.env.MAIL_FROM_NAME || 'UtsavHaat Festival',
          },
          to: [{ email: to, name: name || to }],
          subject,
          htmlContent: `<div style="font-family:sans-serif;padding:24px;background:#fbf6ec;color:#171933;border-radius:12px;">
            <h2 style="color:#e85d04;margin-top:0;">UtsavHaat — Make in India</h2>
            <p>${body.replace(/\n/g, '<br/>')}</p>
            <hr style="border:none;border-top:1px solid #d4a03744;margin:20px 0;" />
            <small style="color:#666;">Celebrate Craft. Open Your Gate. Support Swadeshi.</small>
          </div>`,
        }),
      });
      channel = resp.ok ? 'BREVO_HTTPS' : 'EMAIL_LOG_FALLBACK';
      status = resp.ok ? 'SENT_HTTPS' : `FALLBACK_HTTP_${resp.status}`;
    } catch {
      channel = 'EMAIL_LOG_FALLBACK';
      status = 'FALLBACK_OFFLINE';
    }
  }

  db.prepare(`
    INSERT INTO notifications (recipient_email, recipient_name, channel, subject, body, status)
    VALUES (?, ?, ?, ?, ?, ?)
  `).run(to, name, channel, subject, body, status);

  return { channel, status };
}
