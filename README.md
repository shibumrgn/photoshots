# Photoshots

A lightweight browser photo editor built with Next.js, React, Tailwind CSS, and the Canvas API.

## Features

- Loads a bundled illustrative landscape sample in the editor.
- Applies brightness, contrast, blur, and RGB channel adjustments.
- Processes image changes in a Web Worker with `OffscreenCanvas`.
- Renders the preview to a responsive canvas stage.
- Keeps the editor state small and avoids persisting non-serializable canvas data.

## Getting Started

Use Node.js 24 or newer. Install dependencies from the web app package:

```bash
cd web
npm ci
```

Run the web development server:

```bash
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

On a fresh installation, Photoshots opens `/setup`. The server prints a one-time
setup code in its terminal when the wizard opens. Enter that code first, then an **empty** MongoDB
database, Oracle Object Storage S3-compatible bucket credentials, and the first
administrator's email and password. Resend API key and sender address are optional. The
app checks those connections, creates the administrator, and saves the settings
in `web/.photoshots/config.json`. The setup code is kept in
`web/.photoshots/setup-token` until setup completes. Keep that directory private and backed up;
it contains service credentials and the session signing key. It is ignored by
Git. Existing `.env` settings do not skip first-run setup.

Only someone with access to the server terminal and its setup code can complete
the wizard. Do not publish the code or server logs. After setup, sign in with the
administrator account. To start locally, use `npm run dev -- --hostname
127.0.0.1` (or `npm run start -- --hostname 127.0.0.1` for a production build).

With Resend, invitations and verification are emailed; the sender address must
be authorized. Without Resend, an admin creates a private invitation link and
shares it directly. Registration with that link is immediately active because
email ownership cannot be verified. File and folder sharing still works between
registered users, but no email notifications are sent. To enable email later,
add both Resend values to the server's saved configuration.

The Next.js app lives in `web/`. Photo-processing code is kept inside
`web/src/core` as internal application source.

## Scripts

```bash
npm run dev
npm run build
npm run lint
npm run start
npm run test:core
```

## Notes

The editor keeps the original image canvas as the source of truth and generates preview object URLs from processed image blobs. Older render results are ignored when a newer slider update starts, which keeps rapid adjustments stable.

## License

Licensed under the [MIT License](LICENSE).
