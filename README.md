# gabrieljimenez.io

Source for [Gabriel Jimenez](https://gabrieljimenez.io)'s personal portfolio, published as a static GitHub Pages site.

The site is served from the repository root (`index.html`, `css/`, `js/`, and `assets/`). `CNAME` sets the custom domain to `gabrieljimenez.io`. `.nojekyll` turns off Jekyll processing so Pages serves the files as-is.

## Live stats

Two numbers come from the GitHub API, and the page never holds a token.

- **Commits in the last 12 months** are GitHub commit search for `author:cuztomizer` over the trailing 365 days. That search counts default-branch commits and, with the token below, includes private repositories in his account and orgs (pointstax, yearsahead-ai, and the others he belongs to). The old tile rounded this same figure to ~14,000.
- **Synapse** (`americanexpress/synapse`) uses the same commit search for his commits and the repository total, and the contributors API for his rank.

`.github/workflows/refresh-github-stats.yml` runs daily and writes `data/github-stats.json`. The page reads that file. If the fetch fails, the numbers already in `index.html` stay.

The workflow reads the repository secret `STATS_GITHUB_TOKEN`. It is not in the repo. Add a classic personal access token for the `cuztomizer` account with the `repo` scope (Settings → Secrets and variables → Actions). Authorize it for each org that uses SAML SSO. Without the secret, the workflow leaves the last JSON file in place.

The **product count** is the number of elements with `data-product` in the products section. `data-app-store` marks the ones live on the App Store. Adding a product card with those attributes updates the count. **Years in engineering** are full years since July 2009, from the résumé.

## Roadmap

- Future: a biography section. The source material is kept in a separate private repo and is not published, linked, or visible on the live site yet.
