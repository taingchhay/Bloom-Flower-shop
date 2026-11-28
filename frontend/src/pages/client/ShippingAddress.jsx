import { useCallback, useEffect, useState } from 'react';
import { Edit, MapPin, Phone, Plus, RefreshCw, Trash2 } from 'lucide-react';
import { toast } from 'react-toastify';
import api, { errorMessage } from '../../lib/api';
import AddressForm from '../../components/user/AddressForm';
import { formatAddress } from '../../lib/format';
import Button from '../../components/ui/Button';
import Card from '../../components/ui/Card';
import Modal from '../../components/ui/Modal';
import ConfirmDialog from '../../components/ui/ConfirmDialog';
import EmptyState from '../../components/ui/EmptyState';
import LoadingSpinner from '../../components/common/LoadingSpinner';

export default function ShippingAddress() {
  const [state, setState] = useState({ status: 'loading', addresses: [], error: null });
  const [editing, setEditing] = useState(null); // null | {} (new) | address
  const [deleting, setDeleting] = useState(null);
  const [deleteBusy, setDeleteBusy] = useState(false);

  const load = useCallback(async () => {
    try {
      const res = await api.get('/shipping-addresses');
      setState({ status: 'ready', addresses: res.data.data, error: null });
    } catch (err) {
      setState({ status: 'error', addresses: [], error: errorMessage(err) });
    }
  }, []);

  useEffect(() => { load(); }, [load]);

  const confirmDelete = async () => {
    setDeleteBusy(true);
    try {
      await api.delete(`/shipping-addresses/${deleting.id}`);
      setState((s) => ({ ...s, addresses: s.addresses.filter((a) => a.id !== deleting.id) }));
      toast.success('Address deleted');
      setDeleting(null);
    } catch (err) {
      toast.error(errorMessage(err));
    } finally {
      setDeleteBusy(false);
    }
  };

  if (state.status === 'loading') return <LoadingSpinner />;
  if (state.status === 'error') return <EmptyState icon={RefreshCw} title="We couldn’t load your addresses" message={state.error} action={<Button onClick={load}>Try again</Button>} />;

  return (
    <div>
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl sm:text-3xl">Delivery addresses</h1>
          <p className="mt-1 text-gray-600">Save the people and places you send flowers to.</p>
        </div>
        <Button onClick={() => setEditing({})}><Plus className="h-4 w-4" aria-hidden="true" /> Add address</Button>
      </div>

      {state.addresses.length === 0 ? (
        <Card>
          <EmptyState icon={MapPin} title="No addresses yet" message="Add an address to speed up checkout."
            action={<Button onClick={() => setEditing({})}>Add address</Button>} />
        </Card>
      ) : (
        <ul className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {state.addresses.map((address) => (
            <Card as="li" key={address.id} className="flex flex-col">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <p className="font-semibold">{address.label || 'Address'}</p>
                  {address.recipientName && <p className="text-sm text-gray-700">For {address.recipientName}</p>}
                </div>
                <div className="flex">
                  <button type="button" onClick={() => setEditing(address)} aria-label={`Edit ${address.label || 'address'}`}
                    className="inline-flex h-11 w-11 items-center justify-center rounded-control text-gray-600 hover:bg-gray-100 hover:text-ink"><Edit className="h-4 w-4" aria-hidden="true" /></button>
                  <button type="button" onClick={() => setDeleting(address)} aria-label={`Delete ${address.label || 'address'}`}
                    className="inline-flex h-11 w-11 items-center justify-center rounded-control text-gray-600 hover:bg-red-50 hover:text-red-700"><Trash2 className="h-4 w-4" aria-hidden="true" /></button>
                </div>
              </div>
              <p className="mt-3 text-sm text-gray-700">{formatAddress(address)}</p>
              {address.recipientPhone && (
                <p className="mt-2 flex items-center gap-1.5 text-sm text-gray-700"><Phone className="h-4 w-4 text-leaf-600" aria-hidden="true" />{address.recipientPhone}</p>
              )}
            </Card>
          ))}
        </ul>
      )}

      <Modal open={Boolean(editing)} onClose={() => setEditing(null)} title={editing?.id ? 'Edit address' : 'Add address'} size="lg">
        {editing && (
          <AddressForm initial={editing} onCancel={() => setEditing(null)}
            onSaved={(saved) => {
              setState((s) => ({
                ...s,
                addresses: editing.id ? s.addresses.map((a) => (a.id === saved.id ? saved : a)) : [...s.addresses, saved],
              }));
              setEditing(null);
            }} />
        )}
      </Modal>

      <ConfirmDialog open={Boolean(deleting)} title="Delete this address?"
        message="Past orders keep their delivery details. You can add the address again later."
        confirmLabel="Delete" loading={deleteBusy} onCancel={() => setDeleting(null)} onConfirm={confirmDelete} />
    </div>
  );
}
