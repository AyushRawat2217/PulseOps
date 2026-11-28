# Deploy PulseOps

Use one public HTTPS origin for the React client, Express API, and Socket.IO. Run the scheduler and the worker continuously as private processes. Keep PostgreSQL and Redis private and persistent. Production HTTP monitoring requires an explicit list of approved endpoint origins.

## Docker Compose on a Linux server

Use `compose.production.yml` from a checkout on a Linux server with Docker Engine and Compose v2. Point your public hostname to the server and allow inbound TCP ports 80 and 443. Caddy obtains the certificate and proxies both HTTP and Socket.IO to the private API. [Caddy automatic HTTPS](https://caddyserver.com/docs/automatic-https)

```bash
cp deploy/production.env.example .env.production
chmod 600 .env.production
```

Set `PULSEOPS_DOMAIN` to the public hostname. Generate three separate secrets with `openssl rand -hex 32` and use them for the PostgreSQL password, Redis password, and JWT secret. Hexadecimal passwords can be placed directly into the connection URLs. Set `MONITOR_ALLOWED_ORIGINS` to comma-separated origins you are authorized to monitor. For outbound alerts, configure a verified sender, SMTP credentials over port 465 or 587, and the account addresses in `SMTP_APPROVED_RECIPIENTS`.

```bash
docker compose --env-file .env.production -f compose.production.yml config --quiet
docker compose --env-file .env.production -f compose.production.yml build api
docker compose --env-file .env.production -f compose.production.yml up -d --wait
```

Compose gates the app roles on a successful database migration and healthy Redis. Caddy is the only service with published ports. The API trusts one proxy hop on the isolated ingress network. PostgreSQL, Redis, and TLS certificate data use named volumes. Back up the PostgreSQL volume or take database dumps before upgrading. [Docker Compose startup ordering](https://docs.docker.com/compose/how-tos/startup-order/)

To deploy a new version, update the checkout, rebuild the `api` image, and run `up -d --wait` again. To inspect a failed migration, run `docker compose --env-file .env.production -f compose.production.yml logs migrate`.

## Managed hosting

Use the repository's Dockerfile for three services in the same private network. Set the same production `CLIENT_URL`, `DATABASE_URL`, `REDIS_URL`, `JWT_SECRET`, and `MONITOR_ALLOWED_ORIGINS` on the services. Provide SMTP configuration to the worker.

| Role | Command |
| --- | --- |
| Database migration | `node server/database/migrate.js` |
| Public API and frontend | `node server/src/server.js` |
| Private scheduler | `node server/src/schedulers/monitor.scheduler.js` |
| Private worker | `node server/src/workers/worker.js` |

Run migrations before enabling the app roles. Set the API health check to `/api/v1/ready`. Only set `TRUST_PROXY_HOPS` after verifying how many trusted proxies every request traverses. The proxies must supply the client address headers, and the app port must be reachable only through that path. [Express proxy configuration](https://expressjs.com/en/guide/behind-proxies/)

## Verify the deployed app

Open the HTTPS homepage and `/demo`, and check both `/api/v1/health` and `/api/v1/ready`. Register on the deployed origin, create a monitor for an approved endpoint, and confirm that a scheduled observation appears. Trigger a test alert to your approved account email and check delivery history. Use the browser network panel to verify the Socket.IO connection on the same origin.

## Free demo on Render

Create or retry a Blueprint for the GitHub repository on `main` using `render.yaml`. It creates one Static Site for the landing page and read-only demo at `/demo`. Account and monitoring features require a running backend. [Render free plan](https://render.com/docs/free)

## Paid Render Blueprint

In Render, create or retry a Blueprint for the GitHub repository. Choose `main` and set the path to `render.production.yaml`. Review the estimated charges before applying. The Blueprint selects paid instances for the web service, scheduler, worker, PostgreSQL, and Key Value in Oregon. [Render Blueprint reference](https://render.com/docs/blueprint-spec)

After the web service is healthy, add `MONITOR_ALLOWED_ORIGINS` to the `pulseops-runtime` environment group. Use comma-separated origins you own or are authorized to monitor. The production allowlist starts empty. To enable email, configure `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASSWORD`, `SMTP_FROM`, and `SMTP_APPROVED_RECIPIENTS` on `pulseops-worker`. [Render SMTP rules](https://render.com/articles/can-i-send-email-over-smtp-from-render)
