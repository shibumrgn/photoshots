# Photoshots background app

This NestJS app runs on the personal server. The Next.js app remains the UI and upload API. BullMQ uses Redis for durable jobs; MongoDB is the source of processing state. Each background process runs one RawTherapee job at a time. Multiple instances can consume the same Redis queue.

## Runtime requirements

- Node.js 24 or newer.
- Redis reachable only from background servers. Set `maxmemory-policy noeviction` and use persistence.
- Access to the same MongoDB database and Oracle Object Storage bucket as the web app.
- A writable `RAWTHERAPEE_CACHE_DIR` with at least 1 GB free, plus temporary disk for source and output images.
- Linux x64/arm64 with glibc, macOS 26 with Intel/Apple Silicon, or Windows x64/arm64. The official RawTherapee 5.13 packages are used. Other OS and CPU combinations fail at startup.

On startup, the app downloads the package matching its OS and CPU from the [official RawTherapee 5.13 release](https://www.rawtherapee.com/downloads/5.13/), verifies its pinned SHA-256, extracts or silently installs it, and caches it. Linux extracts the AppImage without FUSE. macOS installs the app to `/Applications/RawTherapee.app`, as required by its package; the service account must have permission. Windows runs the Inno Setup installer into its cache directory. An existing `RAWTHERAPEE_CLI` path overrides this bootstrap for managed deployments. Keep the cache between restarts so startup does not repeatedly download the package.

## Configuration

Set these on the background server:

```text
WEB_ORIGIN=https://photos.example.com
PORT=4000
MONGODB_URI=...
MONGODB_DATABASE=photoshots
REDIS_URL=rediss://...
REDIS_PREFIX=photoshots
BACKGROUND_SERVICE_SECRET=... # random 32+ characters, same in web
EVENT_JWT_PUBLIC_KEY=keys/event-public.pem
ORACLE_MEDIA_BUCKET_NAME=...
ORACLE_MEDIA_BUCKET_ENDPOINT=...
ORACLE_MEDIA_BUCKET_REGION=...
ORACLE_MEDIA_BUCKET_ACCESS_KEY_ID=...
ORACLE_MEDIA_BUCKET_TOKEN=...
RAWTHERAPEE_CACHE_DIR=/var/lib/photoshots/rawtherapee
```

Set these in Vercel for `web/`:

```text
BACKGROUND_API_URL=https://background.example.com
NEXT_PUBLIC_BACKGROUND_EVENTS_URL=https://background.example.com/events
BACKGROUND_SERVICE_SECRET=... # same value as background
EVENT_JWT_PRIVATE_KEY=... # PEM text or file path
```

Generate a dedicated RSA key pair for SSE with `openssl genpkey -algorithm RSA -pkeyopt rsa_keygen_bits:3072 -out event-private.pem` and `openssl pkey -in event-private.pem -pubout -out event-public.pem`. Keep the private key only in Vercel. The background server verifies the public key. These keys are separate from the Photoshots session secret.

The public verification key is included at `keys/event-public.pem` in the background deployment context, so Coolify can use the path above. Keep the matching private key only in the web deployment. Coolify injects environment variables directly, so the `.env not found` startup message is harmless when those variables are configured. `EVENT_JWT_PUBLIC_KEY` also accepts the complete public PEM text (or a single line with literal `\n` between lines) if you prefer to supply it through Coolify. Set `REDIS_PREFIX` to the same value on every background instance sharing the queue; `photoshots` is the default. Changing it creates a separate queue and event channel.

## Run

The `background/` directory is a complete deployment context, including its local contracts package. Set its build context or base directory to `background/`, then build and start it:

```sh
cd background
npm ci
npm run build
npm start
```

For local development, run `npm run dev`. It builds once, watches TypeScript, and restarts the server when compiled files change. Redis must be reachable at `REDIS_URL` before either command starts.

The app listens on `127.0.0.1:4000`. Put a TLS reverse proxy in front of it. Route `/events` with response buffering disabled, and expose `/health` and `/ready` to monitoring. Restrict `/internal/jobs/process-photo` to the web deployment if possible. Redis, MongoDB, and Oracle credentials never go to browsers. The browser streams `/events` with a five-minute, user-scoped token and then fetches the authoritative media state through Next.js. No browser notification permission is used.

The selected profile is `profiles/raw-default-v1.pp3`; JPEG quality is 92 and output is sRGB. Originals are preserved. Other accepted image formats remain available as originals while this worker supports camera RAW formats only.
