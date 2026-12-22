# hvac-app

Website for the HVAC Services Platform: customer site, vendor panel and admin panel. All data, logins and prices come from [hvac-backend](https://github.com/Ganesh-1907/hvac-backend). Nothing is kept in browser storage.

| Command | What it does |
|---|---|
| `pnpm dev` | Runs the website. Needs the backend at `API_URL`. |
| `pnpm lint && pnpm typecheck && pnpm test` | Quick checks |
| `pnpm build` | Builds the website |
| `pnpm test:e2e` | Full journeys in a phone-sized browser, with the real backend. Needs `../hvac-backend` built, and PostgreSQL. |
| `pnpm build:app` | Builds plain files in `out/` for the Capacitor mobile app |

- `lib/api.ts`: every backend call. The website uses a secure cookie. The mobile app uses tokens: call `setTokenStore` with a secure-storage plugin before release.
- `components/tour/steps.ts`: text of the first-time guide.
- Setup and hosting: `docs/RUNBOOK.md` in hvac-backend.
