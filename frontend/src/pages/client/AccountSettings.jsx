import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { toast } from 'react-toastify';
import { KeyRound, LogOut } from 'lucide-react';
import api, { errorMessage, fieldErrors } from '../../lib/api';
import { useAuth } from '../../context/AuthContext';
import Card from '../../components/ui/Card';
import Button from '../../components/ui/Button';
import ConfirmDialog from '../../components/ui/ConfirmDialog';
import { Input } from '../../components/ui/Field';

const EMPTY = { currentPassword: '', newPassword: '', confirmPassword: '' };

function ChangePasswordForm() {
  const [form, setForm] = useState(EMPTY);
  const [errors, setErrors] = useState({});
  const [saving, setSaving] = useState(false);
  const set = (field) => (e) => setForm((f) => ({ ...f, [field]: e.target.value }));

  const submit = async (e) => {
    e.preventDefault();
    const local = {};
    if (!form.currentPassword) local.currentPassword = 'Enter your current password';
    if (form.newPassword.length < 8) local.newPassword = 'Password must be at least 8 characters';
    if (form.newPassword !== form.confirmPassword) local.confirmPassword = 'Passwords do not match';
    setErrors(local);
    if (Object.keys(local).length) return;

    setSaving(true);
    try {
      const res = await api.post('/auth/change-password', { currentPassword: form.currentPassword, newPassword: form.newPassword });
      toast.success(res.data.message);
      setForm(EMPTY);
    } catch (err) {
      setErrors(fieldErrors(err));
      toast.error(errorMessage(err, 'Could not change your password'));
    } finally {
      setSaving(false);
    }
  };

  return (
    <form onSubmit={submit} noValidate className="mt-4 space-y-4">
      <Input label="Current password" type="password" autoComplete="current-password" required
        value={form.currentPassword} onChange={set('currentPassword')} error={errors.currentPassword} />
      <Input label="New password" type="password" autoComplete="new-password" required hint="At least 8 characters"
        value={form.newPassword} onChange={set('newPassword')} error={errors.newPassword} />
      <Input label="Confirm new password" type="password" autoComplete="new-password" required
        value={form.confirmPassword} onChange={set('confirmPassword')} error={errors.confirmPassword} />
      <Button type="submit" loading={saving}>Change password</Button>
    </form>
  );
}

/** Account settings: change password and end every session. */
export default function AccountSettings() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [confirmAll, setConfirmAll] = useState(false);
  const [busy, setBusy] = useState(false);

  const logoutAll = async () => {
    setBusy(true);
    try {
      await api.post('/auth/logout-all');
      await logout();
      toast.success('You have been logged out of all devices');
      navigate('/login', { replace: true });
    } catch (err) {
      toast.error(errorMessage(err));
      setBusy(false);
    }
  };

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <header>
        <h1 className="text-2xl sm:text-3xl">Account settings</h1>
        <p className="mt-1 break-all text-gray-600">Signed in as {user?.email}</p>
      </header>

      <Card>
        <h2 className="flex items-center gap-2 text-lg"><KeyRound className="h-5 w-5 text-leaf-700" aria-hidden="true" /> Password</h2>
        {user?.hasPassword === false ? (
          <p className="mt-3 text-sm text-gray-700">
            You sign in with Google, so your account has no password. To create one, use “Forgot password?” on the login page.
          </p>
        ) : (
          <>
            <p className="mt-1 text-sm text-gray-600">Changing your password logs you out on every other device.</p>
            <ChangePasswordForm />
          </>
        )}
      </Card>

      <Card>
        <h2 className="flex items-center gap-2 text-lg"><LogOut className="h-5 w-5 text-leaf-700" aria-hidden="true" /> Sessions</h2>
        <p className="mt-1 text-sm text-gray-600">
          Lost a phone or used a shared computer? End every session, including this one. You’ll need to log in again.
        </p>
        <Button variant="secondary" className="mt-4" onClick={() => setConfirmAll(true)}>Log out of all devices</Button>
      </Card>

      <ConfirmDialog open={confirmAll} title="Log out of all devices?"
        message="Every device signed in to your account, including this one, will be logged out."
        confirmLabel="Log out everywhere" loading={busy}
        onCancel={() => setConfirmAll(false)} onConfirm={logoutAll} />
    </div>
  );
}
