import { Flower2 } from 'lucide-react';
import EmptyState from '../components/ui/EmptyState';
import Button from '../components/ui/Button';

export default function NotFound() {
  return (
    <EmptyState icon={Flower2} title="Page not found" message="The page you’re looking for doesn’t exist or has moved."
      action={<Button to="/">Go to home</Button>} />
  );
}
