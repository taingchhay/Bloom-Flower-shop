import { useState } from 'react';
import { Link } from 'react-router-dom';
import { MailCheck } from 'lucide-react';
import api, { errorMessage, fieldErrors } from '../../lib/api';
import { Input } from '../../components/ui/Field';
import Button from '../../components/ui/Button';
import AuthShell from './AuthShell';

export default function ForgotPassword() {
  const [email, setEmail] = useState('');
  const [status, setStatus] = useState('idle'); // idle | sending | sent
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [errors, setErrors] = useState({});

  const submit = async (e) => {
    e.preventDefault();
    setStatus('sending');
    setError('');
    setErrors({});
    try {
      const res = await api.post('/auth/forgot-password', { email });
      setMessage(res.data.message);
      setStatus('sent');
    } catch (err) {
      setErrors(fieldErrors(err));
      setError(errorMessage(err));
      setStatus('idle');
    }
  };

  return (
    <AuthShell title="Forgot your password?" subtitle="We’ll email you a link to choose a new one"
      footer={<>Remembered it? <Link to="/login" className="link">Back to login</Link></>}>
      {status === 'sent' ? (
        <div className="text-center" role="status">
          <MailCheck className="mx-auto h-10 w-10 text-leaf-600" aria-hidden="true" />
          <p className="mt-3 text-gray-700">{message}</p>
          <p className="mt-2 text-sm text-gray-600">Didn’t get it? Check your spam folder, or try again in a few minutes.</p>
          <Button variant="secondary" className="mt-6" onClick={() => setStatus('idle')}>Send another link</Button>
        </div>
      ) : (
        <>
          {error && <p role="alert" className="mb-4 rounded-control bg-red-50 p-3 text-sm text-red-800">{error}</p>}
          <form onSubmit={submit} className="space-y-5" noValidate>
            <Input label="Email" type="email" autoComplete="email" required value={email} error={errors.email}
              onChange={(e) => setEmail(e.target.value)} />
            <Button type="submit" block size="lg" loading={status === 'sending'}>Send reset link</Button>
          </form>
        </>
      )}
    </AuthShell>
  );
}
