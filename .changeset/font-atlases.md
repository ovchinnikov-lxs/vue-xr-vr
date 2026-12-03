---
'vue-xr-ui': patch
---

The Inter font atlases ship as WebP files (`dist/fonts/*.webp`) next to small JSON metrics, instead of base64 inside 250 KB JSON chunks: a third less to download per weight, and the image decodes off the main thread. Your bundler copies them like any `new URL(…, import.meta.url)` asset.
