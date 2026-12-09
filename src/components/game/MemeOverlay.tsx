import { useEffect, useState } from 'react';
import { soundEngine } from '../../services/audio/soundEngine';
import { MemeAssetEntry } from '../../types/game';

interface Props {
  meme: MemeAssetEntry;
  memeAudio: boolean;
  onMediaError: (url: string) => void;
}

/**
 * Renders one meme reaction in its configured presentation. Supplied media
 * (PNG/JPG/WebP/GIF/MP4/WebM/MP3/WAV/OGG) is optional: if a file is missing or
 * fails, the built-in text card is shown instead, never an error.
 */
export function MemeOverlay({ meme, memeAudio, onMediaError }: Props) {
  const [mediaFailed, setMediaFailed] = useState(false);

  useEffect(() => {
    setMediaFailed(false);
    if (meme.type === 'audio' && meme.url && memeAudio && meme.audioEnabled) soundEngine.playMemeAudio(meme.url);
    return () => soundEngine.stopMemeAudio();
  }, [meme, memeAudio]);

  const fail = () => {
    if (meme.url) onMediaError(meme.url);
    setMediaFailed(true);
  };

  const media =
    meme.url && !mediaFailed ? (
      meme.type === 'video' ? (
        <video
          src={meme.url}
          autoPlay
          playsInline
          muted={!memeAudio || !meme.audioEnabled}
          onError={fail}
          className="max-h-40 w-full rounded-lg border-2 border-fr-ink object-cover"
        />
      ) : meme.type === 'image' || meme.type === 'gif' ? (
        <img src={meme.url} alt={meme.title} onError={fail} className="max-h-40 w-full rounded-lg border-2 border-fr-ink object-cover" />
      ) : null
    ) : null;

  const body = (
    <>
      {media ?? (
        <span className="text-4xl leading-none sm:text-5xl" aria-hidden="true">
          {meme.emoji ?? '😂'}
        </span>
      )}
      <span className="block font-display text-xl leading-tight tracking-wide sm:text-2xl">{meme.title}</span>
      <span className="block text-sm font-semibold leading-snug opacity-80">{meme.caption}</span>
    </>
  );

  const live = { role: 'status' as const, 'aria-live': 'polite' as const };

  switch (meme.presentation) {
    case 'stall_tv':
      return (
        <div {...live} className="anim-pop pointer-events-none absolute right-2 top-2 z-30 w-52 sm:w-64">
          <div className="rounded-2xl border-[4px] border-fr-ink bg-fr-ink-2 p-2 shadow-[5px_5px_0_#181B20]">
            <div
              className="relative overflow-hidden rounded-lg bg-fr-teal-deep p-3 text-center text-fr-cream"
              style={{ backgroundImage: 'repeating-linear-gradient(0deg, rgba(255,255,255,0.05) 0 2px, transparent 2px 4px)', animation: 'tv-static 0.3s steps(3) infinite' }}
            >
              <span className="absolute left-2 top-1 font-grotesk text-[9px] font-bold tracking-widest text-fr-coral">● LIVE · FALCON TV</span>
              <div className="mt-2 flex flex-col items-center gap-1">{body}</div>
            </div>
          </div>
          <div className="mx-auto h-3 w-16 rounded-b-lg bg-fr-ink" />
        </div>
      );
    case 'falcon_bubble':
      return (
        <div {...live} className="anim-pop pointer-events-none absolute left-2 top-2 z-30 max-w-[60%]">
          <div className="comic-card relative px-4 py-3 text-left">
            <span className="mb-1 block font-display text-xs tracking-widest text-fr-teal">THE MASTERMIND SAYS</span>
            <div className="flex flex-col gap-1">{body}</div>
            <span className="absolute -top-3 left-6 h-5 w-5 rotate-45 border-l-[3px] border-t-[3px] border-fr-ink bg-fr-cream" />
          </div>
        </div>
      );
    case 'side_gif':
      return (
        <div {...live} className="pointer-events-none absolute bottom-3 left-0 z-30 w-48 sm:w-60" style={{ animation: 'slide-in-left 260ms ease-out both' }}>
          <div className="comic-card rounded-l-none border-l-0 px-3 py-3 text-center">
            <div className="flex flex-col items-center gap-1">{body}</div>
          </div>
        </div>
      );
    case 'fullscreen_flash':
      return (
        <div {...live} className="pointer-events-none absolute inset-0 z-40 flex items-center justify-center bg-fr-ink/70">
          <div
            className="absolute inset-0"
            style={{ background: 'radial-gradient(circle, rgba(255,209,102,0.55) 0%, rgba(255,209,102,0) 60%)' }}
            aria-hidden="true"
          />
          <div className="anim-pop relative flex max-w-sm flex-col items-center gap-2 px-6 text-center text-fr-yellow">
            <span className="text-7xl" aria-hidden="true">
              {meme.emoji ?? '🌟'}
            </span>
            {media}
            <span className="title-3d text-4xl sm:text-6xl">{meme.title}</span>
            <span className="font-semibold text-fr-cream">{meme.caption}</span>
          </div>
        </div>
      );
    case 'comic_panel':
      return (
        <div {...live} className="pointer-events-none absolute left-1/2 top-[18%] z-30 w-64 -translate-x-1/2 sm:w-80">
          <div className="anim-pop relative rotate-[-3deg] overflow-hidden rounded-md border-[4px] border-fr-ink bg-fr-yellow p-4 text-center text-fr-ink shadow-[6px_6px_0_#181B20]">
            <div className="halftone absolute inset-0" aria-hidden="true" />
            <span className="absolute -right-2 -top-1 rotate-12 rounded bg-fr-coral px-2 font-display text-2xl text-fr-cream" aria-hidden="true">
              POW!
            </span>
            <div className="relative flex flex-col items-center gap-1">{body}</div>
          </div>
        </div>
      );
    case 'sticker':
      return (
        <div {...live} className="pointer-events-none absolute bottom-6 right-4 z-30 w-40">
          <div className="anim-stamp flex rotate-[8deg] flex-col items-center gap-0.5 rounded-full border-[4px] border-dashed border-fr-ink bg-fr-cream p-4 text-center text-fr-ink shadow-[4px_4px_0_#181B20]">
            {body}
          </div>
        </div>
      );
    case 'popup_card':
    default:
      return (
        <div {...live} className="pointer-events-none absolute left-1/2 top-1/3 z-30 w-64 -translate-x-1/2 -translate-y-1/2 sm:w-72">
          <div className="comic-card anim-pop flex flex-col items-center gap-1 px-4 py-4 text-center">{body}</div>
        </div>
      );
  }
}
