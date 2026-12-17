# STL Instant Quote

[![License: MIT](https://img.shields.io/badge/License-MIT-0F172A.svg)](LICENSE)
[![CI](https://github.com/hiagoyanes/stl-instant-quote/actions/workflows/ci.yml/badge.svg?branch=main)](https://github.com/hiagoyanes/stl-instant-quote/actions/workflows/ci.yml)
[![TypeScript](https://img.shields.io/badge/TypeScript-Strict-2563EB.svg)](tsconfig.json)

Estimate an FDM print before opening a slicer. Drop an STL or 3MF into the browser, inspect overhangs, and see how orientation changes material use, print time and price. Your model stays on your device.

[**Open the live demo**](https://stl-instant-quote.pages.dev/) · [Run locally](#run-locally) · [Explore the code](#engineering-decisions) · [View the full workspace](public/og-image.jpg)

The demo runs a separately published static build. Run this branch locally for multi-plate 3MF, face selection and STL export.

## What changes when you rotate a part?

Open the built-in [Overhang Arch](public/samples/overhang-arch.stl), set **Quantity** to **12**, then choose **Apply Best Orientation**. Keep the default PLA, 20% infill, 0.20 mm layers and USD rates.

| Original | Rotated 90° around X |
| :---: | :---: |
| ![Arch standing on two narrow legs](docs/images/arch-original.jpg) | ![Arch resting on its side after Auto-Orient](docs/images/arch-rotated.jpg) |
| 25.8% overhang area | **5.4% overhang area** |
| 4.0 cm² bed contact | **6.4 cm² bed contact** |
| 26.7 g per part | **24.5 g per part** |
| 10 copies per bed | 8 copies per bed |
| **$30.12** for 12 parts | **$27.60** for 12 parts |

The rotation brings overhang area below the [15% support threshold](src/core/pricing.ts). The estimate drops by **$2.52**. The wider footprint fits fewer copies per bed, but this order still takes two beds either way.

These are estimates from the sample and [default rates](src/core/pricing.config.json). Check the final toolpath, supports and print time in your slicer.

## Working with your own model

- **Inspect** binary or ASCII STL and 3MF files up to 15 MiB. Select a printable plate, inspect the overhang map above 45°, or move the Z-Slice through the part. Scale shortcuts cover inches, centimeters, meters and oversized imports.
- **Orient** the part with six-axis Auto-Orient or choose **Lay face flat** and click or tap a face. Esc cancels selection. **Download STL** exports the active plate in millimeters, centered in XY with its lowest point at Z = 0.
- **Quote** PLA, PETG, ABS, ASA or TPU. Calibrate rates locally in USD or BRL, copy the summary, or export PDF and JSON. The interface supports English and Brazilian Portuguese.
- **Work offline** after the first online load and service worker installation. The PWA caches the app, fonts, workers and three [CC0 samples](public/samples/LICENSES.md).

## Engineering decisions

The UI uses React and Three.js. Geometry and pricing live in [pure TypeScript](src/core) so the same calculations can run in a worker or in unit tests.

| Problem | Implementation |
| --- | --- |
| Large projects can block interaction | The [model worker](src/ui/analyze-model.ts) prepares printable plates once. Switching plates reuses the results and restores the plate's original scale and orientation. |
| Picking a triangle in a dense mesh | An [on-demand worker](src/ui/bounds.worker.ts) builds a bounding volume hierarchy with `three-mesh-bvh`. [Quaternion composition](src/core/quaternion.ts) applies successive rotations to the original vertices to avoid cumulative rounding errors. |
| Open edges and reversed winding give different warnings | The [geometry engine](src/core/geometry.ts) welds vertices on a 1 µm grid and counts edges shared by fewer or more than two triangles. Above 250,000 triangles it skips that check and uses near-zero volume as a fallback. Negative signed volume triggers a separate warning. |
| Quotes must reconcile | The [pricing engine](src/core/pricing.ts) rounds monetary terms to integer cents and applies the minimum to the whole order. Bed capacity uses a rectangular grid with 10 mm gaps and tests a 90° turn. It does not change the price. |
| Keeping the initial download small | The [Vite build](vite.config.ts) isolates Three.js and fails above 265 KiB of gzipped initial JavaScript, including static imports. PDF generation and the face picker load on demand. |

### Input limits and privacy

The [3MF reader](src/ui/threemf-parser.ts) uses native DEFLATE and `saxes`. It limits ZIP archives to 1,000 entries, 64 MiB expanded and a 100:1 compression ratio. It rejects unsafe or duplicate paths, inconsistent sizes, XML deeper than 64 levels, DOCTYPE, unsupported required extensions and component cycles.

For projects with `Metadata/model_settings.config`, the reader excludes modifiers and skips non-printable build items. Negative volumes require an STL exported with the cuts already applied.

The calculator needs no account, database or API key. Your browser stores language and calibration settings locally. The optional advisor sends a short description, locale and geometry metrics to a [Pages Function](functions/api/recommend.ts) only when requested. A viewport JPEG requires separate opt-in. The advisor can suggest settings. The local pricing engine calculates every quote.

## Run locally

Use Node.js 22 and pnpm 10, matching [CI](.github/workflows/ci.yml).

```sh
git clone https://github.com/hiagoyanes/stl-instant-quote.git
cd stl-instant-quote
pnpm install --frozen-lockfile
pnpm dev
```

Open [localhost:5173](http://localhost:5173). To verify the production build, run the same checks as CI.

```sh
pnpm typecheck && pnpm lint && pnpm test && pnpm build
pnpm exec vite preview
```

The tests cover [mesh topology](src/core/geometry.test.ts), [STL round trips](src/core/stl-export.test.ts), [3MF input validation](src/ui/threemf-parser.test.ts), [rotations](src/core/quaternion.test.ts), [quote reconciliation](src/ui/quote-breakdown.test.ts) and the [advisor API contract](functions/api/recommend.test.ts).

<details>
<summary>Self-hosting and optional AI configuration</summary>

For a static build, run `VITE_STATIC_DEMO=true pnpm build` and serve `dist/` over HTTPS. The public demo uses Cloudflare Pages without a paid backend.

For the optional advisor, copy [.env.example](.env.example) to `.env` for local development. Configure `LLM_API_KEY` on the server only. For an OpenAI-compatible provider or local Ollama, also set `LLM_PROVIDER=openai-compatible`, `LLM_BASE_URL` and `LLM_MODEL`. Use `pnpm dev:cf` to test the Pages Function locally.

On Cloudflare Pages, use `pnpm build` and the `dist/` output directory. Configure server-side secrets, restrict `ALLOWED_ORIGINS` and enable rate limiting for `/api/recommend`. Check your provider's quota and billing settings before enabling the advisor.

The endpoint validates JSON with [Zod](src/core/schemas.ts), checks the request origin, caps text requests at 4 KiB and multimodal requests at 160 KiB, and times out upstream requests after 10 seconds.

</details>

## Project notes

[Product specification](docs/SPEC.md) · [Architecture](docs/PLAN.md) · [Decision records](docs/DECISIONS.md) · [Verification history](docs/PROGRESS.md) · [Design](DESIGN.md) · [Backlog](docs/TASKS.md)

[MIT license](LICENSE) · [Sample model licenses](public/samples/LICENSES.md)
