import random
import asyncio
from typing import Dict, List
from datetime import datetime

from models.schemas import Plan


class VenueChecker:
    """
    T3: 场所校验器
    Mock 校验方案可行性（排队/余位/营业时间冲突/临时闭店）。
    """

    def __init__(self):
        # Demo 高异常率配置（poi_id -> {概率, 类型, 消息}）
        self.demo_high_risk = {
            "r004": {"prob": 0.6, "type": "queue", "message": "排队约60分钟"},
            "r005": {"prob": 0.4, "type": "queue", "message": "需要等位"},
            "r026": {"prob": 0.3, "type": "queue", "message": "入场排队约30分钟"},
        }

    async def check(self, plan: Plan) -> Dict:
        """
        遍历 plan.timeline 中的每个 POI，Mock 查询当前状态。
        结合 T2.5 的 red_flags 做联合判断。
        """
        issues = []
        is_feasible = True

        for node in plan.timeline:
            poi = node.poi
            poi_id = poi.poi_id

            # 模拟网络延迟 0.3-1.2s
            await asyncio.sleep(random.uniform(0.3, 1.2))

            # 判断该 POI 的 Mock 状态
            status = self._mock_check_poi(poi_id)

            # 如果 T2.5 已标记排队预警且 T3 也返回排队，升级为 blocking
            t25_queue_flag = any(
                poi.name in flag and "排队" in flag for flag in plan.red_flags
            )
            if status["type"] == "queue" and t25_queue_flag:
                status = {
                    "type": "blocking",
                    "message": f"{poi.name} 社交验证和实时校验均提示排队严重，建议更换",
                }

            if status["type"] == "warning":
                issues.append({
                    "poi_id": poi_id,
                    "poi_name": poi.name,
                    "type": "warning",
                    "severity": "medium",
                    "message": status["message"],
                })
            elif status["type"] == "blocking":
                issues.append({
                    "poi_id": poi_id,
                    "poi_name": poi.name,
                    "type": "blocking",
                    "severity": "high",
                    "message": status["message"],
                })
                is_feasible = False

        return {
            "is_feasible": is_feasible,
            "issues": issues,
            "plan_id": plan.plan_id,
        }

    def _mock_check_poi(self, poi_id: str) -> Dict:
        """
        Mock 查询单个 POI 状态：
        - 80% 正常
        - 10% warning（排队30分钟/座位紧张）
        - 10% blocking（满员/闭馆/临时闭店）
        Demo 高异常率 POI 覆盖默认概率。
        """
        # 检查 Demo 高异常率配置
        if poi_id in self.demo_high_risk:
            config = self.demo_high_risk[poi_id]
            if random.random() < config["prob"]:
                return {"type": "warning" if config["type"] == "queue" else "blocking", "message": config["message"]}

        # 默认概率
        r = random.random()
        if r < 0.80:
            return {"type": "ok", "message": "正常"}
        elif r < 0.90:
            warnings = [
                "排队约30分钟",
                "座位紧张",
                "建议提前到达",
                "当前客流较大",
            ]
            return {"type": "warning", "message": random.choice(warnings)}
        else:
            blockings = [
                "已客满",
                "临时闭店",
                "设备维护中",
                "今日场次已售罄",
            ]
            return {"type": "blocking", "message": random.choice(blockings)}
