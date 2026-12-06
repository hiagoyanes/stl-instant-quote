# SPEC — STL Instant Quote

> **Status:** Pronto para aprovação humana (Gate G1)

## 1. Por quê — Problema, Atores & Pressure-Test
- **Resumo em 1 frase:** Motor open-source (MIT) de análise geométrica 3D (`.STL`), orçamento paramétrico instantâneo no navegador e consultor DFM de materiais com IA consciente da geometria — zero login, zero upload de arquivo para servidor e custo fixo R\$ 0.
- **Problema real (JTBD):** Quando um maker, projetista ou dono de birô de impressão 3D recebe um arquivo `.STL` acompanhado de um pedido vago ("preciso de uma peça resistente para usar no carro"), ele precisa estimar rapidamente o custo e identificar riscos de impressão e material adequado para triar o pedido, mas hoje perde tempo abrindo fatiadores pesados manualmente, fazendo contas em planilhas e traduzindo requisitos leigos em parâmetros de engenharia.
- **Evidência vs. Hipóteses:**
  - **Fatos observados:** Ferramentas pagas (AutoQuote3D, Digifabster, Phasio) validam a dor de reduzir o tempo de cotação; projetos open-source existentes exigem fatiador pesado no servidor ou são calculadoras simples de volume sem inteligência DFM; o fundador prioriza construção solo com risco zero (financeiro, jurídico e de segurança), portfólio técnico forte e adoção sem atrito.
  - **Hipóteses a validar:** (1) Unir análise geométrica client-side (overhangs >45° e área de contato na mesa), visualização do mapa de overhangs e consultor DFM com IA cria um diferencial tangível para comunidades técnicas (GitHub, Reddit `r/3Dprinting`, LinkedIn, TabNews); (2) Carregar uma peça CC0 automaticamente na abertura + chips prontos de uso reduz a fricção para visitantes sem conta; (3) O repositório open-source pode validar demanda futura para um widget comercial/open-core sem comprometer o fundador agora.
- **Atores:**
  - **Primário (Visitante / Maker / Recrutador / Cliente final):** Acessa a demo online sem cadastro e sem colar chave de API; vê um `.STL` carregado automaticamente ao abrir a página, testa a IA DFM em 1 clique ou arrasta seu próprio `.STL` (100% no navegador).
  - **Operador / Dev (Self-host):** Clona o repositório MIT, calibra custos na interface (exportando `pricing.config.json`) e, se quiser IA no próprio deploy, configura a chave via `.env` no servidor — nunca no navegador.
  - **Externos:** API de LLM configurada exclusivamente no servidor (`/api/recommend`) via free tier sem cartão (Google Gemini API Free Tier como padrão, ou provedor OpenAI-compatible/Ollama local via `.env`). Sem gateway de pagamento, banco de dados ou autenticação.
- **Pressure-Test (Simplicidade & Critério de Parada):**
  - *Build vs. Buy vs. Simplify:* Em vez de servidor com CuraEngine/PrusaSlicer CLI, banco de dados, login ou BYOK inseguro no front-end, todo o parsing `.STL`, análise vetorial e cálculo financeiro rodam em TypeScript puro no navegador (`src/core/`).
  - *Versão 10× mais simples:* `src/core/` sem dependência de React/Three.js + 1 única Cloudflare Pages Function (`/api/recommend`, ~40–60 linhas) no free tier, com degradação graciosa para calculadora 100% manual quando a cota acabar ou sem chave configurada.
  - *Least Agency:* 100% da geometria e da matemática financeira fica em código determinístico; o LLM atua apenas em chamada single-shot estruturada para sugerir parâmetros dentro de enums fechados e alertas DFM.
  - *Critério de pivô/abandono (Kill Criteria):* Publicar demo estável em 7–10 dias com custo R\$ 0 e testes unitários passando em `src/core/`. Após 30 dias de divulgação orgânica, avaliar estrelas, feedbacks técnicos e issues para decidir entre evoluir para v0.2 (`.3MF`, Vision DFM, auto-orientação) ou encerrar como peça sólida de portfólio.

## 2. O quê — MVP Vertical & Anti-Escopo
### MVP (Walking Skeleton — fatia ponta a ponta)
1. **Zero-Friction First Load:** Ao abrir a URL, um modelo `.STL` CC0 próprio (`overhang-arch.stl`, `< 60 KB`) carrega automaticamente no visualizador 3D interativo (`Three.js`), exibindo dimensões (`X × Y × Z` em mm), volume (cm³), área superficial (cm²), % de overhangs >45°, área de contato na mesa (cm²) e o orçamento discriminado.
2. **Upload Client-Side + 3 Peças CC0 Embutidas:** O usuário pode arrastar seu próprio `.STL` (binário ou ASCII até 15 MB, 100% na memória do navegador) ou alternar entre 3 peças CC0 próprias de perfis contrastantes (`overhang-arch.stl` — overhangs; `structural-hook.stl` — carga/cisalhamento; `slender-wrench.stl` — esbeltez/empenamento).
3. **Inspeção Visual + Cálculo Determinístico (`src/core/`):** Toggle **"Mapa de Overhangs (>45°)"** pintando faces críticas no 3D; seletores de material, preenchimento (%), altura de camada e quantidade recalculam peso, tempo e custos em tempo real a partir de `pricing.config.json`. Inclui gaveta discreta **"Calibrar custos"** (salva em `localStorage` com botão para baixar o `pricing.config.json` customizado) e modal/popover **"Como calculamos"** explicando as fórmulas.
4. **Consultor DFM com IA Consciente da Geometria:** O usuário descreve o uso da peça em até 280 caracteres ou clica em 1 de 3 chips prontos (*"Suporte no painel do carro sob sol"*, *"Peça mecânica sob carga"*, *"Item decorativo interno"*). O front-end envia para `/api/recommend` apenas o texto curto + telemetria geométrica JSON + idioma (`en`/`pt`). A IA retorna JSON estruturado validado via Zod (`material`, `infillPercent`, `layerHeightMm`, `printOrientationTip`, `dfmWarnings[]`, `rationale`) com botão **"Aplicar recomendação"**.
5. **Saída Acionável:** Breakdown transparente de custos + alertas DFM + botões **"Copiar resumo do orçamento"** (formatado para WhatsApp/e-mail) e **"Exportar JSON"**.

### Anti-Escopo Explícito (NÃO entra nesta versão)
- Login, contas de usuário, autenticação, banco de dados ou coleta de PII.
- BYOK no front-end (campo para o usuário colar chave de API).
- Monetização, checkout, Pix, Stripe, painel admin web, multi-tenancy ou integração com API do WhatsApp.
- Fatiamento real em servidor (CuraEngine/PrusaSlicer CLI), geração de G-code, FEA ou reparo automático de malha.
- Formatos `.3MF`, `.STEP`, `.IGES`, `.OBJ` (roadmap v0.2).
- Chat livre multi-turno com a IA (proibido — IA é estritamente single-shot estruturado).
- Web Workers complexos, auto-orientação 3D completa e Vision LLM por screenshot (roadmap v0.2).

## 3. Regras de Negócio, Glossário & Exceções
- **Glossário do domínio:**
  - **Convenção Z-up:** Todo cálculo em `src/core/` assume eixo Z vertical (padrão CAD/STL). A rotação para Y-up ocorre exclusivamente na camada de exibição `Three.js`.
  - **Overhang (>45°):** Triângulo cuja normal unitária satisfaz `normal.z < -0.7071` (`-cos 45°`), excluindo faces apoiadas na mesa (`z <= minZ + 0.5 mm`).
  - **Área de contato na mesa (`contactAreaCm2`):** Soma das áreas dos triângulos com `normal.z < -0.95` e vértices em `z <= minZ + 0.5 mm`.
  - **Razão de esbeltez (`slendernessRatio`):** `max(dimX, dimY, dimZ) / max(0.1, min(dimX, dimY, dimZ))`.
  - **Mesa padrão:** `220 × 220 × 250 mm` (`X × Y × Z`).
  - **Centavos inteiros:** Todo valor monetário é calculado internamente como inteiro em centavos (`Math.round` no fechamento de cada termo), evitando imprecisão de ponto flutuante.
- **Regras obrigatórias:**
  - `RN-01` (**Separação IA vs. Matemática**): O LLM nunca calcula preço, massa ou tempo. Ele apenas sugere parâmetros dentro dos enums fechados de `pricing.config.json` e recomendações DFM. Toda matemática ocorre em `src/core/pricing.ts`.
  - `RN-02` (**Catálogo fechado**): 5 materiais FDM (`PLA`, `PETG`, `ABS`, `ASA`, `TPU`); preenchimento `10%–100%` (presets `[15, 20, 30, 50, 80, 100]`); altura de camada `[0.12, 0.16, 0.20, 0.28]` mm; quantidade inteira `1–999`.
  - `RN-03` (**Fórmula paramétrica determinística**):
    - `shellVolumeCm3 = min(totalVolumeCm3, surfaceAreaCm2 * effectiveWallThicknessCm)` (padrão: 3 perímetros × 0,4 mm = `0.12 cm`).
    - `innerVolumeCm3 = max(0, totalVolumeCm3 - shellVolumeCm3)`.
    - `effectiveVolumeCm3 = shellVolumeCm3 + innerVolumeCm3 * (infillPercent / 100)`.
    - `supportVolumeCm3 = overhangAreaPercent > 15 ? effectiveVolumeCm3 * min(0.35, (overhangAreaPercent - 15) * 0.008) : 0`.
    - `massGrams = (effectiveVolumeCm3 + supportVolumeCm3) * material.densityGCm3`.
    - `printTimeHours = ((effectiveVolumeCm3 + supportVolumeCm3) / volumetricFlowCm3PerHour(layerHeightMm)) * surfaceComplexityFactor`.
    - `unitCostCents = filamentCostCents + energyCostCents + depreciationCostCents`.
    - `unitPriceCents = Math.round(unitCostCents * (1 + failureRate) * marginFactor)`.
    - `totalPriceCents = Math.max(unitPriceCents * quantity, minOrderPriceCents)` (pedido mínimo aplicado ao pedido total).
  - `RN-04` (**Moeda & Idioma**): Moeda padrão `USD` na abertura, com troca manual para `BRL` na gaveta de calibração (independente do seletor de idioma `EN / PT-BR`, sem conversão cambial implícita).
  - `RN-05` (**Unidades e Escala**): Assume milímetros (mm). Se `maxDim < 5 mm` ou `maxDim > 1000 mm`, exibe alerta de escala suspeita com ação rápida de conversão (`× 25.4` pol→mm ou `÷ 1000` m→mm).
  - `RN-06` (**Disclaimer obrigatório**): Aviso discreto e visível de que a estimativa é paramétrica/aproximada e a recomendação DFM é assistida por IA, não substituindo fatiador final nem engenharia estrutural.
- **Fluxos de exceção:**
  - **Entrada inválida:** Arquivo não-`.STL`, corrompido, `0` triângulos ou `> 15 MB` é rejeitado client-side antes da renderização com mensagem clara e acionável.
  - **Malha aberta / normais invertidas:** Quando o volume assinado for `<= 0` ou inconsistente, usa `Math.abs(signedVolume)` e exibe badge discreto *"Malha aberta — estimativa aproximada"*.
  - **Excede mesa (`220 × 220 × 250 mm`):** Mantém cálculo ativo, destaca visualmente na grade 3D e envia `exceedsBuildPlate: true` ao consultor IA.
  - **Falha externa em `/api/recommend` (`429`, `500`, timeout ou sem `LLM_API_KEY`):** Exibe aviso claro de indisponibilidade/cota e mantém a calculadora manual 100% funcional.

## 4. Critérios de Aceite (Observáveis)
- [ ] `CA-01`: Dado um visitante abrindo a URL sem subir arquivo, quando a página carrega, então `overhang-arch.stl` renderiza em 3D com métricas geométricas e orçamento calculado em `< 1,5s`.
- [ ] `CA-02`: Dado um arquivo `.STL` válido (binário ou ASCII) de até 15 MB, quando o usuário arrasta para o dropzone, então o parsing em `Float32Array` e o cálculo concluem em `< 2s` sem travar a interface.
- [ ] `CA-03`: Dado o módulo `src/core/`, quando `pnpm test` roda no Vitest, então todos os testes unitários passam validando: cubo `10×10×10 mm = 1.00 cm³`, parser binário e ASCII, malha aberta/invertida, overhangs >45°, contato de mesa, escala suspeita, aritmética em centavos, `minOrderPrice` e schemas Zod.
- [ ] `CA-04`: Dado `/api/recommend` retornando `429`, `500`, timeout (`> 10s`) ou sem `LLM_API_KEY`, quando o usuário aciona o consultor IA, então a UI exibe mensagem recuperável e a calculadora manual segue 100% operacional.
- [ ] `CA-05`: Dado um `.STL` com maior dimensão `< 5 mm` ou `> 1000 mm`, quando carregado, então a UI exibe alerta de escala suspeita com botão de conversão (`× 25.4` ou `÷ 1000`) que recalcula dimensões e orçamento.
- [ ] `CA-06`: Dado um `.STL` maior que `220 × 220 × 250 mm`, quando carregado, então a UI mantém o orçamento, destaca o alerta na mesa 3D e envia `exceedsBuildPlate: true` à IA.
- [ ] `CA-07`: Dado o app aberto em `390px` (mobile) e `1440px` (desktop), quando o usuário alterna `EN / PT-BR` e o toggle de Overhangs, então não há overflow horizontal e todas as ações permanecem acessíveis.

## 5. Requisitos Não-Funcionais Mensuráveis
- **Latência / Performance:** First load `< 1,5s`; parsing `.STL` até 15 MB `< 2s`; timeout fixo de `10s` no upstream de `/api/recommend`.
- **Privacidade / LGPD / Segurança:** Perfil `P2`. Zero PII, zero contas, zero cookies de rastreamento, zero upload de `.STL` para servidor; `LLM_API_KEY` estritamente em variável de ambiente no servidor.
- **Acessibilidade / Compatibilidade:** WCAG 2.2 AA (contraste mínimo `4.5:1` em texto normal, navegação por teclado, `prefers-reduced-motion`), viewports `320px`–`1440px` nos navegadores modernos.
- **Orçamento / Custos variáveis:** R\$ 0,00 fixo (Cloudflare Pages Free Tier + Gemini API Free Tier sem billing + Cloudflare WAF Rate Limit gratuito).
- **Open Source / SEO:** Licença MIT, meta tags OpenGraph/Social Preview, `public/samples/LICENSES.md` documentando as 3 peças CC0, `README.md` em inglês revisado com `humanizer`.
