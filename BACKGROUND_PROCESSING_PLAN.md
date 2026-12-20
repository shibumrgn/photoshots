# Photoshots background processing plan

## Decision and scope

Photoshots will have two independently deployed applications in this repository:

| Application | Location | Responsibility |
| --- | --- | --- |
| `web/` | Vercel | Default UI mode: Next.js, existing login and media APIs, direct browser uploads to Oracle Object Storage, job submission, and authenticated result retrieval. |
| `background/` | Personal server | Background mode: NestJS HTTPS API, BullMQ worker, RawTherapee CLI, and server-sent events (SSE). |

The first processing workflow starts automatically after a photo upload is completed and verified. It creates a JPEG derivative from a supported input, preserving the original. Each background server processes at most one RawTherapee job at a time. Additional background servers may consume from the same queue later.

This plan does not move the existing login, album, sharing, or media APIs out of Next.js. The browser connects to the background server only for job notifications. It never connects to Redis, MongoDB, or Oracle Object Storage with server credentials.

## Current integration points

- `web/src/app/api/media/[id]/complete/route.ts` completes the multipart upload, verifies its size, and changes the existing media `status` from `pending` to `ready`.
- `web/src/server/mongodb.ts` defines `MediaDocument`; its `status` also governs which originals can be shared. Processing must have a separate status.
- `web/src/server/storage.ts` owns Oracle S3-compatible operations and signed download URLs. The background app needs its own storage client using the same bucket, with limited credentials.
- `web/src/app/api/media/route.ts` returns the authenticated user's library. `web/src/components/media/MediaWorkspace.tsx` loads this list on mount and after actions; it has no live job updates yet.
- Photo upload eligibility currently uses `web/src/core/formats/photoUpload.ts`. That check uses the filename and declared MIME type; the processing pipeline must verify actual bytes before invoking a decoder.

## Repository and deployment layout

1. Add `background/` as a NestJS app with its own build and start commands. At startup it downloads and verifies the pinned RawTherapee package for its OS and CPU, then caches the CLI. Reviewed `.pp3` profiles are bundled. The Next.js deployment excludes these binaries.
2. Add a small shared contracts package for job payloads, processing states, and event types. Keep it free of Next.js, NestJS, and storage dependencies. Both applications build against the same version.
3. Keep `web/` as the default application. `background/` starts explicitly on the personal server. Startup must fail clearly if required configuration or the RawTherapee download and install is unavailable.
4. Put the NestJS HTTPS endpoint behind a reverse proxy at a dedicated domain. Disable buffering for the SSE route; configure TLS, request limits, health checks, and automatic process restart.
5. Keep Redis on a private interface or private network. The Vercel app submits a job request to NestJS over HTTPS with a service credential; it does not need a public Redis connection. If more worker servers are added, connect them to Redis over a private network.

## Data contracts

Keep the current media `status: pending | ready` for the **original upload**. Add a separate processing record to `MediaDocument` or a dedicated collection:

```ts
type ProcessingState = "queued" | "processing" | "ready" | "failed" | "unsupported";

type PhotoProcessing = {
  generation: number;
  state: ProcessingState;
  profileId: string;                 // e.g. "raw-default-v1"
  outputFormat: "jpeg";
  outputObjectKey?: string;
  failureCode?: string;              // safe for UI; no raw CLI output
  queuedAt: Date;
  startedAt?: Date;
  finishedAt?: Date;
  updatedAt: Date;
};

type ProcessPhotoJobV1 = {
  schemaVersion: 1;
  mediaId: string;
  generation: number;
  profileId: string;
};

type PhotoProcessingEventV1 = {
  type: "photo-processing-changed";
  mediaId: string;
  generation: number;
};
```

The job contains identifiers, not image bytes, user sessions, credentials, file paths, shell commands, or arbitrary `.pp3` content. Use a deterministic BullMQ job ID based on `mediaId` and `generation` so retries of submission do not create duplicate jobs. A new processing request increments `generation`; a stale job cannot overwrite a newer result.

Extend the authenticated media response to include processing state. Keep the existing original download behavior; add a separate authorized endpoint or explicit variant for the processed image. Only the Next.js API returns signed object URLs after checking access.

## Upload and enqueue sequence

1. The browser uploads directly to Oracle Object Storage as it does now.
2. The Next.js completion route verifies multipart completion and object size. Add byte-level file-format validation so a video or audio file renamed with a photo extension cannot become an accepted original. Reject invalid content and release its storage reservation.
3. Mark the original `ready` and create `processing.state = queued` for a supported RawTherapee input. Keep other accepted photo formats available as originals with `processing.state = unsupported` until a compatible processing path exists.
4. Next.js calls `POST /internal/jobs/process-photo` on NestJS with the media ID and generation. Authenticate this server-to-server request with a dedicated short-lived signed credential. NestJS reads MongoDB to verify the media, generation, and eligible state before enqueueing.
5. A NestJS reconciliation task finds queued processing records with no active BullMQ job and submits them. This closes the gap if MongoDB succeeds but the HTTPS submission or Redis is temporarily unavailable. The UI shows `queued` during recovery.

Do not treat a successful queue insertion as proof of processing. MongoDB holds the user-visible state, and the original photo remains accessible throughout processing.

## Worker and RawTherapee sequence

1. A NestJS BullMQ processor claims a job with local concurrency `1`. It verifies the current MongoDB generation and atomically moves `queued` to `processing`. A duplicate or stale job exits safely.
2. Download the original from Oracle into a unique, permission-restricted temporary directory. Verify the actual format and ensure it is supported by the installed RawTherapee build. Set input-size, execution-time, temporary-disk, and output-size limits.
3. Resolve `profileId` through a server-side allowlist to a bundled, versioned `.pp3` profile. Invoke `rawtherapee-cli` with an argument array, without a shell. For the first web derivative, use reviewed output color settings and JPEG quality 92. RawTherapee's `-c` input option must be last.
4. Check the process exit code and validate the generated JPEG and its dimensions. Upload it to a deterministic derivative key based on media ID and generation. Never overwrite the original.
5. Atomically update MongoDB to `ready` with the derivative key only if the generation still matches. After that write succeeds, publish a minimal completion signal through Redis. On a terminal failure, record a safe failure code and publish a state-change signal.
6. Clean the temporary directory in all outcomes. Retry transient storage and process failures with bounded attempts and backoff. Do not retry an unsupported or malformed input indefinitely. Shut down gracefully so an interrupted job can be retried.

Start with a tested RAW-to-JPEG profile and a camera sample set. RawTherapee also handles JPEG, TIFF, and PNG, but enable each input group only after checking output quality. Photoshots currently accepts other photo formats such as HEIC, WebP, and AVIF; those originals remain available and are not sent to RawTherapee until explicitly supported. Pin the RawTherapee build because camera support can change with its version.

## Secure browser notification

1. The Next.js app issues a short-lived **SSE-only** token after authenticating the existing session. Use a separate signing key from `AUTH_JWT_SECRET`. Include subject user ID, issuer, audience, issued time, and expiration.
2. The browser connects directly to the NestJS SSE endpoint over HTTPS using streamed `fetch` with the token in an Authorization header. Native `EventSource` cannot set that header; do not put the credential in a URL query string. Allow only the deployed Photoshots web origin in CORS.
3. NestJS verifies the token and associates the connection with its user ID. Limit connections per user and total connections, reject expired tokens, and remove listeners on disconnect. The worker publishes the owner ID and media ID through private Redis pub/sub; NestJS forwards only to that owner's authenticated connections. Each NestJS instance subscribes so multiple background servers can serve clients independently.
4. The event contains only media ID and generation. The browser then calls the authenticated Next.js API to obtain authoritative status and, when ready, a signed derivative URL.
5. Open the stream only while the user has unfinished jobs; close it afterward. On initial page load, tab focus, reconnect, or a token refresh, fetch current status once. Redis pub/sub and SSE are signals, not durable state; a missed event must never leave the UI permanently stale.

No browser notification permission is required. The background service does not receive or verify the normal Photoshots session cookie and cannot mint user sessions.

## User experience

- Show original upload progress separately from background processing. After upload, display `Queued`, `Processing`, `Ready`, `Failed`, or `Unsupported` in clear text.
- Keep the original downloadable and shareable when processing fails. Show the processed preview only after the authorized API reports `ready`.
- Give failed work an explicit retry action that creates a new generation. Avoid claiming a result was saved before the worker's MongoDB update succeeds.
- Render existing media records without a processing field as original-only, so the schema change does not require an immediate migration of every record.

## Operational checks

- Redis: persistence, `noeviction`, authentication, TLS or private networking, and alerts for connection failure and queue depth.
- Background app: health and readiness endpoints, bounded CLI resource use, logs for job ID and generation, failure and stall alerts, graceful shutdown, and startup version checks.
- SSE: TLS, strict CORS, token verification, per-user connection limits, heartbeat and reconnect handling, and reverse-proxy buffering disabled only for the event route.
- Credentials: separate service-to-service and SSE signing keys; least-privilege Oracle credentials; no Redis, MongoDB, RawTherapee, or service credentials in browser bundles or events.
- Capacity: test 100 simultaneous SSE connections and one RawTherapee job on the personal server. Measure memory, file descriptors, reconnect behavior, job time, and queue wait. Worker throughput is roughly `worker count × 3600 / average job seconds` per hour.

## Implementation order and acceptance criteria

1. **Contracts and data model:** add processing fields and authenticated response types. Existing original upload, download, sharing, and library behavior still work.
2. **NestJS skeleton:** build, container, environment validation, private Redis connection, health endpoints, and one-job worker configuration. No worker starts in the Vercel deployment.
3. **Single processing path:** package a pinned RawTherapee CLI and reviewed `.pp3`; process one supported RAW sample end to end into a distinct JPEG object.
4. **Submission and recovery:** wire verified upload completion to the authenticated NestJS submission endpoint and reconciliation task. Repeated submissions produce one logical job; a Redis outage leaves a recoverable queued record.
5. **Status and result API:** expose processing state and authorized derivative URL while preserving original access. A failed job never hides or destroys the original.
6. **SSE and UI:** add short-lived token issuance, authenticated NestJS event stream, user-scoped fan-out, browser status refresh, and reconnect recovery. No notification permission or Vercel-held live connection is required.
7. **Hardening and rollout:** test malformed and renamed inputs, unsupported cameras, CLI timeout, worker crash, duplicate delivery, missed event, cross-user subscription attempts, and 100 concurrent SSE clients. Roll out first to one worker server, then add servers as queue wait requires.

## References

- [NestJS BullMQ integration](https://docs.nestjs.com/techniques/queues)
- [NestJS server-sent events](https://docs.nestjs.com/http/server-sent-events)
- [BullMQ production guidance](https://docs.bullmq.io/guide/going-to-production)
- [RawTherapee CLI options](https://rawpedia.pixls.us/command-line_options/)
- [RawTherapee supported formats](https://rawpedia.pixls.us/features/)
