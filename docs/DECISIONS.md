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

## D-007 — Integração de recursos v0.2 vindos do Google AI Studio (`2026-12-06`)
- **Contexto:** Durante a fase de implementação da UI no Google AI Studio, foram entregues além do MVP base: parser `.3MF` client-side (com trava de 64 MB contra ZIP-bomb), Web Worker para parsing/geometria, auto-orientação em 6 eixos (`src/ui/auto-orient.ts`), inspeção por fatia Z no viewer, snapshot JPEG opt-in no `/api/recommend` (máx. 160 KB com validação linear O(n) de Base64 e magic bytes `FF D8 FF`), exportação de orçamento técnico em PDF (`jspdf`) e suporte offline PWA (`vite-plugin-pwa`).
- **Decisão:** Manter todos os recursos entregues que passaram na auditoria de segurança/testes (53/53 testes no Vitest), preservando `src/core/` 100% puro e a separação rígida entre IA e matemática financeira.
- **Alternativas descartadas:** Descartar funcionalidades já testadas e úteis para o usuário final.
- **Consequências:** O escopo funcional supera o MVP original mantendo custo R\$ 0, zero upload de malhas e validação estrita nas fronteiras.

## D-008 — Auditoria, higiene de build e correções pós-AI Studio (`2026-12-06`)
- **Contexto:** A auditoria técnica identificou `bun.lock` duplicado, 6 screenshots `.jpg` (~2,86 MB) em `public/assets/aistudio/` sendo copiados para `dist/`, `vite-plugin-pwa` em `dependencies` sem `workbox-window` (quebrando `pnpm build` na Cloudflare Pages), `.env.example` sem comentários, `vite.config.ts` expondo `0.0.0.0:3000`, e bug em `functions/api/recommend.ts` onde `LLM_PROVIDER=openai-compatible` caía silenciosamente no Gemini e `LLM_BASE_URL` terminando em `/chat/completions` duplicava o path.
- **Decisão:** Remover `bun.lock` e `public/assets/aistudio/`, mover `vite-plugin-pwa` + adicionar `workbox-window` em `devDependencies`, padronizar `vite.config.ts` na porta `5173`, restaurar `.env.example`, substituir `innerHTML` por `replaceChildren()` em `StlViewer.tsx` e corrigir `functions/api/recommend.ts` com teste de contrato dedicado.
- **Consequências:** `pnpm typecheck`, `pnpm lint`, `pnpm test` (53/53) e `pnpm build` passam sem erros e o deploy na Cloudflare Pages fica livre de falhas e bloat.

## D-009 — Offline e orçamento de entrada
O precache inclui Inter e JetBrains Mono locais. A CSP limita scripts, fontes e formulários à própria origem. O primeiro acesso exige rede até a instalação do service worker. Com Three.js separado, a entrada mediu 250.514 bytes gzip. O build soma cada chunk JS inicial e suas importações estáticas uma vez e falha acima de 265 KiB (271.360 bytes), com cerca de 8% de margem. Workers e imports dinâmicos ficam fora da soma.

## D-010 — Topologia e lotes
A análise solda vértices em uma grade de 1 µm e limita a contagem a 250 mil triângulos. O contrato do consultor mantém isOpenMesh. O lote estima uma grade de caixas XY com 10 mm entre cópias e giro uniforme de 90°. Não altera preços nem simula encaixe de contornos.

## D-011 — STL binário
O download usa os vértices da orientação ativa e aplica a escala uma vez. Centraliza XY e apoia a base antes de arredondar para float32. Recalcula normais a partir dos vértices gravados. O STL contém apenas geometria, sem parâmetros do projeto.

## D-012 — Projetos 3MF
Mantemos o leitor ZIP com DEFLATE nativo e usamos saxes para processar XML em fluxo de eventos. Limites globais de 1.000 entradas, 64 MiB, razão 100:1, profundidade XML 64, 1 milhão de vértices, 500 mil triângulos inclusive após expansão, 10 mil objetos e 50 mil referências. O worker prepara as placas imprimíveis uma vez. Cada seleção recupera a orientação e a escala originais. Modificadores ficam fora da conta e volumes negativos exigem STL com os recortes aplicados.

## D-013 — Seleção de face
O índice BVH indireto preserva a ordem dos triângulos usada no mapa de overhangs. Um worker temporário constrói o índice e recalcula a geometria. A normal local voltada para a câmera define uma rotação até −Z. A composição com a orientação atual sempre parte dos vértices originais. Esc, cancelamento e troca de peça encerram o worker. O apoio usa o menor Z da peça inteira, inclusive ao selecionar uma face reentrante.
