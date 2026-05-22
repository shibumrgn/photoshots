# Implementation Plan: Mobile Framework Decision

**Branch**: `001-mobile-framework-decision`
**Date**: 2026-05-10
**Spec**: `specs/001-mobile-framework-decision/spec.md`

## Summary

Record Expo development builds with CNG as the Photoshots mobile default and
turn the mobile parity findings into official Spec Kit implementation tasks.
The plan documents Expo Go as unsupported, bare React Native as a fallback, and
local Expo Modules as the path for native image gaps.

## Technical Context

**Language/Version**: TypeScript, React Native, Expo SDK version to be selected
during mobile scaffold
**Primary Dependencies**: Expo development builds, Expo CNG/prebuild, local Expo
Modules, React Native Skia evaluation
**Storage**: Local device file/media storage only
**Testing**: mobile lint, typecheck, unit tests, iOS validation, Android
validation
**Target Platform**: iOS and Android under `mobile/`
**Project Type**: Independent platform folder
**Performance Goals**: Responsive editing while preview processing runs off the
interactive UI path
**Constraints**: Local-first editing, non-destructive source handling, no server
upload for normal editing, parity with `.specify/memory/product.md`
**Scale/Scope**: One mobile app matching current web editor feature semantics

## Constitution Check

- **Local-First Photo Editing**: PASS. The plan forbids server upload for normal
  editing and preserves original source data.
- **Unified Product, Platform Folders**: PASS. Mobile stays in `mobile/` and
  follows product memory.
- **Editing Pipeline Integrity**: PASS. Native modules and image buffers stay
  behind mobile processing boundaries.
- **Editor-First User Experience**: PASS. Mobile tasks keep the editor as the
  first meaningful screen.
- **Platform-Aware Verification Gates**: PASS. Mobile commands and device
  validation are required before implementation acceptance.

## Project Structure

### Documentation

```text
specs/001-mobile-framework-decision/
├── spec.md
├── research.md
├── plan.md
└── tasks.md
```

### Source Code

```text
mobile/
├── package.json
├── app/
├── src/
├── modules/
└── test/
```

`mobile/` does not exist yet. It will be created by the implementation tasks as
an independent Expo app with its own tooling.

**Structure Decision**: Use the constitution's platform-folder model. Mobile
source and tooling live under `mobile/`; this feature's docs live under
`specs/001-mobile-framework-decision/`.

## Implementation Approach

- Scaffold `mobile/` as an Expo app using development builds.
- Use CNG/prebuild for native project generation and keep generated native
  folders untracked by default.
- Use Expo SDK libraries for image picking, file access, media permissions, and
  baseline image operations.
- Port mobile-local config/defaults and format detection from the web product
  semantics.
- Evaluate React Native Skia or native image buffers for preview rendering.
- Add local Expo Modules for HEIC/HEIF, Sony ARW, background processing, and
  PNG export gaps when Expo SDK libraries are insufficient.
- Add parity tests and real-device validation before mobile release acceptance.

## Complexity Tracking

No constitution violations.

## Verification Gates

Expected initial mobile gates:

```bash
cd mobile
npm run lint
npm run typecheck
npm run test
npx expo run:ios
npx expo run:android
```

iOS and Android validation must cover local image loading, sample loading,
HEIC/HEIF, Sony ARW when implemented, unsupported RAW warnings, editing
responsiveness, compare, zoom/pan, resets, and PNG export.
