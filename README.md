# STL Instant Quote

Instant 3D printing quote calculator from STL files.

## Documentação (Spec-Driven Development)

- [AGENTS.md](AGENTS.md) — Constituição operacional para agentes e colaboradores
- [docs/SPEC.md](docs/SPEC.md) — Especificação de produto, regras de negócio e critérios de aceite
- [docs/PLAN.md](docs/PLAN.md) — Arquitetura, stack, contratos e riscos
- [docs/TASKS.md](docs/TASKS.md) — Backlog e acompanhamento de tarefas
- [docs/DECISIONS.md](docs/DECISIONS.md) — Registro de decisões técnicas
- [docs/PROGRESS.md](docs/PROGRESS.md) — Marcos concluídos e estado atual

## Desenvolvimento Local

1. Copie `.env.example` para `.env` e preencha as variáveis locais (se aplicável).
2. Ative o hook de segurança (já configurado pelo `sdd-init`):
   ```bash
   git config core.hooksPath .githooks
   ```
3. Verifique a jaula e memória antes de abrir um agente CLI:
   ```bash
   scripts/antigravity.sh --check
   scripts/codex.sh --check
   ```
