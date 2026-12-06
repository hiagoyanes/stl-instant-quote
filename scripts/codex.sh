#!/usr/bin/env bash
# Abre o Codex no projeto STL Instant Quote, dentro do ai-jail, com ai-memory.
#
# Pré-requisito único (chave restrita do ai-memory para este projeto):
#   ai-memory api-key add --username hiago --label codex-stl-instant-quote
#   mkdir -p ~/.config/stl-instant-quote && chmod 700 ~/.config/stl-instant-quote
#   (umask 077; read -rsp "Cole a chave aim_: " K && echo "$K" > ~/.config/stl-instant-quote/ai-memory-codex.key); echo
#
# Uso: scripts/codex.sh [--check] [argumentos do codex]
set -euo pipefail

CHECK=0
if [ "${1:-}" = "--check" ]; then CHECK=1; shift; fi

KEY_FILE="$HOME/.config/stl-instant-quote/ai-memory-codex.key"
PROJ="$(cd "$(dirname "$0")/.." && pwd)"

command -v ai-jail >/dev/null || { echo "ai-jail não encontrado no PATH."; exit 1; }
command -v codex >/dev/null || { echo "codex não encontrado no PATH."; exit 1; }

if [ ! -s "$KEY_FILE" ] || [ "$(head -c 4 "$KEY_FILE")" != "aim_" ]; then
  echo "Falta a chave restrita do ai-memory (aim_...) em $KEY_FILE (veja comentário no topo deste script)."
  exit 1
fi
[ "$(stat -c %a "$KEY_FILE")" = "600" ] || { echo "$KEY_FILE precisa ter permissão 600 (chmod 600 $KEY_FILE)."; exit 1; }

NODE_INFO="sem .node-version"
if [ -f "$PROJ/.node-version" ]; then
  NODE_MAJOR="$(tr -d '[:space:]' < "$PROJ/.node-version")"
  NODE_BIN="$(ls -d "$HOME/.local/share/fnm/node-versions/v$NODE_MAJOR".*/installation/bin 2>/dev/null | sort -V | tail -1 || true)"
  [ -x "$NODE_BIN/node" ] || { echo "Node $NODE_MAJOR não encontrado no fnm (rode: fnm install $NODE_MAJOR)."; exit 1; }
  export PATH="$NODE_BIN:$HOME/.local/share/fnm/aliases/default/bin:$PATH"
  NODE_INFO="Node $(node --version)"
elif [ -d "$HOME/.local/share/fnm/aliases/default/bin" ]; then
  export PATH="$HOME/.local/share/fnm/aliases/default/bin:$PATH"
  command -v node >/dev/null && NODE_INFO="Node $(node --version)"
fi

curl -fsS -o /dev/null --max-time 3 http://127.0.0.1:49374/healthz 2>/dev/null || {
  echo "O servidor do ai-memory não responde em 127.0.0.1:49374."
  echo "Rode: systemctl --user status ai-memory"
  exit 1
}

cd "$PROJ"
if [ "$CHECK" = 1 ]; then
  echo "ok    chave restrita do ai-memory, $(codex --version) ($NODE_INFO)"
  echo "ok    servidor do ai-memory responde"
  exec "$PROJ/scripts/jail-check.sh" codex api.openai.com chatgpt.com
fi

JAIL="none"
[ -f "$PROJ/.git" ] && JAIL="worktree"

AI_MEMORY_AUTH_TOKEN="$(tr -d '[:space:]' < "$KEY_FILE")" exec ai-memory run --require-server --jail="$JAIL" \
  codex "$@" -c 'sandbox_mode="danger-full-access"'
