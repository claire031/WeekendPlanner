"""
变更日志辅助工具
在关键代码修改后自动追加记录到 CHANGELOG.md
"""
import os
from datetime import datetime

CHANGELOG_PATH = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "CHANGELOG.md")


def log_change(
    title: str,
    background: str,
    changes: list,
    effects: str,
) -> None:
    """
    追加一条变更记录到 CHANGELOG.md

    Args:
        title: 变更标题（简短，如"T2 召回逻辑修复"）
        background: 修改背景/原因
        changes: 修改内容列表（文件 + 具体改动）
        effects: 实现效果
    """
    date_str = datetime.now().strftime("%Y-%m-%d")
    lines = [
        f"\n## {date_str} | {title}\n",
        f"**背景**：\n{background}\n",
        "**修改内容**：\n",
    ]
    for c in changes:
        lines.append(f"- {c}\n")
    lines.extend([
        f"\n**实现效果**：\n{effects}\n",
        "---\n",
    ])

    with open(CHANGELOG_PATH, "a", encoding="utf-8") as f:
        f.write("".join(lines))


# 快捷调用示例：
# from tools.changelog import log_change
# log_change(
#     title="T1 场景判断修复",
#     background="用户输入'周末'被误判为 explore 场景",
#     changes=[
#         "tools/t1_intent_parser_llm.py: Prompt 中增加'周末只是时间词'约束",
#         "tools/t1_intent_parser.py: 从 explore 关键词中移除'全天'",
#     ],
#     effects="'周末想吃日料'不再被误判为 explore，正确识别为 friends/family",
# )
