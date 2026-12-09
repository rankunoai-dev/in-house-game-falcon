import { useEffect, useMemo, useRef, useState } from 'react';
import { CalendarPlus, Download, LogOut, RotateCcw, Send, Share2, Users } from 'lucide-react';
import { CARNIVAL_CONFIG, DIFFICULTIES } from '../../config/gameConfig';
import { soundEngine } from '../../services/audio/soundEngine';
import {
  RoundSession,
  fetchSharedLeaderboard,
  loadNickname,
  recordLocalScore,
  sanitizeNickname,
  saveNickname,
  submitSharedScore,
} from '../../services/leaderboard';
import { MemeEngine } from '../../services/memeEngine/memeEngine';
import { canvasToBlob, downloadCanvas, renderResultCard } from '../../services/resultCard';
import { buildChallengeUrl, challengeText, shareOrCopy } from '../../services/share';
import { GameResultSummary, LeaderboardEntry, MemeAssetEntry, MemeCategory } from '../../types/game';
import { downloadIcs } from '../../utils/calendar';
import { FalconArt } from '../art/FalconArt';
import { Confetti } from '../ui/Confetti';
import { MemeOverlay } from '../game/MemeOverlay';

interface Props {
  summary: GameResultSummary;
  challengeScore: number | null;
  memeEngine: MemeEngine;
  session: RoundSession | null;
  reducedMotion: boolean;
  onPlayAgain: () => void;
  onChangeTarget: () => void;
  onExit: () => void;
  playerName: string;
}

function finalMemeCategory(s: GameResultSummary): MemeCategory {
  if (s.hits === s.totalThrows) return 'perfect_round';
  if (s.score >= 1200) return 'high_score';
  if (s.score < 300) return 'low_score';
  return 'game_over';
}

export function ResultsScreen({ summary, challengeScore, memeEngine, session, reducedMotion, onPlayAgain, onChangeTarget, onExit, playerName }: Props) {
  const [nickname, setNickname] = useState(() => sanitizeNickname(playerName) || loadNickname());
  const gameOver = summary.hits === 0;
  const [cardUrl, setCardUrl] = useState<string | null>(null);
  const cardCanvas = useRef<HTMLCanvasElement | null>(null);
  const [shareMsg, setShareMsg] = useState<string | null>(null);
  const [localList, setLocalList] = useState<LeaderboardEntry[]>([]);
  const [isBest, setIsBest] = useState(false);
  const [shared, setShared] = useState<LeaderboardEntry[] | null>(null);
  const [submitState, setSubmitState] = useState<'idle' | 'sending' | 'done' | 'error'>('idle');
  const [submitError, setSubmitError] = useState('');
  const [finalMeme, setFinalMeme] = useState<MemeAssetEntry | null>(null);
  const recorded = useRef(false);
  const challengeUrl = useMemo(() => buildChallengeUrl(summary.score), [summary.score]);

  // Record once, play fanfare, pick the closing meme
  useEffect(() => {
    if (recorded.current) return;
    recorded.current = true;
    const r = recordLocalScore(summary, nickname);
    setLocalList(r.list);
    setIsBest(r.isBest);
    soundEngine.playVictoryFanfare();
    setFinalMeme(memeEngine.pickMeme(finalMemeCategory(summary), Date.now(), true));
    fetchSharedLeaderboard().then(setShared);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Re-render the result card when the nickname changes (debounced)
  useEffect(() => {
    let alive = true;
    const t = window.setTimeout(async () => {
      const canvas = await renderResultCard(summary, sanitizeNickname(nickname), challengeUrl);
      if (!alive) return;
      cardCanvas.current = canvas;
      setCardUrl(canvas.toDataURL('image/png'));
    }, 300);
    return () => {
      alive = false;
      window.clearTimeout(t);
    };
  }, [nickname, summary, challengeUrl]);

  const onNickname = (v: string) => {
    const clean = sanitizeNickname(v);
    setNickname(clean);
    saveNickname(clean);
  };

  const download = async () => {
    if (!cardCanvas.current) return;
    soundEngine.playClick();
    await downloadCanvas(cardCanvas.current, `bhad-ass-${summary.score}.png`);
  };

  const challenge = async () => {
    soundEngine.playClick();
    let file: File | undefined;
    if (cardCanvas.current) {
      const blob = await canvasToBlob(cardCanvas.current);
      if (blob) file = new File([blob], `bhad-ass-${summary.score}.png`, { type: 'image/png' });
    }
    const outcome = await shareOrCopy({ title: 'BHAD-ASS! Challenge', text: challengeText(summary.score, summary.achievement.title), url: challengeUrl, file });
    setShareMsg(outcome === 'copied' ? 'Challenge link copied! Paste it in Teams or email.' : outcome === 'shared' ? 'Challenge sent!' : outcome === 'failed' ? `Copy this link: ${challengeUrl}` : null);
  };

  const submitShared = async () => {
    if (!session || !nickname) return;
    setSubmitState('sending');
    const r = await submitSharedScore(session, summary, nickname);
    if (r.ok) {
      setSubmitState('done');
      fetchSharedLeaderboard().then(setShared);
    } else {
      setSubmitState('error');
      setSubmitError(r.reason ?? 'Could not submit');
    }
  };

  const { currency, startingBalance } = CARNIVAL_CONFIG.wallet;
  const beat = challengeScore !== null ? summary.score - challengeScore : null;
  const details = [
    CARNIVAL_CONFIG.stallLocation && ['📍 Stall', CARNIVAL_CONFIG.stallLocation],
    CARNIVAL_CONFIG.eventTimings && ['🕒 Timings', CARNIVAL_CONFIG.eventTimings],
    CARNIVAL_CONFIG.participationCharges && ['🎟️ Charges', CARNIVAL_CONFIG.participationCharges],
    CARNIVAL_CONFIG.prizeInfo && ['🏆 Prizes', CARNIVAL_CONFIG.prizeInfo],
  ].filter(Boolean) as [string, string][];

  return (
    <div className="mx-auto w-full max-w-5xl px-4 pb-16 pt-6">
      <Confetti active={!reducedMotion && !gameOver} />

      {gameOver && (
        <section className="mb-6 text-center" role="alert">
          <h1 className="anim-stamp font-display text-7xl tracking-wide text-fr-coral sm:text-9xl" style={{ textShadow: '5px 5px 0 #181B20' }}>
            GAME OVER
          </h1>
          <p className="mt-1 text-lg text-fr-cream/85">
            {playerName ? `${playerName}, ` : ''}
            {currency}
            {startingBalance} spent, zero hits. The target is dancing. 💃
          </p>
        </section>
      )}

      {/* ------------------------------------------------ Achievement */}
      <section className="relative text-center">
        <div className="flex items-end justify-center gap-2 sm:gap-6">
          <FalconArt variant="mastermind" pose="celebrate" size={90} className="anim-float shrink-0" />
          <div>
            <p className="font-grotesk text-xs font-bold tracking-[0.3em] text-fr-gold">
              {playerName ? `${playerName.toUpperCase()} · ` : ''}ROUND COMPLETE · {DIFFICULTIES[summary.difficulty].label}
            </p>
            <p className="anim-pop mt-1 text-6xl" aria-hidden="true">
              {summary.achievement.badgeEmoji}
            </p>
            <h1 className="title-3d anim-pop text-4xl sm:text-6xl">{summary.achievement.title}</h1>
            <p className="mt-2 text-lg text-fr-cream/85">{summary.achievement.caption}</p>
          </div>
          <FalconArt variant="chaos" pose="celebrate" size={90} flip className="anim-float shrink-0" />
        </div>
      </section>

      {/* ------------------------------------------------ Stats */}
      <section className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-5" aria-label="Your results">
        {[
          ['FINAL SCORE', summary.score.toLocaleString('en-IN'), true],
          ['HITS', `${summary.hits}/${summary.totalThrows}`, false],
          ['ACCURACY', `${summary.accuracy}%`, false],
          ['BEST COMBO', `${summary.bestCombo}×`, false],
          ['STRESS RELEASED*', `${summary.stressReleased}%`, false],
        ].map(([label, value, big]) => (
          <div key={label as string} className={`comic-card-dark p-3 text-center ${big ? 'col-span-2 sm:col-span-1' : ''}`}>
            <p className="font-grotesk text-[10px] font-bold tracking-[0.2em] text-fr-gold">{label}</p>
            <p className={`font-display tracking-wide text-fr-yellow ${big ? 'text-5xl' : 'text-4xl'}`}>{value}</p>
          </div>
        ))}
      </section>
      <p className="mt-1 text-right text-[11px] text-fr-cream/50">*Fictional. Not a measurement of anything real.</p>

      <div className="mt-3 flex flex-wrap justify-center gap-2">
        {isBest && <span className="anim-stamp rounded-full border-[3px] border-fr-ink bg-fr-yellow px-3 py-1 font-display text-lg text-fr-ink">⭐ NEW PERSONAL BEST!</span>}
        {beat !== null && (
          <span className="rounded-full border-[3px] border-fr-ink bg-fr-cream px-3 py-1 font-display text-lg text-fr-ink">
            {beat > 0 ? `🏆 You beat the challenge by ${beat.toLocaleString('en-IN')}!` : beat === 0 ? '🤝 Exactly tied with the challenge!' : `😅 ${(-beat).toLocaleString('en-IN')} short of the challenge`}
          </span>
        )}
      </div>

      {finalMeme && (
        <div className="relative mx-auto mt-4 h-44 max-w-sm">
          <MemeOverlay meme={{ ...finalMeme, presentation: 'popup_card' }} memeAudio={soundEngine.getPrefs().memeAudioEnabled} onMediaError={(u) => memeEngine.markBroken(u)} />
        </div>
      )}

      <div className="mt-4 flex flex-wrap justify-center gap-3">
        <button type="button" className="btn btn-primary btn-lg" onClick={onPlayAgain}>
          <RotateCcw size={24} aria-hidden="true" /> PLAY AGAIN
        </button>
        <button type="button" className="btn btn-gold" onClick={onChangeTarget}>
          NEW TARGET
        </button>
        <button type="button" className="btn btn-teal btn-lg" onClick={onExit}>
          <LogOut size={24} aria-hidden="true" /> EXIT
        </button>
      </div>

      {/* ------------------------------------------------ Carnival invitation */}
      <section className="comic-card-dark relative mt-10 overflow-hidden p-5 text-center sm:p-8" aria-labelledby="live-heading">
        <div className="canopy-strip absolute inset-x-0 top-0 h-10" aria-hidden="true" />
        <p className="mt-6 font-display text-3xl tracking-wide text-fr-cream sm:text-4xl">THINK THIS WAS FUN?</p>
        <p className="font-display text-4xl tracking-wide text-fr-yellow sm:text-6xl">WAIT UNTIL YOU PLAY IT LIVE.</p>
        <div className="mt-5 flex items-center justify-center gap-2 sm:gap-6">
          <FalconArt variant="mastermind" pose="point" size={96} className="hidden shrink-0 sm:block" />
          <div className="rounded-3xl border-[4px] border-fr-ink bg-fr-cream px-4 py-5 text-fr-ink shadow-[6px_6px_0_#181B20] sm:px-8">
            <h2 id="live-heading" className="font-display text-3xl tracking-wide text-fr-coral-dark sm:text-4xl">
              BHAD-ASS! — LIVE AT RU CARNIVAL
            </h2>
            <p className="mt-1 font-display text-2xl tracking-wide">
              {CARNIVAL_CONFIG.eventDay}, {CARNIVAL_CONFIG.eventDate}
            </p>
            <p className="font-grotesk text-sm font-bold tracking-[0.25em] text-fr-teal">{CARNIVAL_CONFIG.presentedBy}</p>
            <p className="mx-auto mt-3 max-w-md text-fr-ink/80">{CARNIVAL_CONFIG.liveGameDescription}</p>
            {details.length > 0 && (
              <dl className="mx-auto mt-3 grid max-w-md gap-1 text-left text-sm">
                {details.map(([k, v]) => (
                  <div key={k} className="flex gap-2">
                    <dt className="w-24 shrink-0 font-bold">{k}</dt>
                    <dd>{v}</dd>
                  </div>
                ))}
              </dl>
            )}
          </div>
          <FalconArt variant="chaos" pose="point" size={96} flip className="hidden shrink-0 sm:block" />
        </div>
        <div className="mt-6 flex flex-col items-center justify-center gap-3 sm:flex-row">
          <button type="button" className="btn btn-primary btn-lg" onClick={downloadIcs}>
            <CalendarPlus size={24} aria-hidden="true" /> {CARNIVAL_CONFIG.ctaMain}
          </button>
          <button type="button" className="btn btn-gold" onClick={challenge}>
            <Users size={20} aria-hidden="true" /> {CARNIVAL_CONFIG.ctaSecondary}
          </button>
        </div>
        <p className="mt-2 text-xs text-fr-cream/60">The main button adds the carnival to your calendar.</p>
      </section>

      {/* ------------------------------------------------ Result card */}
      <section className="mt-10 grid items-start gap-6 sm:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)]" aria-labelledby="card-heading">
        <div className="mx-auto w-full max-w-xs">
          {cardUrl ? (
            <img src={cardUrl} alt={`Result card: ${summary.score} points, ${summary.achievement.title}`} className="w-full rounded-2xl border-[3px] border-fr-ink shadow-[6px_6px_0_#181B20]" />
          ) : (
            <div className="flex aspect-[4/5] items-center justify-center rounded-2xl border-[3px] border-dashed border-fr-cream/30 text-fr-cream/50">Printing your card…</div>
          )}
        </div>
        <div>
          <h2 id="card-heading" className="font-display text-3xl tracking-wide text-fr-yellow">
            YOUR RESULT CARD
          </h2>
          <label className="mt-3 block">
            <span className="mb-1 block text-sm text-fr-cream/80">Display name on the card (optional)</span>
            <input
              type="text"
              value={nickname}
              maxLength={18}
              onChange={(e) => onNickname(e.target.value)}
              placeholder="e.g. Tomato Ninja"
              className="w-full rounded-xl border-[3px] border-fr-ink bg-fr-cream px-3 py-2.5 text-lg text-fr-ink outline-none focus:ring-4 focus:ring-fr-yellow"
            />
          </label>
          <p className="mt-1 text-xs text-fr-cream/55">The card never shows who you targeted or any mask.</p>
          <div className="mt-4 flex flex-col gap-3">
            <button type="button" className="btn btn-gold" onClick={download} disabled={!cardUrl}>
              <Download size={20} aria-hidden="true" /> DOWNLOAD MY RESULT
            </button>
            <button type="button" className="btn btn-teal" onClick={challenge}>
              <Share2 size={20} aria-hidden="true" /> CHALLENGE A COLLEAGUE
            </button>
            <button type="button" className="btn btn-primary" onClick={onPlayAgain}>
              <RotateCcw size={20} aria-hidden="true" /> PLAY AGAIN
            </button>
          </div>
          {shareMsg && (
            <p className="mt-3 break-all rounded-xl bg-fr-cream/10 px-3 py-2 text-sm" role="status">
              {shareMsg}
            </p>
          )}
        </div>
      </section>

      {/* ------------------------------------------------ Leaderboards */}
      <section className="mt-10 grid gap-6 sm:grid-cols-2">
        <div className="comic-card p-4">
          <h2 className="font-display text-2xl tracking-wide text-fr-teal">YOUR BEST RUNS</h2>
          <p className="mb-2 text-xs text-fr-ink/60">Saved on this device only.</p>
          <ol className="space-y-1">
            {localList.slice(0, 5).map((e, i) => (
              <li key={e.id} className="flex items-center justify-between gap-2 rounded-lg px-2 py-1 odd:bg-fr-ink/5">
                <span className="font-display text-lg">
                  {i + 1}. {e.score.toLocaleString('en-IN')}
                </span>
                <span className="truncate text-xs text-fr-ink/70">
                  {e.accuracy}% · {e.achievementTitle.replace('THE ', '')}
                </span>
              </li>
            ))}
          </ol>
        </div>

        {CARNIVAL_CONFIG.sharedLeaderboardEnabled && (
          <div className="comic-card p-4">
            <h2 className="font-display text-2xl tracking-wide text-fr-teal">FALCONRISE LEADERBOARD</h2>
            <p className="mb-2 text-xs text-fr-ink/60">Nicknames and scores only. Scores are checked by the server.</p>
            {shared === null ? (
              <p className="text-sm text-fr-ink/70">Leaderboard unavailable right now.</p>
            ) : (
              <ol className="space-y-1">
                {shared.slice(0, 10).map((e, i) => (
                  <li key={e.id} className="flex justify-between gap-2 rounded-lg px-2 py-1 odd:bg-fr-ink/5">
                    <span className="truncate font-semibold">
                      {i + 1}. {e.nickname}
                    </span>
                    <span className="font-display text-lg">{e.score.toLocaleString('en-IN')}</span>
                  </li>
                ))}
                {shared.length === 0 && <li className="text-sm text-fr-ink/70">No scores yet. Be the first!</li>}
              </ol>
            )}
            {session && submitState !== 'done' && (
              <button type="button" className="btn btn-primary btn-sm mt-3 w-full" disabled={!nickname || submitState === 'sending'} onClick={submitShared}>
                <Send size={16} aria-hidden="true" /> {nickname ? 'POST MY SCORE' : 'ADD A DISPLAY NAME TO POST'}
              </button>
            )}
            {submitState === 'done' && <p className="mt-2 text-sm font-bold text-fr-teal">Posted! ✔</p>}
            {submitState === 'error' && <p className="mt-2 text-sm text-fr-coral-dark">Not posted: {submitError}</p>}
          </div>
        )}
      </section>

      <div className="mt-10 flex justify-center">
        <button type="button" className="btn btn-teal btn-lg" onClick={onExit}>
          <LogOut size={22} aria-hidden="true" /> EXIT
        </button>
      </div>
    </div>
  );
}
