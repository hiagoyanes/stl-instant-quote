# PLAN — Arquitetura & Plano Técnico (`STL Instant Quote`)

> **Status:** Aprovado e sincronizado com o código entregue (`D-007`, `D-008`)

## 1. Enquadramento & Riscos
- **Perfil de Risco:** `P2`
- **Overlays Ativos:** `UI/UX, SEO`
- **Gatilhos de Risco Elevado:**
  - **Exposição externa:** 1 endpoint serverless público (`/api/recommend`) sujeito a abuso de cota e prompt injection.
  - **Autonomia IA:** Mitigada por *Least Agency* (single-shot estruturado, enums fechados, zero cálculo financeiro no LLM, zero ferramentas).
  - **Parsing de entrada não confiável:** Arquivos `.STL` binários/ASCII arbitrários de até 15 MB processados em memória no navegador.

## 2. Stack & Dependências (Princípio `ponytail` / YAGNI)
- **Gerenciador / Runtime:** `pnpm` · TypeScript (`strict: true`) · Node 22+
- **Frontend:** `Vite` + `React` + `Tailwind CSS` + `Three.js` (`OrbitControls` apenas — **sem** `STLLoader`)
- **Validação & Testes:** `Zod` (fronteira `/api/recommend`, `pricing.config.json` e `localStorage`) + `Vitest`
- **Backend / API:** 1 única Cloudflare Pages Function (`functions/api/recommend.ts`) usando `fetch` nativo (sem SDK pesado de LLM)
- **Persistência:** Stateless (sem banco de dados). `src/core/pricing.config.json` versionado + calibração/idioma em `localStorage`.
- **Deploy / Dev Local:** Cloudflare Pages + Pages Functions (`pnpm dev` roda Vite com calculadora manual instantânea; `pnpm dev:cf` roda `wrangler pages dev` com UI + `/api/recommend`).
- **Justificativa da simplicidade:** Parser `.STL` próprio (~120 linhas em `src/core/stl-parser.ts`) elimina o acoplamento de `src/core/` ao Three.js e evita parsear arquivos de 15 MB duas vezes; `fetch` nativo na Function evita dependências pesadas de SDK; zero banco/auth/billing mantém custo R\$ 0.

## 3. Arquitetura & Fronteiras de Módulos
```mermaid
flowchart LR
  User["Usuário (Browser)"] --> UI["src/ui/ (React + Three.js Viewer)"]
  UI --> Core["src/core/ (STL Parser + Geometry + Pricing + Zod)"]
  UI --> LS["localStorage (calibração + idioma)"]
  UI -- "POST JSON (telemetria + <=280 chars)" --> Fn["functions/api/recommend.ts"]
  Fn -- "Origin + Zod + Timeout 10s" --> LLM["Gemini Free Tier / OpenAI-compatible"]
```

### Módulos e responsabilidades
| Módulo | Responsabilidade | Dependências |
|---|---|---|
| `src/core/stl-parser.ts` | Parse binário e ASCII `.STL` (<= 15 MB) para `Float32Array` (`positions`, `normals`) em Z-up | Zero (TS puro) |
| `src/core/geometry.ts` | Bbox, volume assinado/absoluto, área superficial, overhangs >45°, contato de mesa, esbeltez, alertas de escala e mesa | `stl-parser.ts` |
| `src/core/pricing.ts` | Cálculo determinístico em centavos inteiros, suporte (>15% overhang), `minOrderPrice` no pedido total | `pricing.config.json`, `schemas.ts` |
| `src/core/schemas.ts` | Schemas Zod: `PricingConfig`, `RecommendRequest`, `RecommendResponse`, `GeometryTelemetry` | `zod` |
| `src/core/pricing.config.json` | Catálogo fechado (`PLA`, `PETG`, `ABS`, `ASA`, `TPU`), taxas, densidades e moeda padrão (`USD`) | JSON estático |
| `src/i18n/messages.ts` | Dicionário estático `EN / PT-BR` | Zero |
| `src/ui/*` | Viewer 3D (`StlViewer.tsx`: Three.js, Z-up→Y-up, Overhangs >45°, Z-Slice), `.3MF` parser (`threemf-parser.ts`, limite 64 MB), Web Worker (`stl-worker.ts`), Auto-Orient 6 eixos (`auto-orient.ts`), Quote/Calibration/PDF (`quote-pdf.ts`), PWA (`PwaControls.tsx`), Consultor DFM (`DfmAdvisor.tsx`) | `react`, `three`, `jspdf`, `src/core/` |
| `functions/api/recommend.ts` | Validação `Origin`/Zod, payload text (`4 KB`) ou snapshot JPEG opt-in (`160 KB`, validação linear O(n) + magic bytes), prompt DFM estrito, `fetch` nativo (Gemini + OpenAI-compatible), validação Zod da saída | `zod` |
| `public/_headers` & `.github/workflows/ci.yml` | Headers de segurança HTTP (CSP, `X-Frame-Options`, `nosniff`, `Referrer-Policy`) na Cloudflare Pages e CI reproduzível (`typecheck`, `lint`, `test`, `build`) | Cloudflare Pages / GitHub Actions |
| `scripts/generate-samples.mjs` | Gera os 3 `.STL` CC0 leves (`< 60 KB`) em `public/samples/` | Node built-ins |

### Single Source of Truth de Estado (`eng-03 D3.08`)
- **Memória React (derivado):** `meshData` → `geometryMetrics` → `quoteBreakdown` (calculado de forma pura a partir de `geometryMetrics`, `quoteParams` e `pricingConfig`).
- **Persistido (`localStorage`):** `pricingConfig` customizado e `locale` (`en` | `pt-BR`), sempre validados por Zod na leitura com fallback seguro para o padrão.
- **Efêmero (sessão):** resposta do Consultor DFM IA — exibida em cartão dedicado e **nunca** sobrescreve os parâmetros da calculadora sem clique explícito em **"Aplicar recomendação"**.

### Contratos & Validação de Fronteira (`/api/recommend`)
- **Request (`POST application/json`):** `{ useCase: string (1..280), locale: "en" | "pt", telemetry: { dimensionsMm, volumeCm3, surfaceAreaCm2, overhangAreaPercent, contactAreaCm2, slendernessRatio, exceedsBuildPlate, isOpenMesh } }` (todos os números finitos e dentro de faixas plausíveis via Zod).
- **Response (envelope consistente):**
  - Sucesso (`200`): `{ data: { material, infillPercent, layerHeightMm, printOrientationTip, dfmWarnings, rationale } }` (validado por Zod contra os enums fechados).
  - Erro (`400`/`403`/`429`/`502`/`503`): `{ error: { code, message } }`.
- **Resiliência:** `AbortSignal.timeout(10000)` no `fetch` upstream; zero retries automáticos para não multiplicar consumo da cota gratuita.

## 4. Segurança, Privacidade & Observabilidade
- **Blindagem de `/api/recommend`:**
  - Aceita apenas `POST` com `Content-Type: application/json`.
  - Verifica `Origin`/`Referer` contra `ALLOWED_ORIGINS` (ou same-origin da requisição).
  - Limita `useCase` a `<= 280` caracteres; trava `max_tokens <= 350` e `temperature: 0.2`.
  - System prompt estrito recusando qualquer pedido fora de DFM/impressão 3D.
  - Validação Zod obrigatória na saída do LLM antes de responder ao cliente.
  - Documentar no `README.md` a regra gratuita de **Cloudflare WAF Rate Limiting** + uso de Gemini Free Tier sem billing ativo.
- **Segredos & Configurações:** `.env` fora do Git (protegido por `.gitignore` e `.githooks/pre-commit`). `.env.example` documenta `LLM_PROVIDER`, `LLM_API_KEY`, `LLM_BASE_URL`, `LLM_MODEL` e `ALLOWED_ORIGINS`. Se `LLM_API_KEY` estiver ausente, `/api/recommend` retorna `503` limpo e a UI degrada para modo manual.
- **Logs:** Logs estruturados mínimos na Function (`status`, `latencyMs`, `errorCode`) — zero segredos, zero prompt completo ou PII.

## 5. Design, Figma & Estratégia de Testes
- **Design System & Figma:** ver [DESIGN.md](../DESIGN.md) (tokens WCAG 2.2 AA, biblioteca + 2 telas no Figma Premium e prompt de logo).
- **Pirâmide de Testes:**
  - **Unitários (`Vitest` em `src/core/`):** cubo `10×10×10 mm = 1.00 cm³`, parser binário e ASCII, rejeição > 15 MB e 0 triângulos, malha aberta/normais invertidas, overhangs >45°, contato na mesa, detecção de escala suspeita, aritmética de preços em centavos, `minOrderPrice` no pedido total e schemas Zod.
  - **Contrato (`Vitest` em `functions/api/recommend.ts`):** `fetch` mockado cobrindo `200`, `429`, `500`, timeout, `Origin` bloqueada, payload inválido e JSON malformado do LLM.
  - **Visual / Browser real:** auditoria em `390px`, `768px`, `1024px`, `1440px` (+ checagem `320px` sem overflow horizontal) verificando Canvas 3D, mapa de overhangs, estados assíncronos e contraste.

## 6. Revisão 3 Lentes (Pré-Aprovação)
- [x] **Lente Produto (`eng-01`):** 100% do MVP coberto com critérios observáveis (`CA-01`–`CA-07`), regras financeiras fechadas e anti-escopo respeitado.
- [x] **Lente Arquitetura & YAGNI (`eng-03` + `ponytail`):** parser STL próprio elimina acoplamento ao Three.js e duplo parse; `fetch` nativo elimina SDK pesado; zero DB/auth/billing.
- [x] **Lente Design/UX (`design-taste-frontend` + `impeccable` + Figma):** contraste WCAG 2.2 AA corrigido (`#C2410C` para CTA com texto branco; `#EA580C` para acentos/overhangs), plano Figma Premium enxuto (2 telas) e prompt de logo pronto em `DESIGN.md`.
