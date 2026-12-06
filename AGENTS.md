# STL Instant Quote — Constituição Operacional (`AGENTS.md`)

- **Enquadramento:** P2 · Modo Greenfield · Web App (UI + Público/Open Source) · Overlays: UI/UX, SEO
- **Idioma:** Responda ao fundador em Português (pt-BR). Código, comentários técnicos e mensagens de commit em Inglês.
- **Mapa Spec-Driven (equivalente a `docs/PROJECT.md` nos Gates G0–G3):**
  - [docs/SPEC.md](docs/SPEC.md) — problema, atores, MVP vertical, anti-escopo, regras e critérios de aceite (G1).
  - [docs/PLAN.md](docs/PLAN.md) — arquitetura, stack, contratos, segurança e diagramas (G2/G3).
  - [docs/TASKS.md](docs/TASKS.md) — backlog / Kanban em fatias verticais verificáveis.
  - [docs/DECISIONS.md](docs/DECISIONS.md) — registro de decisões (`D-001`…).
  - [docs/PROGRESS.md](docs/PROGRESS.md) — estado atual, marcos, evidências de verificação e handoffs.
  - - [DESIGN.md](DESIGN.md) — direção visual, tokens, Figma Premium e prompt de logo.
- **Contrato de Autoridade:** (1) Limites de plataforma/sandbox, lei e invariantes inegociáveis (zero segredos vazados, zero evidência fabricada, nunca tocar produção nem apagar trabalho prévio) > (2) Decisões humanas aprovadas em `docs/SPEC.md`, `docs/PLAN.md` e `docs/DECISIONS.md` > (3) Regras `[MUST]` das skills `eng-00`..`eng-09` > (4) Convenções deste repositório.

## Comandos Canônicos
- Instalar / Build: `pnpm install && pnpm build`
- Lint & Tipos: `pnpm lint && pnpm typecheck`
- Testes Automatizados: `pnpm test`
- Dev Local (UI / Full com Functions): `pnpm dev` / `pnpm dev:cf`
- Verificar Jaula (`ai-jail`): `scripts/antigravity.sh --check` / `scripts/codex.sh --check`

## Regras Inegociáveis de Execução
1. **Inspeção Segura & Worktree:** Cheque `git status` antes de editar (preserve trabalho prévio). Confronte `docs/SPEC.md` e `docs/PROGRESS.md` com o código real; nunca altere escopo silenciosamente.
2. **Aprovação Humana Prévia:** Mudança de escopo, nova dependência, migration destrutiva, `push --force`, custo externo, push para `main` ou deploy exigem plano curto e aprovação explícita.
3. **Simplicidade & Coesão (`ponytail` + `eng-04`):** Resolva com a menor mudança completa que funciona; zero abstrações especulativas, tipagem estrita e validação em runtime nas fronteiras externas.
4. **Design, Figma & Copy (quando houver UI/texto público):**
   - Direção de arte & layout anti-slop: `design-taste-frontend` + verificação visual em navegador real (desktop e mobile).
   - Design system, `DESIGN.md`, tokens, estados e WCAG 2.2 AA: `impeccable` + `eng-02-design-craft`.
   - Protótipos/componentes no **Figma Premium**: usar o plugin MCP `figma` quando aplicável.
   - Textos voltados a humanos (site, README, microcopy, marketing): revisar com `humanizer`.
5. **Verificação Honesta (`eng-05`):** Só declare concluído após rodar os checks no estado final, reportando comandos e saídas reais; marque explicitamente `NÃO VERIFICADO` o que não pôde rodar.
6. **Segurança & Segredos (`eng-06`):** Zero segredos em código, logs, bundles ou memória. `.env` sempre ignorado (`!.env.example` preservado) e protegido por `.githooks/pre-commit`.
7. **Depuração RCA (`eng-04`):** Reproduza antes de editar. Após 2 edições falhas sem evidência nova, pare e instrumente; após 3 ciclos sem solução, reverta apenas suas tentativas falhas e reporte a evidência.

## Continuidade Multiagente (`ai-memory` + `ai-jail`)
- Escopo de memória declarado em `.ai-memory.toml` (`default/stl-instant-quote`). Não grave segredos ou PII no `ai-memory`.
- Para tarefas paralelas, use `git worktree` própria e workstreams distintos; nunca edite direto na `main` em paralelo.
- Agentes em jaula rodam via `scripts/antigravity.sh` ou `scripts/codex.sh` (sem token GitHub nem `/mnt/c`). O push para o GitHub fica com o fundador.
