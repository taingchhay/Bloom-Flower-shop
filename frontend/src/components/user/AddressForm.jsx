import { useState } from 'react';
import api, { errorMessage, fieldErrors } from '../../lib/api';
import { Input } from '../ui/Field';
import Button from '../ui/Button';
import { toast } from 'react-toastify';

const EMPTY = {
  label: '', recipientName: '', recipientPhone: '', street: '', commune: '', city: '', province: '', postalCode: '', country: 'Cambodia',
};

/** Create or edit a delivery address. Calls onSaved(address) on success. */
export default function AddressForm({ initial, onSaved, onCancel, submitLabel = 'Save address' }) {
  const [form, setForm] = useState({ ...EMPTY, ...Object.fromEntries(Object.entries(initial || {}).map(([k, v]) => [k, v ?? ''])) });
  const [errors, setErrors] = useState({});
  const [saving, setSaving] = useState(false);

  const set = (field) => (e) => setForm((f) => ({ ...f, [field]: e.target.value }));

  const submit = async (e) => {
    e.preventDefault();
    setSaving(true);
    setErrors({});
    try {
      const payload = Object.fromEntries(Object.keys(EMPTY).map((k) => [k, form[k]]));
      const res = initial?.id
        ? await api.put(`/shipping-addresses/${initial.id}`, payload)
        : await api.post('/shipping-addresses', payload);
      toast.success(initial?.id ? 'Address updated' : 'Address saved');
      onSaved(res.data.data);
    } catch (err) {
      setErrors(fieldErrors(err));
      toast.error(errorMessage(err, 'Could not save the address'));
    } finally {
      setSaving(false);
    }
  };

  return (
    <form onSubmit={submit} noValidate className="space-y-4">
      <fieldset className="grid gap-4 sm:grid-cols-2">
        <legend className="mb-2 text-sm font-semibold text-gray-800">Recipient</legend>
        <Input label="Recipient name" required value={form.recipientName} onChange={set('recipientName')} error={errors.recipientName} autoComplete="name" />
        <Input label="Recipient phone" required type="tel" value={form.recipientPhone} onChange={set('recipientPhone')} error={errors.recipientPhone}
          hint="The courier calls this number" autoComplete="tel" />
      </fieldset>
      <fieldset className="grid gap-4 sm:grid-cols-2">
        <legend className="mb-2 text-sm font-semibold text-gray-800">Address</legend>
        <Input label="Street and house number" required className="sm:col-span-2" value={form.street} onChange={set('street')} error={errors.street} autoComplete="address-line1" />
        <Input label="Commune / Sangkat" required value={form.commune} onChange={set('commune')} error={errors.commune} />
        <Input label="District / Khan" required value={form.city} onChange={set('city')} error={errors.city} autoComplete="address-level2" />
        <Input label="Province / City" required value={form.province} onChange={set('province')} error={errors.province} autoComplete="address-level1" />
        <Input label="Postal code" value={form.postalCode} onChange={set('postalCode')} error={errors.postalCode} autoComplete="postal-code" />
        <Input label="Country" required value={form.country} onChange={set('country')} error={errors.country} autoComplete="country-name" />
        <Input label="Label" value={form.label} onChange={set('label')} error={errors.label} placeholder="e.g. Home, Office, Mom’s house" />
      </fieldset>
      <div className="flex justify-end gap-3 pt-2">
        {onCancel && <Button variant="secondary" onClick={onCancel}>Cancel</Button>}
        <Button type="submit" loading={saving}>{submitLabel}</Button>
      </div>
    </form>
  );
}

