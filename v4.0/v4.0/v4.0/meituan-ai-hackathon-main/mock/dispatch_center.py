import uuid
import random
import asyncio
from typing import Dict, Any, Optional, Literal


class MockDispatchCenter:
    """
    Mock 履约中心：模拟各类下单/预订/配送动作。
    支持失败率配置、延迟模拟、取消订单。
    """

    def __init__(
        self,
        success_rate: float = 0.85,
        min_delay: float = 0.2,
        max_delay: float = 1.5,
    ):
        self.success_rate = success_rate
        self.min_delay = min_delay
        self.max_delay = max_delay

    async def dispatch(
        self,
        action_type: Literal[
            "reserve_restaurant", "buy_ticket", "order_delivery",
            "queue_take_number", "book_experience", "call_car", "cancel_order"
        ],
        poi_id: str,
        poi_name: str,
        payload: Optional[Dict[str, Any]] = None,
    ) -> Dict[str, Any]:
        """
        执行单个 Mock Action，返回成功回执或失败信息。
        """
        payload = payload or {}

        # 模拟网络延迟
        await asyncio.sleep(random.uniform(self.min_delay, self.max_delay))

        # 特定 Action 的成功率微调
        action_success_rate = self.success_rate
        if action_type == "cancel_order":
            action_success_rate = 0.95  # 取消一般都能成功
        elif action_type == "order_delivery":
            action_success_rate = 0.75  # 配送容易失败
        elif action_type == "call_car":
            action_success_rate = 0.80  # 跨区打车可能没车

        # 判定成功/失败
        if random.random() > action_success_rate:
            return self._build_failure(action_type, poi_id, poi_name)

        return self._build_receipt(action_type, poi_id, poi_name, payload)

    def _build_receipt(
        self,
        action_type: str,
        poi_id: str,
        poi_name: str,
        payload: Dict[str, Any],
    ) -> Dict[str, Any]:
        """构造成功回执"""
        order_no = f"MOCK-{uuid.uuid4().hex[:12].upper()}"
        eta = None
        qr_code = None

        if action_type == "reserve_restaurant":
            status = "confirmed"
            eta = payload.get("reserve_time") or payload.get("start_time") or ""
            qr_code = f"https://mock.meituan.com/qr/{order_no}"
        elif action_type == "buy_ticket":
            status = "prepaid"
            eta = payload.get("show_time") or payload.get("start_time") or ""
            qr_code = f"https://mock.meituan.com/ticket/{order_no}"
        elif action_type == "order_delivery":
            status = "queued"
            eta = "30分钟后送达"
        elif action_type == "queue_take_number":
            status = "queued"
            eta = "前方3桌，预计等位20分钟"
        elif action_type == "book_experience":
            status = "confirmed"
            eta = payload.get("book_time") or payload.get("start_time") or ""
        elif action_type == "call_car":
            status = "confirmed"
            eta = "司机已接单，预计5分钟到达"
        elif action_type == "cancel_order":
            status = "cancelled"
            eta = "已取消，退款将在1-3个工作日到账"
        else:
            status = "confirmed"

        return {
            "success": True,
            "action_type": action_type,
            "poi_id": poi_id,
            "poi_name": poi_name,
            "order_no": order_no,
            "status": status,
            "qr_code": qr_code,
            "eta": eta,
            "diff_cost": 0.0,
        }

    def _build_failure(
        self,
        action_type: str,
        poi_id: str,
        poi_name: str,
    ) -> Dict[str, Any]:
        """构造失败信息，附带 fallback 选项"""
        error_pool = {
            "reserve_restaurant": (
                "该时段已订满",
                "RESTAURANT_FULL",
                [{"option": "更换时段", "action": "change_time"}, {"option": "更换餐厅", "action": "change_poi"}],
            ),
            "buy_ticket": (
                "场次已售罄",
                "TICKET_SOLD_OUT",
                [{"option": "更换场次", "action": "change_time"}],
            ),
            "order_delivery": (
                "超出配送范围",
                "DELIVERY_OUT_OF_RANGE",
                [{"option": "到店自取", "action": "self_pickup"}, {"option": "更换地址", "action": "change_addr"}],
            ),
            "queue_take_number": (
                "当前暂停发号",
                "QUEUE_PAUSED",
                [{"option": "现场排队", "action": "walk_in"}],
            ),
            "book_experience": (
                "该时段已约满",
                "EXPERIENCE_FULL",
                [{"option": "更换时段", "action": "change_time"}],
            ),
            "call_car": (
                "当前区域车辆紧张",
                "NO_CAR_AVAILABLE",
                [{"option": "等待加价", "action": "surge_pricing"}, {"option": "改乘地铁", "action": "subway"}],
            ),
            "cancel_order": (
                "订单已超过可取消时间",
                "CANCEL_DEADLINE",
                [{"option": "联系客服", "action": "contact_support"}],
            ),
        }

        reason, error_code, fallback = error_pool.get(
            action_type,
            ("未知错误", "UNKNOWN", [{"option": "重试", "action": "retry"}]),
        )

        return {
            "success": False,
            "action_type": action_type,
            "poi_id": poi_id,
            "poi_name": poi_name,
            "reason": reason,
            "error_code": error_code,
            "fallback_options": fallback,
        }
