# Feature Specification: Mobile Framework Decision

**Feature Branch**: `001-mobile-framework-decision`
**Created**: 2026-05-10
**Status**: Draft
**Input**: Decide whether Photoshots mobile should use Expo or bare React
Native while preserving all current web features.

## User Scenarios & Testing

### User Story 1 - Choose Mobile Architecture (Priority: P1)

As the product team, we need one documented mobile framework decision so future
mobile work starts from the same architecture and parity expectations.

**Why this priority**: Mobile implementation cannot begin safely until the
Expo-versus-bare decision and fallback rule are settled.

**Independent Test**: Read this spec, `plan.md`, `research.md`, and `tasks.md`
and confirm they identify the selected framework, rejected default, fallback
criteria, and required feature parity.

**Acceptance Scenarios**:

1. **Given** a mobile implementation task begins, **When** an engineer checks
   the spec, **Then** Expo development builds with CNG are the documented
   default.
2. **Given** an engineer wants to use Expo Go, **When** they check the spec,
   **Then** Expo Go is explicitly not the supported Photoshots mobile runtime.
3. **Given** an engineer wants bare React Native, **When** they check the spec,
   **Then** they must document a specific Expo-blocked native image capability
   before switching.

### User Story 2 - Preserve Web Feature Parity (Priority: P1)

As a Photoshots user, I need mobile editing features to mean the same thing as
web features even when mobile uses native APIs instead of browser APIs.

**Why this priority**: Framework selection is only useful if it protects the
current web feature surface and local-first product constraints.

**Independent Test**: Compare this spec against `.specify/memory/product.md`
and verify all current web product capabilities are represented.

**Acceptance Scenarios**:

1. **Given** a user opens mobile Photoshots, **When** they load a sample or
   device image, **Then** the flow remains local-first and non-destructive.
2. **Given** a user edits an image, **When** they adjust controls, compare,
   zoom, pan, reset, or export, **Then** behavior matches the product semantics
   from web.
3. **Given** a user selects HEIC/HEIF, Sony ARW, or unsupported RAW, **When**
   mobile processes the file, **Then** it follows the same support and warning
   expectations as web.

## Edge Cases

- Expo SDK APIs handle a feature on one mobile platform but not the other.
- HEIC/HEIF conversion works for standard photos but fails for edge-case device
  assets.
- Sony ARW decode requires native code that is too costly to maintain inside an
  Expo Module.
- Mobile processing is correct but blocks slider interaction on large files.

## Requirements

### Functional Requirements

- **FR-001**: Mobile MUST use Expo development builds with Continuous Native
  Generation (CNG) as the default architecture.
- **FR-002**: Mobile MUST NOT target Expo Go as the supported runtime.
- **FR-003**: Bare React Native MUST be treated as a fallback only after a
  future spec documents why Expo development builds, CNG, config plugins, and
  local Expo Modules are insufficient.
- **FR-004**: Mobile MUST live in `mobile/` and own its own package tooling,
  commands, lockfile, tests, and generated outputs.
- **FR-005**: Mobile MUST preserve local-first, non-destructive editing and MUST
  NOT upload source images to a server for normal editing.
- **FR-006**: Mobile MUST preserve parity with `.specify/memory/product.md` for
  sample image loading, local image loading, format detection, HEIC/HEIF, Sony
  ARW, unsupported RAW warnings, processing states, stale-result handling,
  compare, zoom, pan, resets, and PNG export.
- **FR-007**: Mobile MUST preserve exposed control semantics for brightness,
  contrast, haze, haze color mix, saturation, color intensity, yellow balance,
  skin controls, and Sony ARW controls.
- **FR-008**: Mobile SHOULD use Expo SDK libraries for file picking, file
  access, media permissions, and baseline image operations where sufficient.
- **FR-009**: Mobile MUST use local Expo Modules for native gaps required by
  exact parity, including HEIC/HEIF conversion, Sony ARW decode,
  native-thread/GPU-backed processing, or high-resolution PNG export.
- **FR-010**: Mobile verification gates MUST be recorded before mobile feature
  implementation is accepted.

## Success Criteria

### Measurable Outcomes

- **SC-001**: A future engineer can identify the selected mobile architecture in
  under one minute from the spec artifacts.
- **SC-002**: The task list includes every parity area from
  `.specify/memory/product.md` that affects mobile architecture.
- **SC-003**: No task or requirement introduces server upload for normal editing
  or destructive edits to original images.
- **SC-004**: The platform memory points to the official feature spec folder and
  documents the mobile technology direction.

## Assumptions

- "All features as web" means parity with `.specify/memory/product.md`.
- Mobile may use native/mobile-specific UI and gestures when product meaning is
  unchanged.
- The repo follows official Spec Kit feature artifacts under `specs/`.
