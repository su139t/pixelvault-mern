# Client application

## Entry points

- `client/index.html` is the Vite HTML entry point. The Buy Me a Coffee widget is loaded here so its script can initialize during the page's `DOMContentLoaded` event.
- `client/src/main.jsx` creates the React root, installs `BrowserRouter`, shared tooltip and notification providers, and renders `Dashboard` for application routes.
- `client/src/index.css` contains the shared and responsive application styles.

## Dashboard responsibilities

`client/src/components/dashboard.jsx` owns the authenticated library experience. It:

- Calls `/api/auth/me` to restore the current session and shows the login screen when there is no user.
- Loads image pages and albums, tracks the current library section, and applies search, type, AI-status, sort, and date filters.
- Coordinates upload progress and requests AI analysis for uploaded images.
- Handles editing image details, favourites, selection, bulk organization, albums, Trash, and permanent deletion.
- Opens the full-screen photo preview and refreshes AI processing states while jobs are pending.

The dashboard composes focused components rather than implementing each visual element inline:

| Component | Purpose |
| --- | --- |
| `auth-screen.jsx`, `login-form.jsx` | Phone and QR-based Telegram sign-in |
| `dashboard-header.jsx` | User identity, search, theme toggle, and logout |
| `library-toolbar.jsx`, `library-empty-state.jsx` | Library heading, upload/selection controls, and empty states |
| `image-card.jsx` | Gallery tile and per-image actions |
| `photo-preview.jsx`, `image-details-editor.jsx` | Full-size preview and image metadata editing |
| `components/ui/` | Reusable dialogs, selects, alerts, notifications, and loading controls |

## API requests

`client/src/services/api.js` centralizes credentialed API calls:

- In development, requests use `/api`; Vite proxies them to the backend.
- In production, `VITE_API_URL` may provide the deployed API base URL.
- Requests include credentials so the browser sends the HTTP-only session cookie.

Prefer this helper for API requests so URL normalization and cookie behavior stay consistent. `apiUrl()` is also used to build media URLs.

## UI state and persistence

Most library data and interaction state is held in the dashboard component. The selected light/dark theme is persisted in browser local storage. Authentication state is restored from the server session, not from local storage.

## Styling and assets

- Shared component styles and responsive rules are in `client/src/index.css`.
- Brand assets served by Vite are under `client/public/brand/`.
- Mirage runtime and model files are server assets under `ai/cactus/`; they are not browser assets.
