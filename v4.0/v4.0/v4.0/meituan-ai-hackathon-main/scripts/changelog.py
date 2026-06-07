#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
自动记录代码改动到 CHANGELOG.md
基于本地文件系统 mtime 扫描，零网络依赖。

用法:
    python scripts/changelog.py add --desc "修复了 compare 页只展示一组方案"
    python scripts/changelog.py add --desc "后端新增 SQLite 持久化" --skip-scan
"""

import argparse
import subprocess
import sys
from datetime import datetime
from pathlib import Path

# 关心的代码文件后缀
CODE_EXTS = {".py", ".jsx", ".js", ".css", ".html", ".vue", ".ts", ".json", ".sh", ".bat", ".md"}
# 跳过目录
SKIP_DIRS = {"node_modules", "__pycache__", ".git", "dist", "build", "export (10)"}


def run_git(args):
    """执行 git 命令并返回输出，失败返回空字符串"""
    try:
        result = subprocess.run(
            ["git"] + args,
            capture_output=True,
            text=True,
            encoding="utf-8",
            errors="replace",
            cwd=Path(__file__).parent.parent,
        )
        if result.returncode == 0:
            return result.stdout.strip()
        return ""
    except Exception:
        return ""


def get_reference_time(root: Path):
    """获取参考时间：上次运行脚本的时间，或 CHANGELOG.md 修改时间"""
    stamp = root / ".changelog_last_run"
    if stamp.exists():
        try:
            return float(stamp.read_text(encoding="utf-8").strip())
        except Exception:
            pass
    changelog = root / "CHANGELOG.md"
    if changelog.exists():
        return changelog.stat().st_mtime
    return 0.0


def set_reference_time(root: Path):
    """更新上次运行时间戳"""
    stamp = root / ".changelog_last_run"
    stamp.write_text(str(datetime.now().timestamp()), encoding="utf-8")


def get_changed_files_by_mtime(root: Path, ref_time: float):
    """基于文件系统 mtime 扫描改动文件"""
    changed = []
    for path in root.rglob("*"):
        if not path.is_file():
            continue
        if path.name.startswith("."):
            continue
        if any(part in SKIP_DIRS for part in path.parts):
            continue
        if path.suffix.lower() not in CODE_EXTS:
            continue
        # 跳过脚本自身和 CHANGELOG.md（避免自引用噪音）
        if path.name == "changelog.py" or path.name == "CHANGELOG.md":
            continue
        try:
            if path.stat().st_mtime > ref_time:
                rel = path.relative_to(root)
                changed.append(("M", str(rel).replace("\\", "/")))
        except Exception:
            continue
    return changed


def get_git_diff_summary(root: Path, max_lines=12):
    """尝试用 git diff --stat 获取摘要，失败返回空字符串"""
    output = run_git(["diff", "--stat"])
    if not output:
        return ""
    lines = []
    for line in output.splitlines()[:max_lines + 10]:
        # 过滤上层目录路径
        if ".." in line.split("|")[0].strip():
            continue
        lines.append(line)
        if len(lines) >= max_lines:
            break
    return "\n".join(lines)


def build_entry(desc, files, diff_summary):
    """生成 CHANGELOG 条目"""
    now = datetime.now().strftime("%Y-%m-%d")
    file_lines = (
        "\n".join(f"- `{f}`（{s}）" for s, f in files[:8])
        if files
        else "- 未检测到文件变动"
    )
    diff_block = (
        f"\n**改动摘要**：\n```diff\n{diff_summary}\n```"
        if diff_summary
        else ""
    )

    entry = f"""## {now} | {desc}

**修改内容**：
1. {desc}

**涉及文件**：
{file_lines}
{diff_block}

---

"""
    return entry


def prepend_to_changelog(root: Path, entry):
    """把条目追加到 CHANGELOG.md 顶部（紧跟标题之后）"""
    changelog_path = root / "CHANGELOG.md"

    if not changelog_path.exists():
        content = "# 项目变更日志\n\n"
    else:
        content = changelog_path.read_text(encoding="utf-8")

    lines = content.splitlines(keepends=True)
    insert_index = len(lines)
    for i, line in enumerate(lines):
        if line.startswith("## "):
            insert_index = i
            break

    lines.insert(insert_index, entry)
    changelog_path.write_text("".join(lines), encoding="utf-8")
    print(f"[changelog] 已记录到 {changelog_path}")


def main():
    parser = argparse.ArgumentParser(description="自动记录代码改动到 CHANGELOG")
    sub = parser.add_subparsers(dest="cmd")

    add_parser = sub.add_parser("add", help="新增一条改动记录")
    add_parser.add_argument("--desc", required=True, help="改动描述（一句话）")
    add_parser.add_argument(
        "--skip-scan",
        action="store_true",
        help="跳过文件扫描，仅记录描述（用于非代码改动）",
    )

    args = parser.parse_args()

    if args.cmd != "add":
        parser.print_help()
        sys.exit(1)

    root = Path(__file__).parent.parent

    if args.skip_scan:
        files = []
        diff_summary = ""
    else:
        ref_time = get_reference_time(root)
        files = get_changed_files_by_mtime(root, ref_time)
        diff_summary = get_git_diff_summary(root) if files else ""

    entry = build_entry(args.desc, files, diff_summary)
    prepend_to_changelog(root, entry)
    set_reference_time(root)


if __name__ == "__main__":
    main()
