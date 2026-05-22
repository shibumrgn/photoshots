---
description: "Task list for the mobile framework decision and follow-on mobile parity work"
---

# Tasks: Mobile Framework Decision

**Input**: Design documents from `specs/001-mobile-framework-decision/`
**Prerequisites**: `plan.md`, `spec.md`, `research.md`
**Tests**: Include tests for mobile parity work because the specification
requires parity with the web feature surface.

**Organization**: Tasks are grouped by user story to enable independent
implementation and testing.

## Format: `[ID] [P?] [Story] Description`

- **[P]**: Can run in parallel because it touches different files or isolated
  concerns.
- **[Story]**: Maps to `US1` or `US2` from `spec.md`.
- Include concrete file paths where work is expected.

## Phase 1: Setup

**Purpose**: Keep the Spec Kit artifacts and platform memory aligned.

- [X] T001 [US1] Update `.specify/memory/platforms.md` to reference
  `specs/001-mobile-framework-decision/`.
- [X] T002 [US1] Record Expo development builds, CNG/prebuild, local Expo
  Modules, and React Native Skia evaluation in `.specify/memory/platforms.md`.
- [X] T003 [US1] Record that Expo Go is unsupported and bare React Native needs
  a future fallback spec in `.specify/memory/platforms.md`.

**Checkpoint**: The framework decision is discoverable from platform memory.

---

## Phase 2: Foundational

**Purpose**: Create the mobile project boundary before feature work.

- [ ] T004 [US1] Create `mobile/` as an independent Expo app with its own
  package manager files.
- [ ] T005 [US1] Add mobile lint, typecheck, test, iOS run, and Android run
  scripts in `mobile/package.json`.
- [ ] T006 [US1] Configure Expo development builds and CNG/prebuild in
  `mobile/`.
- [ ] T007 [US1] Ensure generated `mobile/ios/` and `mobile/android/` are
  ignored unless a future spec changes that policy.

**Checkpoint**: Mobile can be built as an Expo development-build app.

---

## Phase 3: User Story 1 - Choose Mobile Architecture (Priority: P1)

**Goal**: Implement the selected Expo-based architecture and prove the fallback
rule is unnecessary for the initial scaffold.

**Independent Test**: Run the mobile verification commands from
`.specify/memory/platforms.md` and confirm the app builds through Expo
development-build workflows.

- [ ] T008 [P] [US1] Add the mobile app entry point under `mobile/`.
- [ ] T009 [P] [US1] Add a local Expo Module placeholder under
  `mobile/modules/` for native image capability spikes.
- [ ] T010 [US1] Document the bare React Native fallback review process in
  `mobile/README.md`.

**Checkpoint**: The mobile foundation uses Expo development builds, not Expo Go
or bare React Native by default.

---

## Phase 4: User Story 2 - Preserve Web Feature Parity (Priority: P1)

**Goal**: Add the mobile feature work needed to match
`.specify/memory/product.md`.

**Independent Test**: Load supported and unsupported files on iOS and Android,
adjust every exposed control, compare, zoom/pan, reset, and export PNG without
server upload or source mutation.

### Tests for User Story 2

- [ ] T011 [P] [US2] Add config-default parity tests under `mobile/test/`.
- [ ] T012 [P] [US2] Add format-detection tests under `mobile/test/` for
  supported raster formats, HEIC/HEIF, Sony ARW, and known unsupported RAW
  formats.
- [ ] T013 [P] [US2] Add processing/export parity tests under `mobile/test/`.

### Implementation for User Story 2

- [ ] T014 [P] [US2] Port `PhotoProcessingConfig` fields and defaults into
  `mobile/src/core/config.ts`.
- [ ] T015 [P] [US2] Port exposed control metadata and default reset semantics
  into `mobile/src/core/controls.ts`.
- [ ] T016 [P] [US2] Port accepted raster, HEIC/HEIF, Sony ARW, and unsupported
  RAW detection into `mobile/src/core/formats.ts`.
- [ ] T017 [P] [US2] Add format-detection error messages in
  `mobile/src/core/errors.ts`.
- [ ] T018 [US2] Implement sample image loading in `mobile/src/features/editor/`.
- [ ] T019 [US2] Implement local image loading and permission handling in
  `mobile/src/features/editor/`.
- [ ] T020 [US2] Store original image data separately from config and previews
  in `mobile/src/features/editor/`.
- [ ] T021 [US2] Implement preview generation from the current config in
  `mobile/src/core/processing/`.
- [ ] T022 [US2] Implement stale-result ignoring or cancellation for rapid
  adjustment changes in `mobile/src/core/processing/`.
- [ ] T023 [P] [US2] Validate HEIC/HEIF conversion behavior on iOS in
  `mobile/modules/`.
- [ ] T024 [P] [US2] Validate HEIC/HEIF conversion behavior on Android in
  `mobile/modules/`.
- [ ] T025 [P] [US2] Spike Sony ARW decode with a native decoder or local Expo
  Module in `mobile/modules/`.
- [ ] T026 [P] [US2] Spike high-resolution processed PNG export in
  `mobile/modules/`.
- [ ] T027 [US2] Implement editor adjustment controls in
  `mobile/src/features/editor/`.
- [ ] T028 [US2] Implement compare-original interaction in
  `mobile/src/features/editor/`.
- [ ] T029 [US2] Implement zoom controls, reset zoom, and pan gestures in
  `mobile/src/features/editor/`.
- [ ] T030 [US2] Implement reset all and reset individual control behavior in
  `mobile/src/features/editor/`.
- [ ] T031 [US2] Implement loading, HEIC conversion, RAW decode, processing,
  original compare, ready, and error states in `mobile/src/features/editor/`.
- [ ] T032 [US2] Implement processed PNG export without mutating or overwriting
  the source image in `mobile/src/features/export/`.

**Checkpoint**: Mobile preserves the current web product semantics.

---

## Phase 5: Polish & Cross-Cutting Concerns

**Purpose**: Validate the decision and parity work end to end.

- [ ] T033 [US1] Run mobile lint, typecheck, and tests from `mobile/`.
- [ ] T034 [US2] Run iOS simulator or device validation.
- [ ] T035 [US2] Run Android emulator or device validation.
- [ ] T036 [US2] Confirm no implementation path uploads source images for
  normal editing or destructively edits originals.

---

## Dependencies & Execution Order

### Phase Dependencies

- **Setup (Phase 1)**: No dependencies.
- **Foundational (Phase 2)**: Depends on Setup.
- **User Story 1 (Phase 3)**: Depends on Foundational.
- **User Story 2 (Phase 4)**: Depends on Foundational and can proceed after the
  Expo scaffold exists.
- **Polish (Phase 5)**: Depends on completed target stories.

### User Story Dependencies

- **US1**: Blocks mobile architecture choice and scaffold acceptance.
- **US2**: Depends on the mobile scaffold and product memory parity.

### Parallel Opportunities

- T008 and T009 can run in parallel.
- T011-T013 can run in parallel.
- T014-T017 can run in parallel.
- T023-T026 can run in parallel.
- T027-T032 can split by editor UI, gesture UI, status UI, and export once
  T020-T022 are complete.

### Suggested Agent Batches

- **Agent A - Scaffold**: T004-T010. Owns `mobile/package.json`,
  development-build setup, `mobile/README.md`, and initial app/module skeleton.
- **Agent B - Core Parity**: T011-T017, T021-T022. Owns `mobile/src/core/` and
  related tests under `mobile/test/`.
- **Agent C - Native Spikes**: T023-T026. Owns `mobile/modules/` and documents
  capability findings needed for Expo-vs-bare fallback review.
- **Agent D - Editor UI**: T018-T020, T027-T031. Owns
  `mobile/src/features/editor/`.
- **Agent E - Export & Validation**: T032-T036. Owns
  `mobile/src/features/export/` and final platform verification notes.

## Implementation Strategy

1. Complete Setup and Foundational phases.
2. Complete US1 to establish the Expo development-build foundation.
3. Complete US2 in parity slices: detection, processing, UI, native spikes,
   export.
4. Run Polish validation before considering mobile implementation accepted.
