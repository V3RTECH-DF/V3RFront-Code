#!/usr/bin/env bash
# ==============================================================================
# Script: verificar.sh
# Objetivo: Conferência rápida do pacote @v3rtech/v3r-front, chamada pelo hook de encerramento
#           quando o código muda (#90, #96). Tipos (tsc) e testes unitários (vitest) pela
#           fila-testes; sem build. Sai 0 se tudo certo; na falha, as últimas linhas dizem o que corrigir.
# Autor: V3RTECH Tecnologia, Consultoria e Inovação
# ==============================================================================
set -uo pipefail
FRONT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
LOG="$(mktemp -t v3rfront-verificar.XXXXXX)"
trap 'rm -f "$LOG"' EXIT
cd "$FRONT_DIR" || exit 1
CMD='npm run --silent typecheck && npm test --silent'
if command -v fila-testes >/dev/null 2>&1; then
  fila-testes --nome v3rfront -- bash -c "$CMD" >"$LOG" 2>&1
else
  bash -c "$CMD" >"$LOG" 2>&1
fi
st=$?
if [ "$st" -eq 0 ]; then
  echo "verificar: v3r-front verde (tipos e testes)"
else
  grep -E "error TS|FAIL|✗|×|AssertionError|Error:" "$LOG" | tail -40
  tail -8 "$LOG"
fi
exit "$st"
