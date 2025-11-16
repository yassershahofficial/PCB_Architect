from __future__ import annotations

import argparse
import json
import math
import os
import sys
from typing import Any, Dict, List, Tuple

LOG_PREFIX = "[placement]"
KEEP_OUT_MM = 3.0
MIN_W, MIN_H = 60.0, 40.0
MAX_W, MAX_H = 120.0, 80.0
INCREMENT_MM = 5.0


def log_info(message: str, **meta: Any) -> None:
	parts = [f"{LOG_PREFIX} {message}"]
	if meta:
		parts.append(json.dumps(meta, separators=(",", ":"), sort_keys=True))
	print(" ".join(parts), flush=True)


def read_json(path: str) -> Dict[str, Any]:
	with open(path, "r", encoding="utf-8") as f:
		return json.load(f)


def ensure_out(out_dir: str) -> None:
	os.makedirs(out_dir, exist_ok=True)


def get_board_bounds(design_spec: Dict[str, Any]) -> Tuple[float, float]:
	board = design_spec.get("board") or {}
	min_mm = board.get("min_mm") or [MIN_W, MIN_H]
	max_mm = board.get("max_mm") or [MAX_W, MAX_H]
	w = max(min_mm[0], MIN_W)
	h = max(min_mm[1], MIN_H)
	w = min(w, max_mm[0], MAX_W)
	h = min(h, max_mm[1], MAX_H)
	return float(w), float(h)


def usable_area(board_w: float, board_h: float) -> Tuple[float, float, float, float]:
	x0 = KEEP_OUT_MM
	y0 = KEEP_OUT_MM
	x1 = board_w - KEEP_OUT_MM
	y1 = board_h - KEEP_OUT_MM
	return x0, y0, x1, y1


def categorize(ref: str, comp_lookup: Dict[str, Any]) -> str:
	comp = comp_lookup.get(ref) or {}
	cat = (comp.get("category") or "").lower()
	name = (comp.get("name") or "").lower()
	if cat:
		return cat
	if "display" in name or "tft" in name or "lcd" in name:
		return "display"
	if "joystick" in name:
		return "input"
	if "button" in name or "tact" in name:
		return "input"
	if "driver" in name or "l298" in name or "mosfet" in name:
		return "driver"
	if "usb" in name or "regulator" in name or "jst" in name:
		return "power"
	return "generic"


def grid_place(refs: List[str], x0: float, y0: float, x1: float, y1: float, cell_w: float = 12.0, cell_h: float = 12.0) -> Dict[str, Dict[str, float]]:
	placements: Dict[str, Dict[str, float]] = {}
	ncols = max(1, int((x1 - x0) // cell_w))
	col = 0
	row = 0
	for r in refs:
		x = x0 + col * cell_w + cell_w * 0.5
		y = y0 + row * cell_h + cell_h * 0.5
		placements[r] = {"x": x, "y": y, "rot": 0.0}
		col += 1
		if col >= ncols:
			col = 0
			row += 1
	return placements


def apply_hints(placements: Dict[str, Dict[str, float]], hints: List[str], board_w: float, board_h: float, comp_lookup: Dict[str, Any]) -> None:
	hints_text = " ".join(hints).lower() if hints else ""
	# Default mechanical alignment: pin displays to center by default
	for ref, p in placements.items():
		if categorize(ref, comp_lookup) == "display":
			p["x"] = board_w / 2.0
			p["y"] = board_h / 2.0
			log_info("align.default", ref=ref, align="center display")
	# Explicit hint: center display
	if "screen center" in hints_text or "center lcd" in hints_text or "center display" in hints_text:
		for ref, p in placements.items():
			if categorize(ref, comp_lookup) == "display":
				p["x"] = board_w / 2.0
				p["y"] = board_h / 2.0
				log_info("hint.applied", ref=ref, hint="center display")
	# buttons left
	if "buttons left" in hints_text:
		ylane = board_h / 2.0
		xpos = KEEP_OUT_MM + 6.0
		step = 8.0
		idx = 0
		for ref, p in placements.items():
			if categorize(ref, comp_lookup) == "input":
				p["x"] = xpos
				p["y"] = ylane + (idx - 1) * step
				idx += 1
		log_info("hint.applied", hint="buttons left", count=idx)


def detect_crowding(placements: Dict[str, Dict[str, float]], board_w: float, board_h: float, min_clear: float = 6.0) -> bool:
	refs = list(placements.keys())
	for i in range(len(refs)):
		for j in range(i + 1, len(refs)):
			a = placements[refs[i]]
			b = placements[refs[j]]
			d = math.hypot(a["x"] - b["x"], a["y"] - b["y"])
			if d < min_clear:
				return True
	# also check keepout bounds (already handled by usable area center grid, but re-assert)
	for r, p in placements.items():
		if not (KEEP_OUT_MM <= p["x"] <= board_w - KEEP_OUT_MM and KEEP_OUT_MM <= p["y"] <= board_h - KEEP_OUT_MM):
			return True
	return False


def build_component_lookup(selected: List[Dict[str, Any]]) -> Dict[str, Any]:
	# expect selected components include refs after placement; if not, map by name heuristically
	lookup: Dict[str, Any] = {}
	for c in selected:
		ref = c.get("ref") or ""
		if ref:
			lookup[str(ref)] = c
	return lookup


def main() -> int:
	parser = argparse.ArgumentParser(description="Auto-place components and size board")
	parser.add_argument("--spec", required=True, help="Path to JSON spec (designSpec + selectedComponents + hints)")
	parser.add_argument("--netlist", required=True, help="Path to netlist.json produced by 01_generate_schematic")
	parser.add_argument("--out", required=True, help="Output directory")
	args = parser.parse_args()

	try:
		log_info("start", step="place_and_size", spec=args.spec, netlist=args.netlist, out=args.out)
		ensure_out(args.out)
		spec = read_json(args.spec)
		netlist = read_json(args.netlist)

		design = spec.get("designSpec") or {}
		selected = spec.get("selectedComponents") or []
		hints = (design.get("placementHints") or [])
		if isinstance(hints, str):
			hints = [hints]

		board_w, board_h = get_board_bounds(design)
		# verify min rule enforcement
		min_rule = {"min_w": MIN_W, "min_h": MIN_H}
		log_info("board.init", width_mm=board_w, height_mm=board_h, keepout_mm=KEEP_OUT_MM, min_rule=min_rule)

		# refs from netlist
		refs: List[str] = []
		for net in netlist.get("nets", []):
			for node in net.get("nodes", []):
				ref = node.get("ref")
				if ref and ref not in refs:
					refs.append(ref)

		# build placement iteratively, increase size if crowded
		comp_lookup = build_component_lookup(selected)
		attempts = 0
		placements: Dict[str, Dict[str, float]] = {}
		while True:
			attempts += 1
			x0, y0, x1, y1 = usable_area(board_w, board_h)
			placements = grid_place(refs, x0, y0, x1, y1)
			apply_hints(placements, hints, board_w, board_h, comp_lookup)

			if not detect_crowding(placements, board_w, board_h):
				break
			# increase bounding box within limits
			new_w = min(board_w + INCREMENT_MM, MAX_W)
			new_h = min(board_h + INCREMENT_MM, MAX_H)
			if new_w == board_w and new_h == board_h:
				log_info("crowding.unresolved", attempts=attempts, width_mm=board_w, height_mm=board_h)
				break
			board_w, board_h = new_w, new_h
			log_info("board.expand", attempts=attempts, width_mm=board_w, height_mm=board_h)

		# If still crowded, ask follow-up
		follow_ups: List[str] = []
		if detect_crowding(placements, board_w, board_h):
			follow_ups.append("Too many components for the requested size. Remove or relocate some items?")

		placement = {
			"board": {"width_mm": board_w, "height_mm": board_h, "keepout_mm": KEEP_OUT_MM},
			"components": [{"ref": r, **placements[r]} for r in placements],
			"followUpQuestions": follow_ups
		}

		# export JSON
		placement_path = os.path.join(args.out, "placement.json")
		with open(placement_path, "w", encoding="utf-8") as f:
			json.dump(placement, f, indent=2, ensure_ascii=False)
		log_info("placement.exported", path=placement_path)

		# export SVG preview
		svg_path = os.path.join(args.out, "placement.svg")
		export_svg(board_w, board_h, placements, svg_path)
		log_info("preview.exported", path=svg_path)

		if follow_ups:
			for q in follow_ups:
				log_info("followup", question=q)

		log_info("complete.ok")
		return 0
	except Exception as exc:
		print(f"{LOG_PREFIX} FATAL {exc}", flush=True)
		return 1


def export_svg(board_w: float, board_h: float, placements: Dict[str, Dict[str, float]], out_path: str) -> None:
	w = int(max(800, board_w * 6))
	h = int(max(600, board_h * 6))
	scale = min(w / board_w, h / board_h)
	lines: List[str] = []
	lines.append(f'<svg xmlns="http://www.w3.org/2000/svg" width="{w}" height="{h}">')
	lines.append('<style>text{font-family: monospace; font-size: 12px;}</style>')
	lines.append('<rect x="0" y="0" width="100%" height="100%" fill="#0b0c10"/>')
	lines.append('<g fill="none" stroke="#94a3b8" stroke-width="2">')
	lines.append(f'<rect x="{0}" y="{0}" width="{board_w*scale}" height="{board_h*scale}" fill="#12141a" stroke="#263042"/>')
	# keepout
	lines.append(f'<rect x="{KEEP_OUT_MM*scale}" y="{KEEP_OUT_MM*scale}" width="{(board_w-2*KEEP_OUT_MM)*scale}" height="{(board_h-2*KEEP_OUT_MM)*scale}" stroke="#3b82f6" stroke-dasharray="4,3" />')
	lines.append('</g>')
	lines.append('<g fill="#e7eef5" stroke="#4f46e5" stroke-width="1">')
	for ref, p in placements.items():
		x = p["x"] * scale
		y = p["y"] * scale
		lines.append(f'<circle cx="{x:.1f}" cy="{y:.1f}" r="4" fill="#4f46e5"/><text x="{x+6:.1f}" y="{y+4:.1f}">{ref}</text>')
	lines.append('</g></svg>')
	with open(out_path, "w", encoding="utf-8") as f:
		f.write("\n".join(lines))


if __name__ == "__main__":
	sys.exit(main())


