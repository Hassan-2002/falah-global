# Falah Global: design decisions

Working record for `DESIGN-BRIEF.md`. Update this when a decision changes.

## Direction
Clean, corporate and restrained: a serious Saudi engineering firm, not an agency showcase.
Show less at once and let people choose what to read.

## Typography
- Headings: Archivo Variable at normal width, weight about 560, tracking -0.02em.
- Body: Hanken Grotesk Variable, 17px, line height 1.6. Small labels stay at 14.5px or above.
- Three heading sizes only: `.d1` page titles, `.d2` sections, `.d3` sub-sections.

## Colour
- Ink `#0c1b15`, secondary text `#46574f`, hairlines `#dde4df`, background white.
- Brand green `#0e8136` from the logo, deep green `#06150f` for dark areas.
- Bright green `#4ee38f` only on dark backgrounds.

## Spacing and layout
- Content width 1320px. Section spacing is the `--section` token.
- Photos with text on them are limited to the page openers and call-to-action panels.
  Everywhere else, text sits beside or below the photo.

## Long content
- Sectors and Services index pages: numbered list beside one item at a time (`layout="side"`).
- About and service detail pages: tab strip (`layout="top"`).
- Every item keeps a link (`/sectors#energy-power`), and all content stays in the page HTML.

## Numbering
Sectors and services are numbered 01 onward, following production.

## Images
Prefer plant and site photography over staged team shots. Exported once, from the originals.
The current set looks AI-generated or stock. Real project photos should replace it when available.

## Buttons and interaction
- Pill buttons, with a slight press on `:active`.
- Hover effects only on devices that have hover.

## Motion
CSS and plain JavaScript, plus Lenis for smooth mouse-wheel scrolling. The client chose this motion over a stricter reading of the brief.
- Hero: photos wipe across over 0.8 seconds, 7 seconds per slide, with a pause button.
- The homepage intro brightens word by word as it scrolls into place.
- Stats count up once when they come into view (client likes these; keep them).
- Headings and large photos fade in once.
- Tab panels fade in over 320ms.
- No parallax or pinned scrolling.
- All of it respects `prefers-reduced-motion`.
