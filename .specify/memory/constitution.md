<!--
Sync Impact Report
Version change: 1.0.0 -> 2.0.0
Modified principles:
- I. Browser-Local Photo Editing First -> Local-First Photo Editing
- II. Single Web Package Architecture -> Unified Product, Platform Folders
- V. Verification Gates -> Platform-Aware Verification Gates
Added sections: Product Memory References
Removed sections: None
Templates requiring updates:
- ⚠ pending: .specify/templates/plan-template.md not present in repo
- ⚠ pending: .specify/templates/spec-template.md not present in repo
- ⚠ pending: .specify/templates/tasks-template.md not present in repo
Follow-up TODOs: None
-->

# Photoshots Constitution

## Core Principles

### I. Local-First Photo Editing

Photoshots MUST remain a local-first photo editor. User images MUST be loaded,
previewed, adjusted, converted, and exported on the user's device unless a future
specification explicitly introduces a server-side feature and explains the
privacy tradeoff. The editor MUST keep the original image data as the source of
truth and derive previews/exports from the current adjustment configuration.

Rationale: the product value is fast, private photo adjustment without hidden
backend dependency for a user's images.

### II. Unified Product, Platform Folders

Photoshots MUST be one product with shared editing semantics across platforms.
The current implementation lives in `web/`. A future mobile implementation is
allowed in `mobile/`, but it MUST use the same product model, feature
definitions, supported behavior, privacy expectations, and non-goals documented
in `.specify/memory/product.md`. Platform-specific implementation details MUST
be documented in `.specify/memory/platforms.md`.

Rationale: web and mobile may use different UI frameworks, but users should
experience the same product idea, editing language, and output expectations.

### III. Editing Pipeline Integrity

Photo adjustments MUST be non-destructive. UI state stores adjustment
configuration, not mutated source image state. Workers, canvas/native image
buffers, format helpers, and RAW/HEIC conversion helpers MUST live behind
platform-appropriate core interfaces so editor UI does not duplicate
pixel-processing logic. Any new format or adjustment MUST include clear failure
behavior for unsupported files, decode errors, aborted rendering, and missing
platform capabilities.

Rationale: image editors become fragile when source data, preview data, and
export data drift apart. The pipeline must stay predictable.

### IV. Editor-First User Experience

The first screen MUST be the usable editor, not a marketing page. Controls MUST
fit across supported platform viewports, avoid overlapping text or controls, and
preserve efficient workflows for loading, adjusting, previewing, and exporting
photos. UI changes MUST follow the platform's existing patterns unless a
specification justifies a new pattern.

Rationale: Photoshots is a tool. Users should land directly in a stable editing
surface with predictable controls.

### V. Platform-Aware Verification Gates

Every implementation that changes app behavior MUST run the relevant platform
checks. For current web changes, run `cd web && npm run lint` and
`cd web && npm run build`. Changes touching web processing code, image formats,
adjustment math, workers, or processing config MUST also run
`cd web && npm run test:core`. Future mobile checks MUST be added to
`.specify/memory/platforms.md` before mobile features are accepted. Known build
warnings from third-party WASM/thread runtimes may be documented, but new
warnings MUST be investigated before acceptance.

Rationale: the project depends on platform bundling, image APIs, workers/native
processing, and format packages, so verification must match the affected
platform and pipeline.

## Product Memory References

`.specify/memory/product.md` is the canonical product reference for Photoshots'
current and intended features. Specs and plans MUST consult it before changing
behavior, adding controls, removing controls, changing supported formats, or
altering export behavior.

`.specify/memory/platforms.md` is the canonical platform mapping. It defines how
web and future mobile implementations organize source code, run commands, and
map the shared product idea to platform-specific UI and processing APIs.

## Project Structure

Photoshots is a single repository with platform folders:

```text
photoshots/
├── .specify/
│   └── memory/
│       ├── constitution.md
│       ├── product.md
│       └── platforms.md
├── README.md
├── .gitignore
├── .nvmrc
├── web/
│   ├── package.json
│   ├── package-lock.json
│   ├── next.config.js
│   ├── tsconfig.json
│   ├── tsconfig.test.json
│   ├── public/
│   ├── src/
│   │   ├── app/
│   │   ├── components/
│   │   ├── constants/
│   │   ├── contexts/
│   │   ├── core/
│   │   ├── hooks/
│   │   ├── interfaces/
│   │   └── utils/
│   └── test/
└── mobile/
    └── future implementation
```

The repo root is not an npm package and MUST NOT become a workspace merely to
coordinate web and mobile. Each platform folder owns its own package/tooling.
Shared behavior is defined first in memory/spec documents; code sharing may be
introduced later only if it reduces real duplication without making a separate
published core package the default architecture.

## Development Workflow

Current web development commands MUST run from `web/`:

```bash
cd web
npm install
npm run dev
npm run lint
npm run build
npm run test:core
```

Dependencies MUST be declared in the affected platform package and locked by
that platform's lockfile. Generated output such as `web/node_modules`,
`web/.next`, and `web/.test-dist` MUST remain untracked. New dependencies SHOULD
be added only when they simplify a real workflow or provide proven domain logic
that would be risky to reimplement.

## Governance

This constitution overrides ad hoc implementation preferences. Feature specs,
plans, and tasks MUST pass the Core Principles before implementation starts and
again before a change is considered complete.

Amendments require a documented change to this file explaining the reason,
impact, and version bump. Semantic versioning applies:

- MAJOR: removes or redefines a core principle, changes the platform-folder
  architecture, or changes the local-first product direction.
- MINOR: adds a principle or materially expands governance, product memory, or
  project structure.
- PATCH: clarifies wording, fixes errors, or updates non-semantic details.

Compliance review for each completed change MUST include the relevant commands
from the Verification Gates principle and a search for stale references when
structure changes are made.

**Version**: 2.0.0 | **Ratified**: 2026-05-10 | **Last Amended**: 2026-05-10
