# PROJECT: PulseOps – API Monitoring and Incident Management Platform

## 1. Role and developer context

Act as an experienced full-stack software engineer, UI/UX designer and technical mentor.

Help me build a complete, industry-relevant, portfolio-worthy full-stack application called PulseOps.

I am a Computer Science undergraduate with knowledge of:

- JavaScript
- C++
- SQL
- React.js
- HTML5 and CSS3
- Node.js
- Express.js
- PostgreSQL
- MongoDB
- REST APIs
- Asynchronous programming
- Middleware
- Error handling
- Git and GitHub
- Vitest
- Postman
- Data Structures and Algorithms

I have another project called LedgerPay, which focuses on payment processing, idempotency, database transactions and payment reliability.

PulseOps should complement LedgerPay by demonstrating different engineering capabilities, including background processing, job queues, scheduling, real-time communication, incident management and system observability.

The project must be suitable for software engineering and full-stack development internship interviews.

I should be able to understand, explain, modify and maintain every important part of the code.

## 2. Project overview

PulseOps is a full-stack API uptime monitoring and incident management platform inspired by Better Stack, UptimeRobot and Pingdom.

It allows developers and organizations to monitor the availability, reliability and response time of their websites, REST APIs and backend services.

Users can register endpoints, configure monitoring intervals and receive notifications when monitored services become unavailable.

The system automatically performs scheduled HTTP health checks, records monitoring results, calculates availability metrics, detects outages, creates incidents and updates the dashboard.

When a service recovers, the system automatically resolves the incident and records its duration.

Users can also publish public status pages to communicate service availability to their customers.

This must be a genuinely functional monitoring platform, not a static frontend prototype.

For the first version, support HTTP and HTTPS monitoring only. Do not attempt to build a complete application performance monitoring platform, distributed tracing system or infrastructure monitoring suite.

## 3. Mandatory technology stack

### Frontend

- React.js with Vite
- JavaScript ES6+
- HTML5
- Vanilla CSS3
- React Router
- React Hooks
- Context API where necessary
- Axios or Fetch API
- Recharts for analytics and graphs
- Lucide React for icons
- Socket.IO Client

### Backend

- Node.js
- Express.js
- JavaScript
- RESTful APIs
- Socket.IO
- express-validator
- JWT
- bcrypt
- Helmet
- express-rate-limit
- dotenv

### Database

- PostgreSQL
- pg package
- Parameterized SQL queries
- SQL migration files
- Database constraints and indexes

### Background processing

- Redis
- BullMQ
- Separate background worker process
- Persistent job scheduling
- Controlled job retries and exponential backoff

### Notifications

- Nodemailer
- SMTP configuration through environment variables
- Local email testing using Mailpit or a similar development SMTP service

### Testing

- Vitest
- Supertest
- Separate test database
- Isolated Redis test environment
- Mocked HTTP monitoring responses

### Development and deployment

- Git
- GitHub
- npm
- Docker
- Docker Compose
- Environment variables
- ESLint

Use stable, mutually compatible dependency versions.

Do not use TypeScript, Next.js, Redux, Tailwind CSS, Prisma, GraphQL, Kubernetes or unnecessary cloud services.

Keep the backend as a modular monolith with separate API, scheduler and worker processes sharing the same codebase.

Do not split the application into unnecessary microservices.

## 4. Coding style and human-readable code requirements

Write code like a competent undergraduate software engineer who understands software development fundamentals.

The code should be natural, readable, practical and maintainable.

Follow these rules:

- Use meaningful variable and function names.
- Use camelCase for variables and functions.
- Use PascalCase for React components.
- Prefer async/await.
- Use ES modules consistently.
- Keep functions focused on one responsibility.
- Avoid deeply nested conditional statements.
- Use early returns when appropriate.
- Separate business logic from HTTP request handling.
- Keep reusable components reasonably small.
- Avoid unnecessary abstraction layers.
- Avoid excessive design patterns.
- Avoid complicated class hierarchies.
- Avoid creating helper functions for trivial operations.
- Avoid unnecessary dependencies.
- Avoid excessive or obvious comments.
- Remove dead code and unused imports.
- Keep error handling consistent.
- Use comments to explain non-obvious engineering decisions.

Do not deliberately introduce bugs, inconsistent formatting or poor practices to make the code look human-written.

The objective is understandable, maintainable code, not disguising AI involvement.

Do not leave incomplete functions, TODO placeholders, fake APIs or non-functional buttons in the final application.

Explain complex engineering concepts outside the source code rather than filling every file with tutorial-style comments.

## 5. System architecture

Use the following high-level architecture:

    React Frontend
          |
          | REST API / Socket.IO
          |
    Express API Server
          |
          +--------------------+
          |                    |
      PostgreSQL             Redis
          |                    |
          |              BullMQ Queues
          |                    |
       Scheduler --------> Check Worker
                               |
                               v
                       Monitored Services
                               |
                               v
                     Store Monitoring Results
                               |
                     Incident Detection
                               |
                     Notification Queue
                               |
                     Notification Worker

Responsibilities:

Frontend:
- Render the dashboard.
- Manage forms and navigation.
- Display monitoring history.
- Display real-time status changes.
- Communicate with backend APIs.

API server:
- Authentication.
- Authorization.
- Monitor management.
- Dashboard analytics.
- Incident management.
- Status page management.

Scheduler:
- Identify monitors that are due for a check.
- Create scheduled monitoring jobs.
- Prevent duplicate scheduling.
- Continue scheduling after application restarts.

Monitoring worker:
- Consume monitoring jobs.
- Perform secure HTTP checks.
- Measure response time.
- Record monitoring results.
- Update monitor status.
- Detect outages and recoveries.

Notification worker:
- Process alert delivery jobs.
- Send email notifications.
- Retry temporary notification failures.
- Record notification delivery results.

PostgreSQL:
- Store users, monitors, check results, incidents, notification records and status pages.

Redis:
- Provide BullMQ queue infrastructure.
- Support job coordination.
- Support real-time event distribution where needed.

PostgreSQL must remain the source of truth for application data.

## 6. Recommended project structure

Use the following structure as a starting point:

    pulseops/
    ├── client/
    │   ├── public/
    │   ├── src/
    │   │   ├── assets/
    │   │   ├── components/
    │   │   │   ├── common/
    │   │   │   ├── layout/
    │   │   │   ├── dashboard/
    │   │   │   ├── monitors/
    │   │   │   ├── incidents/
    │   │   │   └── charts/
    │   │   ├── pages/
    │   │   │   ├── Landing.jsx
    │   │   │   ├── Login.jsx
    │   │   │   ├── Register.jsx
    │   │   │   ├── Dashboard.jsx
    │   │   │   ├── Monitors.jsx
    │   │   │   ├── MonitorDetails.jsx
    │   │   │   ├── CreateMonitor.jsx
    │   │   │   ├── Incidents.jsx
    │   │   │   ├── IncidentDetails.jsx
    │   │   │   ├── Analytics.jsx
    │   │   │   ├── Notifications.jsx
    │   │   │   ├── StatusPages.jsx
    │   │   │   ├── PublicStatus.jsx
    │   │   │   ├── Playground.jsx
    │   │   │   └── Settings.jsx
    │   │   ├── context/
    │   │   ├── hooks/
    │   │   ├── services/
    │   │   │   ├── api.js
    │   │   │   └── socket.js
    │   │   ├── utils/
    │   │   ├── styles/
    │   │   ├── App.jsx
    │   │   └── main.jsx
    │   ├── .env.example
    │   └── package.json
    ├── server/
    │   ├── src/
    │   │   ├── config/
    │   │   │   ├── db.js
    │   │   │   ├── redis.js
    │   │   │   └── mail.js
    │   │   ├── controllers/
    │   │   ├── services/
    │   │   ├── repositories/
    │   │   ├── routes/
    │   │   ├── middleware/
    │   │   ├── validators/
    │   │   ├── queues/
    │   │   │   ├── monitor.queue.js
    │   │   │   └── notification.queue.js
    │   │   ├── workers/
    │   │   │   ├── monitor.worker.js
    │   │   │   └── notification.worker.js
    │   │   ├── schedulers/
    │   │   │   └── monitor.scheduler.js
    │   │   ├── sockets/
    │   │   ├── utils/
    │   │   ├── app.js
    │   │   └── server.js
    │   ├── database/
    │   │   ├── migrations/
    │   │   └── seed.sql
    │   ├── tests/
    │   │   ├── unit/
    │   │   ├── integration/
    │   │   └── fixtures/
    │   ├── .env.example
    │   └── package.json
    ├── docs/
    ├── docker-compose.yml
    ├── AGENTS.md
    ├── DEVELOPMENT.md
    ├── PROJECT_SPEC.md
    ├── .gitignore
    └── README.md

Adjust this structure only when doing so improves simplicity or maintainability.

Do not generate dozens of empty files just to match the folder structure.

## 7. UI/UX design requirements

Build a professional developer-oriented SaaS platform.

The interface should look like an actual infrastructure monitoring product.

Design direction:

- Dark navy sidebar.
- White or subtle off-white content background.
- Green or teal primary accent.
- Clean typography using Inter or a similar font.
- Compact tables.
- Consistent spacing.
- Subtle borders and shadows.
- Clear visual hierarchy.
- Responsive layouts.
- Restrained animations.
- Professional monitoring charts.

Suggested color palette:

- Sidebar: #0F172A
- Primary: #059669
- Background: #F8FAFC
- Cards: #FFFFFF
- Main text: #0F172A
- Secondary text: #64748B
- Border: #E2E8F0
- Operational: #22C55E
- Degraded: #F59E0B
- Down: #EF4444
- Paused: #94A3B8

Use CSS variables for shared colors and design tokens.

Support dark mode only after the main functionality is complete.

Avoid:

- Excessive gradients.
- Glassmorphism.
- Neon effects.
- Oversized marketing headings.
- Excessive rounded cards.
- Unnecessary animations.
- Generic AI-generated dashboard layouts.
- Fake company logos.
- Fictional customer testimonials.
- Fabricated marketing statistics.

Every page must include appropriate loading, empty, error and success states.

Use accessible form labels, keyboard navigation, sufficient contrast and text indicators alongside status colors.

## 8. Landing page

Create a professional public landing page.

Navigation:

- PulseOps logo
- Features
- How It Works
- Documentation
- Sign In
- Get Started

Hero heading:

"Know when your services go down. Before your users do."

Supporting description:

"Monitor your APIs, track uptime, investigate incidents and keep your users informed from a single developer-friendly platform."

Primary buttons:

- Start Monitoring
- Explore Demo

Include:

- Dashboard preview.
- Uptime monitoring feature section.
- Incident management feature section.
- Response time analytics section.
- Real-time alerting section.
- Public status pages section.
- Simple explanation of the monitoring workflow.
- GitHub repository link when available.
- Footer.

The Explore Demo button should lead to a read-only demonstration using clearly labeled sample records.

Do not mix demonstration statistics with real monitoring results.

## 9. Authentication

Implement complete authentication and account management.

Registration fields:

- Full name
- Email
- Password
- Confirm password

Login fields:

- Email
- Password

Implement:

- Registration.
- Login.
- Logout.
- Session verification.
- Protected routes.
- Password hashing using bcrypt.
- JWT authentication.
- Profile updates.
- Password changes.
- Understandable validation errors.

Use short-lived JWTs stored in HttpOnly cookies.

Configure Secure and SameSite cookie attributes appropriately.

Use a same-origin deployment when possible, a Vite development proxy, restricted CORS settings and CSRF protection for state-changing requests.

A user must only be able to access their own monitors, incidents, check results, notifications and private status page configurations.

Never trust user IDs received from client request bodies.

Derive the authenticated user identity from verified authentication middleware.

## 10. Dashboard overview

Create a professional dashboard containing:

- Collapsible sidebar.
- Top navigation bar.
- User profile.
- Date range selector.
- New Monitor button.
- Overall system status indicator.

Summary cards:

- Total active monitors.
- Operational monitors.
- Monitors currently down.
- Average uptime percentage.
- Average response time.
- Open incidents.

Charts:

- Response time over the last 24 hours.
- Uptime trends.
- Successful versus failed checks.
- Incident frequency.

Recent activity:

- Monitor outages.
- Service recovery.
- Newly created monitors.
- Resolved incidents.

Monitor cards should display:

- Monitor name.
- Current status.
- Response time.
- Uptime percentage.
- Last checked time.
- Next scheduled check.
- Recent uptime history using colored segments.

All monitoring statistics must eventually come from actual backend APIs and PostgreSQL records.

Do not generate random numbers to make the dashboard look active.

## 11. Monitor management

Create a Monitors page displaying all registered monitors.

Include table and card views where appropriate.

Each monitor should show:

- Monitor name.
- Endpoint URL.
- Monitor type.
- Current status.
- Monitoring interval.
- Response time.
- Uptime percentage.
- Last checked timestamp.

Available actions:

- View details.
- Edit configuration.
- Pause monitoring.
- Resume monitoring.
- Run a manual check.
- Delete or archive monitor.

Include:

- Search by monitor name.
- Status filters.
- Pagination.
- Sorting.
- Confirmation dialogs for destructive actions.

### Create monitor form

Fields:

- Monitor name.
- Endpoint URL.
- Description.
- HTTP method: GET or HEAD.
- Monitoring interval.
- Request timeout.
- Expected HTTP status code or range.
- Failure threshold.
- Recovery threshold.
- Optional response time warning threshold.

Supported monitoring intervals:

- 30 seconds.
- 1 minute.
- 5 minutes.
- 10 minutes.
- 15 minutes.

Use a 60-second default for ordinary monitoring.

For local development, the interval can be reduced through controlled test configuration.

Enforce reasonable account-level monitor limits and manual-check rate limits to prevent abuse.

Do not support arbitrary POST requests, arbitrary request bodies, user-supplied cookies or secret authorization headers in the first version.

When a monitor is created, it should automatically become eligible for its first scheduled check.

## 12. Monitor details page

Build a dedicated details page for each monitor.

Display:

- Monitor name.
- Current status.
- Endpoint URL.
- Monitoring configuration.
- Last check result.
- Next scheduled check.
- Average response time.
- Minimum response time.
- Maximum response time.
- P95 response time.
- Uptime percentage.
- Total checks.
- Failed checks.
- Open and historical incidents.

Include:

- Response time line chart.
- Uptime history.
- Check results table.
- Incident timeline.
- Date range filtering.
- Pause and resume actions.
- Manual check button.
- Edit monitor action.

Each historical check should display:

- Check ID.
- Scheduled time.
- Actual check time.
- HTTP status code.
- Response time.
- Outcome.
- Failure reason.

Use server-side pagination for large check histories.

Distinguish between confirmed endpoint failures, warning-level latency and failures inside the monitoring infrastructure.

## 13. Monitoring engine

The monitoring engine is the core feature of PulseOps.

Implement a separate worker that performs HTTP requests against monitored endpoints.

For every eligible check:

1. Load the monitor from PostgreSQL.
2. Verify that the monitor is active.
3. Verify the monitoring job is not stale.
4. Validate the target URL and destination.
5. Record the request start time.
6. Execute an HTTP or HTTPS request.
7. Measure response time using a monotonic timer.
8. Validate the returned HTTP status.
9. Classify the result.
10. Store the result in PostgreSQL.
11. Update monitor health information.
12. Detect incident transitions.
13. Create notification events when needed.
14. Publish a dashboard update after the database transaction commits.

Use a configurable request timeout.

For example:

- Default timeout: 10 seconds.
- Maximum timeout: 30 seconds.

Possible check outcomes:

- UP
- DEGRADED
- DOWN
- TIMEOUT
- NETWORK_ERROR
- DNS_ERROR
- TLS_ERROR
- UNEXPECTED_STATUS
- BLOCKED_TARGET
- INTERNAL_ERROR

Classify these consistently into endpoint health observations and monitoring infrastructure errors.

A successful response with excessive latency may be classified as DEGRADED.

A timeout, network failure or unexpected HTTP status should normally count as a failed endpoint observation.

An internal application error or blocked target must not be incorrectly counted as an endpoint outage.

Do not download entire response bodies unnecessarily.

Limit response sizes and close streams when checks are complete.

Store monitoring metadata rather than full response bodies or sensitive response headers.

## 14. Background job scheduling with BullMQ and Redis

Do not implement monitoring using a separate setInterval for every monitor.

Use a persistent scheduling system backed by PostgreSQL and BullMQ.

Create two main queues:

- monitor-checks
- notifications

The scheduler should:

- Identify active monitors whose next_check_at is due.
- Claim due schedules safely.
- Create a durable scheduled-check record.
- Advance the next scheduled check time.
- Enqueue the corresponding BullMQ job.
- Avoid creating multiple jobs for the same monitoring interval.

Use a unique database constraint on monitor ID and scheduled check time.

Use deterministic BullMQ job IDs derived from the scheduled-check identifier.

Use PostgreSQL transactions and row locking where needed to prevent concurrent schedulers from claiming the same interval.

Handle the case where PostgreSQL commits a scheduled check but Redis temporarily fails.

Implement a small durable outbox or equivalent pending-dispatch mechanism so undispatched jobs can be recovered.

Do not assume that a PostgreSQL transaction and a Redis operation are automatically atomic together.

Monitoring workers should:

- Process jobs asynchronously.
- Use configurable concurrency limits.
- Avoid multiple overlapping checks for the same monitor.
- Detect previously completed jobs.
- Handle worker restarts.
- Record job failures.
- Shut down gracefully.

Use bounded retries with exponential backoff for temporary infrastructure failures.

Important distinction:

A monitored endpoint returning HTTP 500 is a valid failed monitoring observation, not a reason to repeatedly retry the queue job.

Queue retries should primarily handle temporary worker or infrastructure failures.

Assume at-least-once job delivery.

Make check persistence, incident creation and notification-event creation idempotent to prevent duplicate effects.

Prevent stale or out-of-order check results from incorrectly overwriting newer monitor status.

If a monitor is edited, paused or resumed, use a configuration version or equivalent mechanism to invalidate outdated pending jobs.

Do not create an uncontrolled backlog of missed checks after an extended application outage. Define a clear policy for expired checks and missing observations.

## 15. Monitor status lifecycle

Implement monitor states:

    PENDING
       |
       v
       UP <----------> DEGRADED
       |                  |
       +--------+---------+
                |
                v
               DOWN
                |
                v
            UP / DEGRADED

An active monitor can also be changed to PAUSED by the user.

When resumed, it returns to PENDING until a fresh observation is available.

Rules:

- A new monitor starts as PENDING.
- A successful first check establishes its initial health state.
- A healthy monitor remains UP when checks succeed within its latency threshold.
- A successful but slow response may produce DEGRADED status.
- A monitor becomes DOWN after its configured consecutive failure threshold is reached.
- A DOWN monitor recovers after its configured consecutive success threshold is reached.
- A paused monitor must not continue scheduled checks.
- Old queued jobs must not overwrite PAUSED status.
- Missing checks and internal monitoring errors must not be counted as confirmed downtime.
- Pausing a monitor must not automatically generate a false service-recovery event.

Use configurable failure and recovery thresholds.

Recommended defaults:

- Failure threshold: 2 consecutive failed checks.
- Recovery threshold: 2 consecutive successful checks.

This prevents alerts from being triggered by every isolated temporary failure.

## 16. Incident detection and management

Automatically create an incident when a monitor transitions to DOWN.

Example:

- 10:00 AM: API check succeeds.
- 10:01 AM: API check fails.
- 10:02 AM: API check fails again.
- 10:02 AM: Incident is created after the failure threshold is reached.
- 10:08 AM: API responds successfully.
- 10:09 AM: API responds successfully again.
- 10:09 AM: Incident is automatically resolved.

The incident duration in this example is measured from confirmed detection to confirmed recovery.

Also record the first observed failure time where useful.

Each incident should contain:

- Incident ID.
- Monitor ID.
- Incident title.
- Status.
- Failure reason.
- First observed failure time.
- Detected time.
- Resolved time.
- Duration.
- Created timestamp.
- Updated timestamp.

Incident statuses:

- OPEN
- ACKNOWLEDGED
- RESOLVED

Support:

- Automatic incident creation.
- Manual acknowledgement.
- Internal incident notes.
- Automatic recovery detection.
- Historical incident records.
- Incident timeline.

Maintain a database constraint that prevents multiple open or acknowledged incidents for the same monitor.

Repeated failed checks during an active incident must update the existing incident instead of generating new incidents.

Use database transactions and row-level locking when updating monitor states and incidents.

Define explicit behavior for paused or archived monitors with unresolved incidents. Closing an incident administratively must not be represented as a confirmed service recovery.

## 17. Notification system

Send notifications when:

- A new incident is opened.
- A monitored service recovers.
- A user requests a test notification.

Use Nodemailer for email delivery.

Users should be able to:

- Enable or disable outage alerts.
- Enable or disable recovery alerts.
- Configure notification preferences.
- View notification history.
- Send a test notification.

Only send notifications to the account owner's email address in the initial version.

Do not allow arbitrary unverified email destinations.

Notification example:

Subject: Service Down – Payment API

Your monitored service Payment API is currently unavailable.

Endpoint: configured service URL

Detected at: actual incident detection time

Reason: HTTP 503 Service Unavailable

Incident ID: actual incident identifier

View the incident in your PulseOps dashboard.

Implement separate notification jobs.

Do not block monitoring workers while sending email.

Store a unique notification event for each incident transition to prevent unnecessary duplicate alerts.

Use bounded retries and exponential backoff for temporary SMTP failures.

Record notification statuses:

- PENDING
- SENT
- FAILED
- SKIPPED

Be explicit that SMTP does not guarantee exactly-once delivery. A crash after an email provider accepts a message can occasionally lead to a duplicate delivery.

Use Mailpit for local development so notification behavior can be tested without real email credentials.

Do not claim an email was sent successfully when SMTP delivery has not been attempted or verified.

## 18. Real-time updates using Socket.IO

Implement real-time updates for authenticated users.

The dashboard should update when:

- A monitoring check completes.
- A monitor changes status.
- An incident is created.
- An incident is acknowledged.
- An incident is resolved.
- A notification delivery result is recorded.

Suggested event names:

    monitor:checked
    monitor:status-changed
    incident:created
    incident:updated
    incident:resolved
    notification:updated

Authenticate Socket.IO connections.

Assign authenticated users to private rooms based on their server-verified identity.

Never allow clients to subscribe to arbitrary user rooms.

Because monitoring workers run separately from the API server, implement Redis-backed event distribution or another appropriate shared event mechanism.

Emit real-time updates only after database changes have committed.

Do not treat Socket.IO messages as the source of truth.

When the frontend reconnects, it must fetch fresh data from the REST API.

Avoid repeatedly sending large historical datasets through socket events.

## 19. Analytics and uptime calculations

Calculate analytics from actual stored check results.

Support date ranges:

- Last hour.
- Last 24 hours.
- Last 7 days.
- Last 30 days.

Metrics:

- Uptime percentage.
- Average response time.
- Minimum response time.
- Maximum response time.
- P95 response time.
- Number of successful checks.
- Number of failed checks.
- Monitoring coverage.
- Total incidents.
- Mean time to detect, when measurable.
- Mean time to resolve.

For the first version, calculate check-based observed availability as:

    Successful endpoint checks / Total valid endpoint checks × 100

A DEGRADED observation may still count as available when the endpoint responds successfully.

Exclude internal worker errors, blocked targets, skipped jobs and missing observations from the denominator.

Clearly label this metric as check-based uptime rather than exact continuous-time availability.

Also display monitoring coverage so missed checks do not create a misleading 100% uptime result.

If there is no valid monitoring data, display N/A rather than 100%.

Calculate incident duration from actual recorded timestamps.

Use SQL aggregation for analytics rather than loading thousands of check records into JavaScript.

Use appropriate time buckets for charts.

Prevent unbounded analytics queries by enforcing maximum supported date ranges.

## 20. Public status pages

Allow authenticated users to create a public status page.

Each public status page should contain:

- Organization or project name.
- Description.
- Overall system status.
- Selected monitored services.
- Per-service uptime history.
- Active incidents.
- Historical incident summaries.
- Last updated timestamp.

Example route:

    /status/my-application

Supported overall statuses:

- All Systems Operational
- Partial Service Degradation
- Service Disruption
- Monitoring Paused
- Status Unknown

Only expose monitors explicitly selected by the status page owner.

Use user-friendly component names rather than publishing raw monitoring URLs.

Do not expose private endpoint URLs, internal failure details, private notes, account email addresses, request headers or other sensitive information.

Allow status page owners to:

- Set a unique slug.
- Customize the public page title.
- Select displayed monitors.
- Publish or unpublish the page.

The public status page must work without authentication when published.

## 21. Developer Playground

Create a developer playground that allows users and recruiters to demonstrate PulseOps without waiting for an actual website outage.

Include controlled demonstration scenarios:

- Healthy endpoint.
- Slow endpoint.
- HTTP 500 failure.
- HTTP 503 failure.
- Request timeout.
- Temporary service outage.
- Service recovery.

Implement dedicated controlled development fixtures that return deterministic results.

The demo monitoring mechanism should use the real check worker, database persistence, incident engine, notification queue and dashboard update flow wherever practical.

Keep these fixtures disabled or appropriately isolated in production.

Do not weaken SSRF protection or permit access to arbitrary localhost addresses just to support the playground.

Use a dedicated allowlisted fixture service in an isolated development environment or an explicitly controlled synthetic check adapter.

Allow a demo user to simulate service recovery and watch an incident resolve.

Clearly label simulated checks, monitors and incidents.

Do not mix synthetic monitoring results with real endpoint reliability analytics.

## 22. PostgreSQL database design

Create proper SQL migrations.

Use UUID primary keys, foreign keys, UTC timestamps, constraints and indexes.

### users

- id
- name
- email
- password_hash
- created_at
- updated_at

### monitors

- id
- user_id
- name
- description
- target_url
- http_method
- interval_seconds
- timeout_ms
- expected_status_min
- expected_status_max
- latency_threshold_ms
- failure_threshold
- recovery_threshold
- consecutive_failures
- consecutive_successes
- status
- configuration_version
- last_checked_at
- last_applied_scheduled_at
- next_check_at
- is_active
- archived_at
- created_at
- updated_at

### scheduled_checks

- id
- monitor_id
- scheduled_at
- configuration_version
- dispatch_status
- processing_status
- created_at
- completed_at

Add a unique constraint on monitor_id and scheduled_at.

### check_results

- id
- scheduled_check_id
- monitor_id
- scheduled_at
- started_at
- completed_at
- response_time_ms
- http_status
- outcome
- failure_reason
- created_at

Add a unique constraint on scheduled_check_id to prevent duplicate result records.

### incidents

- id
- monitor_id
- title
- status
- failure_reason
- first_failure_at
- detected_at
- acknowledged_at
- resolved_at
- resolution_reason
- created_at
- updated_at

Use a partial unique index to enforce at most one active incident per monitor.

### incident_events

- id
- incident_id
- event_type
- message
- created_by
- created_at

### notification_preferences

- id
- user_id
- outage_alerts_enabled
- recovery_alerts_enabled
- created_at
- updated_at

### notifications

- id
- user_id
- incident_id
- event_key
- notification_type
- channel
- recipient
- status
- attempts
- sent_at
- failure_reason
- created_at

Add a unique event key to prevent duplicate notification events.

### status_pages

- id
- user_id
- name
- description
- slug
- is_published
- created_at
- updated_at

### status_page_monitors

- id
- status_page_id
- monitor_id
- public_name
- display_order

### job_outbox

- id
- event_type
- entity_id
- payload
- dispatch_status
- created_at
- dispatched_at

Use unique event identifiers where required.

Add indexes for:

- Monitor ownership.
- Active monitors and next scheduled check times.
- Monitoring check timestamps.
- Check results by monitor ID.
- Incident status.
- Incident history.
- Notification status.
- Status page slug.
- Pending outbox records.

Validate all relationships, including ensuring that a status page owner can only publish monitors belonging to that same account.

Introduce a configurable data-retention policy, such as retaining detailed monitoring results for 30 days.

Use bounded cleanup jobs and preserve any required summary data before deleting detailed records.

Provide an ER diagram in the documentation.

## 23. REST API endpoints

Use /api/v1 as the API base path.

### Authentication

    POST /api/v1/auth/register
    POST /api/v1/auth/login
    POST /api/v1/auth/logout
    GET  /api/v1/auth/me
    PATCH /api/v1/auth/profile
    PATCH /api/v1/auth/password

### Monitors

    POST   /api/v1/monitors
    GET    /api/v1/monitors
    GET    /api/v1/monitors/:id
    PATCH  /api/v1/monitors/:id
    DELETE /api/v1/monitors/:id

    POST /api/v1/monitors/:id/pause
    POST /api/v1/monitors/:id/resume
    POST /api/v1/monitors/:id/check

    GET /api/v1/monitors/:id/checks
    GET /api/v1/monitors/:id/analytics
    GET /api/v1/monitors/:id/incidents

Manual monitoring checks should return HTTP 202 Accepted with an appropriate job or scheduled-check identifier.

Do not keep the HTTP request open while waiting for background monitoring work to complete.

### Incidents

    GET  /api/v1/incidents
    GET  /api/v1/incidents/:id
    POST /api/v1/incidents/:id/acknowledge
    POST /api/v1/incidents/:id/notes

### Dashboard and analytics

    GET /api/v1/dashboard/summary
    GET /api/v1/dashboard/activity
    GET /api/v1/analytics/overview

### Notifications

    GET   /api/v1/notifications
    GET   /api/v1/notifications/preferences
    PATCH /api/v1/notifications/preferences
    POST  /api/v1/notifications/test

### Status pages

    POST   /api/v1/status-pages
    GET    /api/v1/status-pages
    GET    /api/v1/status-pages/:id
    PATCH  /api/v1/status-pages/:id
    DELETE /api/v1/status-pages/:id

    GET /api/v1/public/status/:slug

### System health

    GET /api/v1/health
    GET /api/v1/ready

The health endpoint should report application liveness.

The readiness endpoint should check required dependencies without exposing sensitive infrastructure details.

### Standard success response

    {
      "success": true,
      "data": {},
      "message": "Monitor created successfully"
    }

### Standard error response

    {
      "success": false,
      "error": {
        "code": "INVALID_MONITOR_URL",
        "message": "Please enter a valid monitoring endpoint"
      }
    }

Use consistent HTTP status codes.

Implement appropriate pagination, validation, filtering and sorting.

Do not expose database errors or stack traces in production API responses.

## 24. Backend architecture and separation of concerns

Routes:

- Define endpoints.
- Apply authentication.
- Apply validation.
- Call controllers.

Controllers:

- Receive requests.
- Extract validated inputs.
- Call services.
- Return standardized responses.

Services:

- Implement monitoring business logic.
- Handle incident transitions.
- Coordinate scheduling.
- Calculate analytics.
- Manage notification events.
- Enforce authorization and ownership.

Repositories:

- Execute parameterized PostgreSQL queries.
- Read and update database records.
- Accept a shared database transaction client when necessary.

Workers:

- Process BullMQ jobs.
- Invoke service functions.
- Handle job lifecycle events.
- Record operational failures.

Middleware:

- Authentication.
- Validation.
- Centralized error handling.
- Rate limiting.
- Request logging.
- Request IDs.
- Not-found handling.

Implement a simple ApiError utility and asyncHandler wrapper if useful.

Keep app.js separate from server.js to make API integration testing easier.

## 25. Security requirements

Security is especially important because the application makes server-side requests to user-configured URLs.

Implement protections against server-side request forgery, commonly known as SSRF.

### URL validation

- Permit only HTTP and HTTPS.
- Reject URLs containing embedded usernames or passwords.
- Reject malformed URLs.
- Restrict destination ports to approved HTTP and HTTPS ports.
- Reject localhost.
- Reject private network addresses.
- Reject loopback addresses.
- Reject link-local addresses.
- Reject cloud metadata endpoints.
- Reject reserved and non-public IPv4 and IPv6 destinations.

Validate DNS resolution before opening a connection.

Reject targets when any resolved address belongs to a prohibited network range.

Protect against DNS rebinding by ensuring the actual connection uses an approved resolved address rather than performing an uncontrolled second DNS lookup.

Preserve correct Host and TLS hostname verification when connecting to an approved address.

Disable automatic redirects in the first version.

Never disable TLS certificate verification.

Apply destination validation at check execution time, not only when a monitor is created.

For public deployment, add network-level egress restrictions where supported.

If robust outbound network controls cannot be configured, restrict the hosted demonstration to approved monitoring targets instead of exposing unrestricted URL monitoring.

Also implement:

- Helmet.
- Rate limiting.
- Request body size limits.
- CSRF protection.
- Restricted CORS.
- Secure authentication cookies.
- JWT verification.
- Password hashing.
- Input validation.
- Parameterized SQL queries.
- Account-level data isolation.
- Maximum monitors per user.
- Manual check rate limits.
- Worker concurrency limits.
- Request timeouts.
- Safe error messages.

Do not allow the platform to become an unrestricted HTTP proxy, port scanner or internal network discovery tool.

Users should only monitor services they own or are authorized to monitor.

Do not commit credentials, JWT secrets, Redis passwords or SMTP secrets to GitHub.

## 26. Automated testing

Use Vitest for unit and integration tests.

Use Supertest for Express API tests.

### Unit tests

Test:

- Monitoring URL validation.
- Private IP address rejection.
- IPv6 address handling.
- DNS rebinding protection.
- Response classification.
- Timeout handling.
- Status transitions.
- Failure threshold calculation.
- Recovery threshold calculation.
- Uptime calculation.
- Monitoring coverage calculation.
- Incident duration.
- Notification event deduplication.
- Job identifier generation.
- Stale result handling.

### API integration tests

Test:

- User registration.
- Successful login.
- Invalid credentials.
- Unauthorized access.
- Account-level data isolation.
- Monitor creation.
- Monitor editing.
- Monitor deletion.
- Monitor pause and resume.
- Invalid monitoring intervals.
- Invalid monitoring URLs.
- Manual check scheduling.
- Incident retrieval.
- Incident acknowledgement.
- Notification preferences.
- Status page creation.
- Public status page visibility.
- Pagination and filtering.

### Worker and queue integration tests

Test:

- Scheduled monitoring job creation.
- Duplicate scheduling prevention.
- Job processing.
- Worker retries.
- Worker restart recovery.
- Successful HTTP checks.
- Failed HTTP checks.
- Timeout observations.
- Infrastructure failure handling.
- Database rollback.
- Duplicate check result prevention.
- Incident creation after consecutive failures.
- Prevention of duplicate active incidents.
- Incident resolution after consecutive successes.
- Stale job invalidation.
- Notification event generation.
- Recovery of undispatched jobs after Redis becomes available.

Use deterministic HTTP fixtures.

Do not rely on actual third-party websites for automated tests.

Use a separate PostgreSQL test database and isolated Redis queue names or a dedicated Redis test instance.

Do not execute destructive cleanup commands against development or production infrastructure.

For concurrency tests, simulate simultaneous scheduling or processing operations and verify final database state.

Do not claim that tests pass unless they have been executed successfully.

## 27. Logging and operational reliability

Implement basic structured logs for:

- API requests.
- Scheduling activity.
- Worker job execution.
- Failed jobs.
- Monitoring outcomes.
- Incident creation and resolution.
- Notification delivery failures.
- Database and Redis connection failures.

Include useful identifiers such as:

- Request ID.
- Monitor ID.
- Scheduled check ID.
- Job ID.
- Incident ID.

Never log JWT tokens, passwords, cookies, SMTP credentials or sensitive response content.

Implement graceful shutdown:

- Stop accepting new API requests.
- Stop claiming new scheduled work.
- Close BullMQ workers.
- Close queue connections.
- Close PostgreSQL connections.
- Allow ongoing work a reasonable time to complete.

Expose safe operational health information.

Document the limitations of a single-region monitoring deployment.

Do not claim production-scale reliability or multi-region availability without implementing and testing those capabilities.

## 28. Docker and local development

Provide Docker Compose configuration for:

- PostgreSQL.
- Redis.
- Mailpit.

Prefer running the React frontend, Express API server, scheduler and workers through npm during development so I can understand each process.

Also provide Dockerfiles or full application container configuration after the main application works.

Create environment variable examples for:

    PORT
    NODE_ENV
    DATABASE_URL
    TEST_DATABASE_URL
    REDIS_URL
    TEST_REDIS_URL
    JWT_SECRET
    CLIENT_URL
    SMTP_HOST
    SMTP_PORT
    SMTP_USER
    SMTP_PASSWORD
    SMTP_FROM
    WORKER_CONCURRENCY
    MAX_MONITORS_PER_USER
    CHECK_RESULT_RETENTION_DAYS

Use placeholder values in .env.example.

Provide database migration and seeding commands.

Provide convenient npm scripts such as:

    npm run dev
    npm run dev:client
    npm run dev:server
    npm run scheduler
    npm run worker
    npm run migrate
    npm run seed
    npm run test
    npm run build
    npm run lint

Use a root-level development command to start the necessary local application processes together where practical.

Ensure that README instructions match the actual implementation.

Do not assume Docker, PostgreSQL, Redis or Node.js are already installed.

Inspect the development environment before attempting installation or configuration.

Ask for approval before making destructive or system-level changes.

## 29. Development roadmap

Build the application in manageable phases.

### Phase 1: Project initialization and frontend preview

- Inspect the current workspace.
- Check Node.js, npm, Git and Docker availability.
- Create the project structure.
- Initialize React with Vite.
- Build the landing page.
- Build the dashboard layout.
- Create navigation and reusable UI components.
- Create initial monitor and incident interfaces.
- Use clearly separated temporary mock data.
- Start the frontend development server.
- Provide the local preview URL.

### Phase 2: Backend and database

- Initialize Express.
- Configure PostgreSQL.
- Create Docker Compose infrastructure.
- Implement database migrations.
- Create the error-handling architecture.
- Implement authentication.
- Implement monitor management APIs.
- Connect the frontend authentication and monitor management pages to real APIs.

### Phase 3: Monitoring engine

- Configure Redis and BullMQ.
- Implement persistent scheduling.
- Implement monitoring workers.
- Implement secure HTTP checks.
- Record check results.
- Implement duplicate-job protection.
- Handle queue failures and worker restarts.
- Implement manual monitoring checks.

### Phase 4: Incident management

- Implement monitor state transitions.
- Implement failure and recovery thresholds.
- Implement incident creation.
- Implement incident acknowledgement.
- Implement automatic incident resolution.
- Implement incident history.
- Add transaction safety and concurrency protection.

### Phase 5: Notifications and real-time updates

- Implement the notification queue.
- Configure Nodemailer and Mailpit.
- Implement outage and recovery alerts.
- Implement Socket.IO.
- Connect worker events to authenticated dashboard sessions.
- Handle reconnection and state refresh.

### Phase 6: Analytics and frontend integration

- Implement analytics APIs.
- Implement uptime calculations.
- Implement response time statistics.
- Connect dashboard charts to real data.
- Implement monitor details.
- Implement incident details.
- Remove temporary mock data from production application flows.
- Improve loading, empty and error states.

### Phase 7: Public status pages and developer playground

- Implement public status page management.
- Implement published public status pages.
- Create isolated demonstration fixtures.
- Implement deterministic failure and recovery scenarios.
- Verify that demonstration scenarios use the actual monitoring infrastructure.

### Phase 8: Testing, security and deployment

- Complete automated tests.
- Test concurrent scheduler behavior.
- Verify duplicate-check prevention.
- Verify incident lifecycle.
- Review SSRF protections.
- Verify account-level data isolation.
- Review responsiveness.
- Run production builds.
- Remove unnecessary code.
- Complete documentation.
- Prepare deployment instructions.

Do not stop after generating the frontend.

The final application must contain a real backend, PostgreSQL database, background workers, Redis queue infrastructure and automated tests.

## 30. Documentation requirements

Create a professional README.md containing:

- Project overview.
- Problem statement.
- Features.
- Technology stack.
- System architecture.
- Database ER diagram.
- Monitoring lifecycle diagram.
- Background job processing explanation.
- Incident detection explanation.
- Notification architecture.
- Real-time communication architecture.
- SSRF protection explanation.
- Installation instructions.
- Environment variables.
- Migration commands.
- Seed commands.
- Development commands.
- API documentation.
- Testing instructions.
- Docker instructions.
- Screenshots when available.
- Deployment instructions.
- Known limitations.
- Future improvements.

Create a Postman collection with working API examples.

Create AGENTS.md containing coding standards and architectural conventions.

Create DEVELOPMENT.md containing:

- Completed phases.
- Pending phases.
- Important architectural decisions.
- Known issues.
- Test results.
- Next development tasks.

Keep DEVELOPMENT.md updated as implementation progresses.

## 31. Acceptance criteria

The project is complete only when the following workflow genuinely works:

1. A user registers an account.
2. The user logs in.
3. The user creates a valid HTTP monitor.
4. The scheduler creates a monitoring job.
5. BullMQ delivers the job to a worker.
6. The worker checks the endpoint.
7. PostgreSQL stores the check result.
8. The dashboard displays the actual result.
9. An endpoint failure is detected.
10. Consecutive failure thresholds are evaluated.
11. An incident is created exactly once for the active outage.
12. An alert notification job is created.
13. The email notification is processed through the configured SMTP service.
14. The frontend receives a real-time status update.
15. The endpoint recovers.
16. Consecutive recovery thresholds are evaluated.
17. The incident is automatically resolved.
18. A recovery notification is processed.
19. Analytics reflect the recorded checks and incident history.
20. A published public status page displays the appropriate service status.

Additionally verify:

- Duplicate jobs do not create duplicate monitoring results.
- Concurrent workers do not create duplicate active incidents.
- Paused monitors are not monitored.
- Stale jobs do not overwrite newer monitor status.
- Unauthorized users cannot access another user's records.
- Unsafe monitoring URLs are rejected.
- The application recovers gracefully from temporary dependency failures.
- The frontend works on desktop and mobile.
- Automated tests run successfully.

Do not mark any feature complete without verification.

## 32. Features to avoid in the first version

Do not unnecessarily increase project complexity by adding:

- AI-generated incident summaries.
- Payment subscriptions.
- Kubernetes.
- Multiple cloud regions.
- Distributed tracing.
- Full application performance monitoring.
- Mobile applications.
- Slack integrations.
- SMS integrations.
- Complex organization management.
- Enterprise role hierarchies.
- Custom plugin systems.

These can be documented as future improvements.

Prioritize a smaller number of correctly implemented and well-tested features.

## 33. Instructions for the AI coding agent

You are working directly inside my VS Code project workspace.

Do not simply output code snippets in chat.

Perform the following tasks directly:

- Create actual folders and files.
- Write complete code.
- Install required dependencies.
- Execute appropriate terminal commands.
- Configure local infrastructure.
- Run database migrations.
- Start frontend and backend development servers.
- Run automated tests.
- Identify and fix errors.
- Verify integrations.
- Update documentation.

Before implementation:

1. Inspect the existing workspace.
2. Identify installed development tools.
3. Read this specification completely.
4. Explain the architecture briefly.
5. Create an implementation plan.
6. Create AGENTS.md.
7. Create DEVELOPMENT.md.
8. Begin Phase 1.

During implementation:

- Follow the mandatory technology stack.
- Use natural, understandable JavaScript.
- Keep architecture simple but reliable.
- Do not unnecessarily rewrite working code.
- Do not introduce hidden dependencies.
- Do not hardcode secrets.
- Do not fabricate monitoring results.
- Do not silently skip important functionality.
- Run relevant tests after each phase.
- Record any failed tests or environment blockers.
- Explain major architectural decisions briefly.

When environment permissions prevent execution, complete all possible code changes and clearly explain the exact commands I need to run.

Do not claim that the complete project is functional unless its required components have been executed and verified.

My goal is to build an industry-relevant full-stack engineering project that I can confidently present on GitHub, include on my resume and explain in software engineering interviews.

Prioritize correctness, maintainability, security, frontend quality and meaningful backend engineering.

Begin Phase 1 now.
and dont ask for anypermission just execute the commands