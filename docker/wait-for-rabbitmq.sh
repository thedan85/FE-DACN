#!/bin/sh
# The backend's startup topology verifier has a 20s budget, so do not launch it
# until the broker (including the management API it verifies against) is up.
set -eu

user="${RABBITMQ_DEFAULT_USER:-dacn}"
pass="${RABBITMQ_DEFAULT_PASS:-dacn-dev}"
url="${RABBITMQ_MANAGEMENT_URL:-http://127.0.0.1:15672}"

i=0
while [ "$i" -lt 90 ]; do
    if curl -fsS -u "$user:$pass" "$url/api/overview" >/dev/null 2>&1; then
        echo "RabbitMQ management API is ready at $url"
        exit 0
    fi
    i=$((i + 1))
    sleep 1
done

echo "Timed out waiting for RabbitMQ at $url" >&2
exit 1
