# PLAN — Arquitetura & Plano Técnico (`STL Instant Quote`)

> **Status:** Rascunho (aguardando `sdd-planner` e aprovação humana — Gates G2/G3)

## 1. Enquadramento & Riscos
- **Perfil de Risco:** `P2`
- **Overlays Ativos:** `UI/UX, SEO`
- **Gatilhos de Risco Elevado:** _[Listar entre os 9 gatilhos do eng-00: complexidade algorítmica, dados sensíveis, exposição externa, impacto de falha, concorrência, custo variável, irreversibilidade, superfície local, autonomia IA]_

## 2. Stack & Dependências (Princípio `ponytail` / YAGNI)
- **Linguagem / Runtime:** _[Ex.: TypeScript / Node 26 LTS ou Python 3.12]_
- **Frontend (se aplicável):** _[...]_
- **Backend / API (se aplicável):** _[...]_
- **Persistência:** _[...]_
- **Deploy / Infra:** _[Ex.: Cloudflare Workers + D1/R2, VM, CLI local]_
- **Justificativa da simplicidade:** _[O que foi deliberadamente deixado de fora]_

## 3. Arquitetura & Fronteiras de Módulos
```mermaid
flowchart LR
  User["Usuário"] --> App["Aplicação"]
  App --> Core["Domínio / Regras Puras"]
  App --> Store["Persistência"]
```
- **Módulos e responsabilidades:** _[Tabela ou lista de módulos coesos, entradas e saídas]_
- **Contratos & Validação de Fronteira:** _[Schemas de entrada/saída, validação runtime, tratamento de erro]_
- **Idempotência & Concorrência (se aplicável):** _[Chaves de idempotência, locks, timeouts]_

## 4. Segurança, Privacidade & Observabilidade
- **Autenticação & Autorização (deny-by-default):** _[...]_
- **Segredos & Configurações:** `.env` fora do Git, validado fail-fast no boot; lista em `.env.example`.
- **Logs & Saúde:** logs estruturados sem segredos/PII; healthcheck se houver servidor.

## 5. Design, Figma & Estratégia de Testes
- **Design System / Figma:** ver [DESIGN.md](../DESIGN.md) _(se o projeto tiver UI)_.
- **Pirâmide de Testes:**
  - Unitários (domínio puro): _[...]_
  - Integração / Contrato: _[...]_
  - E2E / Visual em navegador real (desktop + mobile): _[...]_

## 6. Revisão 3 Lentes (Pré-Aprovação)
- [ ] **Lente Produto (`eng-01`):** plano cobre 100% do MVP sem invadir o anti-escopo.
- [ ] **Lente Arquitetura & YAGNI (`eng-03` + `ponytail`):** zero abstração especulativa ou dependência gratuita.
- [ ] **Lente Design/UX (`design-taste-frontend` + `impeccable` + Figma):** direção visual, estados e acessibilidade definidos (ou N/A).
