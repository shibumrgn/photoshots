# Photoshots background app

This NestJS app runs on the personal server. The Next.js app remains the UI and upload API. BullMQ uses Redis for durable jobs; MongoDB is the source of processing state. Each background process runs one RawTherapee job at a time. Multiple instances can consume the same Redis queue.

## Runtime requirements

- Node.js 24 or newer.
- Redis reachable only from background servers. Set `maxmemory-policy noeviction` and use persistence.
- Access to the same MongoDB database and Oracle Object Storage bucket as the web app.
- A writable `RAWTHERAPEE_CACHE_DIR` with at least 1 GB free, plus temporary disk for source and output images.
- Linux x64/arm64 with glibc, macOS 26 with Intel/Apple Silicon, or Windows x64/arm64. The official RawTherapee 5.13 packages are used. Other OS and CPU combinations fail at startup.

For Coolify's Railpack build, keep `background/` as the build context. Its `railpack.json` installs Debian's `libexpat1` in the runtime image, which the Linux RawTherapee CLI needs. Other Linux deployment methods must provide that library too. Startup runs the CLI without input so missing runtime libraries fail deployment immediately instead of failing photo jobs later.

On startup, the app downloads the package matching its OS and CPU from the [official RawTherapee 5.13 release](https://www.rawtherapee.com/downloads/5.13/), verifies its pinned SHA-256, extracts or silently installs it, and caches it. Linux extracts the AppImage without FUSE. macOS installs the app to `/Applications/RawTherapee.app`, as required by its package; the service account must have permission. Windows runs the Inno Setup installer into its cache directory. An existing `RAWTHERAPEE_CLI` path overrides this bootstrap for managed deployments. Keep the cache between restarts so startup does not repeatedly download the package.

## Configuration

Set these on the background server:

```text
WEB_ORIGIN=https://photos.example.com
PORT=4000
BACKGROUND_BIND_HOST=0.0.0.0
MONGODB_URI=...
MONGODB_DATABASE=photoshots
REDIS_URL=rediss://...
REDIS_PREFIX=photoshots
BACKGROUND_SERVICE_SECRET=... # random 32+ characters, same in web
EVENT_JWT_PUBLIC_KEY=... # your public PEM text or a mounted file path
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
EVENT_JWT_PRIVATE_KEY=... # your private PEM text, stored as a Vercel Secret
```

Generate a unique RSA key pair for each deployment. Store local key files outside the repository:

```sh
mkdir -p "$HOME/.config/photoshots/keys"
openssl genpkey -algorithm RSA -pkeyopt rsa_keygen_bits:3072 -out "$HOME/.config/photoshots/keys/event-private.pem"
openssl pkey -in "$HOME/.config/photoshots/keys/event-private.pem" -pubout -out "$HOME/.config/photoshots/keys/event-public.pem"
chmod 600 "$HOME/.config/photoshots/keys/event-private.pem"
```

For local development, set `EVENT_JWT_PRIVATE_KEY` in `web/.env` and `EVENT_JWT_PUBLIC_KEY` in `background/.env` to the respective absolute file paths. In production, store the complete private PEM as a Vercel Secret and give Coolify the matching public PEM through `EVENT_JWT_PUBLIC_KEY`. Coolify also accepts a mounted public-key file path. Both apps accept PEM text with literal `\n` between lines. No deployment key is included in this repository. The background server only verifies event tokens; it never needs the private key. These keys are separate from the Photoshots session secret.

The Vercel private key must be PKCS#8 (`BEGIN PRIVATE KEY`), and the Coolify public key must be SPKI (`BEGIN PUBLIC KEY`). Both apps accept line breaks, literal `\n`, or spaces between PEM lines. Rotate both values together if a private key has appeared in logs.

Coolify injects environment variables directly, so the `.env not found` startup message is harmless when those variables are configured. Set `REDIS_PREFIX` to the same value on every background instance sharing the queue; `photoshots` is the default. Changing it creates a separate queue and event channel.

## Run

The `background/` directory is a complete deployment context, including its local contracts package. Set its build context or base directory to `background/`, then build and start it:

```sh
cd background
npm ci
npm run build
npm start
```

For local development, run `npm run dev`. It builds once, watches TypeScript, and restarts the server when compiled files change. Redis must be reachable at `REDIS_URL` before either command starts.

The app listens on `0.0.0.0:4000` by default so Coolify's proxy can reach it inside the container. Set `BACKGROUND_BIND_HOST=127.0.0.1` for local-only access. Put a TLS reverse proxy in front of the container and avoid publishing its port directly. Route `/events` with response buffering disabled, and expose `/health` and `/ready` to monitoring. Restrict `/internal/jobs/process-photo` to the web deployment if possible. Redis, MongoDB, and Oracle credentials never go to browsers. The browser streams `/events` with a five-minute, user-scoped token and then fetches the authoritative media state through Next.js. No browser notification permission is used.

Camera RAW files use `profiles/raw-default-v1.pp3`; JPEG, PNG, and TIFF files use `profiles/standard-default-v1.pp3`. JPEG quality is 92 and output is sRGB. Originals are preserved. The web app shows the worker-rendered JPEG when processing completes.
