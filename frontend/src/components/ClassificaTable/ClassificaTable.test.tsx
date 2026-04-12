import { render, screen } from '@testing-library/react';
import { ClassificaTable } from './index';
import { StandingEntry } from '../../types';

const makeEntry = (rank: number, username: string, id: string, overrides: Partial<StandingEntry> = {}): StandingEntry => ({
  id,
  groupId: 'MAIN',
  user: { id, username, email: `${username}@test.com`, role: 'USER', createdAt: '2026-01-01' },
  points: 10 - rank,
  wins: 3,
  losses: 1,
  pointDiff: rank === 1 ? 5 : -2,
  ...overrides,
});

describe('ClassificaTable', () => {
  it('renders empty state when no standings', () => {
    render(<ClassificaTable standings={[]} />);
    expect(screen.getByText('Nessun dato disponibile.')).toBeInTheDocument();
  });

  it('renders all players', () => {
    const standings = [
      makeEntry(1, 'Alice', 'u1'),
      makeEntry(2, 'Bob', 'u2'),
      makeEntry(3, 'Carlo', 'u3'),
    ];
    render(<ClassificaTable standings={standings} />);
    expect(screen.getByText('Alice')).toBeInTheDocument();
    expect(screen.getByText('Bob')).toBeInTheDocument();
    expect(screen.getByText('Carlo')).toBeInTheDocument();
  });

  it('shows gold/silver/bronze medals for top 3', () => {
    const standings = [
      makeEntry(1, 'Alice', 'u1'),
      makeEntry(2, 'Bob', 'u2'),
      makeEntry(3, 'Carlo', 'u3'),
    ];
    render(<ClassificaTable standings={standings} />);
    expect(screen.getByText('🥇')).toBeInTheDocument();
    expect(screen.getByText('🥈')).toBeInTheDocument();
    expect(screen.getByText('🥉')).toBeInTheDocument();
  });

  it('shows rank number for positions > 3', () => {
    const standings = [
      makeEntry(1, 'Alice', 'u1'),
      makeEntry(4, 'Dave', 'u4'),
    ];
    render(<ClassificaTable standings={standings} />);
    expect(screen.getByText('4')).toBeInTheDocument();
  });

  it('highlights current user row with "(tu)"', () => {
    const standings = [
      makeEntry(1, 'Alice', 'u1'),
      makeEntry(2, 'Bob', 'u2'),
    ];
    render(<ClassificaTable standings={standings} currentUserId="u2" />);
    expect(screen.getByText('(tu)')).toBeInTheDocument();
  });

  it('shows positive point diff with + prefix', () => {
    const standings = [makeEntry(1, 'Alice', 'u1', { pointDiff: 5 })];
    render(<ClassificaTable standings={standings} />);
    expect(screen.getByText('+5')).toBeInTheDocument();
  });

  it('shows negative point diff without + prefix', () => {
    const standings = [makeEntry(2, 'Bob', 'u2', { pointDiff: -3 })];
    render(<ClassificaTable standings={standings} />);
    expect(screen.getByText('-3')).toBeInTheDocument();
  });

  it('shows avatar initials when no avatarUrl', () => {
    const standings = [makeEntry(1, 'Alice', 'u1')];
    render(<ClassificaTable standings={standings} />);
    expect(screen.getByText('AL')).toBeInTheDocument();
  });
});
