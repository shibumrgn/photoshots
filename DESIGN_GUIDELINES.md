# Photoshots design guidelines

This is the design source of truth for new and revised Photoshots interfaces. It incorporates the supplied *Photography Design Guidelines* PDF. Its Light Steel system supersedes the earlier black, Prussian blue, orange, grey, and white palette for application UI. Existing screens still contain older colors and Inter; migrate them as those screens are revised.

The guidelines describe a visual direction, not a fixed page template or a claim that every described feature exists today.

## Product and experience

- **Photography first.** Give the photo the largest and clearest area. Keep controls from covering important image content.
- **AI-native, not chat-first.** Lead with photo selection and visual references. Make written requirements optional and concise; avoid chat bubbles or a conversation transcript in the editor.
- **Personal and reversible.** Let people reuse style references and preferences, override them for one photo, compare before and after, undo changes, and preserve the original.
- **Honest processing.** Show when work is queued, processing, ready, or failed. Never imply that an edit has been saved or exported before it has.

The intended editing path is **choose photo → select style → adapt or refine → review and export**. Treat the editor and a future personal style library as distinct experiences. In the editor, prioritize the main photo, a compact reference selector, a single style intensity slider, contextual filters, optional written requirements, and apply/review actions. A personal style library can hold reusable visuals, extracted palettes, and preferences when that feature is built. Do not present these future features as available in the current app.

Avoid permanent toolbars, embedded galleries, excessive cards, decorative effects, and controls that compete with the image.

## Light Steel color system

Keep the interface neutral and let photographs supply visual richness.

| Scale | Hex | Typical role |
| --- | --- | --- |
| Steel 900 | `#212529` | Dark background, primary text and actions |
| Steel 800 | `#343A40` | Dark surface |
| Steel 700 | `#495057` | Secondary or muted text on light surfaces |
| Steel 600 | `#6C757D` | Interactive borders; avoid for small text on Steel 100 |
| Steel 500 | `#ADB5BD` | Muted text and borders on dark surfaces |
| Steel 400 | `#CED4DA` | Secondary text on dark surfaces |
| Steel 300 | `#DEE2E6` | Light selected state and decorative divider |
| Steel 200 | `#E9ECEF` | Light secondary surface |
| Steel 100 | `#F8F9FA` | Light background |
| White | `#FFFFFF` | Light surface and text on dark actions |

Use semantic tokens rather than raw hex values throughout components:

| Role | Light | Dark |
| --- | --- | --- |
| Background | `#F8F9FA` | `#212529` |
| Surface | `#FFFFFF` | `#343A40` |
| Secondary surface | `#E9ECEF` | `#495057` |
| Primary text | `#212529` | `#F8F9FA` |
| Secondary text | `#495057` | `#CED4DA` |
| Muted text | `#495057` | `#ADB5BD` |
| Primary action | `#212529` | `#F8F9FA` |
| Action text | `#FFFFFF` | `#212529` |
| Selected state | `#DEE2E6` | `#495057` |
| Decorative divider | `#DEE2E6` | `#495057` |
| Interactive border | `#6C757D` | `#ADB5BD` |

Use a neutral, optional canvas background for color-critical review: dark `#202020`, mid `#808080`, or light `#F0F0F0`. Keep brand-tinted surfaces away from the image when judging color. Preserve aspect ratio and avoid overlays over the image.

Do not use the Steel scale alone to indicate success, warning, or error. Pair status with words and an icon or shape. Status colors, if introduced, must have accessible contrast in both themes and be defined as semantic tokens.

## Typography

Use **Manrope** for application text, controls, forms, metadata, and functional headings. Use **Bodoni Moda** sparingly for marketing, brand-level titles, or editorial moments. Do not use Bodoni Moda for dense controls, small labels, or numerical adjustments. The app currently loads Inter; migrate its font configuration when applying this guide to the UI.

| Role | Size | Weight | Line height |
| --- | --- | --- | --- |
| Display | 48 px | 400 | 1.15 |
| Page title | 32 px | 600–700 | 1.2 |
| Section heading | 24 px | 600–700 | 1.3 |
| Card title | 18 px | 500–600 | 1.4 |
| Body | 16 px | 400 | 1.5 |
| Control | 14 px | 500 | 1.4 |
| Label | 13 px | 500 | 1.4 |
| Metadata | 12 px | 400 | 1.5 |

Use sentence case and direct labels. Use tabular numerals where file sizes, progress, or adjustment values need to align.

## Components and layout

- **Primary button:** Steel 900 fill with white text in light mode; Steel 100 fill with Steel 900 text in dark mode. Provide clear hover, focus, busy, and disabled states.
- **Secondary button:** quiet surface with a visible interactive border. Keep cancel and back actions available in multi-step flows.
- **Selectors and filters:** expose contextual options when requested. A reference style selector should stay compact; avoid a gallery permanently embedded beside the photo.
- **Intensity slider:** make the value and effect clear. Use one prominent style-strength control rather than many competing primary sliders.
- **Optional requirements:** provide a short text field for constraints such as preserving natural skin tones, without making text entry the main path.
- **Forms and setup wizard:** use one clear task per step, preserve entries when moving back, validate before advancing, and review before committing. Never display credentials in review summaries or error messages.
- **Progress:** label each upload or processing stage, provide a percentage when meaningful, and announce changes accessibly.
- **Destructive actions:** explain the consequence and ask for confirmation.

Use 1 px borders, 6–8 px radii for buttons and inputs, 8–12 px for cards, and 12–16 px for dialogs. Keep touch targets at least 44 × 44 px where practical. Prefer Lucide line icons at 16, 20, or 24 px with a consistent 1.5–2 px stroke; give every interactive icon an accessible name.

Use a 4 px base spacing unit. Common gaps are 8 px for icon pairs, 12 px for compact groups, 16 px between components, 24 px for card padding, 32 px between groups, 48–64 px between sections, and 96 px for major separation. Use cards only when they help grouping; avoid turning every element into a card.

At narrow widths, keep the photo and main edit action accessible and stack secondary controls. Do not compress the editor into a dense toolbar.

## Motion

| Interaction | Suggested duration |
| --- | --- |
| Hover | 120–150 ms |
| Button or control | 150 ms |
| Dropdown | 180–200 ms |
| Dialog | 200–250 ms |
| Page transition | 200–300 ms |

Keep motion functional and subtle. Respect reduced-motion preferences and avoid gratuitous loops.

## Accessibility and quality check

Target **WCAG 2.2 AA**: at least 4.5:1 contrast for normal text and 3:1 for large text and essential control boundaries. Steel 700 works for muted text on Steel 100; Steel 600 is about 4.45:1 there and falls short for normal text. Check actual rendered colors when using opacity.

Before finishing a UI change, check mobile and desktop layouts, keyboard navigation, visible focus, labels, loading and error states, reduced motion, and contrast in each supported theme. Check that the source image is preserved, photo aspect ratio is correct, and edits remain reversible. Use semantic CSS or TypeScript tokens for color, typography, spacing, radius, and motion so screens follow the same rules without copying a fixed layout.
