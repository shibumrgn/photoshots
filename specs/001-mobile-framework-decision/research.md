# Research: Mobile Framework Decision

## Decision: Expo Development Builds + CNG

**Decision**: Use Expo development builds with Continuous Native Generation
(CNG) as the default mobile architecture.

**Rationale**: Photoshots needs mobile-native image capabilities, but Expo
development builds support custom native code and libraries through Expo
Modules, config plugins, prebuild/CNG, and EAS Build. This keeps the app closer
to the React Native framework path while avoiding immediate ownership of
long-lived generated `ios/` and `android/` projects.

**Alternatives considered**:

- **Expo Go**: Rejected as the supported runtime because Photoshots parity may
  require native modules and custom native libraries not bundled in Expo Go.
- **Bare React Native by default**: Rejected because it adds native project
  maintenance and upgrade cost before proving Expo Modules/CNG are insufficient.

## Decision: Bare React Native Fallback Criteria

**Decision**: Bare React Native requires a future spec amendment.

**Rationale**: The current parity needs are native-image-heavy, but Expo Modules
and config plugins are designed for native gaps. Switching to bare RN should
only happen after identifying an exact image-processing feature blocked by Expo.

**Fallback trigger**: A documented feature cannot be implemented or maintained
cleanly with Expo development builds, CNG, config plugins, and local Expo
Modules.

## Decision: Native Image Capability Spikes

**Decision**: Treat HEIC/HEIF, Sony ARW, background processing, and PNG export
as explicit mobile spikes before full feature implementation.

**Rationale**: Web currently relies on browser Canvas, Web Workers, `heic-to`,
and `libraw-wasm`. Mobile may need native buffers, Skia, platform decoders, or
local Expo Modules to match the same user-visible behavior.

**Areas to validate**:

- HEIC/HEIF conversion on iOS and Android.
- Sony ARW decode through a native decoder or local Expo Module.
- Responsive preview processing off the interactive UI path.
- High-resolution processed PNG export without mutating the source.

## Decision: React Native Skia Evaluation

**Decision**: Evaluate React Native Skia or native image buffers for preview and
rendering.

**Rationale**: The web editor uses Canvas for preview rendering, zoom, pan, and
image drawing. Skia is the closest React Native rendering candidate, but parity
must be proven through implementation spikes and tests.
