from __future__ import annotations

import argparse
import json
import sys
import os
from typing import Any, Dict, List, Tuple


LOG_PREFIX = "[schematic]"


def log_info(message: str, **meta: Any) -> None:
	parts = [f"{LOG_PREFIX} {message}"]
	if meta:
		parts.append(json.dumps(meta, separators=(",", ":"), sort_keys=True))
	print(" ".join(parts), flush=True)


def read_spec(path: str) -> Dict[str, Any]:
	with open(path, "r", encoding="utf-8") as f:
		return json.load(f)


def ensure_output_dir(out_dir: str) -> None:
	os.makedirs(out_dir, exist_ok=True)


def normalize_design_spec(spec: Dict[str, Any]) -> Dict[str, Any]:
	# Expected shape (simplified):
	# {
	#   "designSpec": { "board": {...}, "power": {...}, "microcontroller": "...", "components": ["..."] },
	#   "selectedComponents": [{ id, name, footprint, ... }]
	# }
	design = spec.get("designSpec") or {}
	selected = spec.get("selectedComponents") or []

	# Fallback defaults (layers, size, etc.)
	board = design.get("board") or {}
	board.setdefault("layers", 2)
	board.setdefault("min_mm", [60, 40])
	board.setdefault("max_mm", [120, 80])
	design["board"] = board

	# Canonicalize components array
	components = design.get("components") or []
	if isinstance(components, list):
		design["components"] = components
	else:
		design["components"] = [str(components)]

	spec["designSpec"] = design
	spec["selectedComponents"] = selected
	return spec


def build_logical_nets(spec: Dict[str, Any]) -> Tuple[List[Dict[str, Any]], List[str], List[str]]:
	"""
	Produce a simplistic logical netlist from the design spec and selected components.
	Returns (netlist, follow_ups, fixes_applied)
	"""
	follow_ups: List[str] = []
	fixes_applied: List[str] = []
	selected = spec.get("selectedComponents") or []
	design = spec.get("designSpec") or {}

	mcu = design.get("microcontroller") or ""
	power = design.get("power") or {}

	# Create base power nets; infer from power input/voltage if available
	vcc_label = (power.get("voltage") or "5V").upper()
	gnd_label = "GND"

	nets: List[Dict[str, Any]] = [
		{"name": vcc_label, "type": "power", "nodes": []},
		{"name": gnd_label, "type": "power", "nodes": []},
	]

	# Identify regulator source if present for better messages
	vcc_source = vcc_label
	for comp in selected:
		comp_id = str(comp.get("id", "")).lower()
		comp_name = str(comp.get("name", "")).lower()
		if "ams1117" in comp_id or "ams1117" in comp_name:
			vcc_source = "3.3V regulator (AMS1117)"
			break

	def add_node(net_name: str, ref: str, pin: str) -> None:
		for n in nets:
			if n["name"] == net_name:
				n["nodes"].append({"ref": ref, "pin": pin})
				return
		nets.append({"name": net_name, "type": "signal", "nodes": [{"ref": ref, "pin": pin}]})

	# Place MCU as U1 and connect its power pins
	if mcu:
		add_node(vcc_label, "U1", "VCC")
		add_node(gnd_label, "U1", "GND")
		fixes_applied.append(f"Auto-connected U1:VCC to {vcc_label} via {vcc_source}.")
		fixes_applied.append("Auto-connected U1:GND to GND.")
	else:
		follow_ups.append("Select a microcontroller (e.g., Arduino Nano, ESP32, Pico).")

	# Place selected components with straightforward connections
	ref_counters: Dict[str, int] = {}
	for comp in selected:
		cat_guess = categorize_component(comp)
		ref_prefix = guess_ref_prefix(cat_guess)
		ref_counters[ref_prefix] = ref_counters.get(ref_prefix, 0) + 1
		ref = f"{ref_prefix}{ref_counters[ref_prefix]}"

		# Connect power pins (auto-fix rule) and add a simple signal placeholder
		add_node(vcc_label, ref, "VCC")
		add_node(gnd_label, ref, "GND")
		add_node(f"NET_{ref}_SIG", ref, "SIG")
		fixes_applied.append(f"Auto-connected {ref}:VCC to {vcc_label} via {vcc_source}.")
		fixes_applied.append(f"Auto-connected {ref}:GND to GND.")

	return nets, follow_ups, fixes_applied


def categorize_component(comp: Dict[str, Any]) -> str:
	name = (comp.get("name") or "").lower()
	cat = comp.get("category") or ""
	if cat:
		return str(cat)
	if "display" in name or "tft" in name or "lcd" in name:
		return "display"
	if "joystick" in name:
		return "input"
	if "button" in name or "tactile" in name:
		return "input"
	if "driver" in name or "l298" in name or "mosfet" in name:
		return "driver"
	if "usb-c" in name or "ams1117" in name or "regulator" in name or "jst" in name:
		return "power"
	return "generic"


def guess_ref_prefix(category: str) -> str:
	return {
		"microcontroller": "U",
		"display": "DS",
		"input": "SW",
		"driver": "M",
		"power": "PWR",
		"generic": "X",
	}.get(category, "X")


def check_schema_rules(nets: List[Dict[str, Any]]) -> Tuple[List[str], List[str]]:
	"""
	Return (errors, fixesApplied)
	Rule 1: Missing power pin connections -> try auto-fix (already done during build)
	Rule 2: Conflicting pin functions -> detect simple conflicts (same ref/pin across multiple signal nets)
	"""
	errors: List[str] = []
	fixes: List[str] = []

	# Detect conflicts: a ref/pin in two different non-power nets
	pin_map: Dict[Tuple[str, str], str] = {}
	for net in nets:
		if net.get("type") == "power":
			continue
		for node in net.get("nodes", []):
			key = (node.get("ref", ""), node.get("pin", ""))
			if not key[0] or not key[1]:
				continue
			if key in pin_map and pin_map[key] != net["name"]:
				errors.append(f"Conflicting pin assignment: {key[0]}:{key[1]} on nets '{pin_map[key]}' and '{net['name']}'. Resolve by renaming nets or separating signals.")
			else:
				pin_map[key] = net["name"]

	# Rule 1 note (auto-fix was applied earlier by adding power to each component)
	fixes.append("Applied auto-fix: connected missing VCC pins to available power net and GND to ground.")
	return errors, fixes


def export_netlist(nets: List[Dict[str, Any]], out_path: str) -> None:
	with open(out_path, "w", encoding="utf-8") as f:
		json.dump({"nets": nets}, f, indent=2, ensure_ascii=False)


def export_svg_preview(nets: List[Dict[str, Any]], out_path: str) -> None:
	"""
	Produce a very simple SVG block diagram preview (not a real Eeschema drawing).
	"""
	width, height = 800, 600
	y = 40
	lines = [
		f'<svg xmlns="http://www.w3.org/2000/svg" width="{width}" height="{height}">',
		'<style>text{font-family: monospace; font-size: 12px;}</style>',
		'<rect x="0" y="0" width="100%" height="100%" fill="#0b0c10"/>',
		'<g fill="#e7eef5">'
	]
	lines.append(f'<text x="20" y="{y}">Schematic Preview (logical nets)</text>')
	y += 20
	for net in nets:
		lines.append(f'<text x="20" y="{y}">{net["name"]}: {len(net.get("nodes", []))} node(s)</text>')
		y += 16
		for node in net.get("nodes", [])[:6]:
			lines.append(f'<text x="40" y="{y}">- {node["ref"]}:{node["pin"]}</text>')
			y += 14
		if y > height - 40:
			lines.append(f'<text x="20" y="{y}">... truncated ...</text>')
			break
	lines.append("</g></svg>")
	with open(out_path, "w", encoding="utf-8") as f:
		f.write("\n".join(lines))


def main() -> int:
	parser = argparse.ArgumentParser(description="Generate KiCad schematic artifacts from JSON spec")
	parser.add_argument("--spec", required=True, help="Path to JSON spec (designSpec + selectedComponents)")
	parser.add_argument("--out", required=True, help="Output directory (will be created)")
	args = parser.parse_args()

	try:
		log_info("start", step="generate_schematic", spec=args.spec, out=args.out)
		ensure_output_dir(args.out)

		spec = read_spec(args.spec)
		spec = normalize_design_spec(spec)
		log_info("spec.loaded", board=spec.get("designSpec", {}).get("board", {}))

		nets, follow_ups, fixes_build = build_logical_nets(spec)
		errors, fixes_rules = check_schema_rules(nets)

		netlist_path = os.path.join(args.out, "netlist.json")
		export_netlist(nets, netlist_path)
		log_info("netlist.exported", path=netlist_path)

		svg_path = os.path.join(args.out, "schematic.svg")
		export_svg_preview(nets, svg_path)
		log_info("preview.exported", path=svg_path)

		# Emit follow-ups and errors for the orchestrator/WS stream
		# Emit fixes (from build and rules)
		all_fixes = list(fixes_build) + list(fixes_rules)
		if all_fixes:
			log_info("fixes.applied", count=len(all_fixes))
			for f in all_fixes:
				log_info("fix", message=f)
		if follow_ups:
			for q in follow_ups:
				log_info("followup", question=q)
		if errors:
			for e in errors:
				print(f"{LOG_PREFIX} ERROR {e}", flush=True)
			log_info("complete.with_errors", errors=len(errors))
			return 2

		log_info("complete.ok")
		return 0
	except Exception as exc:
		print(f"{LOG_PREFIX} FATAL {exc}", flush=True)
		return 1


if __name__ == "__main__":
	sys.exit(main())


