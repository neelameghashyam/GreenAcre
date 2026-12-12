import { useState, useContext, useEffect } from 'react';
import { Link } from 'react-router-dom';
import AuthContext from '../context/AuthContext';
import AuthLayout from '../components/AuthLayout';
import { Button, Field, PasswordField } from '../components/ui';

const PASSWORD_RULE = /^(?=.*\d)(?=.*[a-z])(?=.*[A-Z])(?=.*\W).{8,}$/;
const RESEND_COOLDOWN = 30; // seconds

const STEPS = ['email', 'otp', 'password'];
const TITLES = {
  email: 'Forgot Password',
  otp: 'Enter Verification Code',
  password: 'Set New Password',
};
const STEP_NAMES = { email: 'Email', otp: 'Code', password: 'New password' };

function StepDots({ step }) {
  const current = STEPS.indexOf(step);
  return (
    <ol className="ga-auth__steps" aria-label="Progress">
      {STEPS.map((s, i) => (
        <li
          key={s}
          className={`ga-auth__dot ${i < current ? 'is-done' : ''} ${i === current ? 'is-current' : ''}`}
          aria-current={i === current ? 'step' : undefined}
        >
          <span className="ga-visually-hidden">{STEP_NAMES[s]}</span>
        </li>
      ))}
      <li className="ga-auth__steps-label" aria-hidden="true">
        Step {current + 1} of {STEPS.length}
      </li>
    </ol>
  );
}

export default function ForgotPassword() {
  const { handleForgotPassword, handleOtpVerification, handleResetForgotPassword } = useContext(AuthContext);

  const [step, setStep] = useState('email');
  const [email, setEmail] = useState('');
  const [otp, setOtp] = useState('');
  const [resetToken, setResetToken] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [cooldown, setCooldown] = useState(0);

  // Countdown before another code can be requested.
  useEffect(() => {
    if (cooldown <= 0) return undefined;
    const timer = setTimeout(() => setCooldown(cooldown - 1), 1000);
    return () => clearTimeout(timer);
  }, [cooldown]);

  const run = async (action) => {
    setBusy(true);
    try {
      return await action();
    } finally {
      setBusy(false);
    }
  };

  const sendCode = async () => {
    const sent = await run(() => handleForgotPassword({ email: email.trim() }));
    if (sent) {
      setOtp('');
      setCooldown(RESEND_COOLDOWN);
      setStep('otp');
    }
  };

  const handleEmailSubmit = (e) => {
    e.preventDefault();
    setError('');
    if (!/\S+@\S+\.\S+/.test(email)) {
      setError('Email should be in valid format');
      return;
    }
    sendCode();
  };

  const handleOtpSubmit = async (e) => {
    e.preventDefault();
    setError('');
    if (!/^\d{6}$/.test(otp)) {
      setError('Enter the 6 digit code from your email');
      return;
    }
    const token = await run(() => handleOtpVerification({ email: email.trim(), otp }));
    if (token) {
      setResetToken(token);
      setStep('password');
    }
  };

  const handlePasswordSubmit = async (e) => {
    e.preventDefault();
    setError('');
    if (!PASSWORD_RULE.test(newPassword)) {
      setError('Password must contain one number, lowercase, uppercase, symbol, and the minimum length should be 8');
      return;
    }
    if (newPassword !== confirmPassword) {
      setError('Passwords do not match');
      return;
    }
    // On success the handler redirects to the login page.
    const ok = await run(() => handleResetForgotPassword({ email: email.trim(), resetToken, newPassword }));
    if (!ok) {
      // The reset token expires after 15 minutes: start over with a new code.
      setResetToken('');
      setStep('email');
    }
  };

  const changeEmail = () => {
    setError('');
    setOtp('');
    setStep('email');
  };

  const subtitle = {
    email: "Enter the email address of your account and we'll send you a verification code.",
    otp: (
      <>
        If an account exists for <strong>{email.trim()}</strong>, we've sent it a 6 digit code. The code expires in 5
        minutes.
      </>
    ),
    password: 'Choose a new password for your account.',
  }[step];

  return (
    <AuthLayout
      title={TITLES[step]}
      subtitle={subtitle}
      footer={
        <>
          Remembered it? <Link to="/login" className="ga-auth__link">Back to Login</Link>
        </>
      }
    >
      <StepDots step={step} />

      {step === 'email' && (
        <form onSubmit={handleEmailSubmit} noValidate>
          <Field
            label="Email"
            type="email"
            id="email"
            placeholder="you@example.com"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            error={error}
            autoComplete="email"
            autoFocus
          />
          <Button type="submit" block size="lg" loading={busy}>
            {busy ? 'Sending…' : 'Send Code'}
          </Button>
        </form>
      )}

      {step === 'otp' && (
        <form onSubmit={handleOtpSubmit} noValidate>
          <Field
            label="Verification code"
            type="text"
            id="otp"
            inputMode="numeric"
            autoComplete="one-time-code"
            maxLength={6}
            inputClassName="ga-auth__otp"
            placeholder="••••••"
            value={otp}
            onChange={(e) => setOtp(e.target.value.replace(/\D/g, '').slice(0, 6))}
            error={error}
            autoFocus
          />
          <Button type="submit" block size="lg" loading={busy}>
            {busy ? 'Verifying…' : 'Verify Code'}
          </Button>
          <div className="ga-auth__row">
            <button type="button" className="ga-auth__linkbtn" onClick={changeEmail} disabled={busy}>
              Change email
            </button>
            <button type="button" className="ga-auth__linkbtn" onClick={sendCode} disabled={busy || cooldown > 0}>
              {cooldown > 0 ? `Resend code in ${cooldown}s` : 'Resend code'}
            </button>
          </div>
        </form>
      )}

      {step === 'password' && (
        <form onSubmit={handlePasswordSubmit} noValidate>
          <PasswordField
            label="New password"
            id="newPassword"
            placeholder="Enter new password"
            value={newPassword}
            onChange={(e) => setNewPassword(e.target.value)}
            help="At least 8 characters with a number, upper and lower case letters and a symbol."
            autoComplete="new-password"
            autoFocus
          />
          <PasswordField
            label="Confirm password"
            id="confirmPassword"
            placeholder="Re-enter new password"
            value={confirmPassword}
            onChange={(e) => setConfirmPassword(e.target.value)}
            error={error}
            autoComplete="new-password"
          />
          <Button type="submit" block size="lg" loading={busy}>
            {busy ? 'Saving…' : 'Reset Password'}
          </Button>
        </form>
      )}
    </AuthLayout>
  );
}
