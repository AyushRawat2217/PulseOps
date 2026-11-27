# PulseOps API

The base path is `/api/v1`. Locally use `http://localhost:5173/api/v1` through the Vite proxy.

Request `GET /auth/csrf` to receive a token and its matching cookie. Keep the cookie jar and send the token in `X-CSRF-Token` for POST, PATCH, and DELETE requests. Registration and login also set a session cookie. The collection captures the CSRF token and IDs for newly created records. Set its account variables and a unique status page slug before running writes.

A successful response has `success: true` and a `data` property. Errors have `success: false` with an `error` object containing a code, message, and optional field details. HTTP 202 indicates that a manual check or notification was accepted for background processing.

| Area | Method and path |
| --- | --- |
| System | `GET /health`, `GET /ready` |
| Authentication | `GET /auth/csrf`, `POST /auth/register`, `POST /auth/login`, `POST /auth/logout`, `GET /auth/me`, `PATCH /auth/profile`, `PATCH /auth/password` |
| Monitors | `POST /monitors`, `GET /monitors`, `GET /monitors/:id`, `PATCH /monitors/:id`, `DELETE /monitors/:id` |
| Monitor actions | `POST /monitors/:id/pause`, `POST /monitors/:id/resume`, `POST /monitors/:id/check` |
| Monitor history | `GET /monitors/:id/checks`, `GET /monitors/:id/analytics`, `GET /monitors/:id/incidents` |
| Incidents | `GET /incidents`, `GET /incidents/:id`, `POST /incidents/:id/acknowledge`, `POST /incidents/:id/notes` |
| Dashboard | `GET /dashboard/summary`, `GET /dashboard/activity`, `GET /analytics/overview` |
| Notifications | `GET /notifications`, `GET /notifications/preferences`, `PATCH /notifications/preferences`, `POST /notifications/test` |
| Status pages | `POST /status-pages`, `GET /status-pages`, `GET /status-pages/:id`, `PATCH /status-pages/:id`, `DELETE /status-pages/:id`, `GET /public/status/:slug` |
| Development playground | `GET /playground`, `POST /playground`, `PATCH /playground`, `POST /playground/check` |

List routes for monitors, checks, incidents, and notifications take `page` and `limit`. Monitors support `search`, `status`, and `sort` values `newest`, `name`, and `lastChecked`. Incidents can filter by `status`. Analytics and check-history routes support `range` values `1h`, `24h`, `7d`, and `30d`.

## Monitor example

```json
{
  "name": "API gateway",
  "url": "https://example.com/health",
  "method": "GET",
  "intervalSeconds": 60,
  "timeoutMs": 10000,
  "expectedStatusMin": 200,
  "expectedStatusMax": 299,
  "failureThreshold": 2,
  "recoveryThreshold": 2,
  "latencyThresholdMs": 500
}
```

Set `latencyThresholdMs` to `null` to remove the latency warning. Use an endpoint you own or have permission to monitor.

## Status page example

```json
{
  "name": "Example service status",
  "slug": "example-service-status",
  "published": true,
  "components": [{ "monitorId": "3169e041-7731-4838-a583-42dc1c56f311", "publicName": "API gateway" }]
}
```

A published page is reachable at `/status/example-service-status`. Private monitor URLs, account credentials, and internal incident notes are outside its response.
