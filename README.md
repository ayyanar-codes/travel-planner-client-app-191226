# Roam · AI Travel Planner

A responsive React + TypeScript travel dashboard. Forms, recommendation cards, comparison tables, timelines, and knowledge-base results present structured backend responses. All agent processing stays behind the REST API; there is no chat interface or frontend agent.

## Start locally

Requires Node.js 20+ and npm. This project uses Vite 6 for compatibility with Node 20.12.

```powershell
npm install
npm run dev
```

Open **http://127.0.0.1:5173**. Normal mode loads `public/config.json` and connects to the configured FastAPI service (initially `http://localhost:8000`). If the backend is unavailable, planning displays a connection error and a retry control. There is no automatic fallback to fabricated data.

### Explore with the sample API

Run these in two terminals:

```powershell
# Terminal 1
npm run mock
```

```powershell
# Terminal 2 (stop an existing Vite process first)
npm run dev:demo
```

Demo mode loads `public/config.demo.json`, targeting the separate Node sample REST API on port 8001. It is labeled **DEMO WORKSPACE**; every sample plan also carries a prominent notice. The sample API returns the explicit fixture in `mock/sample-response.json`, with requested route/date fields attached. It performs no AI inference, real searches, bookings, price checks, or execution simulation. Prices and availability remain null. No artificial progress or timing is used.

The sample API saves trips, selections, sessions, and preferences in `mock/.data/state.json` (gitignored). It binds only to loopback and permits the local Vite/preview origins. `MOCK_API_PORT` can change the port; also update the demo configuration. It is a local development tool, not a production backend or authentication system.

## Build and validate

```powershell
npm run build          # Type-check and production build using the real backend config
npm run build:demo     # Type-check and explicitly build demo mode
npm run preview        # Serve dist at http://127.0.0.1:4173
npm test               # Integration, validation, session, and error-handling tests
npm audit              # Dependency vulnerability check
```

The test suite also renders the full React app with Testing Library and JSDOM, exercising form validation, comparison dialogs, persisted option selection, itinerary/guideline navigation, history search, preference reuse, feature guards, and configuration retry against the sample HTTP API. Desktop visuals were reviewed in a native browser. Mobile breakpoints are implemented; native mobile visual inspection was blocked by the computer-use tool’s browser-policy limitation.

Deploy `dist/` to a static host. Configure the host to rewrite non-file URLs (including `/trips/...`, `/preferences`, `/about`) to `index.html` for React Router. Serve both the app and backend over HTTPS in production. Fonts and images are bundled locally; the running app does not depend on third-party font or image services.

## Connect an actual FastAPI agent

1. Edit `public/config.json` (or the deployed `dist/config.json`) with the API base URL and endpoint paths. Components never contain backend URLs. Configuration is fetched at startup with `cache: no-store` and validated. Invalid or missing configuration produces a dedicated error with Retry.
2. Align the backend request/response contract below. The frontend accepts structured JSON only. It never extracts travel fields from prose.
3. Enable CORS in FastAPI for the frontend’s precise origin. Allow `GET`, `POST`, `OPTIONS`, and `DELETE` only if deletion is implemented. Do not allow arbitrary origins with credentials.
4. Start FastAPI and run `npm run dev`. The connection indicator checks the configured health endpoint; clicking it retries the check.
5. Set the desired feature flags. Omit optional `selectRecommendation` or `deleteTrip` endpoints when unsupported. Deletion controls only appear when a deletion endpoint is configured. Without selection support, an option may be selected for the current view with an explicit notice that it was not persisted.

All browser-visible configuration is public. **Never put model API keys, backend secrets, tokens, or provider credentials in config files, Vite variables, or frontend source.** Keep credentials on FastAPI in its environment or secret manager. The configured agent provider/model are informational; React does not change them.

### Configuration by deployment

`public/config.json` uses the supplied initial structure. `public/config.demo.json` is the explicit development alternative. To choose a different file, set the public build variable `VITE_APP_CONFIG=/config.production.json`, and provide that file in `public/` before building. Alternatively, deploy the appropriate `config.json` alongside the same compiled bundle. Changing the deployed JSON then reloading the app does not require rebuilding JavaScript.

Feature flags control planning, history, preferences, guidelines, comparisons, and itinerary downloads, including direct page access. `ui.showAgentStatus` controls the health indicator, `ui.itemsPerPage` controls history pagination, and the supported theme is `light`. `mapView` is reserved and false; it does not enable a map integration. The supplied REST contract has no progress stream, so in-flight requests show a simple honest loading state. If the backend returns an `execution_updates` array of `{ "message": "...", "status": "completed", "timestamp": "..." }` entries, `ui.showExecutionProgress` controls display of those actual updates (status and timestamp are optional). No messages or percentages are fabricated. Pending trip statuses and updates can be refreshed from the configured trip endpoint. SSE/WebSocket integration requires an agreed event endpoint and is not part of the supplied API contract.

## API contract

| Configured endpoint               | Method | Request                                                         | Response                                             |
| --------------------------------- | ------ | --------------------------------------------------------------- | ---------------------------------------------------- |
| `health`                          | GET    | —                                                               | `{ "status": "healthy", "agent": "travel_booking" }` |
| `createSession`                   | POST   | `{ "user_id": "...", "agent_name": "travel_booking" }`          | `{ "session_id": "..." }`                            |
| `generateTrip`                    | POST   | `{ "session_id": "...", "trip_details": { ... } }`              | Structured trip                                      |
| `getTrip`                         | GET    | `{trip_id}` path parameter, `user_id` query                     | Structured trip                                      |
| `getHistory`                      | GET    | `user_id` query                                                 | Trip array or `{ "trips": [...] }`                   |
| `getPreferences`                  | GET    | `user_id` query                                                 | Preferences or `{ "preferences": { ... } }`          |
| `savePreferences`                 | POST   | `{ "user_id": "...", "preferences": { ... } }`                  | JSON acknowledgment or HTTP 204                      |
| `selectRecommendation` (optional) | POST   | `{trip_id}`; `{ "user_id": "...", "recommendation_id": "..." }` | Updated structured trip                              |
| `deleteTrip` (optional)           | DELETE | `{trip_id}` path, `user_id` query                               | HTTP 204 or JSON acknowledgment                      |

See [mock/sample-request.json](mock/sample-request.json) and [mock/sample-response.json](mock/sample-response.json) for complete payloads. Runtime schemas are in `src/types/schemas.ts`.

Journey fields include origin, destination, departure and optional return date, journey type, traveller count, travel mode, optional budget (INR), departure/arrival preferences, travel class, direct-route preference, traveller type, additional requirements, and special requirements.

Preference fields are `travel_mode`, `departure_preference`, `class_preference`, `budget`, `seat_preference`, and `other_preferences`. The backend must associate this profile with the session’s `user_id`, and make it available to the agent. React loads preferences into the form but does not implement independent agent memory.

Structured trips require `trip_id`, `status`, and `trip_summary` with `origin`, `destination`, and `travel_date`. Recommendation, itinerary, and guideline arrays may be empty. All displayed transport details come from the response. Unknown price/availability fields are never inferred. A preferred option is highlighted only when the backend returns `preferred: true`. `is_sample: true` labels development fixtures. Guideline links only render HTTP(S) references. `created_at` and `selected_recommendation_id` are optional.

Sessions are created lazily on the first planning submission and reused for related requests. The opaque session ID is kept in sessionStorage, namespaced by backend URL and agent; an in-memory fallback works when storage is unavailable. A local random profile identifier associates requests; it is **not authentication**. Production identity, authorization, trip ownership, session expiry, and tenant isolation must be enforced by the backend. An authentication integration should be added to the API layer to match the production backend’s established flow.

## Screens and implementation

- `/` — trip form with validation, travel preferences, destination inspiration, and honest loading/error states.
- `/trips/:tripId` — structured recommendations, up to three options compared, and optional saved selection.
- `/trips/:tripId/itinerary` — variable-length timeline, including backend-provided return steps; text download.
- `/trips/:tripId/guidelines` — expandable knowledge-base results and returned references.
- `/preferences` — preferences read and saved through the backend.
- `/trips` — backend history with search, status filtering, pagination, trip retrieval, and optional deletion.
- `/about` — product guidance and informational planner configuration.

Reusable components live in `src/components/`; API and session logic in `src/services/`; startup configuration in `src/hooks/useConfig.tsx`. Tailwind’s reset/utilities sit alongside a custom responsive component stylesheet. Controls include accessible labels, validation associations, keyboard focus styles, reduced-motion support, and a focus-trapped dialog. Destination favourites are temporary inspiration for the current page, not saved agent memory.

Photos: locally bundled imagery from [Unsplash](https://unsplash.com), used as destination inspiration only. Font families: DM Sans and DM Serif Display, bundled via Fontsource. Icons: Lucide React.
