import { render, screen, fireEvent } from '@testing-library/react';
import { TournamentCard } from './index';
import { Tournament } from '../../types';

const baseTournament: Tournament = {
  id: 't1',
  name: 'Campionato Primavera',
  type: 'ROUND_ROBIN',
  status: 'pending',
  currentParticipants: 6,
  maxParticipants: 8,
  description: 'Torneo di test',
  config: null,
  createdAt: '2026-01-01T00:00:00Z',
};

describe('TournamentCard', () => {
  it('renders tournament name', () => {
    render(<TournamentCard tournament={baseTournament} onAction={vi.fn()} />);
    expect(screen.getByText('Campionato Primavera')).toBeInTheDocument();
  });

  it('shows "In attesa" for pending status', () => {
    render(<TournamentCard tournament={baseTournament} onAction={vi.fn()} />);
    expect(screen.getByText('In attesa')).toBeInTheDocument();
  });

  it('shows "In corso" for active status', () => {
    render(<TournamentCard tournament={{ ...baseTournament, status: 'active' }} onAction={vi.fn()} />);
    expect(screen.getByText('In corso')).toBeInTheDocument();
  });

  it('shows "Completato" for completed status', () => {
    render(<TournamentCard tournament={{ ...baseTournament, status: 'completed' }} onAction={vi.fn()} />);
    expect(screen.getByText('Completato')).toBeInTheDocument();
  });

  it('shows "Round Robin" type label', () => {
    render(<TournamentCard tournament={baseTournament} onAction={vi.fn()} />);
    expect(screen.getByText('Round Robin')).toBeInTheDocument();
  });

  it('shows available spots when pending', () => {
    render(<TournamentCard tournament={baseTournament} onAction={vi.fn()} />);
    expect(screen.getByText('2 posti')).toBeInTheDocument();
  });

  it('shows "Entra" when pending and not registered', () => {
    render(<TournamentCard tournament={baseTournament} isRegistered={false} onAction={vi.fn()} />);
    expect(screen.getByRole('button', { name: /entra/i })).toBeInTheDocument();
  });

  it('shows "Visualizza" when registered', () => {
    render(<TournamentCard tournament={baseTournament} isRegistered={true} onAction={vi.fn()} />);
    expect(screen.getByRole('button', { name: /visualizza/i })).toBeInTheDocument();
  });

  it('calls onAction with tournament when button clicked', () => {
    const onAction = vi.fn();
    render(<TournamentCard tournament={baseTournament} onAction={onAction} />);
    fireEvent.click(screen.getByRole('button'));
    expect(onAction).toHaveBeenCalledWith(baseTournament);
  });

  it('renders description when provided', () => {
    render(<TournamentCard tournament={baseTournament} onAction={vi.fn()} />);
    expect(screen.getByText('Torneo di test')).toBeInTheDocument();
  });

  it('does not render description when absent', () => {
    render(<TournamentCard tournament={{ ...baseTournament, description: undefined }} onAction={vi.fn()} />);
    expect(screen.queryByText('Torneo di test')).not.toBeInTheDocument();
  });
});
