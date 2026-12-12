import { useState, useContext } from 'react';
import { Link } from 'react-router-dom';
import AuthContext from '../context/AuthContext';
import { Button, PasswordField } from '../components/ui';
import '../styles/pages/auth.css';

export default function ResetPassword() {
  const { handleResetPassword } = useContext(AuthContext);
  const [newPassword, setNewPassword] = useState('');
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      // On success the handler navigates home.
      await handleResetPassword({ newPassword, password });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="page-reset-password ga-page">
      <div className="ga-container">
        <div className="ga-auth__form">
          <h1 className="ga-auth__title">Reset Password</h1>
          <p className="ga-auth__subtitle">Enter your current password, then choose a new one.</p>
          <form onSubmit={handleSubmit}>
            <PasswordField
              label="Current password"
              id="currentPassword"
              placeholder="Enter current password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              autoComplete="current-password"
              required
            />
            <PasswordField
              label="New password"
              id="newPassword"
              placeholder="Enter new password"
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              help="At least 8 characters with a number, upper and lower case letters and a symbol."
              autoComplete="new-password"
              required
            />
            <Button type="submit" block size="lg" loading={submitting}>
              Reset Password
            </Button>
          </form>
          <div className="ga-auth__footer">
            Forgot your current password? <Link to="/forgot-password" className="ga-auth__link">Reset it by email</Link>
          </div>
        </div>
      </div>
    </div>
  );
}
