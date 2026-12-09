import { GameHudState, GameResultSummary, MemeCategory, WeaponId } from '../../types/game';

/**
 * Typed event bus between the Phaser scene and the React UI.
 * One bus per mounted game; GameView creates and disposes it.
 */
export interface SceneToUiEvents {
  hud: GameHudState;
  caption: { text: string; tone: 'hit' | 'miss' | 'info' | 'legend' };
  meme: { category: MemeCategory; force?: boolean };
  rareEvent: { label: string };
  roundOver: GameResultSummary;
  ready: void;
  /** A target was hit: show their catchphrase. */
  trendyDeal: { name: string; line: string };
  /** After a hit (with shots left): let the customer pick who is next. */
  chooseTarget: { currentId: string };
}

export interface UiToSceneEvents {
  selectWeapon: WeaponId;
  pause: boolean;
  keyboardThrow: void;
  nudgeAim: { dx: number; dy: number };
  /** Answer to chooseTarget: the character id to put in the hot seat. */
  switchTarget: string;
}

type Handler<T> = (payload: T) => void;

class Channel<E> {
  private handlers = new Map<keyof E, Set<Handler<unknown>>>();

  on<K extends keyof E>(event: K, fn: Handler<E[K]>): () => void {
    let set = this.handlers.get(event);
    if (!set) {
      set = new Set();
      this.handlers.set(event, set);
    }
    set.add(fn as Handler<unknown>);
    return () => set!.delete(fn as Handler<unknown>);
  }

  emit<K extends keyof E>(event: K, ...payload: E[K] extends void ? [] : [E[K]]): void {
    const set = this.handlers.get(event);
    if (!set) return;
    for (const fn of [...set]) {
      try {
        fn(payload[0]);
      } catch (err) {
        console.error(`[GameBus] handler for "${String(event)}" failed`, err);
      }
    }
  }

  clear() {
    this.handlers.clear();
  }
}

export class GameBus {
  readonly toUi = new Channel<SceneToUiEvents>();
  readonly toScene = new Channel<UiToSceneEvents>();

  dispose() {
    this.toUi.clear();
    this.toScene.clear();
  }
}
