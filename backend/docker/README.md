# KiCad Runner (Docker)

Build the image:

```bash
docker build -f backend/docker/kicad.Dockerfile -t iot-pcb-gen:kicad .
```

Run a stage (mount your project directory so `/work` contains `scripts/`):

```bash
# from repo root (contains scripts/kicad)
docker run --rm -v "$PWD/scripts/kicad":/work/scripts iot-pcb-gen:kicad schematic
docker run --rm -v "$PWD/scripts/kicad":/work/scripts iot-pcb-gen:kicad placement
docker run --rm -v "$PWD/scripts/kicad":/work/scripts iot-pcb-gen:kicad routing
docker run --rm -v "$PWD/scripts/kicad":/work/scripts iot-pcb-gen:kicad drc
docker run --rm -v "$PWD/scripts/kicad":/work/scripts iot-pcb-gen:kicad export
```

Notes:
- Headless KiCad CLI is installed via official PPA.
- Python scripts are executed from `/work/scripts/*.py`.
- Keep `/work` as the single mount for inputs/outputs.


