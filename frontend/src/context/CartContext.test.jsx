import { describe, it, expect, vi, beforeEach } from 'vitest';
import { act, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { ToastContainer } from 'react-toastify';
import api from '../lib/api';
import { CartProvider, useCart } from './CartContext';
import Cart from '../pages/client/Cart';

vi.mock('../lib/api', () => ({
  default: { get: vi.fn(), post: vi.fn(), patch: vi.fn(), delete: vi.fn() },
  errorMessage: (e) => e.message,
}));
vi.mock('./AuthContext', () => ({ useAuth: () => ({ isAuthenticated: true }) }));
vi.mock('./StoreContext', () => ({
  useStore: () => ({ config: { pickupEnabled: true }, money: (n) => `$${Number(n).toFixed(2)}` }),
}));

/** A tiny fake server cart: the API returns the whole cart after each change. */
function fakeServer(initial) {
  let items = initial.map((i) => ({ ...i }));
  const cart = () => ({
    items: items.map((i) => ({ ...i, available: true })),
    summary: { totalQuantity: items.reduce((s, i) => s + i.quantity, 0), subtotal: 0, shippingFee: 0, tax: 0, total: 0 },
  });
  vi.mocked(api.get).mockImplementation(async () => ({ data: { data: cart() } }));
  vi.mocked(api.patch).mockImplementation(async (url, body) => {
    items = items.map((i) => (url.endsWith(`/${i.flowerId}`) ? { ...i, quantity: body.quantity } : i));
    return { data: { data: cart() } };
  });
  vi.mocked(api.delete).mockImplementation(async (url) => {
    items = items.filter((i) => !url.endsWith(`/${i.flowerId}`));
    return { data: { data: cart() } };
  });
  vi.mocked(api.post).mockImplementation(async (url, body) => {
    const existing = items.find((i) => i.flowerId === body.flowerId);
    if (existing) existing.quantity += body.quantity;
    else items.push({ ...initial.find((i) => i.flowerId === body.flowerId), quantity: body.quantity });
    return { data: { data: cart() } };
  });
}

const rose = { flowerId: 1, quantity: 2, flower: { id: 1, name: 'Red Rose', price: '10.00', stock: 5, image: null } };
const tulip = { flowerId: 2, quantity: 1, flower: { id: 2, name: 'Pink Tulip', price: '8.00', stock: 9, image: null } };

function Count() {
  const { count } = useCart();
  return <p data-testid="count">{count}</p>;
}

const renderCart = () => render(
  <MemoryRouter>
    <CartProvider>
      <Count />
      <Cart />
      <ToastContainer />
    </CartProvider>
  </MemoryRouter>
);

describe('cart', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    fakeServer([rose, tulip]);
  });

  it('changes quantity through the API and updates the shared count', async () => {
    const user = userEvent.setup();
    renderCart();
    await screen.findByText('Red Rose');
    expect(screen.getByTestId('count')).toHaveTextContent('3');

    const roseQty = screen.getByRole('group', { name: 'Quantity of Red Rose' });
    await user.click(within(roseQty).getByRole('button', { name: 'Increase quantity' }));
    await waitFor(() => expect(screen.getByTestId('count')).toHaveTextContent('4'));
    expect(api.patch).toHaveBeenCalledWith('/cart/1', { quantity: 3 });
  });

  it('removes a line, then Undo puts it back with the same quantity', async () => {
    const user = userEvent.setup();
    renderCart();
    await screen.findByText('Red Rose');

    const roseLine = screen.getByText('Red Rose').closest('li');
    await user.click(within(roseLine).getByRole('button', { name: 'Remove' }));
    await waitFor(() => expect(screen.queryByText('Red Rose')).not.toBeInTheDocument());
    expect(api.delete).toHaveBeenCalledWith('/cart/1');
    expect(screen.getByTestId('count')).toHaveTextContent('1');

    await user.click(await screen.findByRole('button', { name: 'Undo' }));
    await waitFor(() => expect(screen.getByText('Red Rose')).toBeInTheDocument());
    expect(api.post).toHaveBeenCalledWith('/cart', { flowerId: 1, quantity: 2 });
    expect(screen.getByTestId('count')).toHaveTextContent('3');
  });

  it('decreasing below 1 removes the line instead of sending quantity 0', async () => {
    const user = userEvent.setup();
    renderCart();
    await screen.findByText('Pink Tulip');
    const tulipQty = screen.getByRole('group', { name: 'Quantity of Pink Tulip' });
    await act(async () => { await user.click(within(tulipQty).getByRole('button', { name: 'Decrease quantity' })); });
    await waitFor(() => expect(api.delete).toHaveBeenCalledWith('/cart/2'));
    expect(api.patch).not.toHaveBeenCalled();
  });
});

