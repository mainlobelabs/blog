# Main Lobe blog metadata inventory

Scope: PaperMod production output for the Main Lobe blog at `https://mainlobelabs.github.io/blog/`.

## Sources of truth

- Site name and description: `mainlobe-website/lib/site.ts`.
- Favicon: `mainlobe-website/app/icon.svg`, copied verbatim to `static/favicon.svg`.
- Default social card: `static/img/mainlobe/social-card.png`, 1200×630.
- Author identity: `https://mrzk.io/#person`, with `https://mrzk.io/` as the author URL.

## Audit findings

- PaperMod calls `extend_head.html`, while the blog had an inactive `extend-head.html` hook.
- The favicon parameter pointed to `assets/img/mainlobe/mark.svg`, which Hugo did not publish; the live URL returned 404.
- The site author was a map, producing a `map[...]` value in `<meta name="author">`.
- The homepage had no `og:image` and used `twitter:card=summary`.
- PaperMod's Open Graph template called `_funcs/get-page-images`, while its Twitter template called `templates/_funcs/get-page-images`, allowing different social images.
- The manifest, browser configuration, robots sitemap, and OG generator still contained Mrzk branding or URLs.
- Six posts have intentional `canonicalURL` values on `mrzk.io`; those canonicals are preserved and are now reflected in `og:url`.
- PaperMod emitted `BlogPosting` structured data for papers without author URLs or Main Lobe affiliation.

## Implemented

- Replaced the favicon set with icons rendered from the Main Lobe SVG, including ICO, PNG, Apple, Android, and Microsoft tile variants.
- Moved Main Lobe brand images to `static/img/mainlobe/` so Hugo publishes them.
- Added the Main Lobe default social card and regenerated Main Lobe-branded `og.png` cards for posts and papers.
- Added a site-wide social-image fallback and corrected image selection for Open Graph, Twitter, and JSON-LD.
- Added active app metadata, manifest, robots sitemap, Organization and Person JSON-LD, `rel="me"`, and a visible author credit linking to `mrzk.io`.
- Added author `@id`, `url`, and Main Lobe affiliation to article structured data.

## Validation

- Production Hugo build passed.
- Checked 45 real HTML pages and skipped 66 alias/refresh pages.
- Parsed 77 JSON-LD blocks and found no missing required metadata or local asset targets.

## Content inventory

Alias and refresh pages are excluded because they redirect to another page's metadata. `auto` means the canonical URL is generated from the page permalink.

| Section | Slug | Author(s) | Canonical | Social image |
| --- | --- | --- | --- | --- |
| home | `/` | Andryo Marzuki | auto | `static/img/ogbanner.png` |
| posts | `building-optimised-gis-applications` | Andryo Marzuki | https://mrzk.io/posts/building-high-performance-spatial-apps/ | `content/posts/building-optimised-gis-applications/og.png` |
| posts | `buyers-guide-to-melbourne` | Andryo Marzuki | auto | `content/posts/buyers-guide-to-melbourne/og.png` |
| posts | `charted-zero-deps` | Andryo Marzuki | auto | `content/posts/charted-zero-deps/og.png` |
| posts | `collectable-video-games-market-manipulation` | Andryo Marzuki | auto | `content/posts/collectable-video-games-market-manipulation/og.png` |
| posts | `debasement-ai-tokens` | Andryo Marzuki | auto | `content/posts/debasement-ai-tokens/og.png` |
| posts | `did-covid19-make-trump-president` | Andryo Marzuki | https://mrzk.io/posts/did-covid19-make-trump-president/ | `content/posts/did-covid19-make-trump-president/og.png` |
| posts | `election-results-advanced-analytics` | Andryo Marzuki | auto | `content/posts/election-results-advanced-analytics/og.png` |
| posts | `fedora32-vfio` | Andryo Marzuki | auto | `content/posts/fedora32-vfio/og.png` |
| posts | `first-custom-keyboard` | Andryo Marzuki | auto | `content/posts/first-custom-keyboard/og.png` |
| posts | `good-riddance-cryptocurrency` | Andryo Marzuki | auto | `content/posts/good-riddance-cryptocurrency/og.png` |
| posts | `junkyard-salvaging-useful-apps-from-paywalls` | Andryo Marzuki | auto | `content/posts/junkyard-salvaging-useful-apps-from-paywalls/og.png` |
| posts | `mapping-an-undocumented-api` | Andryo Marzuki | https://mrzk.io/posts/mapping-an-undocumented-api/ | `content/posts/mapping-an-undocumented-api/og.png` |
| posts | `nz-negative-growth-unbiased-analysis` | Andryo Marzuki | auto | `content/posts/nz-negative-growth-unbiased-analysis/og.png` |
| posts | `nz-usa-covid19` | Andryo Marzuki | https://mrzk.io/posts/nz-usa-covid19/ | `content/posts/nz-usa-covid19/og.png` |
| posts | `ppgrid-fast-continentscale-raster-interpolation` | Andryo Marzuki | auto | `content/posts/ppgrid-fast-continentscale-raster-interpolation/og.png` |
| posts | `qmlx-maximising-ai-psychosis-minmaxing-mac-studio` | Andryo Marzuki | auto | `content/posts/qmlx-maximising-ai-psychosis-minmaxing-mac-studio/og.png` |
| posts | `qmlx-optimising-multiplexing-and-dogfood` | Andryo Marzuki | auto | `content/posts/qmlx-optimising-multiplexing-and-dogfood/og.png` |
| posts | `react-blog-and-regret` | Andryo Marzuki | https://mrzk.io/posts/react-blog-and-regret/ | `content/posts/react-blog-and-regret/og.png` |
| posts | `vaccinations-matter` | Andryo Marzuki | https://mrzk.io/posts/vaccinations-matter/ | `content/posts/vaccinations-matter/og.png` |
| papers | `instructional-fingerprints-moe-routing` | Andryo Marzuki, Jeremiah Mannings | auto | `content/papers/instructional-fingerprints-moe-routing/og.png` |
| papers | `pauper-consensus-llm-studies` | Andryo Marzuki | auto | `content/papers/pauper-consensus-llm-studies/og.png` |
| papers | `pruning-damage-evaluation-corpus` | Andryo Marzuki, Jeremiah Mannings | auto | `content/papers/pruning-damage-evaluation-corpus/og.png` |
