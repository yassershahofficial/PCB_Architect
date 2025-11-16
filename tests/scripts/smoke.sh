#!/usr/bin/env bash
set -euo pipefail

# Smoke test KiCad scripts without heavy KiCad runtime:
# - Use Python scripts to generate scaffold outputs in a temp dir

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"
OUT="$(mktemp -d)"
SPEC="$OUT/spec.json"

cat > "$SPEC" <<EOF
{"designSpec":{"board":{"min_mm":[60,40],"max_mm":[120,80],"layers":2},"microcontroller":"ARDUINO NANO","components":["ILI9341","JOYSTICK"],"power":{"input":"USB-C","voltage":"3.3V"}},"selectedComponents":[{"id":"ili9341-2.2","name":"ILI9341 2.2\" TFT","category":"display"},{"id":"ky-023-joystick","name":"KY-023 Joystick Module","category":"input"}]}
EOF

python3 "$ROOT/backend/src/pcbPipeline/scripts/01_generate_schematic.py" --spec "$SPEC" --out "$OUT"
python3 "$ROOT/backend/src/pcbPipeline/scripts/02_place_and_size.py" --spec "$SPEC" --netlist "$OUT/netlist.json" --out "$OUT"
python3 "$ROOT/backend/src/pcbPipeline/scripts/03_route_and_power.py" --placement "$OUT/placement.json" --netlist "$OUT/netlist.json" --out "$OUT"
python3 "$ROOT/backend/src/pcbPipeline/scripts/04_verify_and_export.py" --board "$OUT/routed_pcb.kicad_pcb" --artifacts "$OUT/artifacts" --job "smoke"

test -f "$OUT/netlist.json"
test -f "$OUT/placement.json"
test -f "$OUT/routed_pcb.kicad_pcb"
test -f "$OUT/artifacts/smoke_export_verification_report.json"

echo "Smoke OK in $OUT"


