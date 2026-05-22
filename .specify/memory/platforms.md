# Photoshots Platform Memory

## Shared Platform Intent

Photoshots is one product implemented across platform folders. Platform code may
differ, but all platforms must follow `.specify/memory/product.md` for feature
meaning, supported behavior, editing controls, privacy expectations, and
non-goals.

## Repository Layout

```text
photoshots/
├── .specify/
│   └── memory/
│       ├── constitution.md
│       ├── product.md
│       └── platforms.md
├── specs/
│   └── 001-mobile-framework-decision/
├── web/
└── mobile/
```

The repo root is not a package manager workspace. Each platform folder owns its
own dependencies, lockfile, build commands, tests, and generated outputs.

## Web Platform

Status: current implementation.

Location: `web/`

Technology:

- Next.js
- React
- TypeScript
- Tailwind CSS
- Canvas and `OffscreenCanvas`
- Web Workers
- `heic-to` for HEIC conversion
- `libraw-wasm` for Sony ARW decode

Important paths:

- `web/src/app`: Next.js app shell.
- `web/src/components`: editor UI components.
- `web/src/core`: internal photo-processing model, format helpers, workers, and
  browser-specific conversion/decode helpers.
- `web/test`: focused processing tests.

Commands:

```bash
cd web
npm install
npm run dev
npm run lint
npm run build
npm run test:core
```

Verification rules:

- Run `npm run lint` and `npm run build` for behavior changes.
- Run `npm run test:core` for changes to `web/src/core`, file formats,
  adjustment math, workers, conversion, decode, or processing config.
- Document third-party WASM/thread build warnings when they are known and
  non-blocking.

## Mobile Platform

Status: planned future implementation.

Expected location: `mobile/`

Planning spec: `specs/001-mobile-framework-decision/`

Technology direction:

- Expo development builds.
- Expo Continuous Native Generation (CNG) / prebuild.
- Local Expo Modules for native image capability gaps.
- React Native Skia or native image buffers for preview/rendering evaluation.

Expo Go is not the supported runtime for Photoshots mobile because product
parity may require custom native libraries and local native modules. Bare React
Native is a fallback only if a future spec documents a required image-processing
capability that cannot be implemented or maintained cleanly with Expo
development builds, CNG, config plugins, and local Expo Modules.

The mobile app must:

- Use `.specify/memory/product.md` as the product feature reference.
- Follow `specs/001-mobile-framework-decision/` for the framework
  decision and mobile implementation tasks.
- Preserve local-first editing and non-destructive processing.
- Match shared editing controls and control semantics.
- Own its own package/tooling inside `mobile/`.
- Document its commands and verification gates here before implementation work
  is accepted.

The mobile app may:

- Use native image buffers instead of browser Canvas.
- Use native background work/threading instead of Web Workers.
- Use mobile-specific UI components and gestures when they preserve the same
  product meaning.

Expected initial commands:

```bash
cd mobile
npm run lint
npm run typecheck
npm run test
npx expo run:ios
npx expo run:android
```

Verification rules:

- Run mobile lint, typecheck, and tests for behavior changes.
- Run iOS and Android device or simulator validation before mobile release
  acceptance.
- Validate HEIC/HEIF, Sony ARW when implemented, unsupported RAW warnings,
  editing responsiveness, compare, zoom/pan, resets, and PNG export on real
  devices or representative simulators/emulators.

The mobile app must not:

- Introduce server upload for normal editing without amending the constitution.
- Change the meaning of shared controls without updating product memory.
- Depend on `web/` as a runtime package boundary.
