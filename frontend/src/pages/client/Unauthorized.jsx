import { ShieldAlert } from 'lucide-react';
import EmptyState from '../../components/ui/EmptyState';
import Button from '../../components/ui/Button';

export default function Unauthorized() {
  return (
    <EmptyState icon={ShieldAlert} title="You don’t have access to this page"
      message="This area is for shop staff. If you think this is a mistake, log in with a staff account."
      action={<Button to="/">Go to home</Button>} />
  );
}
