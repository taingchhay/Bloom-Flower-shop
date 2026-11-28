import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import { OrderStatusBadge, PaymentStatusBadge } from './Badge';
import { STATUS_TONES } from '../../lib/constants';

describe('status badges', () => {
  it('uses one colour map for every order and payment status', () => {
    expect(STATUS_TONES).toEqual({
      placed: 'warning',
      confirmed: 'info',
      preparing: 'info',
      out_for_delivery: 'brand',
      delivered: 'success',
      cancelled: 'danger',
      pending: 'warning',
      completed: 'success',
      failed: 'danger',
    });
  });

  it('renders labels with the mapped colour', () => {
    render(<OrderStatusBadge status="delivered" />);
    expect(screen.getByText('Delivered')).toHaveClass('bg-leaf-50');
    render(<OrderStatusBadge status="cancelled" />);
    expect(screen.getByText('Cancelled')).toHaveClass('bg-red-50');
    render(<PaymentStatusBadge status="pending" />);
    expect(screen.getByText('Awaiting verification')).toHaveClass('bg-amber-50');
  });

  it('words pickup orders differently', () => {
    render(<OrderStatusBadge status="out_for_delivery" fulfillmentMethod="pickup" />);
    expect(screen.getByText('Ready for pickup')).toBeInTheDocument();
  });
});
