# TASKS — Kanban do Projeto (`STL Instant Quote`)

> Cada tarefa é uma **fatia vertical pequena e verificável** ligada a `docs/SPEC.md` e `docs/PLAN.md`.

## Backlog
- [ ] **T-007 — Figma Premium (biblioteca + 2 telas) e tokens CSS/Tailwind**
  - *Pronto quando:* biblioteca de tokens/componentes e protótipos Desktop + Mobile (`390px`) criados conforme `DESIGN.md`, e tokens WCAG 2.2 AA aplicados no Tailwind/CSS.
- [ ] **T-008 — Viewer 3D interativo + First Load + Upload (`src/ui/StlViewer.tsx`)**
  - *Pronto quando:* `overhang-arch.stl` carrega automaticamente em `< 1,5s`, mesa `220×220 mm` renderizada (Z-up→Y-up), toggle "Mapa de Overhangs (>45°)" pinta faces críticas, seletor das 3 peças e drag-and-drop até 15 MB funcionam.
- [ ] **T-009 — Painel de Orçamento, Calibração, Fórmulas & Exportação (`src/ui/`)**
  - *Pronto quando:* seletores de material/infill/layer/qty atualizam breakdown em tempo real; gaveta "Calibrar custos" persiste em `localStorage` e baixa `pricing.config.json`; modal "Como calculamos", alerta de escala (`× 25.4` / `÷ 1000`), "Copiar resumo", "Exportar JSON" e toggle `EN / PT-BR` funcionam.
- [ ] **T-010 — Cloudflare Pages Function `/api/recommend` + testes de contrato**
  - *Pronto quando:* `functions/api/recommend.ts` valida `Origin`, `Content-Type` e payload via Zod, chama Gemini Free Tier ou OpenAI-compatible via `fetch` nativo (`timeout 10s`), valida saída Zod e passa nos testes de contrato (incluindo `429`, `500`, timeout e ausência de chave).
- [ ] **T-011 — UI do Consultor DFM com IA (`src/ui/DfmAdvisor.tsx`)**
  - *Pronto quando:* 3 chips prontos + input `<= 280` chars enviam telemetria JSON, exibem `dfmWarnings`, `printOrientationTip` e `rationale`, botão "Aplicar recomendação" atualiza a calculadora e erros/offline degradam graciosamente.
- [ ] **T-012 — Acabamento OSS, SEO/OpenGraph, `README.md` e Auditoria Visual**
  - *Pronto quando:* meta tags OpenGraph configuradas, `README.md` em inglês revisado com `humanizer` (Mermaid, benchmark vs. slicer, Quickstart, guia WAF Rate Limit) e auditoria visual aprovada em navegador real (`390px`, `768px`, `1024px`, `1440px` e `320px`).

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
