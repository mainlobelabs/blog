# Font inventory

Current rule: two editorial families — **Spectral + Instrument Sans** — with **JetBrains Mono** allowed only for code.

Scope: `mainlobelabs-blog` source assets and the active Hugo/PaperMod pipeline. Generated `public/`, dependencies, and reference test artifacts are excluded.

## Count

- Total bundled font files: **11**.
- Total bundled font families: **3** — two editorial families plus the code-only exception.
- Browser webfont files: **11** across **3** families.
- Build-time OG font files: **4** Instrument Sans files, reused from the same source set.
- Total source size: **279,772 bytes** (about **273 KiB**).

## Browser fonts

| Family | Files | Faces | Primary use |
| --- | ---: | --- | --- |
| Spectral | 5 | 300, 400, 500, 600 normal; 400 italic | Headings, hero display type, brand moments |
| Instrument Sans | 4 | 400, 500, 600, 700 normal | Post body, navigation, labels, metadata, charts |
| JetBrains Mono | 2 | 400, 700 normal | Code blocks, inline code, `kbd`, and `samp` only |

## Files

| File | Family | Weight/style |
| --- | --- | --- |
| `static/fonts/spectral-300.woff2` | Spectral | 300 normal |
| `static/fonts/spectral-400.woff2` | Spectral | 400 normal |
| `static/fonts/spectral-400-italic.woff2` | Spectral | 400 italic |
| `static/fonts/spectral-500.woff2` | Spectral | 500 normal |
| `static/fonts/spectral-600.woff2` | Spectral | 600 normal |
| `static/fonts/instrument-sans-400.woff` | Instrument Sans | 400 normal |
| `static/fonts/instrument-sans-500.woff` | Instrument Sans | 500 normal |
| `static/fonts/instrument-sans-600.woff` | Instrument Sans | 600 normal |
| `static/fonts/instrument-sans-700.woff` | Instrument Sans | 700 normal |
| `static/fonts/jetbrains-mono-400.woff` | JetBrains Mono | 400 normal |
| `static/fonts/jetbrains-mono-700.woff` | JetBrains Mono | 700 normal |

Instrument Sans files are Google Fonts v4 WOFF releases. JetBrains Mono files are Google Fonts v24 WOFF releases. Spectral files are retained from the previous bundled set.

## Usage findings

- Post body text and `.md-content` use Instrument Sans; headings and hero display text retain Spectral.
- Homepage preview titles, blurbs, navigation, labels, metadata, interactive charts, and OG generation use Instrument Sans.
- Code blocks, inline code, `kbd`, and `samp` use JetBrains Mono; this is the explicit monospace exception.
- PaperMod ships no font files; its reset stylesheet uses system-font fallbacks.
- Legacy IBM Plex Mono, Anton, Roboto, and Archivo references were removed or switched to Instrument Sans; code now uses JetBrains Mono.
- Local browser checks found only Spectral, Instrument Sans, and JetBrains Mono registered. Post body text and homepage preview blurbs computed to Instrument Sans; code computed to JetBrains Mono; headings computed to Spectral.
- Spectral 300 and 600 were unloaded on sampled pages and are candidates for a later prune; they were not removed in this change.

## Production URLs

- Font sources use `../../fonts/...` rather than root-relative `/fonts/...`.
- This resolves to `/blog/fonts/...` when the stylesheet is served from `/blog/assets/css/` and `/fonts/...` in the root-local preview.
- The previous production 404 issue is fixed in source; deployment verification is pending.

## Reference comparison

- The Main Lobe reference site uses Spectral and IBM Plex Mono through `next/font`.
- The blog uses Spectral and Instrument Sans for editorial content, with JetBrains Mono reserved for code.
