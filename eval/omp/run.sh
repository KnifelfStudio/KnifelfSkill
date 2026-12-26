#!/bin/bash
# Run several scenarios in omp against a fake model to check KnifelfSkill's session notes and completion gate. No model account needed.
# Needs bun and omp on PATH (omp runs on bun) and local port 18080 free. Usage: bash eval/omp/run.sh
set -u
REPO=$(cd "$(dirname "$0")/../.." && pwd)
WORK=$(mktemp -d)
HOME_DIR=$WORK/home
mkdir -p "$HOME_DIR/.omp/agent"
cat > "$HOME_DIR/.omp/agent/models.yml" <<YML
providers:
  mock:
    baseUrl: http://127.0.0.1:18080/v1
    apiKey: dummy
    api: openai-completions
    models:
      - id: mock-1
        name: Mock
        supportsTools: true
YML
HOME=$HOME_DIR omp plugin marketplace add "$REPO" > /dev/null
HOME=$HOME_DIR omp plugin install knifelfskill@knifelfskill > /dev/null

echo '| Case | Model requests | Turn ends | Gate seen | Ran tests | Level note |'
echo '|---|---|---|---|---|---|'
# name, fake-model mode, extra env
for spec in "no-test gate" "test verify" "ignore-gate ignore" "level-lite verify KNIFELFSKILL_LEVEL=lite" "level-off gate KNIFELFSKILL_LEVEL=off"; do
  set -- $spec
  name=$1; mode=$2; extra=${3:-KK_NOOP=1}
  proj=$WORK/proj-$name; log=$WORK/model-$name.log
  node "$REPO/eval/run.js" prepare slug "$proj"
  : > "$log"
  node "$REPO/eval/mock-model.js" "$log" "$mode" 18080 "$proj" > /dev/null 2>&1 &
  mock=$!
  sleep 1
  # omp waits for piped input when stdin isn't a TTY, so attach /dev/null.
  (cd "$proj" && env HOME="$HOME_DIR" $extra timeout 120 omp -p --model mock/mock-1 --mode json "fix src/slug.js" < /dev/null > "$WORK/out-$name.jsonl" 2> /dev/null)
  kill $mock 2> /dev/null; wait $mock 2> /dev/null
  level=$(grep -o '"level":"[^"]*"' "$log" | head -1 | sed 's/"level":"//; s/"$//')
  echo "| $name | $(wc -l < "$log") | $(grep -c '"type":"agent_end"' "$WORK/out-$name.jsonl") | $(grep -c '"gateSeen":true' "$log") | $(grep -c '"reply":"bash"' "$log") | ${level:-none} |"
done
echo
echo "Work dir: $WORK"
