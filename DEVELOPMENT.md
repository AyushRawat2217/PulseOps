# PulseOps development

## Implementation plan

Build the frontend preview first, then integrate authentication and monitor management. Add persistent scheduling and secure observations before implementing incident transitions. Connect email and live updates, build analytics and status pages, and verify the complete workflow with isolated test infrastructure.

## Roadmap progress

| Phase | Work and verification |
| --- | --- |
| 1 · Initialization and preview | Built the public landing page, responsive dashboard shell, and labeled read-only demo. Verified landing, navigation, charts, search, and monitor and incident detail routes in desktop and mobile layouts. |
| 2 · API and database | Applied SQL migrations and connected cookie authentication, profile and password changes, and monitor CRUD. Verified account isolation, CSRF, filters, pagination, account limits, and pause/resume. |
| 3 · Monitoring engine | Implemented durable schedules, outbox recovery, BullMQ jobs, secure target checks, and manual checks. Verified scheduler concurrency, job retries, worker restart recovery, duplicate prevention, stale jobs, and endpoint outcome handling. |
| 4 · Incidents | Verified one active incident per outage, acknowledgement, notes, failure and recovery thresholds, and confirmed recovery. Archiving is an administrative resolution. |
| 5 · Alerts and live updates | Tested real SMTP delivery to Mailpit. Verified Socket.IO event delivery to the owning account and isolation from another account. |
| 6 · Analytics | Connected stored observations to dashboard, monitor history, and analytics. Verified uptime, coverage arithmetic, and incident metrics. |
| 7 · Status pages and playground | Verified publication, unpublication, component ownership, public payload privacy, and synthetic failure and recovery through the monitoring workflow. |
| 8 · Testing and deployment preparation | Verified builds, linting, browser flows, and Compose configuration. Added an application Dockerfile, deployment instructions, and a Postman collection. Running Compose containers and building the container image remain unverified because the Docker Engine is unavailable. |

## Local environment

The repository was initialized before implementation and had no configured remote. The inspected environment provided Node.js 22.19.0, npm 10.9.3, and Git 2.43.0. Docker Engine was absent. For this session, the app uses workspace-local PostgreSQL on port 55432, Redis on 56379, and Mailpit on ports 1025 and 8025. These binaries and local data are ignored by Git. The root Compose file retains the standard local ports for clean checkouts.

The running preview is at http://localhost:5173 and the API is at http://127.0.0.1:3000. The checked-in environment examples document portable setup. This workspace's ignored server environment already points to its local PostgreSQL and Redis ports.

## Architectural decisions

- Use Vite's proxy in development and serve the built client from Express in deployment. Store short-lived JWTs in revocable HttpOnly cookie sessions.
- Claim scheduled work in PostgreSQL and commit the corresponding outbox records with the schedule. Use deterministic queue IDs and retain database uniqueness even after BullMQ removes job metadata.
- Advance monitoring health and incident state in the same transaction as the observation. Use a per-monitor advisory lock for overlap and a row lock plus a configuration version to protect the final update.
- Record active schedule windows so coverage includes missed slots. Skip expired queued work and keep incident summaries after detailed check data ages out.
- Require explicit production target origins and operator-approved SMTP recipients. Keep the synthetic adapter available only in the development playground.

## Verification

- `npm run migrate` and `npm run migrate -- --test` applied all migrations to separate databases. Running the seed command twice in the test database created exactly one account.
- `TEST_SMTP_PORT=1025 npm run test` passed 36 tests using dedicated PostgreSQL and Redis test settings. Mailpit captured outage, recovery, test, and labeled simulated mail.
- A first URL test used an IPv6 literal outside the relevant documentation prefix. The corrected fixture passed on later runs.
- Browser smoke testing confirmed that the shipped scheduler and workers drove a playground outage and recovery through Socket.IO and delivered both alerts to Mailpit.
- Playwright verified the public preview on desktop and mobile and exercised registration, route protection, monitor creation, pause/resume, and public status publication against the test database.
- `npm run lint` and `npm run build` passed. The production dependency audit passed with zero findings after the Nodemailer upgrade and SMTP retest.
- The standalone Compose v2 CLI passed `config -q`, and the Postman collection matched the v2.1 schema.

## Next checks

The production Compose stack and Caddy configuration passed syntax and network-layout validation. A local HTTPS smoke test confirmed that Caddy serves the built client, forwards authenticated WebSockets, and preserves secure session cookies. The full suite passed 37 tests after adding regression coverage for per-client rate limiting behind a trusted proxy. Setup is documented in [the deployment guide](docs/DEPLOYMENT.md).

Choose a hosting target, then verify the container build, public certificate, approved monitor checks, and email delivery on that target. Single-region coverage and SMTP delivery semantics are described in README.md.

## Render deployment

Added the root `render.yaml` for the web service, scheduler, worker, private PostgreSQL, and private Key Value. Render's public schema, ESLint, and the production URL fallback check passed. Hosted provisioning and smoke tests are pending Blueprint approval in Render.

The default Render Blueprint now defines one free Static Site for the read-only demo. The paid full-stack configuration is available separately in `render.production.yaml`. Both files passed Render schema validation and the Vite build passed. Hosted provisioning remains pending.
