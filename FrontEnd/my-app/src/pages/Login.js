import { useState, useContext, useRef } from 'react';
import { Link } from 'react-router-dom';
import AuthContext from '../context/AuthContext';
import AuthLayout, { focusFirstInvalid } from '../components/AuthLayout';
import { Button, Field, PasswordField } from '../components/ui';

const validateEmail = (email) => {
  if (!email) return 'Email field is required';
  if (!/\S+@\S+\.\S+/.test(email)) return 'Email should be in valid format';
  return '';
};

const validatePassword = (password) => {
  const passwordRegex = /^(?=.*\d)(?=.*[a-z])(?=.*[A-Z])(?=.*\W).{8,}$/;
  if (!password) return 'Password field is required';
  if (!passwordRegex.test(password)) {
    return 'Password must contain one number, lowercase, uppercase, symbol, and the minimum length should be 8';
  }
  return '';
};

export default function Login() {
  const { handleLogin } = useContext(AuthContext);
  const formRef = useRef(null);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [errors, setErrors] = useState({ email: '', password: '' });
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    const emailError = validateEmail(email);
    const passwordError = validatePassword(password);
    if (emailError || passwordError) {
      setErrors({ email: emailError, password: passwordError });
      focusFirstInvalid(formRef.current);
      return;
    }
    setErrors({ email: '', password: '' });
    setSubmitting(true);
    try {
      // On success the handler stores the token and navigates home.
      await handleLogin({ email, password });
    } finally {
      setSubmitting(false);
      setPassword('');
    }
  };

  return (
    <AuthLayout
      title="Login"
      subtitle="Welcome back. Log in to manage your listings, bids and subscription."
      footer={
        <>
          New to GreenAcre? <Link to="/register" className="ga-auth__link">Create an account</Link>
        </>
      }
    >
      <form ref={formRef} onSubmit={handleSubmit}>
        <Field
          label="Email"
          type="email"
          id="email"
          placeholder="you@example.com"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          error={errors.email}
          autoComplete="email"
          required
        />
        <PasswordField
          label="Password"
          id="password"
          placeholder="Enter password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          error={errors.password}
          autoComplete="current-password"
          required
        />
        <div className="ga-auth__row justify-content-end">
          <Link to="/forgot-password" className="ga-auth__link">Forgot password?</Link>
        </div>
        <Button type="submit" block size="lg" loading={submitting}>
          Login
        </Button>
      </form>
    </AuthLayout>
  );
}
