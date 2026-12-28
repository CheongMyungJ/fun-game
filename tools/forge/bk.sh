. ${FORGE:-/tmp/forge}/bl/env.sh; cd $OUT; ($PY $F/bake.py cloth > b1 2>&1 & $PY $F/bake.py hard > b2 2>&1 & wait); tail -qn 1 b1 b2
