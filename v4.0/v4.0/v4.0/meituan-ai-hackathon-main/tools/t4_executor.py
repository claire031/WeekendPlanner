import uuid
import asyncio
from typing import List, Dict, Any, Optional, Tuple
from collections import defaultdict, deque

from models.schemas import Plan, Action, Receipt, Failure
from mock.dispatch_center import MockDispatchCenter


# POI category -> action type 映射表（外置，后续可抽为 config/action_map.json）
_DEFAULT_ACTION_MAP = {
    "火锅": "reserve_restaurant",
    "烧烤": "reserve_restaurant",
    "日料": "reserve_restaurant",
    "西餐": "reserve_restaurant",
    "粤菜": "reserve_restaurant",
    "轻食": "reserve_restaurant",
    "川菜": "reserve_restaurant",
    "东北菜": "reserve_restaurant",
    "云南菜": "reserve_restaurant",
    "西北菜": "reserve_restaurant",
    "亲子餐厅": "reserve_restaurant",
    "披萨": "reserve_restaurant",
    "自助": "reserve_restaurant",
    "影城": "buy_ticket",
    "电影院": "buy_ticket",
    "展览": "buy_ticket",
    "博物馆": "buy_ticket",
    "剧院": "buy_ticket",
    "游乐园": "buy_ticket",
    "脱口秀": "buy_ticket",
    "手工坊": "book_experience",
    "猫咖": "book_experience",
    "KTV": "book_experience",
    "密室逃脱": "book_experience",
    "剧本杀": "book_experience",
    "甜品": "order_delivery",
    "蛋糕": "order_delivery",
    "咖啡": "order_delivery",
}


class PlanExecutor:
    """
    T4: 计划执行器
    用户确认后，一键完成所有 Mock 下单/预约/配送动作。
    支持依赖编排（并行/串行）和局部修改。
    """

    def __init__(self):
        self.dispatch = MockDispatchCenter()

    async def execute(
        self,
        plan: Plan,
        user_confirm: bool,
        partial_modify: Optional[Dict[str, Any]] = None,
    ) -> Dict[str, Any]:
        """
        主入口。
        """
        # 1. 安全闸门
        if not user_confirm:
            return {
                "status": "rejected",
                "message": "用户未确认，拒绝执行",
                "receipts": [],
                "failures": [],
                "diff_cost": 0.0,
            }

        # 2. 局部修改支持（场景五）
        if partial_modify:
            plan, modify_actions = self._handle_partial_modify(plan, partial_modify)
            actions = modify_actions
        else:
            # 3. 拆解 Action 清单
            actions = self._build_actions(plan)

        if not actions:
            return {
                "status": "nothing_to_do",
                "message": "无可执行动作",
                "receipts": [],
                "failures": [],
                "diff_cost": 0.0,
            }

        # 4. 依赖编排（拓扑排序分组）
        groups = self._group_by_dependencies(actions)

        # 5. 按组执行（组内并行，组间串行）
        all_receipts: List[Receipt] = []
        all_failures: List[Failure] = []
        executed_action_ids = set()
        diff_cost = 0.0

        for group in groups:
            # 跳过已被前置失败阻断的依赖动作
            valid_group = [
                a for a in group
                if all(dep in executed_action_ids for dep in a.dependencies)
            ]

            # 组内并行执行
            tasks = [self._execute_single_action(a) for a in valid_group]
            results = await asyncio.gather(*tasks, return_exceptions=True)

            for action, result in zip(valid_group, results):
                executed_action_ids.add(action.action_id)

                if isinstance(result, Exception):
                    all_failures.append(Failure(
                        action_id=action.action_id,
                        action_type=action.action_type,
                        reason=str(result),
                        error_code="EXCEPTION",
                    ))
                    continue

                if result.get("success"):
                    all_receipts.append(Receipt(
                        action_id=action.action_id,
                        action_type=action.action_type,
                        poi_name=result["poi_name"],
                        order_no=result["order_no"],
                        status=result["status"],
                        qr_code=result.get("qr_code"),
                        eta=result.get("eta"),
                    ))
                    diff_cost += result.get("diff_cost", 0.0)
                else:
                    all_failures.append(Failure(
                        action_id=action.action_id,
                        action_type=action.action_type,
                        poi_name=result.get("poi_name", ""),
                        reason=result["reason"],
                        error_code=result["error_code"],
                        fallback_options=result.get("fallback_options", []),
                    ))

        # 6. 结果分类
        critical_codes = {"RESTAURANT_FULL", "TICKET_SOLD_OUT", "CANCEL_DEADLINE"}
        critical_failures = [f for f in all_failures if f.error_code in critical_codes]

        if not all_failures:
            status = "all_success"
        elif critical_failures:
            status = "failed"
        else:
            status = "partial"

        return {
            "status": status,
            "receipts": all_receipts,
            "failures": all_failures,
            "diff_cost": diff_cost,
            "plan_id": plan.plan_id,
        }

    async def _execute_single_action(self, action: Action) -> Dict[str, Any]:
        """执行单个 Action"""
        return await self.dispatch.dispatch(
            action_type=action.action_type,
            poi_id=action.poi_id,
            poi_name=action.payload.get("poi_name", ""),
            payload=action.payload,
        )

    def _build_actions(self, plan: Plan, modify_context: Optional[Dict] = None) -> List[Action]:
        """将 Plan 拆解为原子 Action 清单"""
        actions = []
        for node in plan.timeline:
            poi = node.poi
            if not poi.need_booking and not poi.is_paid and poi.activity_source == "free_activity":
                continue
            action_type = _DEFAULT_ACTION_MAP.get(poi.category_l2, "book_experience")

            # 动作已存在则跳过（局部修改场景）
            if modify_context and poi.poi_id in modify_context.get("skip_poi_ids", set()):
                continue

            action = Action(
                action_id=str(uuid.uuid4())[:8],
                action_type=action_type,
                poi_id=poi.poi_id,
                payload={
                    "poi_name": poi.name,
                    "start_time": node.start_time,
                    "end_time": node.end_time,
                    "avg_price": poi.avg_price,
                },
            )
            actions.append(action)

        # 跨区场景添加打车
        if plan.travel_distance > 10:
            car_action = Action(
                action_id=str(uuid.uuid4())[:8],
                action_type="call_car",
                poi_id="car_001",
                payload={"distance_km": plan.travel_distance},
                dependencies=[actions[0].action_id] if actions else [],
            )
            actions.append(car_action)

        return actions

    def _group_by_dependencies(self, actions: List[Action]) -> List[List[Action]]:
        """
        拓扑排序：按依赖层级分组。
        无依赖的先执行，有依赖的等前置完成后再执行。
        """
        # 构建依赖图
        action_map = {a.action_id: a for a in actions}
        in_degree = {a.action_id: 0 for a in actions}
        graph = defaultdict(list)

        for a in actions:
            for dep in a.dependencies:
                if dep in action_map:
                    graph[dep].append(a.action_id)
                    in_degree[a.action_id] += 1

        # Kahn 算法分层
        queue = deque([aid for aid, deg in in_degree.items() if deg == 0])
        groups = []

        while queue:
            current_level = list(queue)
            groups.append([action_map[aid] for aid in current_level])
            queue.clear()

            for aid in current_level:
                for neighbor in graph[aid]:
                    in_degree[neighbor] -= 1
                    if in_degree[neighbor] == 0:
                        queue.append(neighbor)

        # 检查是否有环（正常情况下不会发生）
        if sum(in_degree.values()) > 0:
            # 有环时，剩余动作作为最后一组
            remaining = [action_map[aid] for aid, deg in in_degree.items() if deg > 0]
            if remaining:
                groups.append(remaining)

        return groups

    def _handle_partial_modify(
        self,
        original_plan: Plan,
        modify_request: Dict[str, Any],
    ) -> Tuple[Plan, List[Action]]:
        """
        处理场景五（临时改计划）：
        1. 解析修改意图
        2. 保留未受影响的已确认订单
        3. 生成差异 Action（取消旧 + 预订新）
        4. 计算差价
        """
        # 简化实现：modify_request 包含 {"replace_poi_id": "old_id", "new_poi": POI}
        replace_poi_id = modify_request.get("replace_poi_id")
        new_poi = modify_request.get("new_poi")

        if not replace_poi_id or not new_poi:
            return original_plan, []

        actions: List[Action] = []
        original_node = next((node for node in original_plan.timeline if node.poi.poi_id == replace_poi_id), None)
        if original_node and (original_node.poi.need_booking or original_node.poi.is_paid):
            actions.append(Action(
                action_id=str(uuid.uuid4())[:8],
                action_type="cancel_order",
                poi_id=replace_poi_id,
                payload={"poi_name": original_node.poi.name, "original_order_no": modify_request.get("original_order_no", "")},
            ))

        if new_poi.need_booking or new_poi.is_paid or new_poi.activity_source != "free_activity":
            action_start_time = modify_request.get("new_start_time") or (original_node.start_time if original_node else "")
            action_end_time = modify_request.get("new_end_time") or (original_node.end_time if original_node else "")
            actions.append(Action(
                action_id=str(uuid.uuid4())[:8],
                action_type=_DEFAULT_ACTION_MAP.get(new_poi.category_l2, "book_experience"),
                poi_id=new_poi.poi_id,
                payload={
                    "poi_name": new_poi.name,
                    "avg_price": new_poi.avg_price,
                    "start_time": action_start_time,
                    "end_time": action_end_time,
                },
            ))

        # 更新 Plan 的 timeline
        new_timeline = []
        for node in original_plan.timeline:
            if node.poi.poi_id == replace_poi_id:
                from models.schemas import PlanPOI
                new_timeline.append(PlanPOI(
                    poi=new_poi,
                    start_time=modify_request.get("new_start_time", node.start_time),
                    end_time=modify_request.get("new_end_time", node.end_time),
                ))
            else:
                new_timeline.append(node)
        original_plan.timeline = new_timeline

        return original_plan, actions
