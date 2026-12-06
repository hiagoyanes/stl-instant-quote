#!/usr/bin/env bash
# Verificação da jaula sem abrir o agente (usada por scripts/codex.sh --check e
# scripts/antigravity.sh --check).
# Uso: scripts/jail-check.sh <comando> <host-esperado>...
set -euo pipefail

CMD="$1"; shift
PLAN="$(ai-jail --dry-run "$CMD" --version 2>&1 | tr '\\' '\n')"
fail=0

ok()  { printf 'ok    %s\n' "$1"; }
bad() { printf 'FALHA %s\n' "$1"; fail=1; }

for host in "$@"; do
  grep -q -- "--allow-host $host" <<<"$PLAN" && ok "rede liberada para $host" || bad "rede sem $host"
done

grep -q -- "--forward-port 49374" <<<"$PLAN" && ok "porta 49374 do ai-memory encaminhada" || bad "ai-memory sem porta encaminhada"
grep -q -- "--unshare-net" <<<"$PLAN" && ok "rede isolada (só o proxy filtrado)" || bad "rede não isolada"
grep -qE -- "--(ro-)?bind /mnt/c" <<<"$PLAN" && bad "/mnt/c montado na jaula" || ok "/mnt/c (Windows) fora da jaula"
grep -qE -- "--bind[^\n]*\.config/gh|GH_TOKEN|GITHUB_TOKEN" <<<"$PLAN" && bad "credencial do GitHub na jaula" || ok "sem credencial do GitHub"

if [ ! -e .env ]; then
  ok ".env ausente nesta pasta"
else
  grep -q -- "--mask .env" <<<"$PLAN" && ok ".env mascarado" || bad ".env visível na jaula"
fi

exit $fail
