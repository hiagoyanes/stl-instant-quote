# STL Instant Quote

[![License: MIT](https://img.shields.io/badge/License-MIT-0F172A.svg)](LICENSE)
[![TypeScript](https://img.shields.io/badge/TypeScript-Strict-2563EB.svg)](tsconfig.json)
[![Tests](https://img.shields.io/badge/Vitest-53%20passing-15803D.svg)](vitest.config.ts)
[![Deploy](https://img.shields.io/badge/Cloudflare-Pages%20%2B%20Functions-EA580C.svg)](docs/PLAN.md)

Open-source client-side `.STL` and `.3MF` geometry analyzer, deterministic 3D printing quote calculator, and geometry-aware AI DFM advisor — zero login, zero mesh uploads to a server, and $0 fixed hosting cost.

## Features

- **Zero-Friction 3D Inspection:** Loads a lightweight CC0 sample mesh immediately on first visit, with 3 contrasting built-in test parts (`Overhang Arch`, `Structural Hook`, `Slender Wrench`) and drag-and-drop upload for binary/ASCII `.STL` and `.3MF` files up to 15 MB.
- **Pure Client-Side Geometry Engine (`src/core/`):** Computes exact bounding box, signed/absolute volume (with open-mesh detection), surface area, >45° overhangs, bed contact area, slenderness ratio, build-plate (`220 × 220 × 250 mm`) checks, and suspicious-scale conversion (`× 25.4` / `÷ 1000`) inside a Web Worker.
- **Visual CAD Tools:** Interactive Three.js viewport with an **Overhang Map (>45°)** highlight, **Z-Slice** cross-section inspector, and **6-Axis Auto-Orient** optimizer to reduce overhangs and improve bed adhesion.
- **Deterministic Integer-Cent Pricing:** Closed catalog of 5 FDM materials (`PLA`, `PETG`, `ABS`, `ASA`, `TPU`), transparent shell + infill + deterministic support (>15% overhang) formulas, integer-cent arithmetic, total-order minimum price, and a calibration drawer (`localStorage` + `pricing.config.json` export, `USD` / `BRL`).
- **Geometry-Aware AI DFM Advisor (Least Agency):** Optional single-shot recommendation via `/api/recommend` (3 quick-use chips or up to 280 chars + optional opt-in JPEG viewport snapshot). The LLM never calculates prices, weight, or print time — it only suggests closed-catalog parameters and DFM warnings, with clean fallback to 100% manual mode if unconfigured or rate-limited.
- **Actionable Exports & Offline PWA:** Copy formatted quote summaries for WhatsApp/email, export JSON or technical PDF quotes, switch `EN / PT-BR`, and install as an offline-capable PWA.

## Architecture

```mermaid
flowchart LR
  User["User (Browser)"] --> UI["src/ui/ (React + Three.js + Web Worker + PWA)"]
  UI --> Core["src/core/ (Pure TS: STL Parser + Geometry + Pricing + Zod)"]
  UI --> LS["localStorage (calibration + locale)"]
  UI -- "POST JSON (telemetry + <=280 chars + opt-in JPEG)" --> Fn["functions/api/recommend.ts"]
  Fn -- "Origin + Zod + 10s Timeout" --> LLM["Google AI Studio (Gemini Free Tier) / OpenAI-compatible"]
```

## Quickstart

```bash
pnpm install
pnpm test
pnpm dev
```

- `pnpm dev` — runs Vite on `http://localhost:5173` (includes a local dev proxy to `/api/recommend`; manual calculator works without any API key).
- `pnpm dev:cf` — builds and runs `wrangler pages dev dist` to test the production bundle with Cloudflare Pages Functions.
- `pnpm typecheck && pnpm lint && pnpm test && pnpm build` — runs all quality gates.

## Google AI Studio & Cloudflare Pages Setup ($0 Fixed Cost)

1. Create a free API key at [Google AI Studio](https://aistudio.google.com/apikey) (no billing required).
2. Copy `.env.example` to `.env` (never commit `.env`) and set `LLM_API_KEY`.
3. To use an OpenAI-compatible endpoint or local Ollama, set `LLM_PROVIDER=openai-compatible`, `LLM_BASE_URL`, and `LLM_MODEL`.
4. When deploying to **Cloudflare Pages**:
   - Build command: `pnpm build` · Output directory: `dist`
   - Add `LLM_API_KEY` (and optional `ALLOWED_ORIGINS`) as server-side environment variables.
   - Enable a free **Cloudflare WAF Rate Limiting** rule on `/api/recommend` to protect your free-tier quota.

## Privacy & Security Guarantees

- **Zero mesh uploads:** `.STL` and `.3MF` files stay strictly in browser memory (`.3MF` decompression is capped at 64 MB against ZIP bombs).
- **Zero PII / accounts / tracking cookies:** No database, no login, and no API keys in the browser bundle.
- **Strict API boundary:** `/api/recommend` enforces `POST` + `application/json`, `Origin`/`Referer` allowlisting, payload size caps (4 KB text / 160 KB multimodal), linear O(n) JPEG magic-byte validation, Zod input/output schemas, `max_tokens <= 350`, and a `10s` timeout.

## Documentation & Licenses

- [docs/SPEC.md](docs/SPEC.md) — Product specification, formulas, and acceptance criteria
- [docs/PLAN.md](docs/PLAN.md) — Architecture, module boundaries, and security contracts
- [docs/TASKS.md](docs/TASKS.md) — Vertical-slice backlog
- [docs/DECISIONS.md](docs/DECISIONS.md) — Architecture Decision Records (`D-001`–`D-008`)
- [DESIGN.md](DESIGN.md) — Visual tokens (WCAG 2.2 AA), Figma plan, and logo prompt
- [public/samples/LICENSES.md](public/samples/LICENSES.md) — CC0/MIT licenses for the 3 procedural sample `.STL` files
- [LICENSE](LICENSE) — MIT License
