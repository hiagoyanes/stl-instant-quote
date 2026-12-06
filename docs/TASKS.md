# TASKS — Kanban do Projeto (`STL Instant Quote`)

> Cada tarefa é uma **fatia vertical pequena e verificável** ligada a `docs/SPEC.md` e `docs/PLAN.md`.

## Backlog
- [ ] **T-013 — Auditoria visual final em navegador real + GIF/screenshots no `README.md`**
  - *Pronto quando:* viewports `320px`, `390px`, `768px`, `1024px` e `1440px` auditados em navegador real após deploy/dev local, e screenshot/GIF limpo adicionado ao `README.md`.
- [ ] **T-014 — (Débito técnico opcional / `ponytail`) Modularizar `StlViewer.tsx` (1.513 LOC) e `App.tsx` (775 LOC)**
  - *Pronto quando:* somente se houver nova evolução pesada no viewer/estado, extrair helpers de cena Three.js mantendo 100% dos testes e comportamento visual sem regressão.

## Em Progresso
_(Nenhuma tarefa em andamento)_

## Bloqueado / Aguardando Aprovação
_(Nenhum bloqueio)_

## Feito
- [x] **T-000** — Bootstrap inicial do scaffold (`sdd-init`), `.githooks/pre-commit`, `.ai-memory.toml` e scripts `ai-jail`
- [x] **T-001** — Executar `sdd-planner` (Modo Briefing) para fechar `docs/SPEC.md`, `docs/PLAN.md`, `docs/TASKS.md`, `docs/DECISIONS.md` e `DESIGN.md`
- [x] **T-002** — Bootstrap do projeto (Vite + React + TS strict + Tailwind + Vitest + LICENSE MIT + `.env.example`)
- [x] **T-003** — Parser STL puro (`src/core/stl-parser.ts`) + testes Vitest
- [x] **T-004** — Motor geométrico (`src/core/geometry.ts`) + testes Vitest
- [x] **T-005** — Motor de precificação, catálogo e schemas (`src/core/pricing.ts`, `pricing.config.json`, `schemas.ts`) + testes Vitest
- [x] **T-006** — Gerador de 3 peças `.STL` CC0 próprias (`scripts/generate-samples.mjs`, `public/samples/LICENSES.md`) + testes Vitest
- [x] **T-007** — Design System, tokens WCAG 2.2 AA e ícones PWA (`DESIGN.md`, `src/index.css`, `scripts/generate-pwa-icons.mjs`)
- [x] **T-008** — Viewer 3D interativo (`src/ui/StlViewer.tsx`: Three.js, Z-up→Y-up, mapa de overhangs >45°, fatia Z, auto-orientação, `.STL` + `.3MF` em Web Worker)
- [x] **T-009** — Painel de Orçamento, Calibração, Fórmulas, PDF & Exportação (`QuotePanel`, `CalibrationDrawer`, `FormulaModal`, `quote-pdf.ts`, `EN / PT-BR`)
- [x] **T-010** — Cloudflare Pages Function `/api/recommend` + testes de contrato (Gemini Free Tier + OpenAI-compatible + snapshot JPEG opt-in + Zod + Origin guard)
- [x] **T-011** — UI do Consultor DFM com IA (`src/ui/DfmAdvisor.tsx`) + degradação graciosa
- [x] **T-012** — Auditoria pós-AI Studio, higiene (`bun.lock`, `.jpg`s em `public/`, `workbox-window`, fix `openai-compatible`), sync de docs e `README.md` para GitHub
