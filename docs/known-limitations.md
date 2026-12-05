# Known limitations and production-readiness notes

API Sentinel is a local-first endpoint monitoring portfolio project. It demonstrates endpoint configuration, safe target validation, manual checks, periodic checks, history, and pause/resume controls.

## Deliberate deployment boundary

The application currently has no user authentication, authorization, multi-tenant isolation, or API key management. Treat the UI and API as a trusted local development tool. Do not expose it directly to the public internet. If deployed for multiple users, add authentication, tenant-scoped endpoint ownership, rate limits, audit logs, and service-level abuse controls before launch.

## Scheduler model

The API process runs one scheduler loop. The next due time is inferred from persisted health-check history, so ordinary restarts do not reset every endpoint's schedule. The in-process overlap guard is not a distributed lock; run only one API instance until a database-backed claim/lease mechanism is implemented for multi-instance deployment.

## Network safety scope

The monitor supports HTTP/HTTPS to hostnames resolving exclusively to public IPv4. It blocks local/private/reserved IPv4 addresses, localhost/local names, URL credentials, and IP-literal targets, and pins DNS-resolved addresses for the actual request. Redirects are not followed. IPv6 is intentionally rejected for now. These application checks are defense-in-depth, not a substitute for outbound firewall/egress restrictions.

## Monitoring semantics

Latency measures time until response headers arrive (time to first byte), not full response-body download time. The monitor intentionally does not download the response body. A successful result means the received HTTP status equals the configured expected status; it does not validate response content, JSON schemas, TLS certificate expiry, or application-level semantics.

## Remaining enhancements

- Multi-user authentication and tenant isolation
- Cross-process scheduler claims and distributed worker coordination
- Alert delivery (email, Slack, webhooks) with retry and delivery logs
- Retention policy and history export
- IPv6 public target support with equivalent address classification and pinning
- Response-body contract checks with bounded size limits
- Deployment pipeline, production secrets, TLS, backups, and operational monitoring
- Browser E2E coverage for CRUD, pause/resume, and history workflows
