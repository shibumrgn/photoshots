# Photoshots

A minimal, browser-only image editor. Upload and edit images entirely in your browser — no backend required.

## Features

- **Upload image** — click the canvas area or the "Open Image" button, or drag & drop any image file
- **Adjustments** — brightness, contrast, saturation, blur, and RGB channel controls
- **Rotate** — rotate 90° clockwise or counter-clockwise
- **Undo / Redo** — full edit history; also available via keyboard shortcuts
- **Export** — download the edited image as PNG or JPEG

## Keyboard Shortcuts

| Shortcut | Action |
|---|---|
| `Ctrl+Z` / `⌘Z` | Undo |
| `Ctrl+Y` / `⌘Y` | Redo |
| `Ctrl+Shift+Z` | Redo (alternative) |

## Getting Started

```bash
npm install
npm run dev
```

Open [http://localhost:3000](http://localhost:3000) in your browser.

### Production build

```bash
npm run build
npm start
```

> **Node.js ≥ 24** is required (see `.nvmrc`).

## Project structure

```
src/
  app/              Next.js App Router pages & layout
  components/
    editor/         Core editor components (ImageEditor, Stage, ToolBox, …)
    custom/         Shared UI primitives (sliders, spinner)
    buttons/        Button components
  constants/        App state, reducers, action types
  contexts/         React context / provider
  interfaces/       TypeScript interfaces
```

## Tech stack

- [Next.js 13](https://nextjs.org/) (App Router)
- [React 18](https://react.dev/)
- [Tailwind CSS](https://tailwindcss.com/)
- Web Workers + OffscreenCanvas for non-blocking image processing
