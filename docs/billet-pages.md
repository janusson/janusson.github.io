# Billet support and privacy pages

`/billet/`, `/billet/support/` and `/billet/privacy/` are plain static pages in `public/billet/`.
They are **permanent addresses**: Billet's Mac App Store build opens
`https://ericjanusson.ca/billet/support/` and `https://ericjanusson.ca/billet/privacy/` from its
settings, and App Store Connect lists the same two URLs. Never delete or rename them;
`scripts/verify-site.mjs` fails the build if any of the three stops building.

Content source: the Billet repo's `store/PRIVACY-POLICY.md` and `store/SUPPORT.md` (Mac App Store
edition). When the policy text changes, update it here and change the "Last updated" date.

## Moving the pages to carbontwelve.ca later

When `https://carbontwelve.ca/billet/` is live and approved, keep these three files and add one line
inside each file's `<head>`, directly after `<meta charset="utf-8" />`:

```html
<meta http-equiv="refresh" content="0; url=https://carbontwelve.ca/billet/privacy/" />
```

with the matching target in each file:

| File                               | Target                                    |
| ---------------------------------- | ----------------------------------------- |
| `public/billet/index.html`         | `https://carbontwelve.ca/billet/`         |
| `public/billet/support/index.html` | `https://carbontwelve.ca/billet/support/` |
| `public/billet/privacy/index.html` | `https://carbontwelve.ca/billet/privacy/` |

GitHub Pages can't send server redirects, so this immediate refresh is the redirect. Leave the
page text in place so the old address still reads correctly if a browser blocks the refresh, and
leave the canonical tags alone (the verifier requires them). Merging to `main` deploys
automatically through `.github/workflows/astro.yml`, so the merge is the publication.
