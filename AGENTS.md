# PulseOps development conventions

Read PROJECT_SPEC.md and DEVELOPMENT.md before changing a phase. Update DEVELOPMENT.md with verified outcomes and known gaps.

- Use JavaScript ES modules, named React components, and vanilla CSS. Keep the account application, the read-only demo data, and synthetic playground records distinct.
- Keep the Express app importable without opening a listening socket. Validate inputs at the HTTP boundary, keep business rules in services, and use parameterized SQL in repositories. Derive account ownership from the verified session.
- Keep PostgreSQL authoritative. Persist schedules, observations, incidents, and alert events transactionally where needed. Dispatch durable outbox records, handle repeated deliveries, and publish account events after commit.
- Keep the API, scheduler, and worker processes independent. Apply target validation at check time, including address validation and a pinned lookup for the outgoing connection.
- Use a dedicated test database and isolated Redis namespaces. Use controlled HTTP and SMTP fixtures, and record verification accurately. Keep secrets, generated binaries, and local state out of Git.
