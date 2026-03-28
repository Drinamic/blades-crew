import { StandingEntry } from '../../types';
import './ClassificaTable.css';

interface ClassificaTableProps {
  standings: StandingEntry[];
  currentUserId?: string;
}

export function ClassificaTable({ standings, currentUserId }: ClassificaTableProps) {
  if (standings.length === 0) {
    return <p className="classifica-empty">Nessun dato disponibile.</p>;
  }

  return (
    <div className="classifica-wrap">
      <table className="classifica-table">
        <thead>
          <tr>
            <th className="classifica-table__th classifica-table__th--rank">#</th>
            <th className="classifica-table__th">Giocatore</th>
            <th className="classifica-table__th classifica-table__th--num">Pt</th>
            <th className="classifica-table__th classifica-table__th--num">V</th>
            <th className="classifica-table__th classifica-table__th--num">S</th>
            <th className="classifica-table__th classifica-table__th--num">Δ</th>
          </tr>
        </thead>
        <tbody>
          {standings.map((entry) => {
            const isMe = entry.user.id === currentUserId;
            const isTop3 = entry.rank <= 3;

            return (
              <tr
                key={entry.user.id}
                className={`classifica-table__row ${isMe ? 'classifica-table__row--me' : ''} ${isTop3 ? 'classifica-table__row--top' : ''}`}
              >
                <td className="classifica-table__td classifica-table__td--rank">
                  {entry.rank === 1 && '🥇'}
                  {entry.rank === 2 && '🥈'}
                  {entry.rank === 3 && '🥉'}
                  {entry.rank > 3 && entry.rank}
                </td>
                <td className="classifica-table__td classifica-table__td--player">
                  <div className="classifica-player">
                    <div className="classifica-player__avatar">
                      {entry.user.avatarUrl ? (
                        <img src={entry.user.avatarUrl} alt={entry.user.username} />
                      ) : (
                        <span>{entry.user.username.slice(0, 2).toUpperCase()}</span>
                      )}
                    </div>
                    <span className="classifica-player__name">
                      {entry.user.username}
                      {isMe && <span className="classifica-player__me"> (tu)</span>}
                    </span>
                  </div>
                </td>
                <td className="classifica-table__td classifica-table__td--num classifica-table__td--points">
                  {entry.points}
                </td>
                <td className="classifica-table__td classifica-table__td--num classifica-table__td--wins">
                  {entry.wins}
                </td>
                <td className="classifica-table__td classifica-table__td--num classifica-table__td--losses">
                  {entry.losses}
                </td>
                <td className={`classifica-table__td classifica-table__td--num classifica-table__td--diff ${entry.pointDiff >= 0 ? 'classifica-table__td--pos' : 'classifica-table__td--neg'}`}>
                  {entry.pointDiff >= 0 ? '+' : ''}{entry.pointDiff}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
