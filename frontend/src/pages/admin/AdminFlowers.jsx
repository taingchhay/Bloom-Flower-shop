import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { toast } from 'react-toastify';
import { Archive, Edit, Flower, Plus, RefreshCw, RotateCcw, Search, Star, Upload } from 'lucide-react';
import api, { errorMessage, fieldErrors } from '../../lib/api';
import { CATEGORY_LABELS, OCCASION_LABELS } from '../../lib/constants';
import { useStore } from '../../context/StoreContext';
import Button from '../../components/ui/Button';
import Card from '../../components/ui/Card';
import Modal from '../../components/ui/Modal';
import ConfirmDialog from '../../components/ui/ConfirmDialog';
import EmptyState from '../../components/ui/EmptyState';
import FlowerImage from '../../components/ui/FlowerImage';
import Badge from '../../components/ui/Badge';
import Price from '../../components/ui/Price';
import Skeleton from '../../components/ui/Skeleton';
import { Input, Select, Textarea } from '../../components/ui/Field';

const EMPTY = {
  name: '', description: '', price: '', stock: '', image: '', category: '', isActive: true, isFeatured: false,
  stemCount: '', colors: '', size: '', careInstructions: '', occasions: [],
};

function FlowerForm({ initial, onSaved, onCancel }) {
  const { config } = useStore();
  const [form, setForm] = useState(() => (initial
    ? { ...EMPTY, ...Object.fromEntries(Object.entries(initial).map(([k, v]) => [k, v ?? ''])), occasions: (initial.occasions || '').split(',').filter(Boolean) }
    : EMPTY));
  const [errors, setErrors] = useState({});
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const fileRef = useRef(null);

  const set = (field) => (e) => setForm((f) => ({ ...f, [field]: e.target.type === 'checkbox' ? e.target.checked : e.target.value }));
  const toggleOccasion = (slug) => setForm((f) => ({
    ...f, occasions: f.occasions.includes(slug) ? f.occasions.filter((o) => o !== slug) : [...f.occasions, slug],
  }));

  const upload = async (file) => {
    if (!file) return;
    if (file.size > 2 * 1024 * 1024) { toast.error('Image must be 2 MB or smaller'); return; }
    setUploading(true);
    try {
      const data = new FormData();
      data.append('image', file);
      const res = await api.post('/admin/uploads', data);
      setForm((f) => ({ ...f, image: res.data.data.url }));
      toast.success('Image uploaded');
    } catch (err) {
      toast.error(errorMessage(err, 'Upload failed'));
    } finally {
      setUploading(false);
      if (fileRef.current) fileRef.current.value = '';
    }
  };

  const submit = async (e) => {
    e.preventDefault();
    setSaving(true);
    setErrors({});
    const payload = {
      ...Object.fromEntries(Object.keys(EMPTY).map((k) => [k, form[k]])),
      stemCount: form.stemCount === '' ? null : form.stemCount,
    };
    try {
      const res = initial?.id ? await api.put(`/admin/flowers/${initial.id}`, payload) : await api.post('/admin/flowers', payload);
      toast.success(initial?.id ? 'Flower updated' : 'Flower added');
      onSaved(res.data.data);
    } catch (err) {
      setErrors(fieldErrors(err));
      toast.error(errorMessage(err, 'Could not save'));
    } finally {
      setSaving(false);
    }
  };

  const categories = config?.categories || Object.keys(CATEGORY_LABELS);
  const occasions = config?.occasions || Object.keys(OCCASION_LABELS);

  return (
    <form onSubmit={submit} noValidate className="grid gap-6 md:grid-cols-[200px_1fr]">
      <div className="space-y-3">
        <FlowerImage src={form.image} alt={form.name || 'Preview'} className="rounded-card border border-gray-200" />
        <input ref={fileRef} type="file" accept="image/jpeg,image/png,image/webp" className="sr-only" id="flower-upload"
          onChange={(e) => upload(e.target.files?.[0])} />
        <Button variant="secondary" size="sm" block loading={uploading} onClick={() => fileRef.current?.click()}>
          <Upload className="h-4 w-4" aria-hidden="true" /> Upload photo
        </Button>
        <p className="text-xs text-gray-600">JPEG, PNG or WebP, max 2 MB. Use a real photo of this product.</p>
      </div>
      <div className="space-y-4">
        <Input label="Name" required value={form.name} onChange={set('name')} error={errors.name} />
        <div className="grid gap-4 sm:grid-cols-3">
          <Input label="Price" required type="number" min="0.01" step="0.01" inputMode="decimal" value={form.price} onChange={set('price')} error={errors.price} />
          <Input label="Stock" required type="number" min="0" step="1" inputMode="numeric" value={form.stock} onChange={set('stock')} error={errors.stock} />
          <Select label="Category" required value={form.category} onChange={set('category')} error={errors.category}>
            <option value="">Choose…</option>
            {categories.map((c) => <option key={c} value={c}>{CATEGORY_LABELS[c] || c}</option>)}
          </Select>
        </div>
        <Input label="Image URL" value={form.image} onChange={set('image')} error={errors.image} hint="Or upload a photo. Must be https:// or an uploaded /path." />
        <Textarea label="Description" rows={3} value={form.description} onChange={set('description')} error={errors.description}
          hint="Flowers, colours, stem count, size and occasion — 2–3 sentences." />
        <div className="grid gap-4 sm:grid-cols-3">
          <Input label="Stems" type="number" min="1" value={form.stemCount} onChange={set('stemCount')} error={errors.stemCount} />
          <Input label="Colours" value={form.colors} onChange={set('colors')} error={errors.colors} placeholder="Blush pink, white" />
          <Input label="Size" value={form.size} onChange={set('size')} error={errors.size} placeholder="approx. 40 × 30 cm" />
        </div>
        <Textarea label="Care instructions" rows={2} value={form.careInstructions} onChange={set('careInstructions')} error={errors.careInstructions} />
        <fieldset>
          <legend className="mb-2 text-sm font-medium text-gray-800">Occasions</legend>
          <div className="flex flex-wrap gap-2">
            {occasions.map((o) => (
              <label key={o} className={`cursor-pointer rounded-full border px-3 py-1 text-sm ${form.occasions.includes(o) ? 'border-leaf-600 bg-leaf-50 text-leaf-800' : 'border-gray-300 text-gray-700'}`}>
                <input type="checkbox" className="sr-only" checked={form.occasions.includes(o)} onChange={() => toggleOccasion(o)} />
                {OCCASION_LABELS[o] || o}
              </label>
            ))}
          </div>
        </fieldset>
        <div className="flex flex-wrap gap-6">
          <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={form.isActive} onChange={set('isActive')} className="h-4 w-4 accent-blush-600" /> Visible in shop</label>
          <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={form.isFeatured} onChange={set('isFeatured')} className="h-4 w-4 accent-blush-600" /> Featured on home page</label>
        </div>
        <div className="flex justify-end gap-3 border-t border-gray-200 pt-4">
          <Button variant="secondary" onClick={onCancel}>Cancel</Button>
          <Button type="submit" loading={saving}>{initial?.id ? 'Save changes' : 'Add flower'}</Button>
        </div>
      </div>
    </form>
  );
}

/** Edit + archive/restore, 44px targets; used by the table and the phone cards. */
function FlowerActions({ flower, onEdit, onArchive, onRestore }) {
  return (
    <div className="flex justify-end">
      <button type="button" onClick={() => onEdit(flower)} aria-label={`Edit ${flower.name}`} className="inline-flex h-11 w-11 items-center justify-center rounded-control text-gray-600 hover:bg-gray-100 hover:text-ink"><Edit className="h-4 w-4" aria-hidden="true" /></button>
      {flower.isActive ? (
        <button type="button" onClick={() => onArchive(flower)} aria-label={`Archive ${flower.name}`} className="inline-flex h-11 w-11 items-center justify-center rounded-control text-gray-600 hover:bg-red-50 hover:text-red-700"><Archive className="h-4 w-4" aria-hidden="true" /></button>
      ) : (
        <button type="button" onClick={() => onRestore(flower)} aria-label={`Restore ${flower.name}`} className="inline-flex h-11 w-11 items-center justify-center rounded-control text-gray-600 hover:bg-leaf-50 hover:text-leaf-700"><RotateCcw className="h-4 w-4" aria-hidden="true" /></button>
      )}
    </div>
  );
}

function StockCell({ flower, threshold, onSaved, idPrefix = 'stock' }) {
  const [value, setValue] = useState(String(flower.stock));
  const [saving, setSaving] = useState(false);
  useEffect(() => setValue(String(flower.stock)), [flower.stock]);

  const save = async () => {
    if (value === String(flower.stock)) return;
    const stock = Number(value);
    if (!Number.isInteger(stock) || stock < 0) { toast.error('Stock must be a whole number, 0 or more'); setValue(String(flower.stock)); return; }
    setSaving(true);
    try {
      const res = await api.patch(`/admin/flowers/${flower.id}/stock`, { stock });
      onSaved(res.data.data);
      toast.success(`Stock for ${flower.name} set to ${stock}`);
    } catch (err) {
      toast.error(errorMessage(err));
      setValue(String(flower.stock));
    } finally {
      setSaving(false);
    }
  };

  const low = flower.stock <= threshold;
  return (
    <div className="flex items-center gap-2">
      <label htmlFor={`${idPrefix}-${flower.id}`} className="sr-only">Stock for {flower.name}</label>
      <input id={`${idPrefix}-${flower.id}`} type="number" min="0" step="1" value={value} disabled={saving}
        onChange={(e) => setValue(e.target.value)} onBlur={save} onKeyDown={(e) => { if (e.key === 'Enter') e.currentTarget.blur(); if (e.key === 'Escape') setValue(String(flower.stock)); }}
        className={`h-11 w-20 rounded-control border px-2 text-sm tabular-nums ${low ? 'border-amber-400 bg-amber-50' : 'border-gray-300'}`} />
      {flower.stock === 0 ? <Badge tone="danger">Out</Badge> : low && <Badge tone="warning">Low</Badge>}
    </div>
  );
}

export default function AdminFlowers() {
  const { config } = useStore();
  const threshold = config?.lowStockThreshold ?? 5;
  const [state, setState] = useState({ status: 'loading', flowers: [], error: null });
  const [filter, setFilter] = useState('all');
  const [search, setSearch] = useState('');
  const [editing, setEditing] = useState(null);
  const [archiving, setArchiving] = useState(null);
  const [archiveBusy, setArchiveBusy] = useState(false);

  const load = useCallback(async () => {
    try {
      const res = await api.get('/admin/flowers');
      setState({ status: 'ready', flowers: res.data.data, error: null });
    } catch (err) {
      setState({ status: 'error', flowers: [], error: errorMessage(err) });
    }
  }, []);

  useEffect(() => { load(); }, [load]);

  const replace = (flower) => setState((s) => ({
    ...s, flowers: s.flowers.some((f) => f.id === flower.id) ? s.flowers.map((f) => (f.id === flower.id ? flower : f)) : [flower, ...s.flowers],
  }));

  const visible = useMemo(() => state.flowers.filter((f) =>
    (filter === 'all' || (filter === 'active' && f.isActive) || (filter === 'archived' && !f.isActive) || (filter === 'low' && f.isActive && f.stock <= threshold))
    && (!search || f.name.toLowerCase().includes(search.toLowerCase()))), [state.flowers, filter, search, threshold]);

  const restore = async (flower) => {
    try {
      const res = await api.put(`/admin/flowers/${flower.id}`, { ...flower, occasions: (flower.occasions || '').split(',').filter(Boolean), isActive: true });
      replace(res.data.data);
      toast.success(`${flower.name} is visible in the shop again`);
    } catch (err) {
      toast.error(errorMessage(err));
    }
  };

  const archive = async () => {
    setArchiveBusy(true);
    try {
      const res = await api.delete(`/admin/flowers/${archiving.id}`);
      replace(res.data.data);
      toast.success(`${archiving.name} archived`);
      setArchiving(null);
    } catch (err) {
      toast.error(errorMessage(err));
    } finally {
      setArchiveBusy(false);
    }
  };

  const lowCount = state.flowers.filter((f) => f.isActive && f.stock <= threshold).length;
  const chip = (active) => `inline-flex min-h-11 min-w-11 shrink-0 items-center justify-center whitespace-nowrap rounded-full border px-3 text-sm font-medium ${active ? 'border-blush-600 bg-blush-600 text-white' : 'border-gray-300 bg-white text-gray-700 hover:border-gray-400'}`;

  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl">Flowers</h1>
          <p className="mt-1 text-gray-600">Catalog, prices and stock. Edit stock inline and press Enter.</p>
        </div>
        <Button onClick={() => setEditing({})}><Plus className="h-4 w-4" aria-hidden="true" /> Add flower</Button>
      </header>

      <Card className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex gap-2 overflow-x-auto" role="group" aria-label="Filter">
          {[['all', 'All'], ['active', 'In shop'], ['low', `Low stock (${lowCount})`], ['archived', 'Archived']].map(([v, l]) => (
            <button key={v} type="button" className={chip(filter === v)} aria-pressed={filter === v} onClick={() => setFilter(v)}>{l}</button>
          ))}
        </div>
        <div className="relative sm:w-64">
          <label htmlFor="flower-search" className="sr-only">Search flowers</label>
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-500" aria-hidden="true" />
          <input id="flower-search" type="search" value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search by name"
            className="h-11 w-full rounded-control border border-gray-300 pl-9 pr-3 text-sm focus:border-blush-600 focus:outline-none focus:ring-2 focus:ring-blush-600/40" />
        </div>
      </Card>

      {state.status === 'error' ? (
        <EmptyState icon={RefreshCw} title="Could not load flowers" message={state.error} action={<Button onClick={load}>Try again</Button>} />
      ) : state.status === 'loading' ? (
        <div className="space-y-2">{Array.from({ length: 6 }, (_, i) => <Skeleton key={i} className="h-16" />)}</div>
      ) : visible.length === 0 ? (
        <Card><EmptyState icon={Flower} title="No flowers here" message="Try another filter, or add a flower." /></Card>
      ) : (
        <>
        {/* Phones: one card per flower */}
        <ul className="space-y-3 md:hidden" aria-label="Flowers">
          {visible.map((f) => {
            const low = f.isActive && f.stock <= threshold;
            return (
              <li key={f.id} className={`rounded-card border p-3 shadow-soft ${!f.isActive ? 'border-gray-200 bg-gray-50' : low ? 'border-amber-300 bg-amber-50/60' : 'border-gray-200 bg-white'}`}>
                <div className="flex gap-3">
                  <FlowerImage src={f.image} alt={f.name} className="w-16 shrink-0 rounded-control" compact />
                  <div className="min-w-0 flex-1">
                    <p className="font-semibold text-ink">{f.name}</p>
                    <p className="text-sm text-gray-600">{CATEGORY_LABELS[f.category] || f.category} · <Price amount={f.price} /></p>
                    <div className="mt-1.5 flex flex-wrap gap-1.5">
                      {f.isActive ? <Badge tone="success">In shop</Badge> : <Badge>Archived</Badge>}
                      {f.isFeatured && <Badge tone="brand">Featured</Badge>}
                    </div>
                  </div>
                </div>
                <div className="mt-3 flex items-center justify-between gap-2 border-t border-gray-200 pt-3">
                  <div className="flex items-center gap-2">
                    <span className="text-sm text-gray-600" aria-hidden="true">Stock</span>
                    <StockCell flower={f} threshold={threshold} onSaved={replace} idPrefix="stock-card" />
                  </div>
                  <FlowerActions flower={f} onEdit={setEditing} onArchive={setArchiving} onRestore={restore} />
                </div>
              </li>
            );
          })}
        </ul>

        {/* Tablet and up: table */}
        <Card padded={false} className="hidden overflow-hidden md:block">
          <div className="max-h-[72vh] overflow-auto">
            <table className="w-full text-left text-sm">
              <thead className="sticky top-0 z-10 bg-gray-50 text-gray-700 shadow-[inset_0_-1px_0] shadow-gray-200">
                <tr>
                  <th scope="col" className="px-4 py-3 font-semibold">Flower</th>
                  <th scope="col" className="hidden px-3 py-3 font-semibold sm:table-cell">Category</th>
                  <th scope="col" className="px-3 py-3 font-semibold">Price</th>
                  <th scope="col" className="px-3 py-3 font-semibold">Stock</th>
                  <th scope="col" className="hidden px-3 py-3 font-semibold md:table-cell">Status</th>
                  <th scope="col" className="px-4 py-3 text-right font-semibold"><span className="sr-only">Actions</span></th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-200">
                {visible.map((f) => (
                  <tr key={f.id} className={!f.isActive ? 'bg-gray-50 text-gray-600' : f.stock <= threshold ? 'bg-amber-50/40' : ''}>
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-3">
                        <FlowerImage src={f.image} alt={f.name} className="w-10 shrink-0 rounded-control" compact />
                        <div className="min-w-0">
                          <p className="font-medium text-ink">{f.name}</p>
                          {f.isFeatured && <p className="flex items-center gap-1 text-xs text-blush-700"><Star className="h-3 w-3" aria-hidden="true" /> Featured</p>}
                        </div>
                      </div>
                    </td>
                    <td className="hidden px-3 py-3 sm:table-cell">{CATEGORY_LABELS[f.category] || f.category}</td>
                    <td className="px-3 py-3"><Price amount={f.price} /></td>
                    <td className="px-3 py-3"><StockCell flower={f} threshold={threshold} onSaved={replace} /></td>
                    <td className="hidden px-3 py-3 md:table-cell">{f.isActive ? <Badge tone="success">In shop</Badge> : <Badge>Archived</Badge>}</td>
                    <td className="px-4 py-3">
                      <FlowerActions flower={f} onEdit={setEditing} onArchive={setArchiving} onRestore={restore} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
        </>
      )}

      <Modal open={Boolean(editing)} onClose={() => setEditing(null)} title={editing?.id ? `Edit ${editing.name}` : 'Add flower'} size="xl">
        {editing && <FlowerForm initial={editing.id ? editing : null} onCancel={() => setEditing(null)} onSaved={(f) => { replace(f); setEditing(null); }} />}
      </Modal>

      <ConfirmDialog open={Boolean(archiving)} title={`Archive ${archiving?.name}?`}
        message="It will be hidden from the shop and removed from customers’ carts. Past orders keep their details. You can restore it later."
        confirmLabel="Archive" loading={archiveBusy} onCancel={() => setArchiving(null)} onConfirm={archive} />
    </div>
  );
}
