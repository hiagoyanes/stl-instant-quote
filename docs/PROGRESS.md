# PROGRESS — Memória Viva (`STL Instant Quote`)

- **Última atualização:** 2026-12-17
- **Fase atual:** Cinco fatias locais de engenharia client-side. A demo pública continua na versão anterior.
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

## Apresentação antes da demo pública

- A importação ganhou destaque no cabeçalho e o resumo do orçamento passou a usar fundo grafite.
- O README reúne as decisões de engenharia, uma captura do produto e o badge do workflow `CI`. A mesma [capa](../public/og-image.jpg) está configurada no Open Graph do site.
- Verificação local em 2026-12-07 com `pnpm typecheck`, `pnpm lint`, `pnpm test` (53/53) e `pnpm build`. Chromium verificado em 320, 390, 768, 1024 e 1440 px em EN e PT-BR, com teste de foco na importação e do toggle de overhangs no desktop.
- A imagem do Open Graph usa uma URL absoluta do repositório. A visualização pelos serviços externos depende da capa chegar à `main`. A capa personalizada do Social preview do GitHub é configurada separadamente.

## Demo pública em 2026-12-16

- [Cloudflare Pages](https://stl-instant-quote.pages.dev/) com envio direto de `dist/` gerado por `VITE_STATIC_DEMO=true pnpm build`. Sem Functions ou chave de IA. Publicações futuras exigem novo envio.
- Novo símbolo baseado no arco de exemplo, ícones de instalação, capa, seletor de modelo, controles de orçamento, painel de custos e total fixo no celular.
- `pnpm lint`, `pnpm typecheck`, `pnpm test` (53/53) e ambos os builds passaram. Vite avisou sobre o tamanho do pacote principal.
- Chromium na URL pública em 320, 390, 768, 1024, 1200 e 1440 px. Sem estouro horizontal detectado. Troca de modelo, material, idioma, quantidade e abertura da configuração de custos verificadas.

## Engenharia client-side em 2026-12-17

- D-009 a D-013 cobrem fontes e CSP, topologia e lotes, STL binário, placas 3MF e orientação manual. Sem serviço adicional ou mudança de contrato do consultor.
- O exemplo Structural Hook contém duas arestas com incidência quatro. O teste agora verifica esse diagnóstico e preserva o STL original.
- Cada fatia passou por `pnpm typecheck && pnpm lint && pnpm test && pnpm build`. A sequência de testes aprovados foi 54, 56, 58, 61 e 63. A suíte final tem 11 arquivos, incluindo os 14 testes de contrato da Function.
- Chromium via Playwright sobre Vite Preview com a CSP de produção em 1440 × 900 e 390 × 844 com toque emulado. Após instalação do service worker, recarga offline, importação de STL, seleção entre duas placas de um 3MF sintético com DEFLATE, EN/PT-BR, Esc, seleção de face, restauração e troca de placa durante a seleção. O STL da placa 2 tinha 48 triângulos, 2.484 bytes e Z mínimo zero. Sem erros de console ou requisições externas. O teste detectou um WOFF2 pequeno embutido no CSS e o build passou a emitir todas as fontes como arquivos.
- Build final com 256.198 de 271.360 bytes gzip na entrada e 43 itens em precache (2.387,13 KiB). O Vite avisa que Three.js tem 500,82 kB minificados antes de gzip. Mantivemos o aviso padrão.
- Também verificamos ×1000 seguido de Auto-Orient nos dois tamanhos. Na placa 2, a seleção manual mudou os overhangs de 25,8% para 5,4%. O painel mostrou duas mesas para 12 peças, com capacidade de oito por mesa.
