import { useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { CheckCircle2, LinkIcon } from 'lucide-react';
import api, { errorMessage, fieldErrors } from '../../lib/api';
import { Input } from '../../components/ui/Field';
import Button from '../../components/ui/Button';
import EmptyState from '../../components/ui/EmptyState';
import AuthShell from './AuthShell';

export default function ResetPassword() {
  const [params] = useSearchParams();
  const token = params.get('token') || '';
  const [form, setForm] = useState({ password: '', confirmPassword: '' });
  const [status, setStatus] = useState('idle'); // idle | saving | done | bad-link
  const [badLinkMessage, setBadLinkMessage] = useState('');
  const [error, setError] = useState('');
  const [errors, setErrors] = useState({});

  if (!token) {
    return (
      <EmptyState icon={LinkIcon} title="This reset link is incomplete"
        message="Open the link from your email again, or request a new one."
        action={<Button to="/forgot-password">Request a new link</Button>} />
    );
  }

  const submit = async (e) => {
    e.preventDefault();
    setError('');
    const local = {};
    if (form.password.length < 8) local.password = 'Password must be at least 8 characters';
    if (form.password !== form.confirmPassword) local.confirmPassword = 'Passwords do not match';
    setErrors(local);
    if (Object.keys(local).length) return;

    setStatus('saving');
    try {
      await api.post('/auth/reset-password', { token, password: form.password });
      setStatus('done');
    } catch (err) {
      const code = err.response?.data?.code;
      if (code === 'TOKEN_EXPIRED' || code === 'TOKEN_INVALID' || fieldErrors(err).token) {
        setBadLinkMessage(errorMessage(err));
        setStatus('bad-link');
      } else {
        setErrors(fieldErrors(err));
        setError(errorMessage(err));
        setStatus('idle');
      }
    }
  };

  if (status === 'done') {
    return (
      <AuthShell title="Password changed" subtitle="You can now log in with your new password">
        <div className="text-center" role="status">
          <CheckCircle2 className="mx-auto h-10 w-10 text-leaf-600" aria-hidden="true" />
          <Button to="/login" block size="lg" className="mt-6">Log in</Button>
        </div>
      </AuthShell>
    );
  }

  if (status === 'bad-link') {
    return (
      <EmptyState icon={LinkIcon} title="This link can’t be used" message={badLinkMessage}
        action={<Button to="/forgot-password">Request a new link</Button>} />
    );
  }

  return (
    <AuthShell title="Choose a new password" subtitle="Use at least 8 characters"
      footer={<Link to="/login" className="link tap">Back to login</Link>}>
      {error && <p role="alert" className="mb-4 rounded-control bg-red-50 p-3 text-sm text-red-800">{error}</p>}
      <form onSubmit={submit} className="space-y-5" noValidate>
        <Input label="New password" type="password" autoComplete="new-password" required value={form.password}
          onChange={(e) => setForm({ ...form, password: e.target.value })} error={errors.password} hint="At least 8 characters" />
        <Input label="Confirm new password" type="password" autoComplete="new-password" required value={form.confirmPassword}
          onChange={(e) => setForm({ ...form, confirmPassword: e.target.value })} error={errors.confirmPassword} />
        <Button type="submit" block size="lg" loading={status === 'saving'}>Change password</Button>
      </form>
    </AuthShell>
  );
}
