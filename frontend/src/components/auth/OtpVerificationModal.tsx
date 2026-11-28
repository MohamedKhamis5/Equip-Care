import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Button, Modal } from '../ui/Primitives';
import { FormField, TextInput } from '../ui/FormFields';
import { api } from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { getHomeRouteForRole } from '../../utils/authRoutes';
import type { User } from '../../types';

interface OtpVerificationModalProps {
  open: boolean;
  email: string;
  rememberMe?: boolean;
  onClose: () => void;
  title?: string;
  submitLabel?: string;
}

/**
 * Reusable email OTP verification modal shared across Register and Login flows.
 */
export function OtpVerificationModal({
  open,
  email,
  rememberMe = true,
  onClose,
  title = 'Email Verification (OTP)',
  submitLabel = 'Confirm & Continue',
}: OtpVerificationModalProps) {
  const navigate = useNavigate();
  const { loginWithToken } = useAuth();
  const { showToast } = useToast();

  const [otpCode, setOtpCode] = useState('');
  const [error, setError] = useState('');
  const [verifying, setVerifying] = useState(false);
  const [resending, setResending] = useState(false);

  useEffect(() => {
    if (open) {
      setOtpCode('');
      setError('');
    }
  }, [open, email]);

  const handleVerify = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setVerifying(true);
    try {
      const res = await api.post<{ token: string; user: User }>('/auth/verify-otp', {
        email,
        otp: otpCode.trim(),
      });
      loginWithToken(res.token, res.user, rememberMe);
      onClose();
      showToast('Account verified! Welcome to EquipCare.');
      navigate(getHomeRouteForRole(res.user.role));
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Invalid verification code';
      setError(msg);
      showToast(msg, 'error');
    } finally {
      setVerifying(false);
    }
  };

  const handleResend = async () => {
    setError('');
    setResending(true);
    try {
      await api.post('/auth/resend-otp', { email });
      showToast(`A new verification code was sent to ${email}.`);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Failed to resend verification email';
      setError(msg);
      showToast(msg, 'error');
    } finally {
      setResending(false);
    }
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={title}
      subtitle={`Enter the 6-digit verification code sent to ${email}`}
    >
      <form onSubmit={handleVerify} className="space-y-4">
        {error && (
          <div className="rounded-lg border border-[#F7C5C2] bg-[#FEF2F2] px-3 py-2 text-xs text-[#C93B32]">
            {error}
          </div>
        )}
        <FormField label="Verification Code (OTP)" required>
          <TextInput
            required
            autoFocus
            inputMode="numeric"
            maxLength={6}
            placeholder="Enter 6-digit OTP"
            value={otpCode}
            onChange={(e) => setOtpCode(e.target.value)}
          />
        </FormField>
        <div className="flex justify-end gap-2">
          <Button type="button" variant="outline" disabled={resending} onClick={handleResend}>
            {resending ? 'Sending...' : 'Resend Email'}
          </Button>
          <Button type="submit" disabled={verifying}>
            {verifying ? 'Verifying...' : submitLabel}
          </Button>
        </div>
      </form>
    </Modal>
  );
}
