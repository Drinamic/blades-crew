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

  // Raggruppa per groupId preservando l'ordine di arrivo dal backend
  const groups = standings.reduce<Map<string, StandingEntry[]>>((acc, entry) => {
    const key = entry.groupId ?? 'MAIN';
    if (!acc.has(key)) acc.set(key, []);
    acc.get(key)!.push(entry);
    return acc;
  }, new Map());

  // MAIN viene mostrato per ultimo (fase finale), gli altri in ordine alfabetico
  const sortedGroupKeys = [...groups.keys()].sort((a, b) => {
    if (a === 'MAIN') return 1;
    if (b === 'MAIN') return -1;
    return a.localeCompare(b);
  });

  const hasMultipleGroups = groups.size > 1;

  return (
    <div className="classifica-sections">
      {sortedGroupKeys.map((groupKey) => {
        const rows = groups.get(groupKey)!;
        const label =
          groupKey === 'MAIN'
            ? hasMultipleGroups ? 'Classifica finale' : null
            : `Girone ${groupKey}`;

        return (
          <div key={groupKey} className="classifica-group">
            {label && (
              <h3 className="classifica-group__title">{label}</h3>
            )}
            <StandingsTable rows={rows} currentUserId={currentUserId} />
          </div>
        );
      })}
    </div>
  );
}

function StandingsTable({
  rows,
  currentUserId,
}: {
  rows: StandingEntry[];
  currentUserId?: string;
}) {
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
          {rows.map((entry, index) => {
            const rank   = index + 1;
            const isMe   = entry.user.id === currentUserId;
            const isTop3 = rank <= 3;

            return (
              <tr
                key={entry.id}
                className={[
                  'classifica-table__row',
                  isMe   ? 'classifica-table__row--me'  : '',
                  isTop3 ? 'classifica-table__row--top' : '',
                ].filter(Boolean).join(' ')}
              >
                <td className="classifica-table__td classifica-table__td--rank">
                  {rank === 1 && '🥇'}
                  {rank === 2 && '🥈'}
                  {rank === 3 && '🥉'}
                  {rank > 3 && rank}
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
