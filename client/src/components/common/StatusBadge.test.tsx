import { render, screen } from '@testing-library/react';
import { StatusBadge } from './StatusBadge';
import { formatStatus } from './statusUtils';

describe('StatusBadge', () => {
  it('formats enum values into readable labels', () => {
    expect(formatStatus('UNDER_MAINTENANCE')).toBe('Under Maintenance');
    expect(formatStatus('PAID')).toBe('Paid');
  });

  it.each([
    ['ACTIVE', 'text-success'],
    ['PENDING', 'text-amber-700'],
    ['SUSPENDED', 'text-destructive'],
    ['SOMETHING_ELSE', 'bg-secondary'],
  ])('applies the correct tone for %s', (status, expectedClass) => {
    render(<StatusBadge status={status} />);
    expect(screen.getByText(formatStatus(status))).toHaveClass(expectedClass);
  });
});
