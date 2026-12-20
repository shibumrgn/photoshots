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

Photoshots reads server-side environment variables only. For local use, copy
`web/.env.example` to `web/.env.local`, fill in MongoDB, Oracle Object Storage,
and a random `AUTH_JWT_SECRET`, then start the app. For Vercel, add the same
values to the project environment and redeploy. Never use `NEXT_PUBLIC_` for
secrets. A missing setting shows a configuration page listing its name, not its
value. Existing `web/.photoshots/config.json` files are ignored.

Set `ADMIN_USER` and `ADMIN_PASSWORD` to create the first administrator. On
the first login with that email, Photoshots inserts the admin only when the
email does not already belong to an account. It never promotes an existing
account or overwrites its password. After creation, you can remove the bootstrap
credentials and redeploy; the account remains in MongoDB.

With Resend, invitations and verification are emailed; the sender address must
be authorized. Without Resend, an admin creates a private invitation link and
shares it directly. Registration with that link is immediately active because
email ownership cannot be verified. File and folder sharing still works between
registered users, but no email notifications are sent. To enable email later,
add both Resend environment variables and restart or redeploy.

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
