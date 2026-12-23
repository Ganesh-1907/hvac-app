# hvac-app

Website for the HVAC Services Platform: customer site, vendor panel and admin panel. All data, logins and prices come from [hvac-backend](https://github.com/Ganesh-1907/hvac-backend). Nothing is kept in browser storage.

| Command | What it does |
|---|---|
| `pnpm dev` | Runs the website. Needs the backend at `API_URL`. |
| `pnpm lint && pnpm typecheck && pnpm test` | Quick checks |
| `pnpm build` | Builds the website |
| `pnpm test:e2e` | Full journeys in a phone-sized browser, with the real backend. Needs `../hvac-backend` built, and PostgreSQL. |
| `pnpm build:app` | Builds plain files in `out/` for the Capacitor mobile app |
| `pnpm app:sync` | Builds the screens for the phone app and copies them into `android/`. Needs Node 24. |
| `pnpm app:apk` | The same, then makes a test app: `android/app/build/outputs/apk/debug/app-debug.apk`. Needs the Android SDK and Java 21. |

- `lib/api.ts`: every backend call. The website uses a secure cookie. The mobile app uses tokens, kept in the phone's secure storage.
- `lib/native.ts`: everything the phone app does differently. It talks to `NEXT_PUBLIC_API_URL`, whose backend must allow `https://localhost` in `ALLOWED_ORIGINS`.
- `components/tour/steps.ts`: text of the first-time guide.
- Setup and hosting: `docs/RUNBOOK.md` in hvac-backend.
