import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import { toast } from 'react-toastify';
import { ArrowLeft, Check, MapPin, RefreshCw, Store, Truck } from 'lucide-react';
import api, { errorMessage, fieldErrors } from '../../lib/api';
import { formatAddress, formatDate, formatSlot } from '../../lib/format';
import { useCart } from '../../context/CartContext';
import { useStore } from '../../context/StoreContext';
import AddressForm from '../../components/user/AddressForm';
import Button from '../../components/ui/Button';
import Card from '../../components/ui/Card';
import Price from '../../components/ui/Price';
import FlowerImage from '../../components/ui/FlowerImage';
import EmptyState from '../../components/ui/EmptyState';
import { Input, Textarea } from '../../components/ui/Field';
import LoadingSpinner from '../../components/common/LoadingSpinner';
import DeliveryDatePicker from '../../components/user/DeliveryDatePicker';
import { getImageUrl } from '../../lib/images';
import { earliestDate, slotAvailability } from '../../lib/delivery';
import { validateDeliveryStep, validateReviewStep } from '../../lib/checkout';

const STEPS = ['Delivery', 'Review', 'Payment'];
const WEEKDAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];


function Stepper({ step }) {
  return (
    <ol className="mb-8 flex items-center gap-2 text-sm" aria-label="Checkout progress">
      {STEPS.map((label, i) => (
        <li key={label} className="flex flex-1 items-center gap-2" aria-current={i === step ? 'step' : undefined}>
          <span className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-xs font-semibold ${
            i < step ? 'bg-leaf-600 text-white' : i === step ? 'bg-blush-600 text-white' : 'bg-gray-200 text-gray-700'}`}>
            {i < step ? <Check className="h-4 w-4" aria-hidden="true" /> : i + 1}
          </span>
          <span className={i === step ? 'font-semibold text-ink' : 'text-gray-600'}>{label}</span>
          {i < STEPS.length - 1 && <span className="h-px flex-1 bg-gray-300" aria-hidden="true" />}
        </li>
      ))}
    </ol>
  );
}

function Summary({ summary, method }) {
  return (
    <dl className="space-y-2 text-sm">
      <div className="flex justify-between"><dt className="text-gray-700">Subtotal</dt><dd><Price amount={summary.subtotal} /></dd></div>
      <div className="flex justify-between"><dt className="text-gray-700">{method === 'pickup' ? 'Pickup' : 'Delivery'}</dt><dd><Price amount={summary.shippingFee} /></dd></div>
      <div className="flex justify-between"><dt className="text-gray-700">Tax</dt><dd><Price amount={summary.tax} /></dd></div>
      <div className="flex justify-between border-t border-gray-200 pt-2 text-base font-semibold"><dt>Total</dt><dd><Price amount={summary.total} /></dd></div>
    </dl>
  );
}

export default function Checkout() {
  const navigate = useNavigate();
  const { config } = useStore();
  const { cart, refresh } = useCart();
  const [step, setStep] = useState(0);
  const [addresses, setAddresses] = useState(null);
  const [loadError, setLoadError] = useState(null);
  const [showAddressForm, setShowAddressForm] = useState(false);
  const [form, setForm] = useState({ fulfillmentMethod: 'delivery', shippingAddressId: null, deliveryDate: '', deliverySlot: '', cardMessage: '', paymentReference: '' });
  const [errors, setErrors] = useState({});
  const [placing, setPlacing] = useState(false);
  const [initialLoad, setInitialLoad] = useState(true);

  const set = (field, value) => setForm((f) => ({ ...f, [field]: value }));

  const loadAll = useCallback(async () => {
    setLoadError(null);
    try {
      const [res] = await Promise.all([api.get('/shipping-addresses'), refresh(form.fulfillmentMethod)]);
      setAddresses(res.data.data);
      if (res.data.data.length === 1) setForm((f) => ({ ...f, shippingAddressId: f.shippingAddressId ?? res.data.data[0].id }));
    } catch (err) {
      setLoadError(errorMessage(err));
    } finally {
      setInitialLoad(false);
    }
  // Only on mount; fulfillment changes refresh the quote separately
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => { loadAll(); }, [loadAll]);

  // Re-quote when switching delivery/pickup (server computes the fee)
  useEffect(() => {
    if (!initialLoad) refresh(form.fulfillmentMethod);
  }, [form.fulfillmentMethod, initialLoad, refresh]);

  useEffect(() => {
    if (config && !form.deliveryDate) setForm((f) => ({ ...f, deliveryDate: earliestDate(config) }));
  }, [config, form.deliveryDate]);

  // Slots that already ended today are greyed out; drop a selection that became invalid
  const slots = useMemo(() => (config && form.deliveryDate ? slotAvailability(form.deliveryDate, config) : []), [config, form.deliveryDate]);
  useEffect(() => {
    if (form.deliverySlot && slots.length && !slots.find((s) => s.slot === form.deliverySlot)?.available) {
      setForm((f) => ({ ...f, deliverySlot: '' }));
    }
  }, [slots, form.deliverySlot]);

  if (initialLoad || !config) return <LoadingSpinner label="Preparing checkout…" />;
  if (loadError) return <EmptyState icon={RefreshCw} title="We couldn’t load checkout" message={loadError} action={<Button onClick={loadAll}>Try again</Button>} />;
  if (!cart || cart.items.length === 0) return <Navigate to="/cart" replace />;

  const isPickup = form.fulfillmentMethod === 'pickup';
  const selectedAddress = addresses?.find((a) => a.id === form.shippingAddressId);
  const unavailable = cart.items.filter((i) => !i.available);

  const validateStep = (validator) => {
    const next = validator(form, config);
    setErrors(next);
    return Object.keys(next).length === 0;
  };

  const placeOrder = async () => {
    setPlacing(true);
    try {
      const res = await api.post('/orders', {
        fulfillmentMethod: form.fulfillmentMethod,
        shippingAddressId: isPickup ? null : form.shippingAddressId,
        deliveryDate: form.deliveryDate,
        deliverySlot: form.deliverySlot,
        cardMessage: form.cardMessage,
        paymentReference: form.paymentReference,
      });
      await refresh();
      toast.success('Order placed — we’ll confirm it once your payment is verified');
      navigate(`/orders/${res.data.orderId}?placed=1`, { replace: true });
    } catch (err) {
      const fe = fieldErrors(err);
      setErrors(fe);
      toast.error(errorMessage(err, 'Could not place your order'));
      if (fe.deliveryDate || fe.deliverySlot || fe.shippingAddressId) setStep(0);
      if (err.response?.status === 409) refresh(form.fulfillmentMethod);
      setPlacing(false);
    }
  };

  return (
    <div className="mx-auto max-w-4xl">
      <div className="mb-6 flex items-center justify-between gap-3">
        <h1 className="text-2xl sm:text-3xl">Checkout</h1>
        <Link to="/cart" className="link inline-flex min-h-11 items-center gap-1 text-sm"><ArrowLeft className="h-4 w-4" aria-hidden="true" /> Back to cart</Link>
      </div>
      <Stepper step={step} />

      <div className="grid gap-6 lg:grid-cols-3">
        <div className="space-y-6 lg:col-span-2">
          {step === 0 && (
            <>
              {config.pickupEnabled && (
                <Card>
                  <fieldset>
                    <legend className="font-display text-lg font-semibold">How would you like to receive it?</legend>
                    <div className="mt-4 grid gap-3 sm:grid-cols-2">
                      {[
                        { value: 'delivery', label: 'Delivery', icon: Truck, note: 'Delivered to the recipient' },
                        { value: 'pickup', label: 'Pickup in store', icon: Store, note: config.address || 'Collect from our shop, no delivery fee' },
                      ].map(({ value, label, icon: Icon, note }) => (
                        <label key={value} className={`flex cursor-pointer gap-3 rounded-control border p-4 ${form.fulfillmentMethod === value ? 'border-blush-600 bg-blush-50' : 'border-gray-300 bg-white hover:border-gray-400'}`}>
                          <input type="radio" name="fulfillment" value={value} checked={form.fulfillmentMethod === value}
                            onChange={() => set('fulfillmentMethod', value)} className="mt-1 accent-blush-600" />
                          <span>
                            <span className="flex items-center gap-2 font-semibold"><Icon className="h-4 w-4" aria-hidden="true" />{label}</span>
                            <span className="mt-0.5 block text-sm text-gray-600">{note}</span>
                          </span>
                        </label>
                      ))}
                    </div>
                  </fieldset>
                </Card>
              )}

              {!isPickup && (
                <Card>
                  <fieldset aria-describedby={errors.shippingAddressId ? 'address-error' : undefined}>
                    <legend className="font-display text-lg font-semibold">Delivery address</legend>
                    {addresses.length === 0 && !showAddressForm && (
                      <div className="mt-4 rounded-control bg-gray-50 p-4 text-sm text-gray-700">
                        <MapPin className="mb-2 h-5 w-5 text-blush-600" aria-hidden="true" />
                        You don’t have a saved address yet. Add one below.
                      </div>
                    )}
                    <div className="mt-4 space-y-3">
                      {addresses.map((a) => (
                        <label key={a.id} className={`flex cursor-pointer gap-3 rounded-control border p-4 ${form.shippingAddressId === a.id ? 'border-blush-600 bg-blush-50' : 'border-gray-300 bg-white hover:border-gray-400'}`}>
                          <input type="radio" name="address" checked={form.shippingAddressId === a.id} onChange={() => set('shippingAddressId', a.id)} className="mt-1 accent-blush-600" />
                          <span className="text-sm">
                            <span className="block font-semibold text-ink">{a.label || 'Address'}{a.recipientName && ` · for ${a.recipientName}`}</span>
                            <span className="block text-gray-700">{formatAddress(a)}</span>
                            {a.recipientPhone && <span className="block text-gray-600">{a.recipientPhone}</span>}
                          </span>
                        </label>
                      ))}
                    </div>
                    {errors.shippingAddressId && <p id="address-error" className="mt-2 text-sm text-red-700">{errors.shippingAddressId}</p>}
                    {showAddressForm || addresses.length === 0 ? (
                      <div className="mt-6 border-t border-gray-200 pt-6">
                        <AddressForm submitLabel="Save and use this address"
                          onCancel={addresses.length ? () => setShowAddressForm(false) : undefined}
                          onSaved={(saved) => { setAddresses((list) => [...list, saved]); set('shippingAddressId', saved.id); setShowAddressForm(false); }} />
                      </div>
                    ) : (
                      <Button variant="ghost" size="sm" className="mt-3" onClick={() => setShowAddressForm(true)}>+ Add a new address</Button>
                    )}
                  </fieldset>
                </Card>
              )}

              <Card>
                <h2 className="text-lg">{isPickup ? 'Pickup' : 'Delivery'} date and time</h2>
                <div className="mt-4 space-y-6">
                  <DeliveryDatePicker config={config} label="Date" value={form.deliveryDate}
                    onChange={(date) => set('deliveryDate', date)} error={errors.deliveryDate}
                    hint={`Orders after ${config.sameDayCutoff} are ${isPickup ? 'ready' : 'delivered'} the next day.${config.closedDays.length ? ` Closed on ${config.closedDays.map((d) => WEEKDAYS[d]).join(', ')}.` : ''}`} />
                  <fieldset>
                    <legend className="mb-1.5 text-sm font-medium text-gray-800">Time slot <span className="text-red-700" aria-hidden="true">*</span></legend>
                    <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
                      {slots.map(({ slot, available }) => (
                        <label key={slot} className={`flex min-h-11 items-center gap-2 rounded-control border px-3 py-2 text-sm ${
                          !available ? 'cursor-not-allowed border-gray-200 bg-gray-50 text-gray-500' : form.deliverySlot === slot ? 'cursor-pointer border-blush-600 bg-blush-50' : 'cursor-pointer border-gray-300 bg-white'}`}>
                          <input type="radio" name="slot" value={slot} checked={form.deliverySlot === slot} disabled={!available}
                            onChange={() => set('deliverySlot', slot)} className="h-4 w-4 accent-blush-600" />
                          {formatSlot(slot)}
                          {!available && <span className="ml-auto text-xs">Passed</span>}
                        </label>
                      ))}
                    </div>
                    {errors.deliverySlot && <p className="mt-1.5 text-sm text-red-700">{errors.deliverySlot}</p>}
                  </fieldset>
                </div>
              </Card>
              <div className="flex justify-end">
                <Button size="lg" onClick={() => validateStep(validateDeliveryStep) && setStep(1)}>Continue to review</Button>
              </div>
            </>
          )}

          {step === 1 && (
            <>
              <Card>
                <h2 className="text-lg">Your flowers</h2>
                {unavailable.length > 0 && (
                  <p className="mt-3 rounded-control bg-red-50 p-3 text-sm text-red-800">
                    Some items are no longer available. <Link to="/cart" className="font-semibold underline">Update your cart</Link> to continue.
                  </p>
                )}
                <ul className="mt-4 divide-y divide-gray-200">
                  {cart.items.map((item) => (
                    <li key={item.flowerId} className="flex items-center gap-4 py-3">
                      <FlowerImage src={item.flower?.image} alt={item.flower?.name || 'Flower'} className="w-14 shrink-0 rounded-control" compact />
                      <div className="flex-1 text-sm">
                        <p className="font-semibold">{item.flower?.name}</p>
                        <p className="text-gray-600">Qty {item.quantity}</p>
                      </div>
                      <Price amount={Number(item.flower?.price || 0) * item.quantity} className="text-sm font-semibold" />
                    </li>
                  ))}
                </ul>
              </Card>
              <Card>
                <h2 className="text-lg">{isPickup ? 'Pickup' : 'Delivery'}</h2>
                <p className="mt-2 text-sm text-gray-700">
                  {formatDate(form.deliveryDate, { dateStyle: 'full' })}, {formatSlot(form.deliverySlot)}
                </p>
                {isPickup ? (
                  <p className="mt-1 text-sm text-gray-700">Pickup in store{config.address && ` — ${config.address}`}</p>
                ) : selectedAddress && (
                  <p className="mt-1 text-sm text-gray-700">
                    {selectedAddress.recipientName && <>For {selectedAddress.recipientName} · {selectedAddress.recipientPhone}<br /></>}
                    {formatAddress(selectedAddress)}
                  </p>
                )}
                <button type="button" onClick={() => setStep(0)} className="link tap mt-1 text-sm">Change</button>
              </Card>
              <Card>
                <Textarea label="Gift card message (optional)" rows={3} maxLength={config.cardMessageMaxLength}
                  value={form.cardMessage} onChange={(e) => set('cardMessage', e.target.value)}
                  hint={`${form.cardMessage.length} / ${config.cardMessageMaxLength} characters — we’ll print it on a card with your flowers`}
                  error={errors.cardMessage} />
              </Card>
              <div className="flex justify-between gap-3">
                <Button variant="secondary" onClick={() => setStep(0)}>Back</Button>
                <Button size="lg" disabled={unavailable.length > 0} onClick={() => validateStep(validateReviewStep) && setStep(2)}>Continue to payment</Button>
              </div>
            </>
          )}

          {step === 2 && (
            <>
              <Card>
                <h2 className="text-lg">Pay by bank transfer (QR)</h2>
                <div className="mt-4 grid gap-6 sm:grid-cols-2 sm:items-center">
                  <img src={getImageUrl('/images/payment-qr.png')} alt="Shop payment QR code" width="256" height="256"
                    className="mx-auto w-56 rounded-control border border-gray-200 bg-white p-2" />
                  <ol className="list-decimal space-y-1.5 pl-5 text-sm text-gray-700">
                    <li>Open your banking app and choose “Scan QR”.</li>
                    <li>Pay exactly <Price amount={cart.summary.total} className="font-semibold text-ink" />.</li>
                    <li>Optionally enter the transaction reference below.</li>
                    <li>Click “I’ve paid — place order”.</li>
                  </ol>
                </div>
                <p className="mt-6 rounded-control bg-leaf-50 p-3 text-sm text-leaf-800">
                  We’ll confirm your order once we verify your payment.
                </p>
                <Input className="mt-4" label="Bank transaction reference (optional)" maxLength={100}
                  value={form.paymentReference} onChange={(e) => set('paymentReference', e.target.value)}
                  hint="Helps us match your payment faster" error={errors.paymentReference} />
              </Card>
              <div className="flex justify-between gap-3">
                <Button variant="secondary" onClick={() => setStep(1)} disabled={placing}>Back</Button>
                <Button size="lg" loading={placing} onClick={placeOrder}>I’ve paid — place order</Button>
              </div>
            </>
          )}
        </div>

        <Card as="aside" className="h-fit lg:sticky lg:top-24" aria-label="Order total">
          <h2 className="mb-4 text-lg">Total</h2>
          <Summary summary={cart.summary} method={form.fulfillmentMethod} />
        </Card>
      </div>
    </div>
  );
}
