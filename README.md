# PulseOps

PulseOps is a single-region HTTP uptime and incident management platform. It helps developers detect downtime before customers report it and reconstruct what happened using recorded checks, alerts, and incident timelines.

[Live demo](https://pulseops-demo.onrender.com/) · [Read-only dashboard](https://pulseops-demo.onrender.com/demo)

## Features

- HTTP and HTTPS monitors with configurable intervals, timeouts, expected statuses, and failure and recovery thresholds.
- Persistent background checks, asynchronous manual checks, and pause, resume, and archive controls.
- Account-scoped charts for check-based uptime, latency, P95 response time, and monitoring coverage.
- Incident timelines, internal notes, acknowledgement, automatic recovery, and queued email alerts.
- Authenticated live updates and public status pages that expose selected component names and service history.
- A read-only sample dashboard at `/demo` and an isolated developer playground for simulated failures and recoveries.

## Stack and architecture

The client uses React, Vite, React Router, vanilla CSS, Recharts, Lucide, and Socket.IO Client. The server uses JavaScript ES modules, Express, PostgreSQL through `pg`, Redis and BullMQ, Socket.IO, and Nodemailer. Vitest and Supertest cover the application and the queue workflow.

```mermaid
flowchart LR
  Client["React client"] <--> API["Express API · REST / Socket.IO"]
  API <--> DB[("PostgreSQL")]
  Scheduler["Scheduler"] --> DB
  Scheduler --> Redis[("Redis · BullMQ / Pub/Sub")]
  Redis --> Check["Monitoring worker"]
  Redis --> Alert["Notification worker"]
  Check --> Endpoint["Approved HTTP endpoint"]
  Check --> DB
  Alert --> DB
  Alert --> SMTP["SMTP / Mailpit"]
  Check --> Redis
  Alert --> Redis
  Redis --> API
```

The API, scheduler, and workers share one server codebase and run as independent processes. PostgreSQL owns all durable state. Redis delivers jobs and sends small account-scoped invalidation events. The client refetches current data after a live event or reconnect.

## Local development

Install Node.js 22.12 or newer, npm, Git, Docker Engine, and Docker Compose v2. Start in the repository root.

```bash
npm ci
cp .env.example .env
cp server/.env.example server/.env
```

Set a local PostgreSQL password in `.env` and put the matching password in both database URLs in `server/.env`. URL-encode the password inside the URLs if it contains URL delimiters. Set `JWT_SECRET` with a newly generated value.

```bash
node -e "console.log(require('node:crypto').randomBytes(32).toString('hex'))"
docker compose up -d --wait
npm run migrate
npm run dev
```

Open [PulseOps](http://localhost:5173/), the [read-only demo](http://localhost:5173/demo), or the [Mailpit inbox](http://localhost:8025/). The API is proxied through Vite at `/api/v1`. The service origins are bound to loopback for local development. Use `docker compose stop` to stop infrastructure and keep its volumes.

To inspect processes independently, run these commands in separate terminals.

| Command | Purpose |
| --- | --- |
| `npm run dev:client` | Start the Vite frontend, including the demo without an API. |
| `npm run dev:server` | Start the watched Express API process. |
| `npm run scheduler` | Claim due monitors and dispatch PostgreSQL outbox records. |
| `npm run worker` | Consume monitoring and notification jobs. |
| `npm run migrate` | Apply ordered, transactional SQL migrations. |
| `npm run migrate -- --test` | Apply migrations to the separate test database. |
| `npm run seed` | Create one development account using `SEED_EMAIL` and `SEED_PASSWORD`. Re-running preserves an existing account. |
| `npm run test` | Run unit tests and configured integration suites. |
| `npm run lint` | Run ESLint across the project. |
| `npm run build` | Build the frontend for Express to serve. |

### Environment variables

| File | Variables | Purpose |
| --- | --- | --- |
| `.env` | `PULSEOPS_POSTGRES_PASSWORD` | Compose PostgreSQL password. |
| `server/.env` | `PORT`, `NODE_ENV`, `CLIENT_URL`, `JWT_SECRET` | API port, runtime mode, browser origin, and cookie authentication signing secret. |
| `server/.env` | `DATABASE_URL`, `TEST_DATABASE_URL` | PostgreSQL connections. Give the test database a name ending in `_test`. |
| `server/.env` | `REDIS_URL`, `TEST_REDIS_URL` | BullMQ and Pub/Sub connections. Compose examples use Redis databases 0 and 1. |
| `server/.env` | `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASSWORD`, `SMTP_FROM` | Mail transport and sender. Mailpit uses loopback port 1025 with no authentication. |
| `server/.env` | `SMTP_APPROVED_RECIPIENTS`, `MONITOR_ALLOWED_ORIGINS` | Comma-separated production email approvals and HTTP target origins. |
| `server/.env` | `WORKER_CONCURRENCY`, `MAX_MONITORS_PER_USER`, `CHECK_RESULT_RETENTION_DAYS` | Worker, account, and retention limits. Retention is at least 30 days to support reporting. |
| `server/.env` | `PLAYGROUND_ENABLED`, `SEED_EMAIL`, `SEED_PASSWORD` | Development fixture and optional seed account. |
| `client/.env` | `PULSEOPS_API_PROXY` | Override the Vite proxy target when using a different API port. |

## Data model

```mermaid
erDiagram
  USERS ||--o{ AUTH_SESSIONS : has
  USERS ||--o{ MONITORS : owns
  USERS ||--o| NOTIFICATION_PREFERENCES : configures
  USERS ||--o{ NOTIFICATIONS : receives
  USERS ||--o{ STATUS_PAGES : owns
  MONITORS ||--o{ MONITOR_SCHEDULE_WINDOWS : defines
  MONITORS ||--o{ SCHEDULED_CHECKS : schedules
  SCHEDULED_CHECKS ||--o| CHECK_RESULTS : records
  MONITORS ||--o{ INCIDENTS : experiences
  INCIDENTS ||--o{ INCIDENT_EVENTS : records
  INCIDENTS o|--o{ NOTIFICATIONS : triggers
  STATUS_PAGES ||--o{ STATUS_PAGE_MONITORS : lists
  MONITORS ||--o{ STATUS_PAGE_MONITORS : appears_on
  SCHEDULED_CHECKS ||--o| JOB_OUTBOX : dispatches
  NOTIFICATIONS ||--o| JOB_OUTBOX : dispatches
```

Status page components have composite ownership foreign keys. Unique keys protect scheduled slots, check results, active incidents, and notification events. Timestamps use PostgreSQL `timestamptz`.

## Monitoring lifecycle

```mermaid
flowchart LR
  Due["Due slot"] --> Claim["Lock monitor and record schedule + outbox"]
  Claim --> Job["Dispatch deterministic BullMQ job ID"]
  Job --> Check["Reject stale jobs and check approved endpoint"]
  Check --> Commit["Commit result, health, incident and alert events"]
  Commit --> Live["Publish live update"]
  Commit --> Mail["Dispatch alert separately"]
```

The scheduler uses `FOR UPDATE SKIP LOCKED` and advances to the next slot. A restart skips missed historical slots and schedules the latest eligible slot. The transactional outbox retains jobs during temporary Redis failures. The dispatcher retries pending records and BullMQ uses deterministic job IDs. Workers use a per-monitor advisory lock to prevent overlapping requests and validate the configuration again before writing. Database constraints protect idempotency across retries.

Health starts at pending. Consecutive failures confirm incidents and consecutive successful checks confirm recovery. Successful but slow requests count as available and can mark a monitor degraded. Internal errors, blocked targets, and skipped checks do not advance outage or recovery thresholds. Pausing leaves existing incidents unresolved. Archiving closes them with an administrative resolution and does not queue a recovery alert.

The notification worker uses bounded retries for temporary SMTP errors. A unique key deduplicates alert records. SMTP acceptance can precede a process crash before PostgreSQL records delivery, so occasional duplicate email delivery remains possible.

Check-based uptime divides successful valid observations by all valid endpoint observations. Coverage compares valid scheduled observations with expected slots inferred from active configuration history, including slots missed during outages of the monitoring infrastructure. Detailed results expire in batches after their configured retention period. Incident summaries remain available.

## Security

Session JWTs expire after 30 minutes. They are stored in HttpOnly cookies and verified against revocable PostgreSQL sessions. Production cookies require HTTPS. State-changing requests require a signed double-submit CSRF token. The API uses restricted CORS, Helmet, validation, parameterized SQL, scoped ownership, and rate limits.

The worker validates HTTP/HTTPS URLs, disallows credentials and non-default ports, and checks every resolved destination before opening a connection. It pins the connection to an approved IP while preserving the original Host and TLS hostname checks. Requests use a deadline, leave redirects unfollowed, and close the response stream after reading the status. Production requires an explicit allowlist of monitor origins and limits SMTP to account addresses approved by the operator. An operator should also configure network-level egress controls where supported. [IANA IPv4 special-purpose registry](https://www.iana.org/assignments/iana-ipv4-special-registry/) · [IANA IPv6 special-purpose registry](https://www.iana.org/assignments/iana-ipv6-special-registry/)

## API and testing

See [API documentation](docs/API.md) and the [Postman collection](docs/PulseOps.postman_collection.json). To test an incident without waiting for a real outage, enable the development playground, register a local account, and start the fixture. Select HTTP 503, wait for two observations, then select **Simulate recovery**. The notifications page shows alert delivery and the Mailpit inbox shows accepted messages.

```bash
npm run migrate -- --test
npm run test
TEST_SMTP_PORT=1025 npm run test
```

Database integration tests require `TEST_DATABASE_URL`. Queue tests also require `TEST_REDIS_URL` and use a per-run queue prefix and Pub/Sub channel. Without those settings the relevant suites are skipped. HTTP observations use deterministic fixtures. The optional SMTP port enables actual delivery to a local test inbox. The regular integration suite uses an injected local mail transport when that port is unset.

## Deployment

See the [deployment guide](docs/DEPLOYMENT.md) for the production Compose stack and managed-hosting commands. The production stack serves the client and API on one HTTPS origin and runs the scheduler and worker as separate private services.

## Screenshots

[Landing page](docs/screenshots/landing.png) · [Read-only dashboard](docs/screenshots/demo.png)

## Limitations and future improvements

Measurements represent observations from one location. Check-based uptime, finite scheduling coverage, and email retries should be interpreted accordingly. The playground is development-only. Production email approvals are configured by an operator. Account email verification, distributed rate limits, multi-region checks, and longer-term metrics rollups are future improvements.
