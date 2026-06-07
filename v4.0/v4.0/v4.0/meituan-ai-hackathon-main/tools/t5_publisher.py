import json
import os
from typing import List, Dict, Any, Optional

from models.schemas import Plan, Receipt


_DEFAULT_TEMPLATES = {
    "family": {
        "opening": "搞定了，{start_time}出发，先带小朋友去{first_poi}，那边{first_detail}。",
        "main": "然后到{main_poi}吃饭，{main_detail}，孩子座椅已备注。",
        "ending": "最后去{end_poi}收尾，{end_detail}。",
        "share_summary": "{start_time}出发 → {timeline_summary}，预计{total_cost}元。"
    },
    "friends": {
        "opening": "安排好了，{start_time}出发，先去{first_poi}，{first_detail}。",
        "main": "然后到{main_poi}聚餐，{main_detail}，包间已预留。",
        "ending": "最后去{end_poi}，{end_detail}。",
        "share_summary": "{start_time}集合 → {timeline_summary}，人均约{avg_cost}元。"
    },
    "couple": {
        "opening": "安排好了，{start_time}出发，先去{first_poi}，{first_detail}。",
        "main": "然后到{main_poi}，{main_detail}，氛围不错。",
        "ending": "最后去{end_poi}，{end_detail}。",
        "share_summary": "{start_time}出发 → {timeline_summary}，预计{total_cost}元。"
    },
    "elderly": {
        "opening": "安排好了，{start_time}出发，先去{first_poi}，{first_detail}，少走一点路。",
        "main": "然后到{main_poi}吃饭，{main_detail}，口味清淡。",
        "ending": "最后去{end_poi}，{end_detail}，不会太晚。",
        "share_summary": "{start_time}出发 → {timeline_summary}，预计{total_cost}元，早结束。"
    },
    "explore": {
        "opening": "安排好了，{start_time}出发，先去{first_poi}，{first_detail}。",
        "main": "然后到{main_poi}，{main_detail}。",
        "ending": "最后去{end_poi}，{end_detail}。",
        "share_summary": "{start_time}出发 → {timeline_summary}，预计{total_cost}元。"
    }
}


def _load_templates(path: str = "config/templates/default.json") -> Dict:
    if os.path.exists(path):
        with open(path, "r", encoding="utf-8") as f:
            data = json.load(f)
            return data.get("templates", _DEFAULT_TEMPLATES)
    return _DEFAULT_TEMPLATES


class PlanPublisher:
    """
    T5: 发布器
    将最终方案和订单凭证封装为 IM 分享卡片。
    """

    def __init__(self):
        self.templates = _load_templates()

    def publish(
        self,
        plan: Plan,
        receipts: List[Receipt],
        recipient: str = "",
        modify_history: Optional[List[Dict[str, Any]]] = None,
    ) -> Dict[str, Any]:
        """
        生成自然语言时间线文案 + 结构化 IM 卡片 Payload。
        """
        scene = self._detect_scene_from_plan(plan)
        tmpl = self.templates.get(scene, _DEFAULT_TEMPLATES["family"])

        # 生成时间线文案
        narrative = self._generate_narrative(plan, tmpl, scene)

        # 修改历史高亮
        diff_summary = ""
        if modify_history:
            narrative = "已按你的要求调整：" + narrative
            diff_summary = self._generate_diff_summary(modify_history)

        # 构建 IM 卡片 Payload
        sections = []
        for node in plan.timeline:
            # 查找对应 receipt
            receipt = next(
                (r for r in receipts if r.poi_name == node.poi.name), None
            )
            section = {
                "poi_name": node.poi.name,
                "time": f"{node.start_time}-{node.end_time}",
                "category": node.poi.category_l2,
                "avg_price": node.poi.avg_price,
                "order_status": receipt.status if receipt else "pending",
                "order_no": receipt.order_no if receipt else None,
                "qr_code": receipt.qr_code if receipt else None,
            }
            sections.append(section)

        # 总花费与差价提示
        total_cost = plan.total_cost
        diff_alert = ""
        if modify_history:
            diff_cost = sum(h.get("diff_cost", 0) for h in modify_history)
            if diff_cost > 0:
                diff_alert = f"+{diff_cost}元"
            elif diff_cost < 0:
                diff_alert = f"{diff_cost}元"

        payload = {
            "title": self._generate_title(plan, scene),
            "summary": narrative,
            "sections": sections,
            "total_cost": total_cost,
            "diff_alert": diff_alert,
            "diff_summary": diff_summary,
            "recipient_tips": self._recipient_tips(plan, recipient),
            "actions": [
                {"label": "查看详情", "action": "view_detail"},
                {"label": "修改行程", "action": "modify"},
            ],
        }

        return payload

    def _detect_scene_from_plan(self, plan: Plan) -> str:
        """从 Plan 的 POI 标签推断场景"""
        tags = []
        for node in plan.timeline:
            if node.poi.kid_friendly_tag:
                tags.append("family")
            if node.poi.dating_tag:
                tags.append("couple")
            if node.poi.social_tag:
                tags.append("friends")

        if not tags:
            return "family"
        # 取众数
        from collections import Counter
        return Counter(tags).most_common(1)[0][0]

    def _generate_narrative(self, plan: Plan, tmpl: Dict, scene: str) -> str:
        """生成自然语言时间线文案"""
        if not plan.timeline:
            return "暂无行程安排"

        nodes = plan.timeline
        start_time = nodes[0].start_time

        # 提取各段信息
        first_poi = nodes[0].poi.name
        first_detail = self._poi_detail(nodes[0].poi, scene)

        main_poi = nodes[1].poi.name if len(nodes) > 1 else nodes[0].poi.name
        main_detail = self._poi_detail(nodes[1].poi, scene) if len(nodes) > 1 else first_detail

        end_poi = nodes[-1].poi.name
        end_detail = self._poi_detail(nodes[-1].poi, scene)

        # 时间线摘要
        timeline_summary = " → ".join([n.poi.name for n in nodes])

        parts = []
        if len(nodes) >= 2:
            parts.append(tmpl["opening"].format(
                start_time=start_time, first_poi=first_poi, first_detail=first_detail
            ))
            parts.append(tmpl["main"].format(
                main_poi=main_poi, main_detail=main_detail
            ))
            parts.append(tmpl["ending"].format(
                end_poi=end_poi, end_detail=end_detail
            ))
        else:
            parts.append(f"{start_time}出发，去{first_poi}，{first_detail}。")

        narrative = "".join(parts)
        return narrative

    def _poi_detail(self, poi, scene: str) -> str:
        """为单个 POI 生成一句描述"""
        details = []
        if poi.kid_friendly_tag and scene == "family":
            details.append("有儿童餐")
        if poi.parking_easy:
            details.append("停车方便")
        if poi.has_private_room and scene in ("friends", "couple"):
            details.append("有包间")
        if poi.vibe_tag:
            details.append(f"氛围{poi.vibe_tag}")
        if not details:
            details.append(f"{poi.category_l2}不错")
        return "，".join(details)

    def _generate_title(self, plan: Plan, scene: str) -> str:
        """生成卡片标题"""
        scene_names = {
            "family": "家庭出行",
            "friends": "朋友聚会",
            "couple": "情侣约会",
            "elderly": "长辈出行",
            "explore": "跨区探索",
        }
        return f"{scene_names.get(scene, '出行')}方案：{plan.theme}"

    def _recipient_tips(self, plan: Plan, recipient: str) -> str:
        """根据接收人调整文案语气"""
        if "老婆" in recipient or "女朋友" in recipient:
            tips = []
            for node in plan.timeline:
                if node.poi.category_l2 in {"轻食", "粤菜", "日料"}:
                    tips.append(f"{node.poi.name}有低卡菜单")
                if node.poi.has_kids_meal:
                    tips.append("已备注儿童座椅")
            return "；".join(tips) if tips else ""
        elif "朋友" in recipient or "兄弟" in recipient or "姐妹" in recipient:
            tips = []
            for node in plan.timeline:
                if node.poi.vibe_tag in {"热闹型", "打卡型"}:
                    tips.append(f"{node.poi.name}适合拍照")
                if node.poi.has_private_room:
                    tips.append("包间方便聊天")
            return "；".join(tips) if tips else ""
        elif "爸妈" in recipient or "父母" in recipient:
            tips = []
            for node in plan.timeline:
                if node.poi.category_l2 in {"粤菜", "轻食"}:
                    tips.append(f"{node.poi.name}口味清淡")
                if node.poi.parking_easy:
                    tips.append("停车方便")
            return "；".join(tips) if tips else ""
        return ""

    def _generate_diff_summary(self, modify_history: List[Dict[str, Any]]) -> str:
        """将修改历史生成人类可读的变更摘要"""
        summaries = []
        for h in modify_history:
            old = h.get("old_poi_name", "某地点")
            new = h.get("new_poi_name", "新地点")
            reason = h.get("reason", "")
            summaries.append(f"将 {old} 替换为 {new}" + (f"（{reason}）" if reason else ""))
        return "；".join(summaries)
