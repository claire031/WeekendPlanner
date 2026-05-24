import uuid
import os
from datetime import datetime
from typing import List, Optional, Dict, Any

from models.schemas import UserIntent, Plan, AgentState, Receipt, Failure
from data.loader import load_poi_db, load_social_db
from config.llm_config import ENABLE_LLM
from tools.t1_intent_parser import IntentParser
from tools.t1_intent_parser_llm import LLMIntentParser
from tools.t2_recommender import NearbyRecommender
from tools.t2_5_social_checker import SocialMediaChecker
from tools.t3_venue_checker import VenueChecker
from tools.t4_executor import PlanExecutor
from tools.t5_publisher import PlanPublisher
from tools.t5_publisher_llm import LLMPlanPublisher
from agent.query_logger import QueryLogger


# 初始化日志文件头部（如果不存在）
_LOG_DIR = os.path.dirname(os.path.abspath(__file__))
_MD_PATH = os.path.join(_LOG_DIR, "query_log.md")
if not os.path.exists(_MD_PATH):
    with open(_MD_PATH, "w", encoding="utf-8") as f:
        f.write("# Agent Query 调用日志\n\n")
        f.write("> 自动记录每次 query 的 Agent 调用链路、输入输出和数据传递。\n\n")
        f.write("---\n\n")


class PlanningAgent:
    """
    Agent 编排核心（状态机调度）
    将 T1-T5 串成流水线，支持完整流程 + 局部修改流程（场景五）。
    """

    def __init__(self, poi_db=None, social_db=None):
        # 数据层
        self.poi_db = poi_db or load_poi_db()
        self.social_db = social_db or load_social_db()

        # Tool 层（T1 根据 LLM 开关自动选择版本）
        self.t1 = LLMIntentParser() if ENABLE_LLM else IntentParser()
        self.t2 = NearbyRecommender(self.poi_db)
        self.t2_5 = SocialMediaChecker(self.social_db, opencli_available=False)
        self.t3 = VenueChecker()
        self.t4 = PlanExecutor()
        self.t5 = LLMPlanPublisher() if ENABLE_LLM else PlanPublisher()

        # 状态缓存
        self.state: str = "idle"
        self.current_intent: Optional[UserIntent] = None
        self.current_plans: List[Plan] = []
        self.confirmed_orders: Dict[str, Dict[str, Any]] = {}  # plan_id -> {plan, receipts}
        self.session_id: str = str(uuid.uuid4())[:8]

    async def plan(self, user_input: str, scene_hint: Optional[str] = None) -> AgentState:
        """
        第一阶段：生成方案
        parsing -> planning -> social_checking -> checking -> awaiting_confirm
        """
        logger = QueryLogger(query=user_input, session_id=self.session_id)
        self.state = "parsing"

        # T1: 意图解析
        intent = self.t1.parse(user_input)
        self.current_intent = intent
        logger.log_agent(
            agent_name="T1-IntentParser",
            input_data={"raw_query": user_input, "scene_hint": scene_hint},
            output_data={
                "scene": intent.scene,
                "duration_minutes": intent.duration_minutes,
                "radius_km": intent.radius_km,
                "category_preferences": intent.category_preferences,
                "soft_preferences": intent.soft_preferences,
                "budget_hint": intent.budget_hint,
                "constraints": intent.constraints,
                "weights": intent.weights,
            },
            notes=f"T1 type: {type(self.t1).__name__}",
        )
        logger.log_state_transition("idle", "parsing", f"scene={intent.scene}, categories={intent.category_preferences}")

        self.state = "planning"

        # T2: 本地静态推荐（出 3 套候选）
        plans = self.t2.recommend(intent)
        logger.log_agent(
            agent_name="T2-Recommender",
            input_data={"intent": intent},
            output_data={
                "plan_count": len(plans),
                "plans": [
                    {
                        "plan_id": p.plan_id,
                        "theme": p.theme,
                        "timeline": [
                            {"poi_name": n.poi.name, "category": n.poi.category_l2, "start": n.start_time, "end": n.end_time}
                            for n in p.timeline
                        ],
                    }
                    for p in plans
                ],
            },
            notes="召回+精排+序列生成+多样性重排",
        )

        if not plans:
            result = AgentState(
                state="error",
                message="未能生成有效方案，请放宽条件重试",
            )
            logger.finalize(result)
            return result

        self.state = "social_checking"

        # T2.5: 社交动态验证（Mock 修正分数，标记 Red Flag）
        plans = await self.t2_5.check(plans, demo_mode=False)
        logger.log_agent(
            agent_name="T2.5-SocialChecker",
            input_data={"plans": [p.plan_id for p in plans]},
            output_data={
                "plans": [
                    {
                        "plan_id": p.plan_id,
                        "social_adjusted": p.social_adjusted,
                        "red_flags": p.red_flags,
                    }
                    for p in plans
                ],
            },
            notes="社交评价验证+RedFlag检测+自动替换",
        )
        logger.log_state_transition("planning", "social_checking")

        self.state = "checking"

        # T3: 场所校验（Mock 排队/余位）
        feasible_plans = []
        t3_results = []
        for plan in plans:
            check_result = await self.t3.check(plan)
            t3_results.append({"plan_id": plan.plan_id, "result": check_result})
            if check_result["is_feasible"]:
                feasible_plans.append(plan)
            else:
                plan.red_flags.append("场所校验未通过：" + "；".join(
                    [i["message"] for i in check_result["issues"]]
                ))
                feasible_plans.append(plan)

        logger.log_agent(
            agent_name="T3-VenueChecker",
            input_data={"plans": [p.plan_id for p in plans]},
            output_data={"check_results": t3_results},
            notes="Mock 场所校验",
        )
        logger.log_state_transition("social_checking", "checking")

        self.current_plans = feasible_plans
        self.state = "awaiting_confirm"

        result = AgentState(
            state=self.state,
            message="已为您生成 3 套方案，请查看并选择",
            plans=feasible_plans,
        )
        logger.log_state_transition("checking", "awaiting_confirm")
        logger.finalize(result)
        return result

    async def confirm_and_execute(self, plan_id: str) -> AgentState:
        """
        第二阶段：执行方案
        awaiting_confirm -> executing -> (fallback) -> done
        """
        logger = QueryLogger(query=f"[EXECUTE] plan_id={plan_id}", session_id=self.session_id)

        if self.state != "awaiting_confirm":
            result = AgentState(
                state="error",
                message="当前状态不可执行，请先规划方案",
            )
            logger.finalize(result)
            return result

        # 查找选中的方案
        selected_plan = next((p for p in self.current_plans if p.plan_id == plan_id), None)
        if not selected_plan:
            result = AgentState(
                state="error",
                message="未找到选中的方案",
            )
            logger.finalize(result)
            return result

        self.state = "executing"

        # T4: 执行
        exec_result = await self.t4.execute(selected_plan, user_confirm=True)
        logger.log_agent(
            agent_name="T4-Executor",
            input_data={"plan_id": plan_id, "timeline": [n.poi.name for n in selected_plan.timeline]},
            output_data={
                "status": exec_result.get("status"),
                "receipt_count": len(exec_result.get("receipts", [])),
                "failure_count": len(exec_result.get("failures", [])),
                "receipts": [
                    {"poi_name": r.poi_name, "action_type": r.action_type, "status": r.status, "order_no": r.order_no}
                    for r in exec_result.get("receipts", [])
                ],
                "failures": [
                    {"poi_name": f.poi_name, "reason": f.reason, "error_code": f.error_code}
                    for f in exec_result.get("failures", [])
                ],
            },
            notes="Action拆解+拓扑排序+并行/串行执行",
        )

        receipts: List[Receipt] = exec_result.get("receipts", [])
        failures: List[Failure] = exec_result.get("failures", [])

        # 缓存已确认订单（场景五用）
        self.confirmed_orders[plan_id] = {
            "plan": selected_plan,
            "receipts": receipts,
            "failures": failures,
        }

        # 处理失败
        if exec_result["status"] == "failed":
            self.state = "fallback"
            result = AgentState(
                state=self.state,
                message="部分关键订单失败，请查看降级选项",
                selected_plan=selected_plan,
                receipts=receipts,
                failures=failures,
            )
            logger.log_state_transition("executing", "fallback")
            logger.finalize(result)
            return result

        # T5: 发布
        im_payload = self.t5.publish(
            selected_plan,
            receipts,
            recipient=self._infer_recipient(self.current_intent),
        )
        logger.log_agent(
            agent_name="T5-Publisher",
            input_data={"plan_id": plan_id, "receipt_count": len(receipts)},
            output_data={
                "title": im_payload.get("title"),
                "summary": im_payload.get("summary"),
                "total_cost": im_payload.get("total_cost"),
                "sections_count": len(im_payload.get("sections", [])),
            },
            notes=f"T5 type: {type(self.t5).__name__}",
        )

        self.state = "done"

        result = AgentState(
            state=self.state,
            message="搞定了，方案已安排完毕！",
            selected_plan=selected_plan,
            receipts=receipts,
            failures=failures,
            im_payload=im_payload,
        )
        logger.log_state_transition("executing", "done")
        logger.finalize(result)
        return result

    async def modify_plan(self, modify_request: Dict[str, Any]) -> AgentState:
        """
        场景五：临时改计划
        """
        plan_id = modify_request.get("plan_id", "")
        logger = QueryLogger(query=f"[MODIFY] plan_id={plan_id}", session_id=self.session_id)

        if not plan_id or plan_id not in self.confirmed_orders:
            result = AgentState(
                state="error",
                message="未找到已确认的方案，无法修改",
            )
            logger.finalize(result)
            return result

        original_plan = self.confirmed_orders[plan_id]["plan"]
        original_receipts = self.confirmed_orders[plan_id]["receipts"]

        # 构造局部修改请求给 T4
        partial_modify = {
            "replace_poi_id": modify_request.get("replace_poi_id"),
            "new_poi": modify_request.get("new_poi"),
            "new_start_time": modify_request.get("new_start_time"),
            "new_end_time": modify_request.get("new_end_time"),
            "original_order_no": modify_request.get("original_order_no"),
        }

        # T4 执行差异
        exec_result = await self.t4.execute(
            original_plan,
            user_confirm=True,
            partial_modify=partial_modify,
        )
        logger.log_agent(
            agent_name="T4-Executor(Modify)",
            input_data={"plan_id": plan_id, "partial_modify": partial_modify},
            output_data={
                "status": exec_result.get("status"),
                "receipt_count": len(exec_result.get("receipts", [])),
                "failure_count": len(exec_result.get("failures", [])),
            },
            notes="局部修改：差异 Action 执行",
        )

        # 合并新旧 receipts
        new_receipts = exec_result.get("receipts", [])
        all_receipts = original_receipts + new_receipts

        # 计算差价
        diff_cost = exec_result.get("diff_cost", 0.0)

        # 更新缓存
        self.confirmed_orders[plan_id]["receipts"] = all_receipts
        self.confirmed_orders[plan_id]["plan"] = original_plan

        # 修改历史
        modify_history = [{
            "old_poi_name": modify_request.get("old_poi_name", ""),
            "new_poi_name": modify_request.get("new_poi_name", ""),
            "reason": modify_request.get("reason", ""),
            "diff_cost": diff_cost,
        }]

        # T5 生成带变更的分享卡片
        im_payload = self.t5.publish(
            original_plan,
            all_receipts,
            recipient=self._infer_recipient(self.current_intent),
            modify_history=modify_history,
        )
        logger.log_agent(
            agent_name="T5-Publisher(Modify)",
            input_data={"plan_id": plan_id, "modify_history": modify_history},
            output_data={
                "title": im_payload.get("title"),
                "summary": im_payload.get("summary")[:100],
                "diff_alert": im_payload.get("diff_alert"),
            },
            notes="带变更高亮的分享卡片",
        )

        result = AgentState(
            state="done",
            message="已按您的要求调整方案！",
            selected_plan=original_plan,
            receipts=all_receipts,
            failures=exec_result.get("failures", []),
            im_payload=im_payload,
            modify_history=modify_history,
        )
        logger.finalize(result)
        return result

    def _infer_recipient(self, intent: Optional[UserIntent]) -> str:
        """根据意图推断分享对象"""
        if not intent:
            return ""
        if intent.scene == "family":
            return "老婆"
        elif intent.scene == "friends":
            return "朋友"
        elif intent.scene == "couple":
            return "女朋友"
        elif intent.scene == "elderly":
            return "爸妈"
        return ""
