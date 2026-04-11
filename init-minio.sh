#!/bin/sh
# Questo script viene eseguito all'avvio del container

mc alias set local http://localhost:9000 $MINIO_ROOT_USER $MINIO_ROOT_PASSWORD

# Crea i bucket se non esistono
mc mb local/blades || true
mc mb local/rackets || true
mc mb local/tips || true

# Imposta la policy read-only (pubblica) sui bucket
mc policy set download local/blades
mc policy set download local/rackets
mc policy set download local/tips