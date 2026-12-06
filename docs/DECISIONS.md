# DECISIONS — Registro de Decisões (`STL Instant Quote`)

> Registre cada decisão técnica ou de produto relevante com contexto, alternativas descartadas e consequências.

## D-001 — Bootstrap com Scaffold SDD (`2026-12-06`)
- **Contexto:** Início do projeto usando a estrutura padronizada Spec-Driven Development (`_scaffold-sdd`).
- **Decisão:** Adotar `docs/SPEC.md`, `docs/PLAN.md`, `docs/TASKS.md`, `docs/DECISIONS.md` e `docs/PROGRESS.md` acoplados às skills `eng-00`..`eng-09`, `ponytail`, `humanizer`, `ai-memory` e `ai-jail`.
- **Alternativas descartadas:** Desenvolvimento ad-hoc sem especificação prévia.
- **Consequências:** Nenhuma linha de código de produto é escrita antes da aprovação humana de `SPEC.md` e `PLAN.md`.

## D-002 — Parser STL puro em `src/core/` e convenção Z-up (`2026-12-06`)
- **Contexto:** O briefing exige `src/core/` 100% desacoplado de React/DOM e parsing de arquivos até 15 MB em `< 2s` via `Float32Array`, mas citava `STLLoader` do Three.js.
- **Decisão:** Implementar parser binário e ASCII puro em `src/core/stl-parser.ts` retornando `Float32Array` em convenção **Z-up** (padrão CAD/STL). O viewer `Three.js` apenas envolve o buffer em `THREE.BufferGeometry` e rotaciona `-90°` no eixo X para exibição Y-up.
- **Alternativas descartadas:** Usar `three/examples/jsm/loaders/STLLoader` (acoplaria `src/core/` ao Three.js ou exigiria duplo parse).
- **Consequências:** `src/core/` permanece 100% puro e testável no Vitest; um único parse atende cálculo geométrico e renderização 3D.

## D-003 — Três peças `.STL` CC0 próprias geradas por script (`2026-12-06`)
- **Contexto:** O app precisa carregar uma peça padrão na abertura e oferecer 3 perfis contrastantes (overhangs, carga estrutural, esbeltez) sem risco de licença ou arquivos pesados.
- **Decisão:** Gerar `overhang-arch.stl`, `structural-hook.stl` e `slender-wrench.stl` (`< 60 KB` cada) via `scripts/generate-samples.mjs` sob CC0/MIT, documentados em `public/samples/LICENSES.md`.
- **Alternativas descartadas:** Baixar binários externos de terceiros (risco de licença, tamanho maior e dependência externa).
- **Consequências:** 100% reproduzível, leve (`< 1,5s` no first load) e juridicamente limpo para repositório MIT.

## D-004 — Precificação determinística em centavos, 5 materiais e USD padrão (`2026-12-06`)
- **Contexto:** Regras financeiras e enums fechados precisam estar definidos antes do código (`eng-01 D1.05` e `eng-03 D3.03`).
- **Decisão:** Catálogo fechado de 5 materiais (`PLA`, `PETG`, `ABS`, `ASA`, `TPU`); aritmética interna em centavos inteiros; `minOrderPriceCents` aplicado ao pedido total (`Math.max(unitPriceCents * quantity, minOrderPriceCents)`); moeda padrão `USD` com troca manual para `BRL` na gaveta de calibração, independente do seletor de idioma `EN / PT-BR`.
- **Alternativas descartadas:** Conversão cambial automática ao trocar idioma (criaria valores confusos sem taxa real) ou ponto flutuante para moeda.
- **Consequências:** Zero erro de arredondamento e comportamento previsível para público global e brasileiro.

## D-005 — Least Agency na IA via 1 Cloudflare Pages Function com `fetch` nativo (`2026-12-06`)
- **Contexto:** O consultor DFM precisa rodar a custo R\$ 0, sem expor chaves no navegador e sem risco de alucinar cálculos financeiros.
- **Decisão:** 1 única função serverless (`functions/api/recommend.ts`) single-shot com `fetch` nativo (adaptador Gemini Free Tier + OpenAI-compatible), validação Zod na entrada e saída, guard de `Origin`, `timeout` de `10s`, `max_tokens <= 350` e degradação graciosa para calculadora manual.
- **Alternativas descartadas:** BYOK no front-end (inseguro/atrito), SDKs pesados de LLM ou chat multi-turno.
- **Consequências:** Superfície de ataque mínima, bundle serverless minúsculo e operação 100% funcional mesmo com cota esgotada.

## D-006 — Padronização em `pnpm` e comandos `dev` / `dev:cf` (`2026-12-06`)
- **Contexto:** `vite` sozinho não executa Cloudflare Pages Functions (`functions/api/recommend.ts`).
- **Decisão:** Padronizar `pnpm` nos Comandos Canônicos (`AGENTS.md` e `README.md`), separando `pnpm dev` (Vite puro, calculadora manual imediata) e `pnpm dev:cf` (`wrangler pages dev` para testar UI + `/api/recommend` juntos).
- **Alternativas descartadas:** Mascarar a ausência da Function no `vite` ou exigir `wrangler` para qualquer edição de UI.
- **Consequências:** Fluxo local rápido e explícito para contribuidores.
