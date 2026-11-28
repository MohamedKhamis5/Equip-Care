import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { User as UserIcon, Mail, Lock } from 'lucide-react';
import { AuthLayout } from '../../components/layout/AuthLayout';
import { GoogleContinueButton } from '../../components/auth/GoogleContinueButton';
import { OtpVerificationModal } from '../../components/auth/OtpVerificationModal';
import { FormField, TextInput } from '../../components/ui/FormFields';
import { api } from '../../services/api';
import { useToast } from '../../context/ToastContext';

export function RegisterPage() {
  const { showToast } = useToast();

  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  // Email Verification OTP modal
  const [otpModalOpen, setOtpModalOpen] = useState(false);
  const [pendingEmail, setPendingEmail] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (password !== confirmPassword) {
      setError('Passwords do not match.');
      return;
    }

    setSubmitting(true);
    try {
      const res = await api.post<{ requiresOtp: boolean; email: string }>('/auth/register', {
        fullName,
        email,
        password,
        confirmPassword,
      });
      setPendingEmail(res.email || email.trim().toLowerCase());
      setOtpModalOpen(true);
      showToast('Verification code sent to your email.');
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Registration failed');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <AuthLayout>
      <div className="text-center">
        <p className="text-[11px] font-extrabold tracking-[0.14em] text-[#087E78] uppercase">GET STARTED</p>
        <h1 className="mt-2 font-display text-[28px] font-bold tracking-tight text-[#172524]">
          Create your account
        </h1>
        <p className="mt-1 text-[13px] text-[#43504F]">Create your account in one minute.</p>
      </div>

      {error && (
        <div className="mt-4 rounded-lg border border-[#F7C5C2] bg-[#FEF2F2] px-3 py-2 text-xs text-[#C93B32]">
          {error}
        </div>
      )}

      <form onSubmit={handleSubmit} className="mt-5 space-y-3.5">
        <FormField label="Full name">
          <TextInput
            required
            icon={<UserIcon className="h-4 w-4" />}
            placeholder="e.g. Mohamed Hassan"
            value={fullName}
            onChange={(e) => setFullName(e.target.value)}
          />
        </FormField>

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

        <FormField label="Confirm password">
          <TextInput
            type="password"
            required
            icon={<Lock className="h-4 w-4" />}
            placeholder="Repeat your password"
            value={confirmPassword}
            onChange={(e) => setConfirmPassword(e.target.value)}
          />
        </FormField>

        <button
          type="submit"
          disabled={submitting}
          className="mt-1 h-[42px] w-full rounded-lg bg-[#11958F] text-xs font-bold text-white transition-colors hover:bg-[#0D7F7A] disabled:opacity-60 cursor-pointer"
        >
          {submitting ? 'Creating account...' : 'Create account'}
        </button>
      </form>

      <div className="my-4 flex items-center gap-3">
        <div className="h-px flex-1 bg-[#E5E8E6]" />
        <span className="text-[11px] text-[#64716F]">or</span>
        <div className="h-px flex-1 bg-[#E5E8E6]" />
      </div>

      <GoogleContinueButton label="Continue with Google" onErrorMessage={setError} />

      <p className="mt-4 text-center text-[11px] text-[#71807D]">
        Already have an account?{' '}
        <Link to="/login" className="font-semibold text-[#087E78] hover:underline">
          Sign in
        </Link>
      </p>

      {/* Email Verification OTP Modal */}
      <OtpVerificationModal
        open={otpModalOpen}
        email={pendingEmail}
        onClose={() => setOtpModalOpen(false)}
      />
    </AuthLayout>
  );
}
