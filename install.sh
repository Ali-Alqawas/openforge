#!/usr/bin/env bash
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"

if ! command -v node >/dev/null 2>&1; then
  echo "Error: Node.js (>= 18) is required to install OpenForge." >&2
  exit 1
fi

MODE="install"
DRY_RUN=false
PASSTHROUGH=()
TARGET_ARGS=()

while [[ $# -gt 0 ]]; do
  case "$1" in
    --doctor|doctor)
      MODE="doctor"
      shift
      ;;
    --uninstall|uninstall)
      MODE="uninstall"
      PASSTHROUGH+=("--uninstall")
      shift
      ;;
    --update|update)
      MODE="update"
      PASSTHROUGH+=("--update")
      shift
      ;;
    --dry-run)
      DRY_RUN=true
      PASSTHROUGH+=("--dry-run")
      shift
      ;;
    --target)
      if [[ $# -lt 2 ]]; then
        echo "Error: --target requires a directory argument." >&2
        exit 1
      fi
      TARGET_ARGS+=("--target" "$2")
      PASSTHROUGH+=("--target" "$2")
      shift 2
      ;;
    --target=*)
      TARGET_ARGS+=("$1")
      PASSTHROUGH+=("$1")
      shift
      ;;
    *)
      PASSTHROUGH+=("$1")
      shift
      ;;
  esac
done

if [[ "$MODE" == "doctor" ]]; then
  exec node --no-warnings "$SCRIPT_DIR/scripts/doctor.mjs" ${TARGET_ARGS[@]+"${TARGET_ARGS[@]}"}
fi

node "$SCRIPT_DIR/scripts/manage.mjs" ${PASSTHROUGH[@]+"${PASSTHROUGH[@]}"}

if [[ "$MODE" != "uninstall" ]] && [[ "$DRY_RUN" != "true" ]]; then
  node --no-warnings "$SCRIPT_DIR/scripts/doctor.mjs" ${TARGET_ARGS[@]+"${TARGET_ARGS[@]}"}
fi
