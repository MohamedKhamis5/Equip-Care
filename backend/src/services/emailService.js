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

/**
 * Sends a 6-digit OTP verification or password reset email to the recipient inbox.
 * Throws an error with `.status` when SMTP is unconfigured or delivery fails.
 */
export async function sendOtpEmail({ to, fullName = 'there', otpCode, purpose = 'verify' }) {
  const cfg = getSmtpConfig();
  if (!cfg) {
    const err = new Error(
      'Email service is not configured yet. Set SMTP_USER and SMTP_PASS in backend/.env to deliver OTP codes.'
    );
    err.status = 503;
    throw err;
  }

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

  try {
    const transporter = nodemailer.createTransport({
      host: cfg.host,
      port: cfg.port,
      secure: cfg.secure,
      auth: cfg.auth,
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
    const wrapped = new Error(
      err.code === 'EAUTH'
        ? 'Email authentication failed. Check SMTP_USER and SMTP_PASS (Gmail App Password) in backend/.env.'
        : `Failed to send verification email: ${err.message}`
    );
    wrapped.status = 502;
    throw wrapped;
  }
}
