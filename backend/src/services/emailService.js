import nodemailer from 'nodemailer';

function isPlaceholder(value = '') {
  const v = String(value).trim().toLowerCase();
  return (
    !v ||
    v.startsWith('your-') ||
    v.includes('example.com') ||
    v === 'xxxx-xxxx-xxxx-xxxx' ||
    v === 'replace-me'
  );
}

function getWebhookConfig() {
  const url = (process.env.EMAIL_WEBHOOK_URL || '').trim();
  const secret = (process.env.EMAIL_WEBHOOK_SECRET || '').trim();
  if (isPlaceholder(url) || !/^https?:\/\//i.test(url)) return null;
  return { url, secret };
}

function getBrevoConfig() {
  const apiKey = (process.env.BREVO_API_KEY || '').trim();
  const senderEmail = (
    process.env.BREVO_SENDER_EMAIL ||
    process.env.SMTP_USER ||
    process.env.EMAIL_USER ||
    process.env.GMAIL_USER ||
    ''
  ).trim();
  const senderName = (process.env.BREVO_SENDER_NAME || 'EquipCare').trim();

  if (isPlaceholder(apiKey)) return null;
  return { apiKey, senderEmail, senderName };
}

function getResendConfig() {
  const apiKey = (process.env.RESEND_API_KEY || '').trim();
  const from = (process.env.RESEND_FROM || process.env.SMTP_FROM || 'EquipCare <onboarding@resend.dev>').trim();

  if (isPlaceholder(apiKey)) return null;
  return { apiKey, from };
}

function getSmtpConfig() {
  const user = (process.env.SMTP_USER || process.env.EMAIL_USER || process.env.GMAIL_USER || '').trim();
  const rawPass = (process.env.SMTP_PASS || process.env.EMAIL_PASS || process.env.GMAIL_APP_PASSWORD || '').trim();
  const explicitHost = (process.env.SMTP_HOST || process.env.EMAIL_HOST || '').trim();
  const explicitPort = Number(process.env.SMTP_PORT || process.env.EMAIL_PORT || 0);
  const explicitSecure = process.env.SMTP_SECURE;
  const from = (process.env.SMTP_FROM || process.env.EMAIL_FROM || '').trim();

  if (isPlaceholder(user) || isPlaceholder(rawPass)) {
    return null;
  }

  const lowerUser = user.toLowerCase();
  let host = explicitHost;
  let port = explicitPort;
  let secure = explicitSecure === 'true';

  if (!host) {
    if (lowerUser.endsWith('@gmail.com') || lowerUser.endsWith('@googlemail.com')) {
      host = 'smtp.gmail.com';
      port = port || 465;
      secure = explicitSecure ? explicitSecure === 'true' : port === 465;
    } else if (
      lowerUser.endsWith('@outlook.com') ||
      lowerUser.endsWith('@hotmail.com') ||
      lowerUser.endsWith('@live.com')
    ) {
      host = 'smtp-mail.outlook.com';
      port = port || 587;
      secure = explicitSecure ? explicitSecure === 'true' : port === 465;
    } else {
      return null;
    }
  } else {
    port = port || (secure ? 465 : 587);
    if (explicitSecure === undefined) {
      secure = port === 465;
    }
  }

  // Gmail App Passwords are often copied as 4 space-separated groups ("abcd efgh ijkl mnop").
  const isGmail = host.toLowerCase().includes('gmail');
  const pass = isGmail && /^[a-z0-9]{4}(?:\s[a-z0-9]{4}){3}$/i.test(rawPass)
    ? rawPass.replace(/\s+/g, '')
    : rawPass;

  return {
    host,
    port,
    secure,
    auth: { user, pass },
    from: from || `"EquipCare" <${user}>`,
  };
}

export function isEmailConfigured() {
  if (getWebhookConfig()) return true;
  const brevo = getBrevoConfig();
  if (brevo && !isPlaceholder(brevo.senderEmail)) return true;
  if (getResendConfig()) return true;
  return Boolean(getSmtpConfig());
}

function escapeHtml(value = '') {
  return String(value)
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

function buildOtpEmailContent({ fullName = 'there', otpCode, purpose = 'verify' }) {
  const isReset = purpose === 'reset';
  const subject = isReset
    ? `EquipCare — Password reset code: ${otpCode}`
    : `EquipCare — Your verification code is ${otpCode}`;

  const heading = isReset ? 'Reset your password' : 'Verify your email address';
  const intro = isReset
    ? 'Use the one-time code below to reset your EquipCare password.'
    : 'Use the verification code below to finish creating your EquipCare account.';

  const safeName = escapeHtml(fullName || 'there');
  const safeOtp = escapeHtml(otpCode);

  const text = [
    `Hi ${fullName || 'there'},`,
    '',
    intro,
    '',
    `Your verification code: ${otpCode}`,
    '',
    'This code expires in 10 minutes.',
    'If you did not request this email, you can safely ignore it.',
    '',
    '— EquipCare',
  ].join('\n');

  const html = `
    <div style="font-family: 'Segoe UI', Arial, sans-serif; background:#F7F8F5; padding:32px 16px; color:#172524;">
      <div style="max-width:480px; margin:0 auto; background:#FFFFFF; border:1px solid #EAECE8; border-radius:16px; overflow:hidden;">
        <div style="background:#11958F; padding:20px 24px;">
          <div style="font-size:18px; font-weight:700; color:#FFFFFF; letter-spacing:-0.01em;">EquipCare</div>
          <div style="font-size:12px; color:#DDF5F2; margin-top:2px;">Equipment & Maintenance Platform</div>
        </div>
        <div style="padding:28px 24px;">
          <h2 style="margin:0 0 8px; font-size:20px; font-weight:700; color:#172524;">${heading}</h2>
          <p style="margin:0 0 20px; font-size:14px; line-height:1.5; color:#43504F;">
            Hi ${safeName},<br />${intro}
          </p>
          <div style="background:#EEF7F5; border:1px solid #BFE5D9; border-radius:12px; padding:18px; text-align:center; margin-bottom:20px;">
            <div style="font-size:11px; font-weight:700; letter-spacing:0.12em; text-transform:uppercase; color:#087E78; margin-bottom:6px;">
              One-Time Code
            </div>
            <div style="font-family: Consolas, 'Courier New', monospace; font-size:30px; font-weight:700; letter-spacing:0.22em; color:#172524;">
              ${safeOtp}
            </div>
          </div>
          <p style="margin:0; font-size:12px; line-height:1.5; color:#7B8786;">
            This code is valid for <strong>10 minutes</strong>. If you didn't request this, you can safely ignore this message.
          </p>
        </div>
      </div>
    </div>
  `;

  return { subject, text, html };
}

async function sendViaWebhook({ cfg, to, subject, text, html }) {
  const resp = await fetch(cfg.url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    redirect: 'follow',
    body: JSON.stringify({
      secret: cfg.secret,
      to,
      subject,
      text,
      html,
    }),
  });

  const rawBody = await resp.text();
  if (!resp.ok) {
    const err = new Error(`Failed to send verification email via webhook: HTTP ${resp.status}`);
    err.status = 502;
    throw err;
  }

  const contentType = resp.headers.get('content-type') || '';
  if (contentType.includes('text/html') || rawBody.trim().startsWith('<!DOCTYPE') || rawBody.trim().startsWith('<html')) {
    const err = new Error(
      'Email script returned an HTML login page. In Google Apps Script Deploy settings, set "Who has access" to "Anyone".'
    );
    err.status = 502;
    throw err;
  }

  try {
    const parsed = JSON.parse(rawBody);
    if (parsed && parsed.ok === false) {
      const err = new Error(parsed.error || 'Email webhook rejected the request.');
      err.status = 502;
      throw err;
    }
    return parsed;
  } catch (err) {
    if (err.status) throw err;
    return { ok: true, rawBody };
  }
}

async function sendViaBrevo({ cfg, to, fullName, subject, text, html }) {
  if (isPlaceholder(cfg.senderEmail)) {
    const err = new Error('Set BREVO_SENDER_EMAIL (your verified sender email in Brevo) alongside BREVO_API_KEY.');
    err.status = 503;
    throw err;
  }

  const resp = await fetch('https://api.brevo.com/v3/smtp/email', {
    method: 'POST',
    headers: {
      accept: 'application/json',
      'content-type': 'application/json',
      'api-key': cfg.apiKey,
    },
    body: JSON.stringify({
      sender: { name: cfg.senderName, email: cfg.senderEmail },
      to: [{ email: to, name: fullName || to }],
      subject,
      textContent: text,
      htmlContent: html,
    }),
  });

  if (!resp.ok) {
    let details = `HTTP ${resp.status}`;
    try {
      const payload = await resp.json();
      details = payload?.message || payload?.code || details;
    } catch {
      // ignore non-JSON body
    }
    const err = new Error(`Failed to send verification email via Brevo: ${details}`);
    err.status = 502;
    throw err;
  }

  return resp.json();
}

async function sendViaResend({ cfg, to, subject, text, html }) {
  const resp = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${cfg.apiKey}`,
    },
    body: JSON.stringify({
      from: cfg.from,
      to: [to],
      subject,
      text,
      html,
    }),
  });

  if (!resp.ok) {
    let details = `HTTP ${resp.status}`;
    try {
      const payload = await resp.json();
      details = payload?.message || payload?.error || details;
    } catch {
      // ignore non-JSON body
    }
    const err = new Error(`Failed to send verification email via Resend: ${details}`);
    err.status = 502;
    throw err;
  }

  return resp.json();
}

async function sendViaSmtp({ cfg, to, subject, text, html }) {
  try {
    const transporter = nodemailer.createTransport({
      host: cfg.host,
      port: cfg.port,
      secure: cfg.secure,
      auth: cfg.auth,
      connectionTimeout: 10000,
      greetingTimeout: 10000,
      socketTimeout: 10000,
    });

    const info = await transporter.sendMail({
      from: cfg.from,
      to,
      subject,
      text,
      html,
    });

    if (!info.accepted || info.accepted.length === 0) {
      const err = new Error('The email server did not accept the recipient address.');
      err.status = 502;
      throw err;
    }

    return info;
  } catch (err) {
    if (err.status) throw err;
    console.error('SMTP email error:', err.message);
    const isTimeout =
      err.code === 'ETIMEDOUT' ||
      err.code === 'ESOCKET' ||
      /timeout/i.test(err.message || '');
    const wrapped = new Error(
      err.code === 'EAUTH'
        ? 'Email authentication failed. Check SMTP_USER and SMTP_PASS.'
        : isTimeout
          ? 'SMTP connection timed out (Railway blocks outbound SMTP ports 465/587 on Free/Trial plans). Add BREVO_API_KEY and BREVO_SENDER_EMAIL in Railway Variables to send via HTTPS.'
          : `Failed to send verification email: ${err.message}`
    );
    wrapped.status = 502;
    throw wrapped;
  }
}

/**
 * Sends a 6-digit OTP verification or password reset email.
 * Prefers HTTPS email APIs (Brevo / Resend on port 443, compatible with Railway Free/Trial/Hobby)
 * and falls back to SMTP (Nodemailer) when configured.
 */
export async function sendOtpEmail({ to, fullName = 'there', otpCode, purpose = 'verify' }) {
  const { subject, text, html } = buildOtpEmailContent({ fullName, otpCode, purpose });

  const webhookCfg = getWebhookConfig();
  if (webhookCfg) {
    return sendViaWebhook({ cfg: webhookCfg, to, subject, text, html });
  }

  const brevoCfg = getBrevoConfig();
  if (brevoCfg) {
    return sendViaBrevo({ cfg: brevoCfg, to, fullName, subject, text, html });
  }

  const resendCfg = getResendConfig();
  if (resendCfg) {
    return sendViaResend({ cfg: resendCfg, to, subject, text, html });
  }

  const smtpCfg = getSmtpConfig();
  if (smtpCfg) {
    return sendViaSmtp({ cfg: smtpCfg, to, subject, text, html });
  }

  const err = new Error(
    'Email service is not configured yet. Set BREVO_API_KEY + BREVO_SENDER_EMAIL (recommended for Railway) or SMTP_USER + SMTP_PASS.'
  );
  err.status = 503;
  throw err;
}
