import { FormEvent, useCallback, useEffect, useState } from 'react';
import { Download, Lock, RefreshCw } from 'lucide-react';
import { CARNIVAL_CONFIG } from '../config/gameConfig';
import { PlayRecord, PlayStats, fetchAdminPlays } from '../services/playLog';
import { Modal } from './ui/Modal';

const REFRESH_MS = 10_000;

function fmtTime(iso?: string) {
  if (!iso) return '–';
  return new Date(iso).toLocaleString('en-IN', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' });
}

function toCsv(rows: PlayRecord[]) {
  const head = ['Started', 'Player', 'Target', 'Difficulty', 'Status', 'Score', 'Hits', 'Shots', 'Accuracy %', 'Seconds'];
  const esc = (v: unknown) => `"${String(v ?? '').replace(/"/g, '""')}"`;
  const lines = rows.map((p) =>
    [p.startedAt, p.playerName, p.target, p.difficulty, p.status, p.score, p.hits, p.totalThrows, p.accuracy, p.durationMs ? Math.round(p.durationMs / 1000) : ''].map(esc).join(',')
  );
  return [head.map(esc).join(','), ...lines].join('\n');
}

/** Organiser-only list of everyone who played. The password is checked by the server. */
export function AdminPanel({ onClose }: { onClose: () => void }) {
  const [password, setPassword] = useState('');
  const [unlocked, setUnlocked] = useState(false);
  const [plays, setPlays] = useState<PlayRecord[]>([]);
  const [stats, setStats] = useState<PlayStats | null>(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [updated, setUpdated] = useState<Date | null>(null);

  const load = useCallback(async (pw: string) => {
    setBusy(true);
    const r = await fetchAdminPlays(pw);
    setBusy(false);
    if (!r.ok) {
      setError(r.error);
      if (r.error === 'Wrong password') setUnlocked(false);
      return false;
    }
    setError('');
    setPlays(r.plays);
    setStats(r.stats);
    setUpdated(new Date());
    return true;
  }, []);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (!password) return;
    if (await load(password)) setUnlocked(true);
  };

  // Live: refresh every 10 s while open
  useEffect(() => {
    if (!unlocked) return;
    const t = window.setInterval(() => void load(password), REFRESH_MS);
    return () => window.clearInterval(t);
  }, [unlocked, password, load]);

  const download = () => {
    const blob = new Blob([toCsv(plays)], { type: 'text/csv;charset=utf-8' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `bhad-ass-players-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(a.href);
  };

  const { currency, costPerShot } = CARNIVAL_CONFIG.wallet;

  return (
    <Modal title="ADMIN · WHO'S PLAYING" onClose={onClose} wide>
      {!unlocked ? (
        <form onSubmit={submit} className="mx-auto max-w-sm py-4">
          <label htmlFor="admin-pw" className="mb-1 flex items-center gap-2 font-display text-xl tracking-wide">
            <Lock size={18} aria-hidden="true" /> ADMIN PASSWORD
          </label>
          <input
            id="admin-pw"
            type="password"
            autoComplete="current-password"
            autoFocus
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            className="w-full rounded-xl border-[3px] border-fr-ink bg-white px-3 py-2.5 text-lg outline-none focus:ring-4 focus:ring-fr-yellow"
          />
          {error && (
            <p className="mt-2 text-sm font-bold text-fr-coral-dark" role="alert">
              {error}
            </p>
          )}
          <button type="submit" className="btn btn-primary mt-4 w-full" disabled={busy || !password}>
            {busy ? 'CHECKING…' : 'UNLOCK'}
          </button>
        </form>
      ) : (
        <div>
          {stats && (
            <div className="mb-3 grid grid-cols-2 gap-2 sm:grid-cols-4">
              {[
                ['Playing now', stats.playingNow],
                ['Total plays', stats.totalPlays],
                ['Players', stats.uniquePlayers],
                ['Game overs', stats.gameOvers],
                ['Top score', stats.topScore.toLocaleString('en-IN')],
                ['Shots taken', stats.shotsTaken],
                ['Collected', `${currency}${(stats.shotsTaken * costPerShot).toLocaleString('en-IN')}`],
                ['Finished', stats.finished],
              ].map(([k, v]) => (
                <div key={k as string} className="rounded-xl border-[3px] border-fr-ink bg-white/70 px-3 py-1.5">
                  <p className="font-grotesk text-[10px] font-bold uppercase tracking-[0.2em] text-fr-teal">{k}</p>
                  <p className="font-display text-2xl">{v}</p>
                </div>
              ))}
            </div>
          )}
          <p className="mb-1 text-[11px] text-fr-ink/60">"Collected" assumes every finished round was paid at {currency}{costPerShot} a shot.</p>

          <div className="mb-2 flex flex-wrap items-center gap-2">
            <button type="button" className="btn btn-sm btn-teal" onClick={() => void load(password)} disabled={busy}>
              <RefreshCw size={16} aria-hidden="true" /> REFRESH
            </button>
            <button type="button" className="btn btn-sm btn-gold" onClick={download} disabled={plays.length === 0}>
              <Download size={16} aria-hidden="true" /> DOWNLOAD CSV
            </button>
            <span className="text-xs text-fr-ink/60">{updated ? `Updated ${updated.toLocaleTimeString('en-IN')} · refreshes every 10 s` : ''}</span>
          </div>
          {error && <p className="mb-2 text-sm font-bold text-fr-coral-dark">{error}</p>}

          <div className="max-h-[55vh] overflow-auto rounded-xl border-[3px] border-fr-ink bg-white/70">
            <table className="w-full text-left text-sm">
              <thead className="sticky top-0 bg-fr-yellow font-display text-base tracking-wide">
                <tr>
                  {['Time', 'Player', 'Target', 'Status', 'Score', 'Hits', 'Acc.'].map((h) => (
                    <th key={h} className="px-2 py-1.5">
                      {h}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {plays.map((p) => (
                  <tr key={p.id} className="border-t border-fr-ink/10 odd:bg-fr-ink/5">
                    <td className="whitespace-nowrap px-2 py-1">{fmtTime(p.startedAt)}</td>
                    <td className="px-2 py-1 font-bold">{p.playerName}</td>
                    <td className="px-2 py-1">{p.target}</td>
                    <td className="px-2 py-1">
                      {p.status === 'playing' ? (
                        <span className="rounded bg-fr-teal px-1.5 text-xs font-bold text-fr-cream">● PLAYING</span>
                      ) : p.status === 'abandoned' ? (
                        <span className="text-xs text-fr-ink/50">left early</span>
                      ) : p.hits === 0 ? (
                        <span className="rounded bg-fr-coral px-1.5 text-xs font-bold text-fr-cream">GAME OVER</span>
                      ) : (
                        <span className="text-xs">done</span>
                      )}
                    </td>
                    <td className="px-2 py-1 font-display text-lg">{p.score?.toLocaleString('en-IN') ?? '–'}</td>
                    <td className="px-2 py-1">{p.hits !== undefined ? `${p.hits}/${p.totalThrows}` : '–'}</td>
                    <td className="px-2 py-1">{p.accuracy !== undefined ? `${p.accuracy}%` : '–'}</td>
                  </tr>
                ))}
                {plays.length === 0 && (
                  <tr>
                    <td colSpan={7} className="px-2 py-6 text-center text-fr-ink/60">
                      No one has played yet.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </Modal>
  );
}
