# Release

Merging to `main` deploys the site. Merge only with the owner's explicit approval.

**Current production:** the latest successful deployment from `main`, verified 2026-12-31 against
the GitHub Pages deployment API and the live site. The redesign is complete and the repository is
in [maintenance mode](#maintenance-mode).

## Owner acceptance

- [x] Experience introduction: owner-supplied wording, 2026-12-27.
- [x] Carbon Twelve as the authoritative source for Billet, 2026-12-27.
- [x] The dependency findings below, while the affected code stays out of the deployed site,
      2026-12-27.
- [ ] The Carbon Twelve [product](https://carbontwelve.ca/billet/),
      [privacy](https://carbontwelve.ca/billet/privacy/) and
      [support](https://carbontwelve.ca/billet/support/) pages, and the policy text at
      `/billet/privacy/`, match the Billet build submitted to the Mac App Store.
- [ ] In Safari on a Mac and an iPhone: the homepage, the menu, a publication link, the email link,
      and the article with the detection-limit calculator.
- [x] GitHub Actions can start jobs, and the pull request's `build` check has passed.
- [x] Explicit approval to merge the exact commit that passed (`cd59876`), 2026-12-27.

## After merging

1. The deploy workflow finishes, and the deployed commit is the merge commit:

   ```sh
   gh api "repos/janusson/janusson.github.io/deployments?environment=github-pages&per_page=1" --jq '.[0].sha'
   ```

2. These return 200 with the new design: `/`, `/about/`, `/publications/`, `/projects/`, `/posts/`,
   `/contact/`, both articles, `/billet/`, `/billet/privacy/`, `/billet/support/` and
   `/sitemap-index.xml`. An unknown address returns 404. Pages may be cached for 10 minutes.
3. `www.ericjanusson.ca` and `janusson.github.io` still redirect to `https://ericjanusson.ca/`.
4. `/MassFlow/`, which is published from another repository, still loads.
5. Superseded pull requests are closed. Dependency updates #21, #47 and #53 were integrated on
   2026-12-31; updating the locked `@astrojs/language-server` to 2.17.5 resolved the `astro check`
   crash that had deferred #21 and #47.

## Maintenance mode

Limit changes to substantive professional updates, demonstrated defects,
security maintenance and necessary dependency updates.

## Rollback

The last known-good production revision before the December 2026 redesign is `166d05d`, deployed
2026-12-19.

Revert the merge on a branch, open a pull request and merge it; the same workflow then redeploys the
earlier site:

```sh
git revert -m 1 712704c
```

Rollback needs GitHub
Actions too, so do not merge while Actions is unavailable.

## Accepted dependency findings

As of 2026-12-31, `npm audit` reports five high-severity entries. They are one chain:
`domutils` 3.2.2 → `css-select` → `svgo` → `astro` → `@astrojs/mdx`.

- **Exposure:** none found in use. The advisories concern slow or crashing processing of hostile,
  deeply nested documents. Astro loads `svgo` only when an SVG optimizer is configured; this site
  configures none and imports no SVG components. The code is not in the published site.
- **Remedy:** none is compatible yet. The current `svgo` (4.1.0) requires `css-select` 6, which uses
  the affected `domutils`; `npm audit fix --force` would downgrade Astro from 7 to 5. Update when
  `svgo` moves to `css-select` 7 or later, and reassess if an SVG optimizer is ever enabled.
