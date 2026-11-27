import { useLocation, useNavigate } from 'react-router-dom';
import { toast } from 'react-toastify';
import { useAuth } from '../context/AuthContext';

/** After login: back to the page that asked for it, else dashboard/admin. */
export default function useFinishLogin() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  return (user, message) => {
    const session = login(user);
    toast.success(message);
    // Only same-site paths: "//host" or "/\host" would leave the shop (react-router open-redirect advisory)
    const from = typeof location.state?.from === 'string' && /^\/(?![/\\])/.test(location.state.from) ? location.state.from : null;
    navigate(from && from !== '/login' ? from : session?.role === 'admin' ? '/admin' : '/dashboard', { replace: true });
  };
}
