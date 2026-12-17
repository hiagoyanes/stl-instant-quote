# DESIGN — Direção Visual, Sistema & Figma (`STL Instant Quote`)

> **Papéis sem conflito:**
> - **Direção de arte & layout anti-slop + auditoria visual em browser:** `design-taste-frontend`
> - **Prototipação, variáveis & bibliotecas no Figma Premium:** plugin MCP `figma` (`figma-create-new-file`, `figma-generate-library`, `figma-generate-design`, `figma-design-to-code`)
> - **Design System, tokens semânticos, estados assíncronos & WCAG 2.2 AA:** `impeccable` + `eng-02-design-craft`
> - **UX Copy & textos humanos:** `copywriting` (se comercial) + `humanizer`

## Interface de dezembro de 2026

A marca em `public/favicon.svg` representa o arco da peça de exemplo. O seletor e a importação ficam junto ao modelo. O orçamento começa pelo total e agrupa os parâmetros por linha. No celular o preço fixo leva aos ajustes. Fundo #F2F5F8, grafite #162638 e bordas de campo #8795A5. Esta revisão substitui os layouts anteriores.

## 1. Direção de Arte & Posicionamento Visual
- **Tipo de produto / setor:** App web single-screen utilitário de engenharia e impressão 3D (*modern CAD / engineering instrument*), 100% utilizável acima da dobra, com rodapé técnico minimalista (GitHub, licença MIT e "Como calculamos").
- **Personalidade estética:** Preciso, direto e técnico — inspirado em **Linear**, **Bambu Studio / PrusaSlicer** e **cal.com**.
- **Anti-padrões proibidos:** Clichês de IA, gradientes roxos genéricos, glassmorphism decorativo, tema dark neon/cyberpunk, animações excessivas, cards idênticos sem hierarquia ou blocos de marketing que empurrem o viewer 3D e o orçamento para baixo da dobra.
- **Hierarquia no workspace:** Laranja na ação de importar. Fundo grafite no resumo do orçamento para tornar o total fácil de localizar. Texto cinza-claro para dados auxiliares e laranja-claro para o aviso de pedido mínimo.
- **Imagem de divulgação:** A [capa de 1200 × 630](public/og-image.jpg) usa uma captura da peça CC0 Overhang Arch com o mapa de overhangs ativo e o orçamento. Usar a mesma capa no README, no Open Graph e no Social preview do GitHub.

## 2. Tokens Fundamentais
- **Paleta (tema claro técnico — contraste WCAG 2.2 AA):**
  - Fundo principal: `#F8F9FA` | Superfície / cards: `#FFFFFF` | Canvas 3D: `#F1F5F9` (grade de mesa `220 × 220 mm`) | Borda fina: `#E2E8F0`
  - Texto primário: `#0F172A` (contraste `> 15:1` sobre `#FFFFFF` e `#F8F9FA`) | Texto secundário: `#475569` (contraste `> 7:1`)
  - CTA primário (botões com texto branco `#FFFFFF`): `#C2410C` (contraste `> 5.1:1`, WCAG 2.2 AA normal)
  - Destaque laranja-filamento (mapa de overhangs >45° no 3D, ícones, bordas ativas e acentos grandes): `#EA580C`
  - Insights / badges da IA DFM: `#2563EB` (com texto branco `#FFFFFF`, contraste `> 5.1:1`)
  - Estados semânticos: Sucesso `#15803D` | Alerta `#B45309` | Erro `#B91C1C`
- **Tipografia:**
  - Display / Títulos e UI: `Inter` (pesos `400`, `500`, `600`, `700`)
  - Monospace / Dados numéricos (`tabular-nums`): `JetBrains Mono` (cotas em mm, volume, gramas, percentuais de overhang, horas e valores monetários)
- **Espaçamento, raios & movimento:** Escala `4px` / `8px`; raios técnicos contidos (`6px` inputs/botões, `8px` cards); transições rápidas (`150ms ease-out`) respeitando integralmente `prefers-reduced-motion: reduce`.

## 3. Integração Figma Premium (MCP)
- **Arquivo Figma:** A criar na tarefa `T-007` via `figma-create-new-file` + `figma-generate-library` + `figma-generate-design`.
- **Fluxo adotado:**
  - [x] Criar biblioteca enxuta de tokens/componentes no Figma (`figma-generate-library`)
  - [x] Prototipar 2 telas-chave no Figma antes do código (`figma-generate-design`): (1) **Workspace Desktop** (split-view: Viewer 3D + toggle Overhang + alertas à esquerda; Consultor DFM IA + seletores + breakdown de custos à direita) e (2) **Layout Mobile (`390px`)** empilhado
  - [ ] Sincronizar Figma → Código (`figma-design-to-code` / `figma-code-connect`) — *fora do escopo do MVP*
  - [ ] Diagramas de fluxo no FigJam (`figma-generate-diagram`) — *fora do escopo do MVP (Mermaid em `docs/PLAN.md`)*

## 4. Estados Obrigatórios & Acessibilidade (WCAG 2.2 AA)
- **Estados cobertos em toda tela assíncrona:**
  - **Carregamento:** skeleton/indicador no Canvas 3D durante parse e no cartão do Consultor DFM durante chamada a `/api/recommend`.
  - **Vazio:** nunca começa vazio (first load automático de `overhang-arch.stl`); estado inicial do Consultor DFM exibe os 3 chips prontos + campo de 280 chars.
  - **Erro:** mensagens recuperáveis para `.STL` inválido/`> 15 MB` e degradação graciosa em `/api/recommend` (`429`/`500`/offline) mantendo a calculadora manual ativa.
  - **Parcial:** badges de malha aberta (*non-manifold*), escala suspeita (com conversão rápida) e peça excedendo mesa `220 × 220 × 250 mm`.
  - **Sucesso:** feedback discreto ao copiar resumo, exportar JSON, salvar calibração ou aplicar recomendação da IA.
- **Viewports obrigatórios em browser real:** `390px` (mobile), `768px`, `1024px`, `1440px` (e checagem mínima `320px` sem overflow horizontal).
- **Teclado & foco:** navegação completa por Tab, foco visível (`2px solid #2563EB` com offset), alvos táteis `>= 44×44px` no mobile.

## 5. Identidade de Marca & Prompt de Logo (Nano Banana / ChatGPT)
> Copie o prompt abaixo para gerar o símbolo fora do agente e salve os arquivos finais em `assets/brand/`.

```text
Minimalist geometric flat vector logo mark for a 3D printing engineering tool called "STL Instant Quote". An isometric cube built from crisp, evenly spaced horizontal FDM 3D printing layer lines, subtly integrated with a clean technical angle/dimension tick mark on one corner. Exact color palette: filament orange (#EA580C) and deep graphite (#0F172A) on a pure white background (#FFFFFF). Strict constraints: icon mark only, no text or letters, no gradients, no 3D mockups, no drop shadows, no glossy effects, balanced negative space, crisp geometric strokes, scalable down to a 16px favicon.
```

- **Arquivos finais esperados:** `assets/brand/logo-mark.png` (ou `.svg`), `assets/brand/favicon.png`, `assets/brand/og-image.png`.
