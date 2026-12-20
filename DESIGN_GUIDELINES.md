# Photoshots design guidelines

Use this guide for new and revised Photoshots interfaces. The palette below is the source of truth for brand colors. Existing screens may still use older colors; bring them into alignment when working on those screens.

## Color palette

| Token | Name | Hex | Primary use |
| --- | --- | --- | --- |
| `black` | Black | `#000000` | Strong text and dark image surrounds |
| `navy` | Prussian Blue | `#14213D` | Navigation, primary actions, focus indicators |
| `orange` | Orange | `#FCA311` | Selected states, highlights, progress, calls to attention |
| `grey` | Alabaster Grey | `#E5E5E5` | Page backgrounds, dividers, quiet surfaces |
| `white` | White | `#FFFFFF` | Cards, forms, and text on navy |

Use the exact hex values for brand tokens. Use opacity only for overlays and image scrims; check the resulting contrast on the actual background. Avoid introducing a new blue, orange, or neutral for a component without updating this guide.

## Color roles

- **Page:** grey background with white cards or panels. Use navy text for ordinary copy and black for the strongest headings.
- **Navigation:** navy background with white labels. Indicate the active location with orange as an accent as well as a visible shape or label change.
- **Primary action:** navy fill with white text. Use orange for emphasis or a selected control, with navy or black text on orange.
- **Secondary action:** white fill, navy text, and a navy border.
- **Input:** white fill, navy text, a visible neutral border, and a navy focus ring. Required status and errors need text, not color alone.
- **Image workspace:** use black behind the image so bright and transparent areas are easy to judge. Keep controls on separate white or navy surfaces.

Orange is an accent, not a general text color. White text on orange has only about **2.02:1** contrast and should not be used. Navy text on orange is about **7.90:1**; white text on navy is about **15.97:1**. Verify contrast again when adding opacity or placing text over photos.

## Typography

- Use **Inter**, already configured in the app, for interface text.
- Prefer clear hierarchy over many font sizes: page title around 30–36 px, section title around 20–24 px, body around 14–16 px, and supporting text no smaller than 12 px.
- Use sentence case for page titles, buttons, labels, and messages. Keep labels short and place them beside or above their controls.
- Use tabular numerals for file sizes, upload progress, and adjustment values when alignment helps scanning.

## Layout and spacing

- Use a 4 px spacing scale, with 8, 16, 24, and 32 px as the common gaps.
- Keep setup and authentication forms in a readable centered column. Give the media workspace more room than its side panels.
- Group related controls in white panels with consistent padding and restrained borders. Use shadows sparingly.
- Keep the main action visible at the end of a form or wizard step. On narrow screens, stack controls and allow the page to scroll instead of compressing fields.
- Use modest corner radii consistently: approximately 6–8 px for controls and 10–12 px for larger panels.

## Components and states

- Buttons and inputs need visible hover, focus, disabled, busy, and error states. Never rely on color alone to communicate a state.
- Give icon buttons an accessible name. Aim for touch targets at least 44 × 44 px where practical.
- Show upload and processing progress with a label, percentage or stage, and an accessible status announcement.
- Confirm destructive actions with clear consequences. Keep cancel and back actions available in multi-step flows.
- In a wizard, show the current step, preserve entered values when moving backward, validate before advancing, and provide a review before committing configuration.
- Keep error messages near the relevant control or section and tell the user what to correct. Do not display secrets in errors, logs, or review summaries.

## Accessibility and responsive behavior

- Target WCAG AA contrast: at least 4.5:1 for normal text and 3:1 for large text and meaningful interface graphics.
- Use semantic headings, labels, fieldsets, and status messages. Ensure all actions work with a keyboard and have a visible navy focus indicator.
- At mobile widths, prioritize one main column and a clear primary action. At desktop widths, allow the media grid and editor canvas to use the available space.
- Respect reduced-motion preferences for transitions and progress effects.

## Implementation check

Before finishing a UI change, check the page at mobile and desktop widths, keyboard navigation, focus visibility, text contrast, loading and error states, and whether the brand palette is used consistently. Keep credentials and other sensitive values out of screenshots and client-side review screens.
