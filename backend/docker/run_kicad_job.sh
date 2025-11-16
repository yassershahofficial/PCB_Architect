#!/usr/bin/env bash
set -euo pipefail

# Usage:
#   docker run --rm -v "$PWD/work":/work iot-pcb-gen:kicad <step> [args...]
# Example:
#   docker run --rm -v "$PWD":/work iot-pcb-gen:kicad schematic --foo bar
#
# This script expects KiCad Python scripts to live in /work/scripts,
# named like:
#   - schematic_gen.py
#   - placement.py
#   - routing.py
#   - drc.py
#   - export.py

STEP="${1:-}"
if [ -z "${STEP}" ]; then
  echo "ERROR: No step provided. Expected one of: schematic, placement, routing, drc, export."
  exit 2
fi
shift || true

# Sanity checks for headless runtime
if ! command -v kicad-cli >/dev/null 2>&1; then
  echo "ERROR: kicad-cli not found. The image may be broken or KiCad not installed."
  exit 10
fi
if ! command -v python3 >/dev/null 2>&1; then
  echo "ERROR: python3 not found. The image may be broken."
  exit 11
fi

case "${STEP}" in
  schematic) SCRIPT="/work/scripts/schematic_gen.py" ;;
  placement) SCRIPT="/work/scripts/placement.py" ;;
  routing)   SCRIPT="/work/scripts/routing.py" ;;
  drc)       SCRIPT="/work/scripts/drc.py" ;;
  export)    SCRIPT="/work/scripts/export.py" ;;
  *)
    echo "ERROR: Unknown step: ${STEP}"
    exit 3
    ;;
esac

if [ ! -f "${SCRIPT}" ]; then
  echo "ERROR: Script not found: ${SCRIPT}"
  exit 4
fi

echo "[runner] executing: python3 ${SCRIPT} $*"
exec python3 "${SCRIPT}" "$@"


