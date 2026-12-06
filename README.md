# STL Instant Quote

Open-source (MIT) client-side `.STL` geometry analyzer, deterministic 3D printing quote calculator, and geometry-aware AI DFM advisor — zero login, zero file uploads to a server, and $0 fixed hosting cost.

## Project Status

- **Milestone 1 (Complete):** Pure TypeScript core engine in `src/core/` (binary + ASCII `.STL` parser, Z-up geometry analyzer with >45° overhangs and bed contact, integer-cent parametric pricing for 5 FDM materials, Zod schemas), 3 procedural CC0 sample `.STL` files in `public/samples/`, and 21 passing Vitest unit tests.
- **Milestone 2 (Next):** Interactive Three.js 3D viewer (`StlViewer`), Quote & Calibration UI, Cloudflare Pages Function (`/api/recommend`), and AI DFM Advisor (`DfmAdvisor`). See [docs/TASKS.md](docs/TASKS.md) and [DESIGN.md](DESIGN.md).

## Architecture

```mermaid
flowchart LR
  User["User (Browser)"] --> UI["src/ui/ (React + Three.js Viewer)"]
  UI --> Core["src/core/ (STL Parser + Geometry + Pricing + Zod)"]
  UI --> LS["localStorage (calibration + locale)"]
  UI -- "POST JSON (telemetry + <=280 chars)" --> Fn["functions/api/recommend.ts"]
  Fn -- "Origin + Zod + 10s Timeout" --> LLM["Google AI Studio (Gemini Free Tier) / OpenAI-compatible"]
```

- **Strict separation of AI and math:** The LLM never computes price, weight, or print time. It only recommends closed-catalog parameters (`PLA`, `PETG`, `ABS`, `ASA`, `TPU`, infill, layer height) and DFM warnings. All financial math runs deterministically in `src/core/pricing.ts` using integer cents.
- **Privacy by design:** `.STL` files stay in browser memory and are never uploaded. Only numeric geometry telemetry and a short use-case description (`<= 280` chars) are sent to `/api/recommend` when the user triggers the advisor.

## Quickstart

```bash
pnpm install
pnpm test
pnpm dev
```

- `pnpm dev` — runs Vite locally (manual calculator works immediately without any API key).
- `pnpm dev:cf` — builds and runs `wrangler pages dev dist` to test the UI together with Cloudflare Pages Functions (`/api/recommend`).
- `pnpm typecheck && pnpm lint && pnpm test && pnpm build` — runs all quality checks.

## Google AI Studio (Gemini Free Tier) Setup

1. Generate a free API key at [Google AI Studio](https://aistudio.google.com/apikey) (no billing required).
2. Copy `.env.example` to `.env` (never commit `.env`) and set `LLM_API_KEY`.
3. In Cloudflare Pages, add `LLM_API_KEY` as a server-side environment secret and enable a free Cloudflare WAF Rate Limiting rule on `/api/recommend`.
4. If `LLM_API_KEY` is omitted or the free quota is reached, the app degrades cleanly to 100% manual calculation.

## Documentation & Licenses

- [docs/SPEC.md](docs/SPEC.md) — Product specification, business rules, and acceptance criteria
- [docs/PLAN.md](docs/PLAN.md) — Architecture, module boundaries, and security contracts
- [docs/TASKS.md](docs/TASKS.md) — Vertical-slice backlog
- [DESIGN.md](DESIGN.md) — Visual tokens (WCAG 2.2 AA), Figma plan, and logo prompt
- [public/samples/LICENSES.md](public/samples/LICENSES.md) — CC0/MIT licenses for the 3 sample `.STL` files
- [LICENSE](LICENSE) — MIT License
