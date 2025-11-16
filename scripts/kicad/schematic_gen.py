import time
import sys
import json
import os

def run():
    print("[schematic] generating from spec...", flush=True)
    time.sleep(0.2)
    spec_path = os.path.join("/work", "spec.json")
    nets = []
    try:
        with open(spec_path, "r", encoding="utf-8") as f:
            spec = json.load(f)
        design = spec.get("designSpec") or {}
        comps = spec.get("selectedComponents") or []
        # Add VCC/GND nets and connect MCU + modules generically
        nets = [
            {"name": "VCC", "type": "power", "nodes": []},
            {"name": "GND", "type": "power", "nodes": []},
        ]
        ref_idx = 1
        # MCU first if present in designSpec
        mcu_ref = None
        if design.get("microcontroller"):
            mcu_ref = "U1"
            nets[0]["nodes"].append({"ref": mcu_ref, "pin": "VCC"})
            nets[1]["nodes"].append({"ref": mcu_ref, "pin": "GND"})
        # Components
        for c in comps:
            ref = f"X{ref_idx}"
            ref_idx += 1
            nets[0]["nodes"].append({"ref": ref, "pin": "VCC"})
            nets[1]["nodes"].append({"ref": ref, "pin": "GND"})
            nets.append({"name": f"NET_{ref}_SIG", "type": "signal", "nodes": [{"ref": ref, "pin": "SIG"}]})
    except Exception as e:
        print(f"[schematic] warn: could not read spec.json ({e}); writing empty nets", flush=True)
        nets = []
    out_path = os.path.join("/work", "netlist.json")
    with open(out_path, "w", encoding="utf-8") as f:
        json.dump({"nets": nets}, f, indent=2)
    print(f"[schematic] wrote {out_path}", flush=True)
    return True

if __name__ == "__main__":
    print("[schematic] argv:", sys.argv, flush=True)
    ok = run()
    sys.exit(0 if ok else 1)


