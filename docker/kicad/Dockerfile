FROM ghcr.io/kicad/kicad:7.0

LABEL org.opencontainers.image.title="IoT-PCB-Gen KiCad Runner"
LABEL org.opencontainers.image.description="Runs KiCad automation scripts for IoT-PCB-Gen"

USER root
RUN apt-get update && apt-get install -y --no-install-recommends \
    python3 python3-pip python3-venv git curl ca-certificates \
 && rm -rf /var/lib/apt/lists/*

WORKDIR /workspace
COPY scripts/kicad /workspace/scripts/kicad

RUN python3 -m pip install --no-cache-dir \
    orjson

ENV PYTHONUNBUFFERED=1
ENTRYPOINT ["python3", "/workspace/scripts/kicad/schematic_gen.py"]


