import { render, screen, fireEvent } from '@testing-library/react';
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
  it('renders part names on front face', () => {
    render(<ComboCard combo={makeCombo()} />);
    expect(screen.getByText('Dran Sword')).toBeInTheDocument();
    expect(screen.getByText('Dran Shield')).toBeInTheDocument();
    expect(screen.getByText('Point')).toBeInTheDocument();
  });

  it('renders "Combo senza nome" when no name given', () => {
    render(<ComboCard combo={makeCombo({ name: undefined })} />);
    expect(screen.getAllByText('Combo senza nome').length).toBeGreaterThan(0);
  });

  it('renders combo name when provided', () => {
    render(<ComboCard combo={makeCombo({ name: 'My Best Combo' })} />);
    expect(screen.getAllByText('My Best Combo').length).toBeGreaterThan(0);
  });

  it('shows "In torneo" badge when isSelectedForTournament', () => {
    render(<ComboCard combo={makeCombo()} isSelectedForTournament />);
    expect(screen.getByText('In torneo')).toBeInTheDocument();
  });

  it('does not show "In torneo" badge when not selected', () => {
    render(<ComboCard combo={makeCombo()} isSelectedForTournament={false} />);
    expect(screen.queryByText('In torneo')).not.toBeInTheDocument();
  });

  it('flips card on click', () => {
    render(<ComboCard combo={makeCombo()} />);
    const card = screen.getByRole('button');
    // Before flip: shows "Tocca per i dettagli"
    expect(screen.getByText(/tocca per i dettagli/i)).toBeInTheDocument();
    fireEvent.click(card);
    // After flip: shows back hint
    expect(screen.getByText(/torna alla vista/i)).toBeInTheDocument();
  });

  it('shows win rate percentage when provided', () => {
    render(<ComboCard combo={makeCombo({ winRate: 0.75 })} />);
    expect(screen.getByText('75%')).toBeInTheDocument();
  });

  it('shows usage count when provided', () => {
    render(<ComboCard combo={makeCombo({ usageCount: 12 })} />);
    expect(screen.getByText('12')).toBeInTheDocument();
  });

  it('shows "Ancora nessuna partita" when no stats', () => {
    render(<ComboCard combo={makeCombo({ winRate: undefined, usageCount: undefined })} />);
    expect(screen.getByText(/ancora nessuna partita/i)).toBeInTheDocument();
  });

  it('is keyboard accessible (Enter toggles flip)', () => {
    render(<ComboCard combo={makeCombo()} />);
    const card = screen.getByRole('button');
    fireEvent.keyDown(card, { key: 'Enter' });
    expect(screen.getByText(/torna alla vista/i)).toBeInTheDocument();
  });
});
