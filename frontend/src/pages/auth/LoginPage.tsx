import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Mail, Lock, Check } from 'lucide-react';
import { AuthLayout } from '../../components/layout/AuthLayout';
import { GoogleContinueButton } from '../../components/auth/GoogleContinueButton';
import { OtpVerificationModal } from '../../components/auth/OtpVerificationModal';
import { Button, Modal } from '../../components/ui/Primitives';
import { TextInput, FormField } from '../../components/ui/FormFields';
import { api } from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { getHomeRouteForRole } from '../../utils/authRoutes';
import type { User } from '../../types';

export { getHomeRouteForRole };

export function LoginPage() {
  const navigate = useNavigate();
  const { loginWithToken } = useAuth();
  const { showToast } = useToast();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [rememberMe, setRememberMe] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  // OTP Modal (if unverified account)
  const [otpModalOpen, setOtpModalOpen] = useState(false);
  const [otpEmail, setOtpEmail] = useState('');

  // Forgot Password Modal
  const [forgotOpen, setForgotOpen] = useState(false);
  const [forgotStep, setForgotStep] = useState<'email' | 'reset'>('email');
  const [forgotEmail, setForgotEmail] = useState('');
  const [resetOtp, setResetOtp] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [forgotSubmitting, setForgotSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      const res = await api.post<{
        token?: string;
        user?: User;
        requiresOtp?: boolean;
        email?: string;
      }>('/auth/login', { email, password });

      if (res.requiresOtp && res.email) {
        setOtpEmail(res.email);
        setOtpModalOpen(true);
        showToast('Verification code sent to your email.');
        return;
      }

      if (res.token && res.user) {
        loginWithToken(res.token, res.user, rememberMe);
        showToast(`Welcome back, ${res.user.fullName}`);
        navigate(getHomeRouteForRole(res.user.role));
      }
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Unable to sign in');
    } finally {
      setSubmitting(false);
    }
  };

  const handleSendResetOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    setForgotSubmitting(true);
    try {
      await api.post('/auth/forgot-password', { email: forgotEmail });
      setForgotStep('reset');
      showToast('Reset code sent to your email.');
    } catch (err: unknown) {
      showToast(err instanceof Error ? err.message : 'Could not send reset code', 'error');
    } finally {
      setForgotSubmitting(false);
    }
  };

  const handleCompleteReset = async (e: React.FormEvent) => {
    e.preventDefault();
    setForgotSubmitting(true);
    try {
      await api.post('/auth/reset-password', {
        email: forgotEmail,
        otp: resetOtp,
        newPassword,
      });
      setForgotOpen(false);
      setForgotStep('email');
      setResetOtp('');
      setNewPassword('');
      showToast('Password updated! You can sign in now.');
    } catch (err: unknown) {
      showToast(err instanceof Error ? err.message : 'Could not reset password', 'error');
    } finally {
      setForgotSubmitting(false);
    }
  };

  return (
    <AuthLayout>
      <div className="text-center">
        <p className="text-[11px] font-extrabold tracking-[0.14em] text-[#087E78] uppercase">WELCOME BACK</p>
        <h1 className="mt-2 font-display text-[28px] font-bold tracking-tight text-[#172524]">
          Sign in to <span className="text-[#172524]">Equip</span>
          <span className="text-[#11958F]">Care</span>
        </h1>
        <p className="mt-1 text-[13px] text-[#43504F]">Enter your details to continue.</p>
      </div>

      {error && (
        <div className="mt-4 rounded-lg border border-[#F7C5C2] bg-[#FEF2F2] px-3 py-2 text-xs text-[#C93B32]">
          {error}
        </div>
      )}

      <form onSubmit={handleSubmit} className="mt-6 space-y-4">
        <FormField label="Email">
          <TextInput
            type="email"
            required
            icon={<Mail className="h-4 w-4" />}
            placeholder="name@company.com"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
          />
        </FormField>

        <FormField label="Password">
          <TextInput
            type="password"
            required
            icon={<Lock className="h-4 w-4" />}
            placeholder="Enter your password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
          />
        </FormField>

        <div className="flex items-center justify-between pt-0.5 text-xs">
          <button
            type="button"
            onClick={() => setRememberMe((v) => !v)}
            className="inline-flex items-center gap-2 text-[#52605E] cursor-pointer"
          >
            <span
              className={`flex h-4 w-4 items-center justify-center rounded-[4px] border transition-colors ${
                rememberMe ? 'border-[#11958F] bg-[#11958F] text-white' : 'border-[#D5DBD8] bg-white'
              }`}
            >
              {rememberMe && <Check className="h-3 w-3 stroke-[3]" />}
            </span>
            <span className="text-[11px] font-medium">Remember me</span>
          </button>

          <button
            type="button"
            onClick={() => {
              setForgotEmail(email);
              setForgotStep('email');
              setForgotOpen(true);
            }}
            className="text-[11px] font-semibold text-[#087E78] hover:underline cursor-pointer"
          >
            Forgot password?
          </button>
        </div>

        <button
          type="submit"
          disabled={submitting}
          className="h-[42px] w-full rounded-lg bg-[#11958F] text-xs font-bold text-white transition-colors hover:bg-[#0D7F7A] disabled:opacity-60 cursor-pointer"
        >
          {submitting ? 'Signing in...' : 'Sign in'}
        </button>
      </form>

      <div className="my-4 flex items-center gap-3">
        <div className="h-px flex-1 bg-[#E5E8E6]" />
        <span className="text-[11px] text-[#64716F]">or</span>
        <div className="h-px flex-1 bg-[#E5E8E6]" />
      </div>

      <GoogleContinueButton
        label="Continue with Google"
        rememberMe={rememberMe}
        onErrorMessage={setError}
      />

      <p className="mt-5 text-center text-[11px] text-[#71807D]">
        New to EquipCare?{' '}
        <Link to="/register" className="font-semibold text-[#087E78] hover:underline">
          Create an account
        </Link>
      </p>

      {/* Email Verification OTP Modal */}
      <OtpVerificationModal
        open={otpModalOpen}
        email={otpEmail}
        rememberMe={rememberMe}
        onClose={() => setOtpModalOpen(false)}
        title="Verify your email"
        submitLabel="Verify & Sign in"
      />

      {/* Forgot Password Modal */}
      <Modal
        open={forgotOpen}
        onClose={() => setForgotOpen(false)}
        title="Reset password"
        subtitle="Verify your email with a one-time code."
      >
        {forgotStep === 'email' ? (
          <form onSubmit={handleSendResetOtp} className="space-y-4">
            <FormField label="Account Email">
              <TextInput
                type="email"
                required
                placeholder="name@company.com"
                value={forgotEmail}
                onChange={(e) => setForgotEmail(e.target.value)}
              />
            </FormField>
            <div className="flex justify-end gap-2">
              <Button type="button" variant="outline" onClick={() => setForgotOpen(false)}>
                Cancel
              </Button>
              <Button type="submit" disabled={forgotSubmitting}>
                {forgotSubmitting ? 'Sending...' : 'Send reset code'}
              </Button>
            </div>
          </form>
        ) : (
          <form onSubmit={handleCompleteReset} className="space-y-4">
            <FormField label="OTP Code">
              <TextInput
                required
                inputMode="numeric"
                maxLength={6}
                placeholder="6-digit code sent to your email"
                value={resetOtp}
                onChange={(e) => setResetOtp(e.target.value)}
              />
            </FormField>
            <FormField label="New Password">
              <TextInput
                type="password"
                required
                placeholder="At least 6 characters"
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
              />
            </FormField>
            <div className="flex justify-end gap-2">
              <Button type="button" variant="outline" onClick={() => setForgotStep('email')}>
                Back
              </Button>
              <Button type="submit" disabled={forgotSubmitting}>
                {forgotSubmitting ? 'Updating...' : 'Update password'}
              </Button>
            </div>
          </form>
        )}
      </Modal>
    </AuthLayout>
  );
}
