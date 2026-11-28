import { GoogleLogin } from '@react-oauth/google';
import { Flower2 } from 'lucide-react';
import { toast } from 'react-toastify';
import api, { errorMessage } from '../../lib/api';
import useFinishLogin from '../../lib/useFinishLogin';
import Card from '../../components/ui/Card';

const googleEnabled = Boolean(import.meta.env.VITE_GOOGLE_CLIENT_ID);

export function GoogleButton({ text }) {
  const finish = useFinishLogin();
  if (!googleEnabled) return null;
  return (
    <div className="mt-6">
      <div className="relative">
        <div className="absolute inset-0 flex items-center" aria-hidden="true"><div className="w-full border-t border-gray-200" /></div>
        <div className="relative flex justify-center text-sm"><span className="bg-white px-2 text-gray-600">or</span></div>
      </div>
      <div className="mt-4 flex justify-center">
        <GoogleLogin
          text={text}
          size="large"
          shape="rectangular"
          onSuccess={async ({ credential }) => {
            try {
              const res = await api.post('/auth/google', { credential });
              finish(res.data.user, 'Signed in with Google');
            } catch (err) {
              toast.error(errorMessage(err, 'Google sign-in failed'));
            }
          }}
          onError={() => toast.error('Google sign-in was cancelled or failed')}
        />
      </div>
    </div>
  );
}

export default function AuthShell({ title, subtitle, children, footer }) {
  return (
    <div className="mx-auto flex max-w-md flex-col py-6 sm:py-12">
      <div className="mb-6 text-center">
        <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-full bg-blush-50">
          <Flower2 className="h-7 w-7 text-blush-600" aria-hidden="true" />
        </div>
        <h1 className="text-2xl">{title}</h1>
        <p className="mt-2 text-gray-600">{subtitle}</p>
      </div>
      <Card>{children}</Card>
      {footer && <p className="mt-6 text-center text-sm text-gray-700">{footer}</p>}
    </div>
  );
}
