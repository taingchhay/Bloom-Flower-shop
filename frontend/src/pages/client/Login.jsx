import { useState } from 'react';
import { Link, Navigate } from 'react-router-dom';
import { Eye, EyeOff } from 'lucide-react';
import api, { errorMessage, fieldErrors } from '../../lib/api';
import { useAuth } from '../../context/AuthContext';
import { useStore } from '../../context/StoreContext';
import { Input } from '../../components/ui/Field';
import Button from '../../components/ui/Button';
import AuthShell, { GoogleButton } from './AuthShell';
import useFinishLogin from '../../lib/useFinishLogin';

export default function Login() {
  const { isAuthenticated, isAdmin, ready } = useAuth();
  const { storeName } = useStore();
  const finish = useFinishLogin();
  const [form, setForm] = useState({ email: '', password: '' });
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [errors, setErrors] = useState({});

  if (ready && isAuthenticated && !loading) return <Navigate to={isAdmin ? '/admin' : '/dashboard'} replace />;

  const submit = async (e) => {
    e.preventDefault();
    setLoading(true);
    setError('');
    setErrors({});
    try {
      const res = await api.post('/auth/login', form);
      finish(res.data.user, 'Welcome back');
    } catch (err) {
      setErrors(fieldErrors(err));
      setError(errorMessage(err, 'Login failed. Please try again.'));
      setLoading(false);
    }
  };

  return (
    <AuthShell title="Welcome back" subtitle={`Log in to your ${storeName} account`}
      footer={<>New here? <Link to="/register" className="link">Create an account</Link></>}>
      {error && <p role="alert" className="mb-4 rounded-control bg-red-50 p-3 text-sm text-red-800">{error}</p>}
      <form onSubmit={submit} className="space-y-5" noValidate>
        <Input label="Email" type="email" autoComplete="email" required value={form.email} error={errors.email}
          onChange={(e) => setForm({ ...form, email: e.target.value })} />
        <div className="relative">
          <Input label="Password" type={showPassword ? 'text' : 'password'} autoComplete="current-password" required
            value={form.password} error={errors.password} onChange={(e) => setForm({ ...form, password: e.target.value })} />
          <button type="button" onClick={() => setShowPassword((v) => !v)} aria-label={showPassword ? 'Hide password' : 'Show password'}
            className="absolute right-1 top-[27px] inline-flex h-11 w-11 items-center justify-center rounded-control text-gray-500 hover:text-ink">
            {showPassword ? <EyeOff className="h-5 w-5" aria-hidden="true" /> : <Eye className="h-5 w-5" aria-hidden="true" />}
          </button>
        </div>
        <div className="-mt-2 text-right">
          <Link to="/forgot-password" className="link tap text-sm">Forgot password?</Link>
        </div>
        <Button type="submit" block size="lg" loading={loading}>Log in</Button>
      </form>
      <GoogleButton text="signin_with" />
    </AuthShell>
  );
}
