import { useCallback, useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { GoogleIcon } from '../ui/BrandLogo';
import { api } from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { getHomeRouteForRole } from '../../utils/authRoutes';
import type { User } from '../../types';

interface GoogleTokenResponse {
  access_token?: string;
  error?: string;
  error_description?: string;
}

interface GoogleTokenClient {
  requestAccessToken: (overrideConfig?: { prompt?: string }) => void;
}

declare global {
  interface Window {
    google?: {
      accounts?: {
        oauth2?: {
          initTokenClient: (config: {
            client_id: string;
            scope: string;
            callback: (resp: GoogleTokenResponse) => void;
            error_callback?: (err: { type?: string }) => void;
          }) => GoogleTokenClient;
        };
      };
    };
  }
}

const GSI_SCRIPT_SRC = 'https://accounts.google.com/gsi/client';
let gsiLoadPromise: Promise<void> | null = null;

function loadGoogleIdentityScript(): Promise<void> {
  if (window.google?.accounts?.oauth2) {
    return Promise.resolve();
  }
  if (gsiLoadPromise) {
    return gsiLoadPromise;
  }

  gsiLoadPromise = new Promise((resolve, reject) => {
    const existing = document.querySelector<HTMLScriptElement>(`script[src="${GSI_SCRIPT_SRC}"]`);
    if (existing) {
      existing.addEventListener('load', () => resolve(), { once: true });
      existing.addEventListener('error', () => reject(new Error('Failed to load Google Sign-In script.')), { once: true });
      return;
    }

    const script = document.createElement('script');
    script.src = GSI_SCRIPT_SRC;
    script.async = true;
    script.defer = true;
    script.onload = () => resolve();
    script.onerror = () => {
      gsiLoadPromise = null;
      reject(new Error('Failed to load Google Sign-In script.'));
    };
    document.head.appendChild(script);
  });

  return gsiLoadPromise;
}

interface GoogleContinueButtonProps {
  label?: string;
  rememberMe?: boolean;
  onErrorMessage?: (message: string) => void;
}

/**
 * Reusable Google OAuth button using Google Identity Services.
 * Opens Google's real account picker so users authenticate with their own Google account.
 */
export function GoogleContinueButton({
  label = 'Continue with Google',
  rememberMe = true,
  onErrorMessage,
}: GoogleContinueButtonProps) {
  const navigate = useNavigate();
  const { loginWithToken } = useAuth();
  const { showToast } = useToast();

  const [loading, setLoading] = useState(false);
  const [clientId, setClientId] = useState<string>(
    () => (import.meta.env.VITE_GOOGLE_CLIENT_ID as string | undefined)?.trim() || ''
  );
  const [scriptReady, setScriptReady] = useState<boolean>(() => Boolean(window.google?.accounts?.oauth2));
  const tokenClientRef = useRef<GoogleTokenClient | null>(null);

  const onErrorRef = useRef(onErrorMessage);
  onErrorRef.current = onErrorMessage;

  const reportError = useCallback(
    (msg: string) => {
      onErrorRef.current?.(msg);
      showToast(msg, 'error');
    },
    [showToast]
  );

  useEffect(() => {
    let active = true;

    api
      .get<{ googleClientId?: string }>('/auth/config')
      .then((cfg) => {
        if (!active) return;
        const resolvedId = cfg.googleClientId?.trim() || '';
        if (resolvedId) {
          setClientId(resolvedId);
        }
      })
      .catch(() => {
        // Keep Vite env fallback if config endpoint is temporarily unreachable
      });

    loadGoogleIdentityScript()
      .then(() => {
        if (active) setScriptReady(true);
      })
      .catch(() => {
        // Handled when user clicks if script failed to load
      });

    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (!clientId || !scriptReady || !window.google?.accounts?.oauth2) {
      tokenClientRef.current = null;
      return;
    }

    tokenClientRef.current = window.google.accounts.oauth2.initTokenClient({
      client_id: clientId,
      scope: 'openid email profile',
      callback: async (tokenResponse) => {
        if (tokenResponse.error || !tokenResponse.access_token) {
          setLoading(false);
          reportError(tokenResponse.error_description || 'Google sign-in was cancelled.');
          return;
        }
        try {
          const res = await api.post<{ token: string; user: User }>('/auth/google', {
            accessToken: tokenResponse.access_token,
          });
          loginWithToken(res.token, res.user, rememberMe);
          showToast(`Welcome, ${res.user.fullName}`);
          navigate(getHomeRouteForRole(res.user.role));
        } catch (err: unknown) {
          reportError(err instanceof Error ? err.message : 'Google sign-in failed.');
        } finally {
          setLoading(false);
        }
      },
      error_callback: (err) => {
        setLoading(false);
        if (err?.type === 'popup_closed') {
          return;
        }
        reportError('Could not open Google sign-in window. Please allow popups and try again.');
      },
    });
  }, [clientId, scriptReady, rememberMe, loginWithToken, navigate, showToast, reportError]);

  const handleClick = () => {
    if (!clientId) {
      reportError('Google Sign-In is not configured yet. Set GOOGLE_CLIENT_ID in backend/.env.');
      return;
    }
    if (!tokenClientRef.current) {
      reportError('Google Sign-In is still initializing. Please try again in a moment.');
      return;
    }
    onErrorMessage?.('');
    setLoading(true);
    tokenClientRef.current.requestAccessToken({ prompt: 'select_account' });
  };

  return (
    <button
      type="button"
      disabled={loading}
      onClick={handleClick}
      className="flex h-[42px] w-full items-center justify-center gap-2.5 rounded-lg border border-[#E5E8E6] bg-white text-xs font-semibold text-[#263230] transition-colors hover:bg-[#F7F8F5] disabled:opacity-60 cursor-pointer"
    >
      <GoogleIcon className="h-4 w-4" />
      <span>{loading ? 'Connecting to Google...' : label}</span>
    </button>
  );
}
