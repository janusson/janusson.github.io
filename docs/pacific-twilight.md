# Pacific Twilight

Visual direction inspired by the owner's approved coastal twilight icon: layered coastal
islands, still water, a fine crescent, soft indigo–mauve–peach gradients and generous
negative space. The initial artwork and favicon are lightweight SVG interpretations,
not the original generated bitmap.

## Section palettes

| Section              | Theme     | Accent                    |
| -------------------- | --------- | ------------------------- |
| Home and fallback    | Twilight  | Peach and moonlight       |
| Experience           | Dawn      | Slate and warm stone      |
| Research             | Astral    | Indigo and starlight      |
| Projects             | Ocean     | Marine blue and sea glass |
| Writing and articles | Afterglow | Plum and mauve            |
| Contact              | Harbour   | Blue-grey and pale gold   |

Keep the shared type system, content hierarchy, accessible navigation and identity.
Use art as atmosphere, not as a background for dense prose. Maintain strong contrast,
visible focus states, responsive layouts and local assets. No additional dependencies,
animation, external fonts, or claims changes are needed.

## Review before deployment

- Run `make verify` and `make responsive-check`.
- Inspect desktop and mobile screenshots of every section, including the homepage
  portrait, navigation, and a math article.
- Confirm the favicon is legible at 16 and 32 pixels and review text contrast
  on gradients, cards and links.
- Preserve the existing professional content, canonical routes, metadata and
  published evidence. Standalone Billet pages are intentionally outside this pass.
