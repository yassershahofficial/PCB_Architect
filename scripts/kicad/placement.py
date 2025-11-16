import time
import json
import os

def run():
    print("[placement] placing components...", flush=True)
    time.sleep(0.2)
    width = 80
    height = 60
    try:
        with open(os.path.join("/work", "spec.json"), "r", encoding="utf-8") as f:
            spec = json.load(f)
        board = (spec.get("designSpec") or {}).get("board") or {}
        # Use max within bounds if present
        mmmin = board.get("min_mm") or [60, 40]
        mmmax = board.get("max_mm") or [120, 80]
        width = max(60, min(mmmax[0], 120))
        height = max(40, min(mmmax[1], 80))
    except Exception as e:
        print(f"[placement] warn: spec read error ({e}); using defaults", flush=True)
    out_path = os.path.join("/work", "placement.json")
    with open(out_path, "w", encoding="utf-8") as f:
        json.dump({"board": {"width_mm": width, "height_mm": height}, "components": []}, f, indent=2)
    print(f"[placement] wrote {out_path}", flush=True)
    return True

if __name__ == "__main__":
    run()


