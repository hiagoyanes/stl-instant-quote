# PROGRESS — Memória Viva (`STL Instant Quote`)

- **Última atualização:** 2026-12-06
- **Fase atual:** Milestone 2 + Auditoria pós-AI Studio concluídos (`T-007`–`T-012`) → pronto para push no GitHub e deploy na Cloudflare Pages
- **Perfil de risco:** `P2`

## Marcos Concluídos
- [x] **2026-12-06 — Bootstrap (`sdd-init`)**: estrutura inicial configurada, `.githooks/pre-commit` ativado, `.ai-memory.toml` configurado e commit checkpoint criado.
- [x] **2026-12-06 — Planejamento SDD (`sdd-planner`)**: `docs/SPEC.md`, `docs/PLAN.md`, `docs/TASKS.md`, `docs/DECISIONS.md`, `DESIGN.md` e `AGENTS.md` fechados com revisão 3 lentes; aprovado pelo fundador.
- [x] **2026-12-06 — Milestone 1 (`T-002`–`T-006`)**: bootstrap Vite/React/TS/Tailwind/Vitest, parser `.STL` puro (`src/core/stl-parser.ts`), motor geométrico (`src/core/geometry.ts`), precificação em centavos + schemas Zod (`src/core/pricing.ts`, `schemas.ts`, `pricing.config.json`) e 3 peças CC0 (`public/samples/`).
- [x] **2026-12-06 — Milestone 2 & Auditoria (`T-007`–`T-012`)**: UI completa (Viewer 3D, Overhangs >45°, Z-Slice, Auto-Orient, `.3MF`, Web Worker, Quote/Calibration, PDF, PWA, `/api/recommend` + DFM Advisor), higiene de build (`bun.lock` e 2,86 MB de `.jpg` removidos, `workbox-window` adicionado), correção de `openai-compatible`/`LLM_BASE_URL` e `README.md` pronto para GitHub.

## Evidências de Verificação Recentes
- `pnpm typecheck`: 0 erros.
- `pnpm lint`: 0 erros.
- `pnpm test`: **9 arquivos, 53/53 testes passando** (`Vitest`, incluindo testes de contrato de `/api/recommend`, `.3MF`, auto-orient, PDF e `src/core/`).
- `pnpm build`: build de produção Vite + PWA (`sw.js`, `manifest.webmanifest`, `stl-worker`) concluído sem erros e sem arquivos `.jpg` residuais em `dist/`.
- Auditoria visual em navegador real (`T-013`): **verificada** em `1440×900`, `768×1024`, `390×844` e `320×568` (zero erros de console; todos os fluxos interativos OK; corrigidos clipping em `320px` no header/toolbar, truncamento de `Dimensions` em `TelemetryBar` e padding do contador `0 / 280` em `DfmAdvisor`).
- `env-check` (no sandbox): `git`, `node`, `pnpm`, `python3`, `gh`, `ai-jail` e `ai-memory` presentes no PATH.
- `git status` / `.gitignore` / `.githooks/pre-commit`: `.gitignore` protege `.env` e `.env.*` (preservando `!.env.example`), hook local ativado via `core.hooksPath=.githooks` e commit checkpoint criado sem arquivos sensíveis.
- `ai-memory` / `ai-jail`: `.ai-memory.toml` configurado para `default/stl-instant-quote`. No sandbox, `curl -fsS http://127.0.0.1:49374/healthz` retornou HTTP `400` e `~/.config/ai-jail/config.toml` / `~/.config/stl-instant-quote/ai-memory-*.key` não foram encontrados (NÃO VERIFICADO no host).
- Cadeia de skills: todas as skills requeridas (`eng-00`..`eng-09`, `eng-independent-auditor`, `ponytail`, `humanizer`, `design-taste-frontend`, `impeccable`, `product-marketing`, `seo-audit`, `copywriting`, `ai-memory-*`, `sdd-planner`) e o plugin MCP `figma` estão carregados no catálogo.

## Próximos Passos / Handoff
1. Rodar `sdd-planner` (interativo no chat ou colando o briefing exportado de `tools/planner.html`).
2. Aprovar `docs/SPEC.md`, `docs/PLAN.md` e `docs/TASKS.md`.
3. Conectar o repositório remoto no GitHub quando desejar:
   ```bash
   git remote add origin <URL_DO_REPOSITORIO>
   git push -u origin main
   ```
