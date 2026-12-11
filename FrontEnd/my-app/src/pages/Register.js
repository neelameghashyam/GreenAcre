import { useState, useContext, useRef } from 'react';
import { Link } from 'react-router-dom';
import AuthContext from '../context/AuthContext';
import AuthLayout, { focusFirstInvalid } from '../components/AuthLayout';
import { Button, Field, PasswordField } from '../components/ui';

const validateName = (name) => {
  if (!name) return 'Name field is required';
  if (name.length < 2 || name.length > 50) return 'Name must be between 2 and 50 characters';
  return '';
};

const validatePhone = (phone) => {
  if (!phone) return 'Phone number field is required';
  if (!/^\d{10}$/.test(phone)) return 'Phone number must be exactly 10 digits long';
  return '';
};

const validateEmail = (email) => {
  if (!email) return 'Email field is required';
  if (!/\S+@\S+\.\S+/.test(email)) return 'Email should be in a valid format';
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

// Advisory only: the real rule is validatePassword above.
const STRENGTH_LABELS = ['', 'Weak', 'Fair', 'Good', 'Strong'];
function strengthOf(pw) {
  if (!pw) return 0;
  let score = 0;
  if (pw.length >= 8) score += 1;
  if (/[a-z]/.test(pw) && /[A-Z]/.test(pw)) score += 1;
  if (/\d/.test(pw)) score += 1;
  if (/\W/.test(pw)) score += 1;
  if (pw.length >= 12 && score === 4) return 4;
  return Math.max(1, Math.min(score, pw.length >= 8 ? 4 : 2));
}

export default function Register() {
  const { handleRegister } = useContext(AuthContext);
  const formRef = useRef(null);
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [errors, setErrors] = useState({ name: '', phone: '', email: '', password: '' });
  const [submitting, setSubmitting] = useState(false);

  const level = strengthOf(password);

  const handleSubmit = async (e) => {
    e.preventDefault();
    const next = {
      name: validateName(name),
      phone: validatePhone(phone),
      email: validateEmail(email),
      password: validatePassword(password),
    };
    if (next.name || next.phone || next.email || next.password) {
      setErrors(next);
      focusFirstInvalid(formRef.current);
      return;
    }
    setErrors({ name: '', phone: '', email: '', password: '' });
    setSubmitting(true);
    try {
      // On success the handler navigates to /login.
      await handleRegister({ name, phone, email, password });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <AuthLayout
      image="register"
      title="Register"
      subtitle="Create a free account to list land, join auctions and save time."
      footer={
        <>
          Already have an account? <Link to="/login" className="ga-auth__link">Log in</Link>
        </>
      }
    >
      <form ref={formRef} onSubmit={handleSubmit}>
        <Field
          label="Full name"
          type="text"
          id="name"
          placeholder="Your name"
          value={name}
          onChange={(e) => setName(e.target.value)}
          error={errors.name}
          autoComplete="name"
          required
        />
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
        <Field
          label="Phone"
          type="text"
          id="phone"
          inputMode="numeric"
          placeholder="10 digit mobile number"
          value={phone}
          onChange={(e) => setPhone(e.target.value)}
          error={errors.phone}
          autoComplete="tel-national"
          required
        />
        <div>
          <PasswordField
            label="Password"
            id="password"
            placeholder="Create a password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            error={errors.password}
            help="At least 8 characters with a number, upper and lower case letters and a symbol."
            autoComplete="new-password"
            required
          />
          {password && (
            <div className="ga-strength" data-level={level} aria-live="polite">
              <div className="ga-strength__bar" aria-hidden="true">
                <span /><span /><span /><span />
              </div>
              <div className="ga-strength__text">Password strength: {STRENGTH_LABELS[level]}</div>
            </div>
          )}
        </div>
        <Button type="submit" block size="lg" loading={submitting}>
          Register
        </Button>
      </form>
    </AuthLayout>
  );
}
