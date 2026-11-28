import { useState } from 'react';
import { Link, Navigate } from 'react-router-dom';
import api, { errorMessage, fieldErrors } from '../../lib/api';
import { useAuth } from '../../context/AuthContext';
import { useStore } from '../../context/StoreContext';
import { Input } from '../../components/ui/Field';
import Button from '../../components/ui/Button';
import AuthShell, { GoogleButton } from './AuthShell';
import useFinishLogin from '../../lib/useFinishLogin';

export default function Register() {
  const { isAuthenticated } = useAuth();
  const { storeName } = useStore();
  const finish = useFinishLogin();
  const [form, setForm] = useState({ username: '', email: '', phone: '', password: '', confirmPassword: '' });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [errors, setErrors] = useState({});

  if (isAuthenticated && !loading) return <Navigate to="/dashboard" replace />;

  const set = (field) => (e) => setForm({ ...form, [field]: e.target.value });

  const submit = async (e) => {
    e.preventDefault();
    setError('');
    const local = {};
    if (form.password.length < 8) local.password = 'Password must be at least 8 characters';
    if (form.password !== form.confirmPassword) local.confirmPassword = 'Passwords do not match';
    setErrors(local);
    if (Object.keys(local).length) return;

    setLoading(true);
    try {
      const { username, email, phone, password } = form;
      const res = await api.post('/auth/register', { username, email, phone, password });
      finish(res.data.user, 'Account created');
    } catch (err) {
      setErrors(fieldErrors(err));
      setError(errorMessage(err, 'Registration failed. Please try again.'));
      setLoading(false);
    }
  };

  return (
    <AuthShell title={`Join ${storeName}`} subtitle="Create an account to order and track flowers"
      footer={<>Already have an account? <Link to="/login" className="link">Log in</Link></>}>
      {error && <p role="alert" className="mb-4 rounded-control bg-red-50 p-3 text-sm text-red-800">{error}</p>}
      <form onSubmit={submit} className="space-y-5" noValidate>
        <Input label="Username" required autoComplete="username" value={form.username} onChange={set('username')} error={errors.username}
          hint="Letters, numbers, dots, dashes or underscores" />
        <Input label="Email" type="email" required autoComplete="email" value={form.email} onChange={set('email')} error={errors.email} />
        <Input label="Phone" type="tel" required autoComplete="tel" value={form.phone} onChange={set('phone')} error={errors.phone} />
        <Input label="Password" type="password" required autoComplete="new-password" value={form.password} onChange={set('password')}
          error={errors.password} hint="At least 8 characters" />
        <Input label="Confirm password" type="password" required autoComplete="new-password" value={form.confirmPassword}
          onChange={set('confirmPassword')} error={errors.confirmPassword} />
        <Button type="submit" block size="lg" loading={loading}>Create account</Button>
      </form>
      <GoogleButton text="signup_with" />
    </AuthShell>
  );
}
