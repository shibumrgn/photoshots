# Photoshots

A lightweight browser photo editor built with Next.js, React, Tailwind CSS, and the Canvas API.

## Features

- Loads a sample portrait image from Picsum.
- Applies brightness, contrast, blur, and RGB channel adjustments.
- Processes image changes in a Web Worker with `OffscreenCanvas`.
- Renders the preview to a responsive canvas stage.
- Keeps the editor state small and avoids persisting non-serializable canvas data.

## Getting Started

Install dependencies:

```bash
npm install
```

Run the development server:

```bash
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

## Scripts

```bash
npm run dev
npm run build
npm run lint
npm run start
```

## Notes

The editor keeps the original image canvas as the source of truth and generates preview object URLs from processed image blobs. Older render results are ignored when a newer slider update starts, which keeps rapid adjustments stable.
