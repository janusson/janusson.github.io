# Visual design

Scientific editorial: one light palette, one accent, one alignment system. Substance
carries the page; anything decorative needs a reason to exist.

- **Tokens** live at the top of `src/styles/site.css`: warm-white paper, near-black ink, slate
  secondary text, muted blue for links and focus. There are no per-section themes, gradients,
  shadows or animations.
- **Rail layout.** `.band` puts a section label in a narrow left rail and its content in the
  main column, divided by a hairline rule. Every page uses it, so labels and text align across
  the site. It collapses to one column at 688 px (43rem).
- **Type.** Inter for everything that is read. JetBrains Mono (`.metadata`) only for dates,
  publication types, status and DOIs. Headings use weight 600; no uppercase labels.
- **Publications** render through `PublicationEntry.astro` from the content collection, on both
  the homepage and the Publications page. Do not retype bibliographic details in a page.
- **Figures** are on white with the site ink. Ochre (`#8a5a12`) is reserved for the second
  series in a plot and is not an interface colour.

After a visual change, run `make verify` and `make responsive-check`, then look at rendered
desktop and mobile pages, including the article with math and the one with a diagram.
The standalone pages in `public/billet/` have their own styling.

The link-preview image `public/assets/images/share-card.png` is a 1200×630 screenshot of
`scripts/figures/share-card.html`; re-capture it if the portrait, name or role changes.
