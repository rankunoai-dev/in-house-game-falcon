# SharePoint integration (approved masks and memes)

> **Status: written, not tested against a real tenant.** The Graph code
> (`server/integrations/graph.js`) follows the documented client-credentials
> flow and Graph drive APIs, but it has never been run against a real
> SharePoint site. The same routes have been tested end to end against the
> local mock folder (`server/mock`). Do a dry run with IT before carnival day.

The browser never talks to SharePoint or Microsoft Graph. All Graph calls run
on the Node backend, and the backend hands the browser short-lived signed URLs:
5 minutes for masks, 2 hours for memes. If anything fails, memes fall back to
the built-in comic set and masks are switched off. The game never falls back to
demo or mock people.

## 1. Folder layout

Create one document library folder (default name `Falconrise_Carnival`,
set with `SHAREPOINT_ROOT_FOLDER`):

```
Falconrise_Carnival/
├── Configuration/
│   ├── mask_manifest.json      # who has opted in (see section 3)
│   └── meme_manifest.json      # which memes are approved
├── Approved_Masks/             # one cropped face photo per opted-in employee
│   └── fr-mask-0001.jpg
└── Meme_Assets/                # any sub-folders you like, e.g. Hit/, Victory/
    └── Victory/victory-01.gif
```

The same layout lives in `server/mock/` for local development.

## 2. App registration and permissions (for IT)

1. Register an app in Microsoft Entra ID (single tenant).
2. Add the Microsoft Graph **application** permission **`Sites.Selected`** and
   grant admin consent. Do **not** use `Sites.Read.All`: it can read every
   site in the tenant.
3. Give the app **read** access to the one carnival site. With `Sites.Selected`
   an admin must do this per site, for example:
   `POST /sites/{site-id}/permissions` with role `read` for the app's client ID.
4. Create a client secret and store it **only** in the backend's settings
   (Azure App Service configuration or Key Vault reference), never in the
   frontend or the repo.
5. Find the document library's drive ID (`GET /sites/{site-id}/drives`) and
   set `SHAREPOINT_DRIVE_ID`.

Backend settings (see `.env.example`):

```
ASSET_PROVIDER_MODE=sharepoint
AZURE_TENANT_ID=...
AZURE_CLIENT_ID=...
AZURE_CLIENT_SECRET=...      # secret: backend only
SHAREPOINT_DRIVE_ID=...
SHAREPOINT_ROOT_FOLDER=Falconrise_Carnival
AUTH_MODE=easyauth           # require a company sign-in to see masks
SESSION_SECRET=<48+ random bytes>
```

If any Graph value is missing, the server logs a warning and uses the local
mock folder instead.

## 3. `mask_manifest.json` (opted-in employees only)

Example: `docs/manifests/mask_manifest.example.json`.

| Field | Meaning |
|---|---|
| `assetId` | Stable ID. Only this ID and a signed URL reach the browser. |
| `displayName` | Name shown in the mask search, such as "First L." |
| `department` | Optional; helps tell similar names apart. |
| `photoPath` | Path under the root folder, such as `Approved_Masks/fr-mask-0001.jpg`. |
| `consentStatus` | Must be `"approved"`. Anything else (`pending`, `revoked`) is never served. |
| `consentDate` | When consent was given (kept for audit). |
| `enabled` | `false` hides the mask straight away without deleting the record. |

Rules the server enforces:
- Only entries with `consentStatus: "approved"` and `enabled: true` can be
  searched or served.
- Search needs at least 2 characters and returns at most 8 results. There is no
  "list everyone" endpoint.
- Photo paths are never sent to the browser.
- The selected name or photo is never put on the result card or leaderboard.
- Players cannot upload photos.

Photo tips: a square, front-facing, well-lit crop of the face. The game crops
it to a circle with a paper rim.

## 4. `meme_manifest.json`

Example: `docs/manifests/meme_manifest.example.json`.

- `category` is one of: `hit`, `miss`, `first_hit`, `dodge`, `head_splat`,
  `combo`, `colour_bomb`, `last_throw`, `high_score`, `low_score`,
  `perfect_round`, `golden_tomato`, `game_over`, `rare_event`.
- `presentation` is one of: `popup_card`, `stall_tv`, `falcon_bubble`,
  `side_gif`, `fullscreen_flash`, `comic_panel`, `sticker`.
- Only entries with `approved: true` and `enabled: true` are served.
  `approvedBy` and `licenceNote` stay on the server.
- A file that is missing or fails to load is skipped, and the built-in meme
  for that moment is shown instead.
- Keep everything office-safe, and only use assets you have the right to use
  internally.

## 5. Removal requests

When someone withdraws consent:

1. Set their entry to `"enabled": false` (or `"consentStatus": "revoked"`) in
   `mask_manifest.json`.
2. Delete their photo from `Approved_Masks/`.
3. The backend caches manifests for 5 minutes, and already-issued mask URLs
   expire within 5 minutes. To remove a mask immediately, restart the backend.

Nothing is stored in the browser beyond the current round. The result card and
leaderboard never contain the target's name or photo.

## 6. Test checklist before go-live

- [ ] `GET /api/health` shows `"assets":"sharepoint"` and `"auth":"easyauth"`.
- [ ] A signed-in user can search a mask by 2+ letters. A signed-out request gets 401.
- [ ] A `pending`, `revoked` or `enabled:false` entry never appears in search.
- [ ] A mask URL stops working after 5 minutes.
- [ ] An approved meme shows in game. Renaming its file makes the built-in meme appear instead.
- [ ] Turning off the client secret (or revoking access): memes fall back, masks disappear, the game still plays.
- [ ] `npm run check:secrets` passes on the deployed `dist/`.
