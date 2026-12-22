#!/bin/bash
# 在 omp 里用假模型跑几种情况，检查 KnifelfSkill 的会话提示和完成拦截。不需要任何模型账号。
# 需要：bun 和 omp 在 PATH 里（omp 用 bun 运行），本机 18080 端口空闲。用法：bash eval/omp/run.sh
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

echo '| 情况 | 模型请求 | 会话结束次数 | 模型看到拦截 | 跑了测试 | 强度提示 |'
echo '|---|---|---|---|---|---|'
# 名字 假模型行为 额外环境变量
for spec in "改完不测 gate" "改完就测 verify" "被拦后仍不测 ignore" "强度lite verify KNIFELFSKILL_LEVEL=lite" "强度off gate KNIFELFSKILL_LEVEL=off"; do
  set -- $spec
  name=$1; mode=$2; extra=${3:-KS_NOOP=1}
  proj=$WORK/proj-$name; log=$WORK/model-$name.log
  node "$REPO/eval/run.js" prepare slug "$proj"
  : > "$log"
  node "$REPO/eval/omp/mock-model.js" "$log" "$mode" 18080 > /dev/null 2>&1 &
  mock=$!
  sleep 1
  # omp 在 stdin 不是终端时会等管道输入，所以接上 /dev/null。
  (cd "$proj" && env HOME="$HOME_DIR" $extra timeout 120 omp -p --model mock/mock-1 --mode json "修一下 src/slug.js" < /dev/null > "$WORK/out-$name.jsonl" 2> /dev/null)
  kill $mock 2> /dev/null; wait $mock 2> /dev/null
  level=$(grep -o '"level":"[^"]*"' "$log" | head -1 | sed 's/"level":"//; s/"$//')
  echo "| $name | $(wc -l < "$log") | $(grep -c '"type":"agent_end"' "$WORK/out-$name.jsonl") | $(grep -c '"gateSeen":true' "$log") | $(grep -c '"reply":"bash"' "$log") | ${level:-无} |"
done
echo
echo "工作目录：$WORK"
