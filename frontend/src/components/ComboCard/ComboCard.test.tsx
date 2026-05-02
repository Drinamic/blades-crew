import { render, screen, fireEvent } from '@testing-library/react';
import { vi } from 'vitest';
import { ComboCard } from './index';
import { Combo } from '../../types';

const makeCombo = (overrides: Partial<Combo> = {}): Combo => ({
  id: 'combo-1',
  blade: {
    id: 'b1', bladeCatalogId: 'bc1',
    bladeCatalog: { id: 'bc1', name: 'Dran Sword', slug: 'dran-sword', type: 'ATTACK', weight: 10, balance: 5, stamina: 5, power: 8, burst: 3 },
    totalWins: 0, totalLosses: 0, totalUsage: 0,
    ownerId: 'u1', createdAt: '2026-01-01', updatedAt: '2026-01-01',
  },
  racket: {
    id: 'r1', racketCatalogId: 'rc1',
    racketCatalog: { id: 'rc1', name: 'Dran Shield', slug: 'dran-shield', type: 'DEFENSE' },
    ownerId: 'u1', createdAt: '2026-01-01', updatedAt: '2026-01-01',
  },
  bit: {
    id: 't1', bitCatalogId: 'bc2',
    bitCatalog: { id: 'bc2', name: 'Point', slug: 'point', type: 'BALANCE' },
    ownerId: 'u1', createdAt: '2026-01-01', updatedAt: '2026-01-01',
  },
  userId: 'u1',
  createdAt: '2026-01-01',
  ...overrides,
});

describe('ComboCard', () => {
  it('renders the blade name as display name', () => {
    render(<ComboCard combo={makeCombo()} />);
    expect(screen.getByText('Dran Sword')).toBeInTheDocument();
  });

  it('renders a custom combo name when provided', () => {
    render(<ComboCard combo={makeCombo({ name: 'My Best Combo' })} />);
    expect(screen.getByText('My Best Combo')).toBeInTheDocument();
  });

  it('shows "In torneo" badge when isSelectedForTournament', () => {
    render(<ComboCard combo={makeCombo()} isSelectedForTournament />);
    expect(screen.getByText('In torneo')).toBeInTheDocument();
  });

  it('does not show "In torneo" badge when not selected', () => {
    render(<ComboCard combo={makeCombo()} isSelectedForTournament={false} />);
    expect(screen.queryByText('In torneo')).not.toBeInTheDocument();
  });

  it('calls onOpen with the combo when header is clicked', () => {
    const onOpen = vi.fn();
    const combo  = makeCombo();
    render(<ComboCard combo={combo} onOpen={onOpen} />);
    fireEvent.click(screen.getByRole('button', { name: /apri dettaglio/i }));
    expect(onOpen).toHaveBeenCalledWith(combo);
  });

  it('calls onOpen via Enter key', () => {
    const onOpen = vi.fn();
    const combo  = makeCombo();
    render(<ComboCard combo={combo} onOpen={onOpen} />);
    fireEvent.keyDown(screen.getByRole('button', { name: /apri dettaglio/i }), { key: 'Enter' });
    expect(onOpen).toHaveBeenCalledWith(combo);
  });

  it('shows win rate percentage when provided', () => {
    render(<ComboCard combo={makeCombo({ winRate: 0.75 })} />);
    expect(screen.getByText('75%')).toBeInTheDocument();
  });

  it('shows "—" for win rate when no stats', () => {
    render(<ComboCard combo={makeCombo({ winRate: undefined })} />);
    expect(screen.getByText('—')).toBeInTheDocument();
  });

  it('shows usage count when provided', () => {
    render(<ComboCard combo={makeCombo({ usageCount: 12 })} />);
    expect(screen.getByText('12')).toBeInTheDocument();
  });
});
