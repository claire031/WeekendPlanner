"""
Query 日志记录器
每次收到 query 自动追加记录到 query_log.md 和 query_log.jsonl
"""
import json
import os
from datetime import datetime
from typing import Any, Dict, List, Optional

from models.schemas import AgentState

LOG_DIR = os.path.dirname(os.path.abspath(__file__))
MD_PATH = os.path.join(LOG_DIR, "query_log.md")
JSONL_PATH = os.path.join(LOG_DIR, "query_log.jsonl")


def _now() -> str:
    return datetime.now().strftime("%Y-%m-%d %H:%M:%S.%f")[:-3]


def _serialize(obj: Any) -> Any:
    """将 Pydantic 模型或复杂对象序列化为 JSON 友好格式"""
    if hasattr(obj, "model_dump"):
        return obj.model_dump()
    elif hasattr(obj, "__dict__"):
        return {k: _serialize(v) for k, v in obj.__dict__.items() if not k.startswith("_")}
    elif isinstance(obj, list):
        return [_serialize(i) for i in obj]
    elif isinstance(obj, dict):
        return {k: _serialize(v) for k, v in obj.items()}
    return obj


class QueryLogger:
    """
    单次 query 的上下文日志记录器。
    在 planner.py 中每个 Agent 调用前后记录输入输出。
    """

    def __init__(self, query: str, session_id: str = ""):
        self.query = query
        self.session_id = session_id
        self.start_time = _now()
        self.trace: List[Dict[str, Any]] = []
        self._recorded = False

    def log_agent(
        self,
        agent_name: str,
        input_data: Any,
        output_data: Any,
        notes: str = "",
    ):
        """记录单个 Agent 的调用"""
        self.trace.append({
            "timestamp": _now(),
            "agent": agent_name,
            "input": _serialize(input_data),
            "output": _serialize(output_data),
            "notes": notes,
        })

    def log_state_transition(self, from_state: str, to_state: str, message: str = ""):
        """记录状态机跳转"""
        self.trace.append({
            "timestamp": _now(),
            "agent": "STATE",
            "from_state": from_state,
            "to_state": to_state,
            "message": message,
        })

    def finalize(self, final_state: AgentState = None):
        """在 query 处理完成后调用，持久化日志"""
        if self._recorded:
            return
        self._recorded = True
        end_time = _now()

        # 构建 JSONL 记录
        record = {
            "timestamp": self.start_time,
            "session_id": self.session_id,
            "query": self.query,
            "trace": self.trace,
            "final_state": _serialize(final_state) if final_state else None,
        }

        # 追加到 JSONL
        with open(JSONL_PATH, "a", encoding="utf-8") as f:
            f.write(json.dumps(record, ensure_ascii=False) + "\n")

        # 追加到 Markdown（人类可读）
        md_lines = self._to_markdown(record, end_time)
        with open(MD_PATH, "a", encoding="utf-8") as f:
            f.write("\n".join(md_lines) + "\n\n---\n\n")

    def _to_markdown(self, record: dict, end_time: str) -> List[str]:
        lines = []
        lines.append(f"## Query #{self._count()} | {record['timestamp']}")
        lines.append(f"- **Query**: `{record['query']}`")
        lines.append(f"- **Session**: {record['session_id']}")
        lines.append(f"- **时间**: {record['timestamp']} ~ {end_time}")
        lines.append("")
        lines.append("### Agent 调用链路")
        lines.append("")

        for step in record["trace"]:
            ts = step["timestamp"]
            agent = step.get("agent", "")

            if agent == "STATE":
                lines.append(f"**[{ts}] 状态跳转**: `{step.get('from_state')}` → `{step.get('to_state')}`  {step.get('message', '')}")
                continue

            lines.append(f"#### [{ts}] {agent}")

            # 输入
            inp = step.get("input")
            if isinstance(inp, dict):
                lines.append("- **输入**:")
                lines.append("  ```json")
                lines.append("  " + json.dumps(inp, ensure_ascii=False, indent=2).replace("\n", "\n  "))
                lines.append("  ```")
            else:
                lines.append(f"- **输入**: `{str(inp)[:200]}`")

            # 输出
            out = step.get("output")
            if isinstance(out, dict):
                lines.append("- **输出**:")
                lines.append("  ```json")
                lines.append("  " + json.dumps(out, ensure_ascii=False, indent=2).replace("\n", "\n  "))
                lines.append("  ```")
            else:
                lines.append(f"- **输出**: `{str(out)[:500]}`")

            if step.get("notes"):
                lines.append(f"- **备注**: {step['notes']}")
            lines.append("")

        # 最终结果
        final = record.get("final_state")
        if final:
            lines.append("### 最终结果")
            lines.append(f"- **State**: `{final.get('state')}`")
            lines.append(f"- **Message**: {final.get('message', '')}")
            plans = final.get("plans", [])
            if plans:
                lines.append(f"- **生成方案数**: {len(plans)}")
                for i, p in enumerate(plans[:3]):
                    timeline = " → ".join([
                        f"{n.get('start_time','')} {n.get('poi',{}).get('name','')}({n.get('poi',{}).get('category_l2','')})"
                        for n in p.get("timeline", [])
                    ])
                    lines.append(f"  - 方案{i+1} [{p.get('theme','')}]: {timeline}")
            receipts = final.get("receipts", [])
            if receipts:
                lines.append(f"- **成功订单**: {len(receipts)}")
                for r in receipts[:3]:
                    lines.append(f"  - [{r.get('status')}] {r.get('action_type')} | {r.get('poi_name')} | {r.get('order_no','')}")
            failures = final.get("failures", [])
            if failures:
                lines.append(f"- **失败订单**: {len(failures)}")
                for f in failures[:3]:
                    lines.append(f"  - {f.get('poi_name','')} | {f.get('reason','')}")

        return lines

    def _count(self) -> int:
        """统计当前已有多少条 query 记录"""
        if not os.path.exists(JSONL_PATH):
            return 1
        with open(JSONL_PATH, "r", encoding="utf-8") as f:
            return sum(1 for _ in f) + 1


# 兼容导入：如果没有传入 logger，则不记录
def _safe_log(logger: Optional[QueryLogger], *args, **kwargs):
    if logger:
        getattr(logger, kwargs.pop("method"))(*args, **kwargs)
