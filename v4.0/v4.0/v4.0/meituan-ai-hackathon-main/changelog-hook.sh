#!/usr/bin/env bash
# changelog-hook.sh — 通过 git pre-commit 自动更新 CHANGELOG.md
#
# 安装方式：
#   cd /Users/chenmo/code/meituan-ai-hackathon-main
#   mkdir -p .git/hooks
#   cp changelog-hook.sh .git/hooks/pre-commit
#   chmod +x .git/hooks/pre-commit
#
# 使用方式：
#   git commit -m "feat: xxx"          → 自动从 commit message 生成 changelog
#   git commit -m "changelog: 手动描述"  → 直接插入手动描述

set -euo pipefail

REPO_ROOT="$(git rev-parse --show-toplevel)"
CHANGELOG="$REPO_ROOT/CHANGELOG.md"

# ---------- 排除的文件模式 ----------
EXCLUDE_PATTERNS=(
    ".git"
    "node_modules"
    "*.log"
    "CHANGELOG.md"
    "query_log"
    "*.xlsx"
    "*.png"
    "*.jpg"
    "*.pdf"
    ".DS_Store"
    "*.lock"
    "dist/"
    "build/"
)

# ---------- 工具函数 ----------
extract_message() {
    local msg
    # 首次 commit 时 git log -1 可能失败，直接读取 commit 参数
    msg=$(git log -1 --pretty='%B' 2>/dev/null || git cat-file -p HEAD 2>/dev/null || echo "")

    # 优先使用 changelog: 前缀（允许手动指定描述）
    if [[ "$msg" =~ ^changelog:\ *(.*) ]]; then
        echo "${BASH_REMATCH[1]}"
        return
    fi

    # 从 conventional commit 类型中提取描述
    if [[ "$msg" =~ ^(feat|fix|refactor|chore|style|docs|perf|test|ci)\ *:\ *(.*) ]]; then
        echo "${BASH_REMATCH[2]}"
        return
    fi

    echo "$msg"
}

get_changed_files() {
    # 首次 commit 时用 git add -A 后的暂存区，普通 commit 用 diff --cached
    local files
    files=$(git diff --cached --name-only --diff-filter=ACMR 2>/dev/null)
    if [[ -z "$files" ]]; then
        # 首次 commit 回退：列出所有已跟踪文件
        files=$(git ls-files 2>/dev/null)
    fi
    echo "$files" | while read -r file; do
        [[ -z "$file" ]] && continue
        local skip=false
        for pat in "${EXCLUDE_PATTERNS[@]}"; do
            if [[ "$file" == *"$pat"* ]]; then
                skip=true
                break
            fi
        done
        if [[ "$skip" == "false" ]]; then
            echo "$file"
        fi
    done
}

detect_type() {
    local msg="$1"
    case "$msg" in
        feat\:*|fix:*) echo "增强" ;;
        refactor:*)    echo "重构" ;;
        docs:*)        echo "文档" ;;
        chore:*)       echo "维护" ;;
        style:*)       echo "样式" ;;
        perf:*)        echo "性能" ;;
        *)             echo "变更" ;;
    esac
}

format_file_entry() {
    local file="$1"
    if [[ "$file" == *.py ]]; then
        echo "- \`$file\`"
    elif [[ "$file" == *.jsx || "$file" == *.js || "$file" == *.ts || "$file" == *.tsx ]]; then
        echo "- \`$file\`"
    elif [[ "$file" == *config* ]]; then
        echo "- \`$file\`（配置）"
    else
        echo "- \`$file\`"
    fi
}

# ========== 主逻辑 ==========

msg=$(extract_message)
type=$(detect_type "$msg")
changed_files=$(get_changed_files)
timestamp=$(date +%Y-%m-%d)

if [[ -z "$msg" ]]; then
    echo "⚠️  无法获取 commit message，跳过 changelog 更新"
    exit 0
fi

# 构建 changelog 条目
entry="## $timestamp | [$type] $msg

"

if [[ -n "$changed_files" ]]; then
    entry+="**修改文件**：
"
    while IFS= read -r f; do
        if [[ -n "$f" ]]; then
            entry+="$(format_file_entry "$f")
"
        fi
    done <<< "$changed_files"
fi

entry+=""
entry+="**变更说明**：
$msg

---

"

# 写入 changelog（追加到文件开头）
tmp=$(mktemp)
if [[ -f "$CHANGELOG" ]]; then
    cp "$CHANGELOG" "$tmp"
else
    printf '# 项目变更日志\n\n> 自动记录每次 commit 的变更内容。\n\n---\n\n' > "$tmp"
fi

{
    echo "$entry"
    cat "$tmp"
} > "$CHANGELOG"
rm -f "$tmp"

# 输出摘要
file_count=$(echo "$changed_files" | grep -c . 2>/dev/null || echo "0")
echo "✅ Changelog 已更新：CHANGELOG.md"
echo "   日期: $timestamp | 类型: $type | 文件数: $file_count"
