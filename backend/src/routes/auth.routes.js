import crypto from 'node:crypto';
import express from 'express';
import bcrypt from 'bcryptjs';
import db from '../db/connection.js';
import { authenticate, signAuthToken } from '../middleware/auth.js';
import { encryptSensitive } from '../utils/crypto.js';
import { isEmailConfigured, sendOtpEmail } from '../services/emailService.js';
import { getGoogleClientId, verifyGoogleUser } from '../services/googleAuthService.js';

const router = express.Router();

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function generateOtp() {
  return String(crypto.randomInt(100000, 1000000));
}

function getOtpExpiryIso() {
  return new Date(Date.now() + 10 * 60 * 1000).toISOString();
}

function formatUserResponse(u) {
  return {
    id: u.id,
    fullName: u.full_name,
    email: u.email,
    role: u.role,
    specialization: u.specialization || '',
    status: u.status,
    registeredAt: u.registered_at,
  };
}

// GET /api/auth/config (Public OAuth/email capabilities without exposing secrets)
router.get('/config', (_req, res) => {
  const googleClientId = getGoogleClientId();
  return res.json({
    googleClientId,
    googleEnabled: Boolean(googleClientId),
    emailEnabled: isEmailConfigured(),
  });
});

// POST /api/auth/register — public self-registration always creates a 'User' account and sends real email OTP
router.post('/register', async (req, res) => {
  try {
    const { fullName, email, password, confirmPassword } = req.body || {};
    const trimmedName = String(fullName || '').trim();
    const normalizedEmail = String(email || '').trim().toLowerCase();

    if (!trimmedName || !normalizedEmail || !password) {
      return res.status(400).json({ error: 'Full name, email, and password are required.' });
    }
    if (!EMAIL_REGEX.test(normalizedEmail)) {
      return res.status(400).json({ error: 'Please enter a valid email address.' });
    }
    if (confirmPassword !== undefined && password !== confirmPassword) {
      return res.status(400).json({ error: 'Passwords do not match.' });
    }
    if (String(password).length < 6) {
      return res.status(400).json({ error: 'Password must be at least 6 characters.' });
    }

    const existing = db
      .prepare('SELECT id, email_verified FROM users WHERE lower(email) = lower(?)')
      .get(normalizedEmail);
    if (existing && existing.email_verified === 1) {
      return res.status(409).json({ error: 'An account with this email already exists.' });
    }

    const passwordHash = await bcrypt.hash(password, 10);
    const otpCode = generateOtp();
    const otpExpiresAt = getOtpExpiryIso();
    const registeredAt = new Date().toLocaleDateString('en-US', {
      month: 'short',
      day: '2-digit',
      year: 'numeric',
    });

    // Send verification OTP email before committing the account so failed delivery leaves no orphan account.
    await sendOtpEmail({
      to: normalizedEmail,
      fullName: trimmedName,
      otpCode,
      purpose: 'verify',
    });

    if (existing) {
      db.prepare(`
        UPDATE users
        SET full_name = ?, password_hash = ?, role = 'User', specialization = '',
            status = 'Active', email_verified = 0, otp_code = ?, otp_expires_at = ?, registered_at = ?
        WHERE id = ?
      `).run(trimmedName, passwordHash, otpCode, otpExpiresAt, registeredAt, existing.id);
    } else {
      db.prepare(`
        INSERT INTO users
          (full_name, email, password_hash, role, specialization, phone_encrypted, status, email_verified, otp_code, otp_expires_at, registered_at)
        VALUES (?, ?, ?, 'User', '', ?, 'Active', 0, ?, ?, ?)
      `).run(trimmedName, normalizedEmail, passwordHash, encryptSensitive(''), otpCode, otpExpiresAt, registeredAt);
    }

    return res.status(201).json({
      requiresOtp: true,
      email: normalizedEmail,
      message: 'Account created! Please enter the verification code sent to your email.',
    });
  } catch (err) {
    return res.status(err.status || 500).json({ error: err.message || 'Registration failed.' });
  }
});

// POST /api/auth/verify-otp
router.post('/verify-otp', (req, res) => {
  const { email, otp } = req.body || {};
  const normalizedEmail = String(email || '').trim().toLowerCase();
  const submittedOtp = String(otp || '').trim();

  if (!normalizedEmail || !submittedOtp) {
    return res.status(400).json({ error: 'Email and OTP code are required.' });
  }

  const user = db.prepare('SELECT * FROM users WHERE lower(email) = lower(?)').get(normalizedEmail);
  if (!user) return res.status(404).json({ error: 'Account not found.' });

  if (user.status !== 'Active') {
    return res.status(403).json({ error: 'This account is currently inactive. Contact an administrator.' });
  }
  if (!user.otp_code || String(user.otp_code) !== submittedOtp) {
    return res.status(400).json({ error: 'Invalid verification code. Please check your email and try again.' });
  }
  if (!user.otp_expires_at || new Date(user.otp_expires_at).getTime() < Date.now()) {
    return res.status(400).json({ error: 'Verification code expired. Please request a new code.' });
  }

  db.prepare('UPDATE users SET email_verified = 1, otp_code = NULL, otp_expires_at = NULL WHERE id = ?').run(user.id);
  const verifiedUser = db.prepare('SELECT * FROM users WHERE id = ?').get(user.id);
  const token = signAuthToken(verifiedUser);
  return res.json({ token, user: formatUserResponse(verifiedUser) });
});

// POST /api/auth/resend-otp
router.post('/resend-otp', async (req, res) => {
  try {
    const normalizedEmail = String(req.body?.email || '').trim().toLowerCase();
    if (!normalizedEmail) {
      return res.status(400).json({ error: 'Email is required.' });
    }

    const user = db.prepare('SELECT * FROM users WHERE lower(email) = lower(?)').get(normalizedEmail);
    if (!user) return res.status(404).json({ error: 'Account not found.' });
    if (user.email_verified === 1) {
      return res.status(400).json({ error: 'This email is already verified. You can sign in directly.' });
    }

    const otpCode = generateOtp();
    const otpExpiresAt = getOtpExpiryIso();

    await sendOtpEmail({
      to: user.email,
      fullName: user.full_name,
      otpCode,
      purpose: 'verify',
    });

    db.prepare('UPDATE users SET otp_code = ?, otp_expires_at = ? WHERE id = ?').run(otpCode, otpExpiresAt, user.id);
    return res.json({ message: 'A new verification code has been sent to your email.' });
  } catch (err) {
    return res.status(err.status || 500).json({ error: err.message || 'Failed to resend verification code.' });
  }
});

// POST /api/auth/login
router.post('/login', async (req, res) => {
  try {
    const { email, password } = req.body || {};
    const normalizedEmail = String(email || '').trim().toLowerCase();
    if (!normalizedEmail || !password) {
      return res.status(400).json({ error: 'Email and password are required.' });
    }

    const user = db.prepare('SELECT * FROM users WHERE lower(email) = lower(?)').get(normalizedEmail);
    if (!user) {
      return res.status(401).json({ error: 'Invalid email or password.' });
    }

    const valid = await bcrypt.compare(password, user.password_hash);
    if (!valid) {
      return res.status(401).json({ error: 'Invalid email or password.' });
    }

    if (user.status !== 'Active') {
      return res.status(403).json({ error: 'This account is currently inactive. Contact an administrator.' });
    }

    if (!user.email_verified) {
      const otpCode = generateOtp();
      const otpExpiresAt = getOtpExpiryIso();

      await sendOtpEmail({
        to: user.email,
        fullName: user.full_name,
        otpCode,
        purpose: 'verify',
      });

      db.prepare('UPDATE users SET otp_code = ?, otp_expires_at = ? WHERE id = ?').run(otpCode, otpExpiresAt, user.id);
      return res.status(200).json({
        requiresOtp: true,
        email: user.email,
        message: 'Please verify your email with the code sent to your inbox.',
      });
    }

    const token = signAuthToken(user);
    return res.json({ token, user: formatUserResponse(user) });
  } catch (err) {
    return res.status(err.status || 500).json({ error: err.message || 'Unable to sign in.' });
  }
});

// POST /api/auth/google — real Google OAuth verification; new sign-ups always start as 'User'
router.post('/google', async (req, res) => {
  try {
    const { credential, accessToken } = req.body || {};
    const googleProfile = await verifyGoogleUser({ credential, accessToken });

    let user = db.prepare('SELECT * FROM users WHERE lower(email) = lower(?)').get(googleProfile.email);

    if (!user) {
      const randomSecret = crypto.randomBytes(32).toString('hex');
      const passwordHash = await bcrypt.hash(randomSecret, 10);
      const registeredAt = new Date().toLocaleDateString('en-US', {
        month: 'short',
        day: '2-digit',
        year: 'numeric',
      });
      const info = db.prepare(`
        INSERT INTO users (full_name, email, password_hash, role, specialization, phone_encrypted, status, email_verified, registered_at)
        VALUES (?, ?, ?, 'User', '', ?, 'Active', 1, ?)
      `).run(
        googleProfile.fullName,
        googleProfile.email,
        passwordHash,
        encryptSensitive(''),
        registeredAt
      );
      user = db.prepare('SELECT * FROM users WHERE id = ?').get(info.lastInsertRowid);
    } else if (!user.email_verified) {
      db.prepare('UPDATE users SET email_verified = 1, otp_code = NULL, otp_expires_at = NULL WHERE id = ?').run(user.id);
      user = db.prepare('SELECT * FROM users WHERE id = ?').get(user.id);
    }

    if (user.status !== 'Active') {
      return res.status(403).json({ error: 'This account is inactive. Contact an administrator.' });
    }

    const token = signAuthToken(user);
    return res.json({ token, user: formatUserResponse(user) });
  } catch (err) {
    return res.status(err.status || 401).json({ error: err.message || 'Google authentication failed.' });
  }
});

// POST /api/auth/forgot-password
router.post('/forgot-password', async (req, res) => {
  try {
    const normalizedEmail = String(req.body?.email || '').trim().toLowerCase();
    if (!normalizedEmail) {
      return res.status(400).json({ error: 'Email is required.' });
    }

    const user = db.prepare('SELECT id, full_name, email FROM users WHERE lower(email) = lower(?)').get(normalizedEmail);
    if (!user) {
      return res.status(404).json({ error: 'No account found with that email.' });
    }

    const otpCode = generateOtp();
    const otpExpiresAt = getOtpExpiryIso();

    await sendOtpEmail({
      to: user.email,
      fullName: user.full_name,
      otpCode,
      purpose: 'reset',
    });

    db.prepare('UPDATE users SET otp_code = ?, otp_expires_at = ? WHERE id = ?').run(otpCode, otpExpiresAt, user.id);

    return res.json({
      message: 'Password reset code sent to your email.',
      email: user.email,
    });
  } catch (err) {
    return res.status(err.status || 500).json({ error: err.message || 'Could not send reset code.' });
  }
});

// POST /api/auth/reset-password
router.post('/reset-password', async (req, res) => {
  const { email, otp, newPassword } = req.body || {};
  const normalizedEmail = String(email || '').trim().toLowerCase();
  const submittedOtp = String(otp || '').trim();

  const user = db.prepare('SELECT * FROM users WHERE lower(email) = lower(?)').get(normalizedEmail);
  if (!user) return res.status(404).json({ error: 'Account not found.' });

  if (!submittedOtp || !user.otp_code || String(user.otp_code) !== submittedOtp) {
    return res.status(400).json({ error: 'Invalid reset code.' });
  }
  if (!user.otp_expires_at || new Date(user.otp_expires_at).getTime() < Date.now()) {
    return res.status(400).json({ error: 'Reset code expired. Please request a new code.' });
  }
  if (!newPassword || String(newPassword).length < 6) {
    return res.status(400).json({ error: 'New password must be at least 6 characters.' });
  }

  const hash = await bcrypt.hash(newPassword, 10);
  db.prepare('UPDATE users SET password_hash = ?, email_verified = 1, otp_code = NULL, otp_expires_at = NULL WHERE id = ?').run(hash, user.id);
  return res.json({ message: 'Password updated successfully. You can now sign in.' });
});

// GET /api/auth/me
router.get('/me', authenticate, (req, res) => {
  const unreadNotifications = db
    .prepare('SELECT COUNT(*) as c FROM notifications WHERE user_id = ? AND is_read = 0')
    .get(req.user.id).c;

  let repairRequestsBadge = 0;
  if (req.user.role === 'User') {
    repairRequestsBadge = db
      .prepare("SELECT COUNT(*) as c FROM maintenance_requests WHERE user_id = ? AND status NOT IN ('Completed', 'Closed')")
      .get(req.user.id).c;
  } else if (req.user.role === 'Maintenance Staff') {
    repairRequestsBadge = db
      .prepare("SELECT COUNT(*) as c FROM maintenance_requests WHERE assigned_staff_id = ? AND status NOT IN ('Completed', 'Closed')")
      .get(req.user.id).c;
  } else if (req.user.role === 'Admin') {
    repairRequestsBadge = db
      .prepare("SELECT COUNT(*) as c FROM maintenance_requests WHERE assigned_staff_id IS NULL AND status = 'Waiting'")
      .get().c;
  }

  return res.json({
    user: {
      id: req.user.id,
      fullName: req.user.full_name,
      email: req.user.email,
      role: req.user.role,
      specialization: req.user.specialization,
      status: req.user.status,
    },
    badges: {
      unreadNotifications,
      repairRequestsBadge,
    },
  });
});

export default router;
