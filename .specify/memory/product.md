# Photoshots Product Memory

## Product Idea

Photoshots is a local-first photo editor for fast, private image adjustment.
Users should be able to open a photo, make visual edits with direct controls,
preview the result, and export a processed image without sending their source
image to a server.

The product is platform-neutral. Web is the current implementation; mobile is a
future implementation. Both platforms should present the same editing concepts,
control meanings, file-handling expectations, and export intent even when their
UI components or image APIs differ.

## Current Feature Set

- Load a sample image for immediate editing.
- Upload a user image from the device.
- Detect accepted image formats before processing.
- Convert HEIC images to an editable PNG preview when supported.
- Decode Sony ARW RAW files into an editable canvas preview when supported.
- Warn users about unsupported RAW formats instead of attempting unsafe decode.
- Preserve the original image data as the non-destructive source of truth.
- Generate processed previews from the current adjustment configuration.
- Use worker-based processing where available to keep editing responsive.
- Ignore stale render results when newer edits supersede older work.
- Show local conversion/decode progress states for HEIC and Sony ARW files.
- Show processing overlays while preview rendering is in progress.
- Compare the edited preview against the original image by holding the Compare
  control.
- Zoom the preview from 50% to 200% in 25% steps.
- Reset zoom to 100%.
- Pan the preview when zoomed beyond the visible canvas area.
- Support keyboard/system zoom shortcuts with Command/Ctrl plus `+`, `-`, and
  `0`.
- Reset all adjustments to defaults while preserving ARW source type when
  editing a RAW image.
- Reset individual adjustment controls to their defaults.
- Export the edited image as a PNG.

## Supported Inputs

The product supports common browser-readable image files plus HEIC and Sony ARW
through dedicated conversion paths:

- Browser-readable raster images such as JPEG, PNG, WebP, GIF, AVIF, and BMP.
- HEIC/HEIF images through the HEIC conversion helper.
- Sony ARW files through the RAW decode helper.

Known unsupported RAW formats include Nikon NEF, Canon CR2/CR3, Adobe DNG,
Fujifilm RAF, Olympus ORF, Panasonic RW2, Pentax PEF, and other RAW variants
unless a future feature explicitly adds tested support.

## Editing Controls

The current exposed editor controls are:

- Light controls: brightness and contrast.
- Detail controls: haze.
- Advanced haze color mix controls: red proportion, green proportion, and blue
  proportion for haze coloration.
- Color controls: saturation, color intensity, and yellow balance.
- Skin tone controls: skin warmth, skin brightness, skin smoothness, skin soft
  radius, skin glow, and skin gloss.
- RAW controls for Sony ARW sources: camera white balance toggle, RAW exposure,
  temperature, and tint.

The internal processing config also contains fields for blur, grayscale,
rotation, and direct RGB channel offsets. These are not current exposed product
features unless a platform UI or feature spec makes them user-accessible.

Control semantics must remain consistent across web and future mobile. A value
that brightens, cools, warms, softens, or alters color on one platform should
mean the same thing on the other platform, even if implementation details differ.

## Processing Pipeline

The shared product pipeline is:

1. Load image bytes or a sample image.
2. Convert/decode the file into platform-editable image data.
3. Store original image data separately from the adjustment config.
4. Apply the current config to generate previews and exports.
5. Abort or ignore stale processing when a newer edit starts.
6. Export a processed image without mutating the original source.

Web currently maps this pipeline to Canvas, `OffscreenCanvas`, Web Workers,
`heic-to`, and `libraw-wasm`. Future mobile may use native image buffers and
native worker/thread primitives, but the user-visible behavior should remain the
same.

The current web preview pipeline generates object URLs for processed preview
PNGs and revokes stale object URLs to avoid leaking browser resources. Rendering
uses an abort signal so in-flight preview work can be cancelled when the user
changes settings quickly.

## User Experience Expectations

- The editor is the first meaningful screen.
- The empty state offers two clear starts: load a local image or use the test
  image.
- Loading, conversion, RAW decode, processing, and export states must be clear.
- Errors must explain what failed and what the user can do next.
- Controls must remain usable on supported viewport sizes without overlap.
- The app should feel like a focused editing tool, not a marketing page.
- Platform differences are allowed only when they improve native usability
  without changing the product meaning of a feature.
- The editor header should identify the current source label and expose primary
  actions: zoom, compare, reset all, and export.
- A compact status area should communicate whether the app is ready, processing,
  converting HEIC, developing RAW, showing the original preview, or loading.

## Export Behavior

Exports should reflect the current preview configuration and preserve the
non-destructive model. The current web export format is PNG. Future export
formats may be added through feature specs, but they must document quality,
metadata, privacy, and platform support expectations.

## Explicit Non-Goals

- No server upload for normal editing.
- No social network, feed, or account system in the core editor.
- No destructive editing of the original source image.
- No platform-specific feature that changes the meaning of shared controls
  without updating this product memory.
- No separate reusable core package unless a future spec proves it reduces
  duplication better than platform-local core modules.
