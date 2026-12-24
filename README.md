# Content Studio Web

Open-source Angular and Akveo Nebular frontend for an AI-assisted content workspace. Turn an idea and selected product sources into channel drafts, follow the agents' work, edit the result and approve an exact revision for export.

## Run the video editor

After sign-in the application opens a synthetic four-scene order tutorial at `/studio/start`. Edit Bulgarian and English copy, choose an illustration and palette, reorder scenes, adjust timings and preview landscape or portrait output. The interface is in Bulgarian. All templates, fonts and illustrations are local. The manual editor only exports silent previews.

Use Node 24.24.0 and npm 11.21.3. Angular 21.2.28, CDK 21.0.6, Nebular 17 and TypeScript 5.9.3 are pinned. The CDK version keeps the table symbols imported by Nebular. Verify the production build and browser tests together before changing it.

```bash
npm ci --ignore-scripts --no-audit --no-fund
npm start
```

Open [the editor](http://127.0.0.1:4200/studio/start). If the API is offline, select **Преглед без запис** to edit and play the examples. When the local service is configured, paste the complete line from your installation's login.env into **Код за достъп** and select **Влез в студиото**. Keep the file private and outside the checkout. Saving, reopening and downloads require a compatible local API on port 5187. With the API running, use **Запази** and **Експорт**, choose the language, then **Свали MP4** or **Свали SRT**. See the [API boundary](docs/api-boundary.md).

## Create a narrated order walkthrough

With a compatible server open `/produce` and choose **Симулация**. Review the text and select **Създай пробни видеа**. The server records an interactive fixture, adds local speech and creates four marked previews with captions. Sign in again to resume review. Use **Тестов магазин** only with an operator-provisioned isolated shop, permitted voices and an approved character limit. A real run requires explicit confirmation. Review all four language and orientation variants before approval. Studio checks both connections again before recording.

### Administrator setup

Open **Интеграции** at `/admin/integrations` in the primary workspace. On a recent sign-in, enter an ElevenLabs key, load the available voices or enter the two IDs, set the character ceiling and confirm usage rights. **Провери и запази** checks voice metadata. Leave the key empty to reuse a saved one.

Select a server-approved CakeShop Commerce test store and product. Save the settings and use **Провери магазина**. Confirm that payments and external messages are disabled only after verifying the test environment. Sign in with a synthetic shopkeeper account and complete the one-time challenge if prompted. Reconnect after session expiry. Go to **Създай видео → Тестов магазин → Провери връзките** for the separate recording decision. Treat all setup fields as sensitive. Never post credentials or screen recordings of setup in an issue.

## Review runner timing

Choose **Записи от рънъра** and **Импортирай ZIP**. Only upload a trusted, sanitized Runner Handoff v1 archive supported by the server, up to 8 MiB. The UI shows the Bulgarian transcript, timed screen captions and any reported placement delay. Select a cue or drag the playhead. English is an untimed script. Download the two Bulgarian SRTs separately. This view has no audio or captured frames and grants no approval.

## Checks

```bash
npm ci --ignore-scripts --no-audit --no-fund
npm run lint
npm run typecheck
npm test
npm run build
# Install Chromium once if it is missing, or provide PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH.
npx playwright install chromium
npm run e2e
```

The default Chromium suite serves the production build and uses synthetic HTTP responses. The optional `STUDIO_LOCAL_E2E=1 npm run e2e` test needs a disposable combined application at http://127.0.0.1:5187. Supply its throwaway access code in STUDIO_TEST_CODE, outside the checkout. The test signs in, verifies persistence across reloads, reopens a project, saves a second revision, exercises all eight downloads and checks logout. Use a matching session-aware server and client together.

## Planned campaign flow

1. **AI Studio:** enter the idea, select product, sources, language, channels and model configuration.
2. **Agent progress:** follow Planner → Writer → Reviewer, inspect partial outputs and cancel work.
3. **Campaign editor:** edit manually or request an AI rewrite; retain saved revisions and review findings.
4. **Approval and export:** approve the exact payload and export text/Markdown/JSON. Social publishing is a later milestone.

The API backend is a separate component. Provider keys, business rules, permissions and execution stay on the server. Open-source UI code does not grant API or account access.

## Work with Claude Code

With Claude Code installed separately:

```bash
git clone https://github.com/vpetukhov-wbss/wbss-content-studio-web.git
cd wbss-content-studio-web
python3 scripts/check_claude_setup.py
claude
```

In Claude Code, inspect `/memory`, then use `/content-studio-feature`, `/angular-feature`, `/angular-api-integration` or `/angular-code-review` for the relevant task. Configuration is derived from [AI Engineering Setups](https://github.com/vpetukhov-wbss/ai-engineering-setups) and adapted to this repository. It configures the development assistant; it does not connect the product to Claude's API.

## Documentation

| Document | Purpose |
| --- | --- |
| [Engineering contract](CLAUDE.md) | Facts, commands and development constraints |
| [Architecture](docs/architecture.md) | Angular/Nebular structure and source ownership |
| [UI flows](docs/ui.md) | Screens, AI interaction and required states |
| [API boundary](docs/api-boundary.md) | Server authority and frontend compatibility |
| [Claude setup](docs/claude-setup.md) | Rules, skills, agents, provenance and updates |
| [Contributing](CONTRIBUTING.md) | Small changes and verification |
| [Security](SECURITY.md) | Public examples and responsible reporting |

Track implementation in [frontend bootstrap](https://github.com/vpetukhov-wbss/wbss-content-studio-web/issues/1), [AI Studio and agent progress](https://github.com/vpetukhov-wbss/wbss-content-studio-web/issues/2), and [campaign editing and approval](https://github.com/vpetukhov-wbss/wbss-content-studio-web/issues/3).

The production SPA is emitted to `dist/studio/browser`. Preserve the Angular third-party notices and the Open Sans license when packaging.

## License

[MIT](LICENSE). Imported Claude engineering material retains its upstream attribution in [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md). Nebular, Open Sans and Eva retain their respective licenses in the application.
