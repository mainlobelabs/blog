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
- Six posts had intentional `canonicalURL` values on `mrzk.io`; those canonicals were preserved before the copied posts were removed.
- PaperMod emitted `BlogPosting` structured data for papers without author URLs or Main Lobe affiliation.

## Implemented

- Replaced the favicon set with icons rendered from the Main Lobe SVG, including ICO, PNG, Apple, Android, and Microsoft tile variants.
- Moved Main Lobe brand images to `static/img/mainlobe/` so Hugo publishes them.
- Added the Main Lobe default social card and regenerated Main Lobe-branded `og.png` cards for the remaining papers.
- Added a site-wide social-image fallback and corrected image selection for Open Graph, Twitter, and JSON-LD.
- Added active app metadata, manifest, robots sitemap, Organization and Person JSON-LD, `rel="me"`, and a visible author credit linking to `mrzk.io`.
- Added author `@id`, `url`, and Main Lobe affiliation to article structured data.
- Removed the 19 copied personal-blog posts and their page assets; retained an empty Posts section for future Main Lobe writing.

## Validation

- Production Hugo build passed after removing the copied posts.
- Checked 21 real HTML pages and skipped 56 alias/refresh pages.
- Parsed 19 JSON-LD blocks and found no missing required metadata or local asset targets.

## Content inventory

Alias and refresh pages are excluded because they redirect to another page's metadata. `auto` means the canonical URL is generated from the page permalink. The empty Posts section is retained at `/posts/` but has no regular post pages.

| Section | Slug | Author(s) | Canonical | Social image |
| --- | --- | --- | --- | --- |
| home | `/` | Andryo Marzuki | auto | `static/img/ogbanner.png` |
| papers | `instructional-fingerprints-moe-routing` | Andryo Marzuki, Jeremiah Mannings | auto | `content/papers/instructional-fingerprints-moe-routing/og.png` |
| papers | `pauper-consensus-llm-studies` | Andryo Marzuki | auto | `content/papers/pauper-consensus-llm-studies/og.png` |
| papers | `pruning-damage-evaluation-corpus` | Andryo Marzuki, Jeremiah Mannings | auto | `content/papers/pruning-damage-evaluation-corpus/og.png` |
