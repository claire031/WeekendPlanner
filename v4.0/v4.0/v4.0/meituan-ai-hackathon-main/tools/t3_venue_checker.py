import random
import asyncio
import re
from typing import Dict, Optional
from datetime import datetime

from models.schemas import Plan
from config.amap_config import AMAP_DEFAULT_LOCATION


class VenueChecker:
    """
    T3: 场所校验器
    高德真实环境增强 + Mock 排队/余位校验。
    """

    def __init__(self, amap_client=None):
        self.amap = amap_client
        # Demo 高异常率配置（poi_id -> {概率, 类型, 消息}）
        self.demo_high_risk = {
            "r004": {"prob": 0.6, "type": "queue", "message": "排队约60分钟"},
            "r005": {"prob": 0.4, "type": "queue", "message": "需要等位"},
            "r026": {"prob": 0.3, "type": "queue", "message": "入场排队约30分钟"},
        }

    def normalize_issue(self, issue: Dict) -> Dict:
        """把 T3 原始 message 映射成前端可解释的标签。"""
        message = str(issue.get("message", ""))
        severity = issue.get("severity") or "medium"
        issue_type = issue.get("type") or "warning"
        tag = "场所提醒"
        meaning = "该场所在当前时间段存在轻微不确定性。"
        suggestion = "建议到店前再次确认。"
        category = "general"

        if "建议提前到达" in message or "当前客流较大" in message:
            tag = "到店提醒"
            meaning = "客流偏高或入场流程可能变慢，但通常不影响行程执行。"
            suggestion = "建议提前 10-20 分钟到达，保留缓冲时间。"
            category = "arrival"
            issue_type = "warning"
            severity = "medium"
        elif "排队" in message or "等位" in message or "座位紧张" in message:
            tag = "排队/余位紧张"
            meaning = "当前等位或座位压力较高，可能影响后续时间安排。"
            suggestion = "建议在线取号，或准备同类型备选商家。"
            category = "queue"
            issue_type = "warning"
            severity = "medium"
        elif "设备维护" in message:
            tag = "设备维护"
            meaning = "场所的关键设施或体验项目可能暂不可用。"
            suggestion = "建议更换同类场所，或改选不依赖该设备的活动。"
            category = "maintenance"
            issue_type = "blocking"
            severity = "high"
        elif "临时闭店" in message or "闭馆" in message or "暂停营业" in message:
            tag = "临时闭店"
            meaning = "该场所当前可能无法接待，属于阻断风险。"
            suggestion = "建议直接切换备选地点。"
            category = "closed"
            issue_type = "blocking"
            severity = "high"
        elif "售罄" in message or "已客满" in message:
            tag = "名额/场次不足"
            meaning = "当前时段可能没有可用座位、票或预约名额。"
            suggestion = "建议更换时段或切换备选场所。"
            category = "capacity"
            issue_type = "blocking"
            severity = "high"
        elif "营业时间" in message:
            tag = "营业时间需确认"
            meaning = "计划时间可能和场所营业时间不完全匹配。"
            suggestion = "建议确认营业时间，必要时调整顺序或时间。"
            category = "hours"
            issue_type = "warning"
            severity = "medium"

        normalized = {
            **issue,
            "type": issue_type,
            "severity": severity,
            "category": category,
            "tag": tag,
            "meaning": meaning,
            "suggestion": suggestion,
        }
        return normalized

    async def check(self, plan: Plan) -> Dict:
        """
        遍历 plan.timeline 中的每个 POI，查询高德环境信息并保留 Mock 排队状态。
        结合 T2.5 的 red_flags 做联合判断。
        """
        issues = []
        is_feasible = True

        await self._enrich_plan_with_amap(plan)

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
                issues.append(self.normalize_issue({
                    "poi_id": poi_id,
                    "poi_name": poi.name,
                    "type": "warning",
                    "severity": "medium",
                    "message": status["message"],
                }))
            elif status["type"] == "blocking":
                issues.append(self.normalize_issue({
                    "poi_id": poi_id,
                    "poi_name": poi.name,
                    "type": "blocking",
                    "severity": "high",
                    "message": status["message"],
                }))
                is_feasible = False

            if poi.open_time and not self._is_open_for_slot(poi.open_time, node.start_time, node.end_time):
                issues.append(self.normalize_issue({
                    "poi_id": poi_id,
                    "poi_name": poi.name,
                    "type": "warning",
                    "severity": "medium",
                    "message": f"{poi.name} 营业时间为 {poi.open_time}，请确认 {node.start_time}-{node.end_time} 是否可到店",
                }))

        return {
            "is_feasible": is_feasible,
            "issues": issues,
            "plan_id": plan.plan_id,
        }

    async def _enrich_plan_with_amap(self, plan: Plan) -> None:
        if not self.amap or not getattr(self.amap, "enabled", False):
            return

        total_distance_m = 0
        last_location = AMAP_DEFAULT_LOCATION
        weather_adcode = ""
        weather_summary = ""

        for node in plan.timeline:
            poi = node.poi
            if not poi.location:
                continue

            try:
                route = await self.amap.driving_route(last_location, poi.location)
            except Exception as e:
                print(f"[amap warning] route failed {poi.name}: {e}")
                route = {"distance_m": None, "duration_minutes": None}

            if route.get("distance_m") is not None:
                poi.distance_m = route["distance_m"]
                total_distance_m += route["distance_m"]
            if route.get("duration_minutes") is not None:
                poi.travel_time_minutes = route["duration_minutes"]

            if not weather_adcode and poi.adcode:
                weather_adcode = poi.adcode
            last_location = poi.location

        if weather_adcode:
            try:
                weather = await self.amap.weather(weather_adcode)
            except Exception as e:
                print(f"[amap warning] weather failed {weather_adcode}: {e}")
                weather = None
            if weather:
                weather_summary = self._format_weather(weather)
                for node in plan.timeline:
                    node.poi.weather_summary = weather_summary
                if self._is_bad_weather(weather):
                    plan.red_flags.append(f"天气提醒：{weather_summary}，户外行程建议预留备选")

        if total_distance_m:
            plan.travel_distance = round(total_distance_m / 1000, 1)
            plan.radar_scores["便利性"] = max(1.0, round(5.0 - plan.travel_distance / 5, 2))

    def _format_weather(self, weather: Dict) -> str:
        parts = [
            weather.get("weather", ""),
            f"{weather.get('temperature')}°C" if weather.get("temperature") else "",
            f"{weather.get('winddirection', '')}风{weather.get('windpower', '')}级".strip("风级"),
        ]
        return "，".join([p for p in parts if p])

    def _is_bad_weather(self, weather: Dict) -> bool:
        text = str(weather.get("weather", ""))
        return any(word in text for word in ("雨", "雪", "霾", "沙尘", "雷"))

    def _is_open_for_slot(self, open_time: str, start_time: str, end_time: str) -> bool:
        if not open_time or not start_time or not end_time:
            return True
        times = re.findall(r"(\d{1,2}:\d{2})", open_time)
        if len(times) < 2:
            return True
        try:
            open_start = self._to_minutes(times[0])
            open_end = self._to_minutes(times[-1])
            slot_start = self._to_minutes(start_time)
            slot_end = self._to_minutes(end_time)
        except ValueError:
            return True
        if open_end < open_start:
            open_end += 24 * 60
            if slot_start < open_start:
                slot_start += 24 * 60
                slot_end += 24 * 60
        return slot_start >= open_start and slot_end <= open_end

    def _to_minutes(self, hhmm: str) -> int:
        dt = datetime.strptime(hhmm, "%H:%M")
        return dt.hour * 60 + dt.minute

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
