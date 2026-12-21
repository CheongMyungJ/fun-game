#!/bin/sh
# 호스팅이 붙여 준 디스크는 root 소유인 경우가 많다. 쓸 수 있게 주인을 바꾸고 권한을 내려놓는다.
set -e
if [ "$(id -u)" = "0" ]; then
  mkdir -p "$DATA_DIR"
  [ "$(stat -c %U "$DATA_DIR")" = "node" ] || chown -R node:node "$DATA_DIR"
  exec setpriv --reuid=node --regid=node --init-groups "$@"
fi
exec "$@"
