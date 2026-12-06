# DESIGN — Direção Visual, Sistema & Figma (`STL Instant Quote`)

> **Papéis sem conflito:**
> - **Direção de arte & layout anti-slop + auditoria visual em browser:** `design-taste-frontend`
> - **Prototipação, variáveis & bibliotecas no Figma Premium:** plugin MCP `figma` (`figma-create-new-file`, `figma-generate-library`, `figma-generate-design`, `figma-design-to-code`)
> - **Design System, tokens semânticos, estados assíncronos & WCAG 2.2 AA:** `impeccable` + `eng-02-design-craft`
> - **UX Copy & textos humanos:** `copywriting` (se comercial) + `humanizer`

## 1. Direção de Arte & Posicionamento Visual
- **Tipo de produto / setor:** _[Ex.: SaaS técnico, serviço local, catálogo interativo]_
- **Personalidade estética:** _[3 adjetivos concretos + 2 referências reais]_
- **Anti-padrões proibidos:** _[Ex.: gradiente roxo genérico, glassmorphism decorativo, cards idênticos sem hierarquia, texto em imagem]_

## 2. Tokens Fundamentais
- **Paleta (light / dark se aplicável):**
  - Fundo principal / superfície / borda: _[...]_
  - Texto primário / secundário (contraste ≥ 4.5:1): _[...]_
  - Cor de destaque (ação primária) & estados semânticos (sucesso/alerta/erro): _[...]_
- **Tipografia:**
  - Display / Títulos: _[...]_
  - Corpo / UI: _[...]_
  - Monospace / Dados (`tabular-nums`): _[...]_
- **Espaçamento, raios & movimento:** _[Escala 4/8px, `prefers-reduced-motion` respeitado]_

## 3. Integração Figma Premium (MCP)
- **Arquivo Figma:** _[URL ou File Key quando criado via `create_new_file` / `figma-generate-library`]_
- **Fluxo adotado:**
  - [ ] Criar biblioteca de tokens/componentes no Figma (`figma-generate-library`)
  - [ ] Prototipar telas-chave no Figma antes do código (`figma-generate-design`)
  - [ ] Sincronizar Figma → Código (`figma-design-to-code` / `figma-code-connect`)
  - [ ] Diagramas de fluxo no FigJam (`figma-generate-diagram`)

## 4. Estados Obrigatórios & Acessibilidade (WCAG 2.2 AA)
- **Estados cobertos em toda tela assíncrona:** Carregamento (skeleton), Vazio (ação clara), Erro (recuperável), Parcial e Sucesso.
- **Viewports obrigatórios em browser real:** `390px` (mobile), `768px`, `1024px`, `1440px` (e checagem mínima `320px` sem overflow horizontal).
- **Teclado & foco:** navegação completa por Tab, foco visível, alvos táteis adequados.

## 5. Identidade de Marca & Prompt de Logo (Nano Banana / ChatGPT)
> Preenchido automaticamente pelo `sdd-planner` para você gerar o logo fora do agente e salvar o arquivo final em `assets/brand/`.

```text
[Prompt pronto para Nano Banana / ChatGPT será gerado aqui na Etapa 5 do sdd-planner]
```

- **Arquivos finais esperados:** `assets/brand/logo-mark.png` (ou `.svg`), `assets/brand/favicon.png`, `assets/brand/og-image.png`.
