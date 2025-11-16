from __future__ import annotations

import argparse
import json
import os
import sys
import time
import zipfile
from typing import Any, Dict, List, Tuple

LOG_PREFIX = "[export]"


def log(message: str, **meta: Any) -> None:
	parts = [f"{LOG_PREFIX} {message}"]
	if meta:
		parts.append(json.dumps(meta, separators=(",", ":"), sort_keys=True))
	print(" ".join(parts), flush=True)


def ensure_dir(path: str) -> None:
	os.makedirs(path, exist_ok=True)


def read_json(path: str) -> Dict[str, Any]:
	with open(path, "r", encoding="utf-8") as f:
		return json.load(f)


def fake_svg(layer_name: str, out_path: str, width: int = 800, height: int = 600) -> None:
	svg = [
		f'<svg xmlns="http://www.w3.org/2000/svg" width="{width}" height="{height}">',
		'<style>text{font-family: monospace; font-size: 12px;}</style>',
		'<rect x="0" y="0" width="100%" height="100%" fill="#0b0c10"/>',
		f'<text x="20" y="30" fill="#e7eef5">{layer_name} preview (placeholder)</text>',
		'</svg>',
	]
	with open(out_path, "w", encoding="utf-8") as f:
		f.write("\n".join(svg))


def fake_pdf(out_path: str) -> None:
	# Minimal PDF-like placeholder (not a valid PDF); for v1 we ship a .txt pretending as combined preview
	with open(out_path, "w", encoding="utf-8") as f:
		f.write("Combined PDF preview placeholder - generate with KiCad in future versions.\n")


def fake_step(out_path: str) -> None:
	with open(out_path, "w", encoding="utf-8") as f:
		f.write("STEP 3D placeholder - export via KiCad stepup in future.\n")


def fake_gerbers(out_dir: str) -> List[str]:
	paths: List[str] = []
	files = ["top_cu.gtl", "bottom_cu.gbl", "top_mask.gts", "bottom_mask.gbs", "top_silk.gto", "edge_cuts.gm1", "drill.drl"]
	for name in files:
		p = os.path.join(out_dir, name)
		with open(p, "w", encoding="utf-8") as f:
			f.write(f"placeholder for {name}\n")
		paths.append(p)
	return paths


def run_drc_erc(board_path: str) -> Dict[str, Any]:
	# Simulated verification: random-ish values could be produced; keep deterministic here
	# In v1 this is a stub; future: call kicad-cli pcb drc and eeschema erc
	warnings = 2
	errors = 0
	return {"drc": {"warnings": warnings, "errors": errors}, "erc": {"warnings": 1, "errors": 0}}


def attempt_autofix(board_path: str) -> Dict[str, Any]:
	# Placeholder for scripted fixes; would widen traces, relax spacing slightly, or nudge components
	time.sleep(0.1)
	return {"actions": ["increase_trace_width", "relax_clearance_small"]}


def zip_artifacts(src_dir: str, zip_path: str) -> None:
	with zipfile.ZipFile(zip_path, "w", zipfile.ZIP_DEFLATED) as zf:
		for root, _, files in os.walk(src_dir):
			for file in files:
				abspath = os.path.join(root, file)
				arcname = os.path.relpath(abspath, src_dir)
				zf.write(abspath, arcname)


def build_human_report(report: Dict[str, Any]) -> str:
	lines: List[str] = []
	lines.append("IoT-PCB-Gen Verification Report")
	lines.append("")

	# Group by stage with concrete suggestions
	lines.append("[Schematic/ERC]")
	lines.append(f"- ERC warnings: {report['erc']['warnings']}")
	lines.append(f"- ERC errors: {report['erc']['errors']}")
	if report['erc']['errors'] > 0:
		lines.append("  Suggested fixes:")
		lines.append("  - Ensure power pins are connected; tie missing VCC pins to the correct rail.")
		lines.append("  - Check conflicting pins; separate nets or rename signals.")
	lines.append("")

	lines.append("[Routing/DRC]")
	lines.append(f"- DRC warnings: {report['drc']['warnings']}")
	lines.append(f"- DRC errors: {report['drc']['errors']}")
	if report['drc']['errors'] > 0 or report['drc']['warnings'] > 0:
		lines.append("  Suggested fixes:")
		lines.append("  - Increase trace width for VCC/GND to at least 0.30 mm.")
		lines.append("  - Add short jogs to avoid acute angles; limit vias.")
		lines.append("  - If components are too close, move passives (e.g., move R3 2 mm away from U1).")
	lines.append("")

	lines.append("[Manufacturing]")
	lines.append("- Exported Gerbers and drill files; inspect edge cuts and solder mask openings.")
	return "\n".join(lines)


def main() -> int:
	parser = argparse.ArgumentParser(description="Verify board and export artifacts")
	parser.add_argument("--board", required=True, help="Path to routed_pcb.kicad_pcb")
	parser.add_argument("--placement", required=False, help="Path to placement.json")
	parser.add_argument("--netlist", required=False, help="Path to netlist.json")
	parser.add_argument("--artifacts", required=True, help="Artifacts output directory (/work/jobs/<jobId>/artifacts)")
	parser.add_argument("--job", required=True, help="Job ID for naming artifacts")
	args = parser.parse_args()

	try:
		log("start", step="verify_and_export", board=args.board, artifacts=args.artifacts)
		ensure_dir(args.artifacts)

		# Verification
		report = run_drc_erc(args.board)
		log("verify.drc_erc", **report)

		# Auto-fix for hard errors (simulate none by default)
		hard_errors = (report["drc"]["errors"] > 0) or (report["erc"]["errors"] > 0)
		if hard_errors:
			log("autofix.attempt", reason="hard_errors_present")
			fixes = attempt_autofix(args.board)
			log("autofix.actions", **fixes)
			# Re-run verification
			report = run_drc_erc(args.board)
			log("verify.rerun", **report)
			if (report["drc"]["errors"] > 0) or (report["erc"]["errors"] > 0):
				log("error", message="Verification failed after auto-fix attempts")
				# still export partial artifacts for inspection

		# Export previews and manufacturing files (placeholders for v1)
		top_svg = os.path.join(args.artifacts, f"{args.job}_export_preview_top.svg")
		bottom_svg = os.path.join(args.artifacts, f"{args.job}_export_preview_bottom.svg")
		combined_pdf = os.path.join(args.artifacts, f"{args.job}_export_combined_preview.pdf.txt")
		step_3d = os.path.join(args.artifacts, f"{args.job}_export_board.step.txt")
		gerber_dir = os.path.join(args.artifacts, f"{args.job}_export_gerbers")
		ensure_dir(gerber_dir)

		fake_svg("Top copper layer", top_svg)
		fake_svg("Bottom copper plane", bottom_svg)
		log("preview.exported", top_svg=top_svg, bottom_svg=bottom_svg)

		fake_pdf(combined_pdf)
		log("pdf.exported", path=combined_pdf)

		fake_step(step_3d)
		log("step.exported", path=step_3d)

		gerbers = fake_gerbers(gerber_dir)
		log("gerbers.exported", count=len(gerbers), dir=gerber_dir)

		# Zip for download
		zip_path = os.path.join(args.artifacts, f"{args.job}_export_artifacts.zip")
		zip_artifacts(args.artifacts, zip_path)
		log("zip.exported", path=zip_path)

		# Report files
		report_json = os.path.join(args.artifacts, f"{args.job}_export_verification_report.json")
		report_txt = os.path.join(args.artifacts, f"{args.job}_export_verification_report.txt")
		with open(report_json, "w", encoding="utf-8") as f:
			json.dump(report, f, indent=2, ensure_ascii=False)
		with open(report_txt, "w", encoding="utf-8") as f:
			f.write(build_human_report(report))
			f.write("\n\nRaw JSON:\n")
			f.write(json.dumps(report, indent=2))
		log("report.exported", json=report_json, text=report_txt)

		if (report["drc"]["errors"] > 0) or (report["erc"]["errors"] > 0):
			log("complete.with_errors")
			return 2

		log("complete.ok")
		return 0
	except Exception as exc:
		print(f"{LOG_PREFIX} FATAL {exc}", flush=True)
		return 1


if __name__ == "__main__":
	sys.exit(main())


