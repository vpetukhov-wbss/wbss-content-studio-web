# API and trust boundary

## Local video drafts v1

The client only uses same-origin requests. The development proxy forwards `/health` and `/api` to loopback port 5187. The API must enforce scope. A host running the local editor is intended for a single trusted user. Do not expose it on a shared network.

| Method and path | Result |
| --- | --- |
| GET `/health/ready` | `{"status":"ready"}` or 503 |
| GET `/api/v1/projects` | Up to 100 most recent snapshots, one per project |
| GET `/api/v1/projects/{id}` | Current snapshot or 404 |
| PUT `/api/v1/projects/{id}` | Send `{expectedVersion, draft}` with zero for creation. Returns a snapshot or 409 for conflicting changes. Retry with the same UUID and payload. |
| GET `/api/v1/projects/{id}/versions/{version}/subtitles/{language}` | UTF-8 SRT from the saved copy |
| POST `/api/v1/projects/{id}/versions/{version}/preview/{language}` | Silent MP4 preview or 429 when busy |
| GET `/api/v1/session` | `provider`, `csrf`, active `workspaceId`, available `workspaces` and `canEdit`. Refresh at every identity transition. |
| POST `/api/v1/session/local` | Submit a local `{code}` over the same origin. On success refresh the session. |
| GET `/api/v1/session/oidc` | Redirect to organizational sign-in when enabled on the combined HTTPS origin |
| POST `/api/v1/session/workspace` | Submit `{workspaceId}`. The server validates current membership. |
| POST `/api/v1/session/logout` | End the current studio session |
| GET `/api/v1/reviews` | Recent review IDs, scenario IDs, titles and creation times |
| POST `/api/v1/reviews` | Send a single length-delimited `application/zip` of at most 8 MiB. Receive the saved review or 422 for incompatible input. |
| GET `/api/v1/reviews/{id}` | Review with Bulgarian timings in milliseconds, English text and separate spoken and on-screen Bulgarian SRTs |

Writes require `X-Studio-Request: 1` and the session token in `X-Studio-CSRF`. Keep the token in memory and leave the HttpOnly cookie to the browser. The service authorizes each operation. A 401 ends the session view. A 403 must never trigger automatic retries with a different identity. Language is `bg` or `en`. A snapshot carries `id`, `version`, `savedAt` and `draft`. See [the input types and validator](../src/app/core/story.ts). Each draft has 1–8 bilingual scenes of 2–20 seconds and at most 90 seconds total. Send exactly one 1280×720 or 720×1280 RGBA frame per scene, in order, as a length-delimited `application/octet-stream` body. The browser draws these frames, so the resulting MP4 is a user preview with no approval or publication authority. The server provides the timing.

## Future campaign contract

The browser submits an idea, product/source identifiers, selected channels, model/profile configuration and an expected revision. The server authorizes the workspace, resolves allowed immutable inputs, validates the model capabilities and budgets, persists the run and returns a durable identifier. Progress and results must survive navigation or reconnection; UI cancellation is an explicit server operation.

The server is authoritative for identity, workspace membership, credentials, rate/budget limits, source access, version checks, approvals, export access and publication. Never send Anthropic credentials directly from the browser. Render source/generated content as untrusted data and preserve Angular sanitization.

Use typed request/response contracts with stable error codes and actionable validation/conflict responses. Unknown pricing stays unknown. A timed-out request may already have been accepted; retries need server-supported duplicate-request semantics. Client-side disabling alone does not prevent duplicate work.

Only publish reviewed DTOs, synthetic fixtures and documentation. A future OpenAPI snapshot must exclude internal/admin-only operations, real hostnames, credentials and real customer examples. Do not commit a fabricated schema to imply an API is available.

Contract changes must coordinate frontend and backend versions, compatibility windows and consumer tests. Changing UI code cannot grant agent permission to approve content or publish to a social account.

## Narrated order walkthrough

All paths below are under `/api/v1/order-demo`. The usual session, workspace and CSRF rules apply.

- GET `/plan` returns the five bilingual scenes, revision digest, duration, model, character ceiling for this script and blocker codes. The client never receives storage state, provider keys or stage credentials.
- GET `/runs` returns recent jobs. POST `/runs` requires a request UUID, the reviewed plan, mode, confirmation and exact maximum characters. Simulation allows zero. Reuse the UUID for a transport retry. On conflict reload status and plan.
- POST `/runs/{id}/cancel` requests cancellation at a safe checkpoint. POST `/runs/{id}/approve` is bound to the reviewed output digest. Approval covers all four editions. It never publishes content.
- GET `/runs/{id}/files/{edition}/{extension}` streams the authenticated preview. Use `?download=true` to request an attachment. This requires approval for staging. Authorized reviewers can already read preview bytes.

An administrator can POST `/check` with the current plan digest to test the installed shop, staff session and authorized voice metadata. The response has safe shop and voice status codes. This action never submits an order or synthesizes speech. Show the confirmation only after success, and clear it when switching modes or reloading. The server independently checks prerequisites at execution time.

## Order integrations

Use the signed-in session capability `canManageIntegrations` to show the administration menu. Older servers and preview sessions omit it. The server verifies all access. A read of `/api/v1/admin/integrations` returns the current version, proposed defaults, safe presence flags, expiry and allowed origins. All submissions use that version and the same-origin CSRF interceptor. A conflict requires a fresh read and review.

The two forms update independently. Voice discovery and validation use metadata. The blank key preserves an existing connection. The shop probe uses the saved product and origin. A sign-in may return a one-time challenge handle bound to the session. Submit the code with that handle. Do not retry sign-in or writes automatically. Explicit disconnect affects only the selected service.

Credentials are transient inputs to the Studio API. Never serialize them into routes, client state, browser storage, fixtures, error reporting or logs. The application does not send requests directly to either provider. Server responses never contain stored keys, passwords, staff tokens or provider challenges.
