import time
import os

def run():
    print("[export] exporting board and gerbers...", flush=True)
    time.sleep(0.2)
    gerbers = os.path.join("/work", "gerbers.zip")
    with open(gerbers, "wb") as f:
        f.write(b"stub gerbers")
    print(f"[export] wrote {gerbers}", flush=True)
    return True

if __name__ == "__main__":
    run()


