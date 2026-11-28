function isPlaceholder(value = '') {
  const v = String(value).trim().toLowerCase();
  return !v || v.startsWith('your-') || v === 'replace-me';
}

export function getGoogleClientId() {
  const clientId = (process.env.GOOGLE_CLIENT_ID || '').trim();
  return isPlaceholder(clientId) ? '' : clientId;
}

/**
 * Verifies a Google ID Token (`credential`) or OAuth2 Access Token (`accessToken`)
 * directly against Google's OAuth endpoints and returns the verified email and name.
 */
export async function verifyGoogleUser({ credential, accessToken }) {
  const clientId = getGoogleClientId();
  if (!clientId) {
    const err = new Error(
      'Google Sign-In is not configured yet. Set GOOGLE_CLIENT_ID in backend/.env.'
    );
    err.status = 503;
    throw err;
  }

  if (credential && typeof credential === 'string') {
    const resp = await fetch(
      `https://oauth2.googleapis.com/tokeninfo?id_token=${encodeURIComponent(credential)}`
    );
    if (!resp.ok) {
      const err = new Error('Invalid or expired Google credential.');
      err.status = 401;
      throw err;
    }
    const payload = await resp.json();
    const isVerified = payload.email_verified === true || payload.email_verified === 'true';
    if (payload.aud !== clientId || !payload.email || !isVerified) {
      const err = new Error('Google account verification failed.');
      err.status = 401;
      throw err;
    }
    return {
      email: String(payload.email).trim().toLowerCase(),
      fullName: String(payload.name || payload.email.split('@')[0]).trim(),
    };
  }

  if (accessToken && typeof accessToken === 'string') {
    const tokenInfoResp = await fetch(
      `https://www.googleapis.com/oauth2/v3/tokeninfo?access_token=${encodeURIComponent(accessToken)}`
    );
    if (!tokenInfoResp.ok) {
      const err = new Error('Invalid or expired Google access token.');
      err.status = 401;
      throw err;
    }
    const tokenInfo = await tokenInfoResp.json();
    if (tokenInfo.aud !== clientId && tokenInfo.azp !== clientId) {
      const err = new Error('Google token client mismatch.');
      err.status = 401;
      throw err;
    }

    const userInfoResp = await fetch('https://www.googleapis.com/oauth2/v3/userinfo', {
      headers: { Authorization: `Bearer ${accessToken}` },
    });
    if (!userInfoResp.ok) {
      const err = new Error('Unable to retrieve Google account profile.');
      err.status = 401;
      throw err;
    }
    const profile = await userInfoResp.json();
    const isVerified = profile.email_verified === true || profile.email_verified === 'true';
    if (!profile.email || !isVerified) {
      const err = new Error('Your Google account must have a verified email address.');
      err.status = 401;
      throw err;
    }

    return {
      email: String(profile.email).trim().toLowerCase(),
      fullName: String(profile.name || profile.email.split('@')[0]).trim(),
    };
  }

  const err = new Error('Google authentication token is required.');
  err.status = 400;
  throw err;
}
