import { useState, useContext, useEffect } from 'react';
import { Link } from 'react-router-dom';
import AuthContext from '../context/AuthContext';
import 'bootstrap/dist/css/bootstrap.min.css';
import '../css/Login.css';

const PASSWORD_RULE = /^(?=.*\d)(?=.*[a-z])(?=.*[A-Z])(?=.*\W).{8,}$/;
const RESEND_COOLDOWN = 30; // seconds

const STEPS = ['email', 'otp', 'password'];
const TITLES = {
  email: 'Forgot Password',
  otp: 'Enter Verification Code',
  password: 'Set New Password',
};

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

  return (
    <div className="login-container d-flex justify-content-center align-items-center vh-100">
      <div className="col-md-6">
        <div className="login-form border p-4 shadow-lg rounded">
          <h1 className="mb-2 text-center">{TITLES[step]}</h1>
          <p className="text-center small mb-4">Step {STEPS.indexOf(step) + 1} of {STEPS.length}</p>

          {step === 'email' && (
            <form onSubmit={handleEmailSubmit} noValidate>
              <p>Enter the email address of your account and we'll send you a verification code.</p>
              <div className="form-group mb-4">
                <label htmlFor="email" className="form-label">Email</label>
                <input
                  type="email"
                  id="email"
                  className={`form-control ${error ? 'is-invalid' : ''}`}
                  placeholder="Enter email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  autoComplete="email"
                  autoFocus
                />
                {error && <div className="invalid-feedback">{error}</div>}
              </div>
              <button type="submit" className="btn btn-primary w-100" disabled={busy}>
                {busy ? 'Sending…' : 'Send Code'}
              </button>
            </form>
          )}

          {step === 'otp' && (
            <form onSubmit={handleOtpSubmit} noValidate>
              <p>
                If an account exists for <strong>{email.trim()}</strong>, we've sent it a 6 digit code.
                The code expires in 5 minutes.
              </p>
              <div className="form-group mb-4">
                <label htmlFor="otp" className="form-label">Verification Code</label>
                <input
                  type="text"
                  id="otp"
                  inputMode="numeric"
                  autoComplete="one-time-code"
                  maxLength={6}
                  className={`form-control text-center fs-4 ${error ? 'is-invalid' : ''}`}
                  style={{ letterSpacing: '0.5em' }}
                  placeholder="______"
                  value={otp}
                  onChange={(e) => setOtp(e.target.value.replace(/\D/g, '').slice(0, 6))}
                  autoFocus
                />
                {error && <div className="invalid-feedback">{error}</div>}
              </div>
              <button type="submit" className="btn btn-primary w-100" disabled={busy}>
                {busy ? 'Verifying…' : 'Verify Code'}
              </button>
              <div className="d-flex justify-content-between mt-3">
                <button type="button" className="btn btn-link p-0 custom-link" onClick={changeEmail} disabled={busy}>
                  Change email
                </button>
                <button type="button" className="btn btn-link p-0 custom-link" onClick={sendCode} disabled={busy || cooldown > 0}>
                  {cooldown > 0 ? `Resend code in ${cooldown}s` : 'Resend code'}
                </button>
              </div>
            </form>
          )}

          {step === 'password' && (
            <form onSubmit={handlePasswordSubmit} noValidate>
              <div className="form-group mb-3">
                <label htmlFor="newPassword" className="form-label">New Password</label>
                <input
                  type="password"
                  id="newPassword"
                  className="form-control"
                  placeholder="Enter new password"
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  autoComplete="new-password"
                  autoFocus
                />
              </div>
              <div className="form-group mb-4">
                <label htmlFor="confirmPassword" className="form-label">Confirm Password</label>
                <input
                  type="password"
                  id="confirmPassword"
                  className={`form-control ${error ? 'is-invalid' : ''}`}
                  placeholder="Re-enter new password"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  autoComplete="new-password"
                />
                {error && <div className="invalid-feedback">{error}</div>}
              </div>
              <button type="submit" className="btn btn-primary w-100" disabled={busy}>
                {busy ? 'Saving…' : 'Reset Password'}
              </button>
            </form>
          )}

          <div className="mt-3 text-center">
            <p>
              Remembered it? <Link to="/login" className="custom-link">Back to Login</Link>
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
