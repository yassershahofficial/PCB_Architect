FROM ghcr.io/kicad/kicad:7.0

LABEL org.opencontainers.image.title="IoT-PCB-Gen KiCad Runner"
LABEL org.opencontainers.image.description="Headless KiCad CLI + Python runtime for automation"

USER root
RUN apt-get update && apt-get install -y --no-install-recommends \
    python3 python3-pip \
 && rm -rf /var/lib/apt/lists/*

# Work directory to mount job inputs/outputs and scripts
WORKDIR /work
VOLUME ["/work"]

# Entrypoint script for running KiCad Python scripts under /work/scripts
COPY backend/docker/run_kicad_job.sh /usr/local/bin/run_kicad_job.sh
RUN chmod +x /usr/local/bin/run_kicad_job.sh

ENTRYPOINT ["/usr/local/bin/run_kicad_job.sh"]


