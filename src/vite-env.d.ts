/// <reference types="vite/client" />

interface ImportMetaEnv {
  /** "true" to use the backend (SharePoint assets, shared leaderboard). */
  readonly VITE_ENABLE_BACKEND?: string;
  /** Backend origin if it is not served from the same origin (e.g. https://bhadass-api.example.com). */
  readonly VITE_API_BASE_URL?: string;
  /** Public game URL for share links and the QR code. */
  readonly VITE_PUBLIC_GAME_URL?: string;
  /** "true" to show fictional demo masks without a backend (testing only). */
  readonly VITE_DEMO_MASKS?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
