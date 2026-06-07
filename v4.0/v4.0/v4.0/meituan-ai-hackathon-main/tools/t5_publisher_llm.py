"""T5 LLM 版：用 Claude API 生成个性化分享文案，失败时降级到模板版本"""
from typing import List, Dict, Any, Optional

from models.schemas import Plan, Receipt
from tools.t5_publisher import PlanPublisher
from tools.llm_wrapper import call_llm_with_fallback


_SYSTEM_PROMPT = """你是一个贴心的出行助手，正在帮用户把安排好的行程用自然语言分享给家人/朋友。

要求：
1. 用第一人称"我"来写，语气亲切自然，像发给微信消息
2. 根据分享对象调整侧重点：
   - 发给老婆：强调低卡菜单、孩子座椅、美甲服务（如果有）
   - 发给朋友：强调拍照点、氛围感、包间
   - 发给爸妈：强调口味清淡、少走、早结束
3. 包含具体时间和每个地点的一句话亮点
4. 如果有订单号/二维码，自然融入文案（如"电影票已买好，订单号是XXX"）
5. 总字数控制在 150 字以内
6. 开头用"搞定了"或"安排好了"

输出格式（必须严格遵循，只输出 JSON，不要任何其他文字）：
{
  "title": "卡片标题（15字以内，带emoji更佳）",
  "summary": "自然语言文案",
  "recipient_tips": "给recipient的额外提示（如'已备注儿童座椅'）"
}"""


class LLMPlanPublisher(PlanPublisher):
    """T5 LLM 版本：Claude API 生成个性化文案，失败自动降级到模板版"""

    def __init__(self):
        super().__init__()
        self._fallback = PlanPublisher()

    def publish(
        self,
        plan: Plan,
        receipts: List[Receipt],
        recipient: str = "",
        modify_history: Optional[List[Dict[str, Any]]] = None,
    ) -> Dict[str, Any]:
        # 先用 LLM 生成文案核心（title + summary + recipient_tips）
        llm_result = self._call_llm(plan, receipts, recipient, modify_history)

        # 其余结构（sections/actions/diff_alert 等）复用原逻辑
        sections = []
        for node in plan.timeline:
            receipt = next(
                (r for r in receipts if r.poi_name == node.poi.name), None
            )
            sections.append({
                "poi_name": node.poi.name,
                "time": f"{node.start_time}-{node.end_time}",
                "category": node.poi.category_l2,
                "avg_price": node.poi.avg_price,
                "order_status": receipt.status if receipt else "pending",
                "order_no": receipt.order_no if receipt else None,
                "qr_code": receipt.qr_code if receipt else None,
            })

        total_cost = plan.total_cost
        diff_alert = ""
        diff_summary = ""
        if modify_history:
            diff_cost = sum(h.get("diff_cost", 0) for h in modify_history)
            if diff_cost > 0:
                diff_alert = f"+{diff_cost}元"
            elif diff_cost < 0:
                diff_alert = f"{diff_cost}元"
            diff_summary = self._generate_diff_summary(modify_history)

        # 如果 LLM 返回了结果，使用之；否则用模板版的 narrative
        narrative = llm_result.get("summary", "")
        title = llm_result.get("title", "")
        recipient_tips = llm_result.get("recipient_tips", "")

        if not narrative:
            # LLM 未返回有效文案，回退到模板版 narrative
            scene = self._detect_scene_from_plan(plan)
            tmpl = self.templates.get(scene, {})
            narrative = self._fallback._generate_narrative(plan, tmpl, scene)
            title = self._fallback._generate_title(plan, scene)
            recipient_tips = self._fallback._recipient_tips(plan, recipient)

        if modify_history:
            narrative = "已按你的要求调整：" + narrative

        return {
            "title": title or self._fallback._generate_title(plan, self._detect_scene_from_plan(plan)),
            "summary": narrative,
            "sections": sections,
            "total_cost": total_cost,
            "diff_alert": diff_alert,
            "diff_summary": diff_summary,
            "recipient_tips": recipient_tips,
            "actions": [
                {"label": "查看详情", "action": "view_detail"},
                {"label": "修改行程", "action": "modify"},
            ],
        }

    def _call_llm(
        self,
        plan: Plan,
        receipts: List[Receipt],
        recipient: str,
        modify_history: Optional[List[Dict[str, Any]]],
    ) -> Dict[str, str]:
        """调用 LLM 生成文案核心，失败返回空 dict 让上层降级"""
        scene = self._detect_scene_from_plan(plan)
        scene_name = {
            "family": "家庭出行", "friends": "朋友聚会",
            "couple": "情侣约会", "elderly": "长辈出行", "explore": "跨区探索",
        }.get(scene, "出行")

        # 格式化时间线
        timeline_lines = []
        for node in plan.timeline:
            receipt = next(
                (r for r in receipts if r.poi_name == node.poi.name), None
            )
            order_info = ""
            if receipt and receipt.order_no:
                order_info = f"（已订，订单号 {receipt.order_no}）"
            timeline_lines.append(
                f"- {node.start_time}-{node.end_time} {node.poi.name}（{node.poi.category_l2}）{node.poi.vibe_tag}{order_info}"
            )

        # 格式化订单凭证
        receipt_lines = []
        for r in receipts:
            receipt_lines.append(f"- {r.action_type} | {r.poi_name} | 订单号:{r.order_no} | 状态:{r.status}")

        # 如果有修改历史，告知 LLM
        modify_hint = ""
        if modify_history:
            modify_hint = "\n本次为修改后的方案，语气可带一点'按你要求调整了'的感觉。\n"

        prompt = (
            _SYSTEM_PROMPT
            + f"\n\n行程信息：\n"
            + f"- 场景：{scene}（{scene_name}）\n"
            + f"- 主题：{plan.theme}\n"
            + f"- 时间线：\n"
            + "\n".join(timeline_lines)
            + f"\n- 总花费：{plan.total_cost}元\n"
            + f"- 订单凭证：\n"
            + ("\n".join(receipt_lines) if receipt_lines else "无")
            + f"\n- 分享对象：{recipient or '家人/朋友'}\n"
            + modify_hint
        )

        def _fallback() -> Dict[str, str]:
            return {}

        result = call_llm_with_fallback(
            prompt=prompt,
            fallback_fn=_fallback,
            parser=_parse_llm_output,
            tool_name="T5-Publisher",
        )
        return result if isinstance(result, dict) else {}


def _parse_llm_output(text: str) -> Dict[str, str]:
    import json
    data = json.loads(text)
    return {
        "title": data.get("title", ""),
        "summary": data.get("summary", ""),
        "recipient_tips": data.get("recipient_tips", ""),
    }
