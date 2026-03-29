import { render, screen, fireEvent } from '@testing-library/react';
import { NotificationToast, NotificationToastContainer } from './index';
import { AppNotification } from '../../types';

const makeNotif = (overrides: Partial<AppNotification> = {}): AppNotification => ({
  id: 'n1',
  type: 'info',
  title: 'Test Title',
  message: 'Test message',
  createdAt: '2026-01-01',
  read: false,
  ...overrides,
});

describe('NotificationToast', () => {
  it('renders title and message', () => {
    render(<NotificationToast notification={makeNotif()} onDismiss={vi.fn()} />);
    expect(screen.getByText('Test Title')).toBeInTheDocument();
    expect(screen.getByText('Test message')).toBeInTheDocument();
  });

  it('has role="alert" for accessibility', () => {
    render(<NotificationToast notification={makeNotif()} onDismiss={vi.fn()} />);
    expect(screen.getByRole('alert')).toBeInTheDocument();
  });

  it('calls onDismiss when close button clicked', () => {
    const onDismiss = vi.fn();
    vi.useFakeTimers();
    render(<NotificationToast notification={makeNotif()} onDismiss={onDismiss} />);
    fireEvent.click(screen.getByRole('button', { name: /chiudi notifica/i }));
    vi.advanceTimersByTime(300);
    expect(onDismiss).toHaveBeenCalledWith('n1');
    vi.useRealTimers();
  });

  it('shows ℹ️ icon for info type', () => {
    render(<NotificationToast notification={makeNotif({ type: 'info' })} onDismiss={vi.fn()} />);
    expect(screen.getByText('ℹ️')).toBeInTheDocument();
  });

  it('shows 🏅 icon for badge type', () => {
    render(<NotificationToast notification={makeNotif({ type: 'badge' })} onDismiss={vi.fn()} />);
    expect(screen.getByText('🏅')).toBeInTheDocument();
  });

  it('shows ⚔️ icon for challenge type', () => {
    render(<NotificationToast notification={makeNotif({ type: 'challenge' })} onDismiss={vi.fn()} />);
    expect(screen.getByText('⚔️')).toBeInTheDocument();
  });
});

describe('NotificationToastContainer', () => {
  it('renders nothing when no notifications', () => {
    const { container } = render(<NotificationToastContainer notifications={[]} onDismiss={vi.fn()} />);
    expect(container.firstChild).toBeNull();
  });

  it('renders multiple notifications', () => {
    const notifs = [
      makeNotif({ id: 'n1', title: 'First' }),
      makeNotif({ id: 'n2', title: 'Second' }),
    ];
    render(<NotificationToastContainer notifications={notifs} onDismiss={vi.fn()} />);
    expect(screen.getByText('First')).toBeInTheDocument();
    expect(screen.getByText('Second')).toBeInTheDocument();
  });
});
