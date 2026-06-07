import uuid
import os
import re
import asyncio
import time
from datetime import datetime
from typing import List, Optional, Dict, Any, Tuple
from collections import Counter

from models.schemas import UserIntent, POI, Plan, AgentState, Receipt, Failure
from data.loader import load_activity_poi_db, load_poi_db, load_social_db
from config.llm_config import ENABLE_LLM
from config.amap_config import AMAP_DEFAULT_CITY, AMAP_DEFAULT_LOCATION, AMAP_RADIUS, ENABLE_AMAP
from providers.amap_client import AmapClient
from providers.poi_mapper import amap_poi_to_model, dedupe_pois
from tools.t1_intent_parser import IntentParser
from tools.t1_intent_parser_llm import LLMIntentParser
from tools.t2_recommender import NearbyRecommender
from tools.t2_5_social_checker import SocialMediaChecker
from tools.t3_venue_checker import VenueChecker
from tools.t4_executor import PlanExecutor
from tools.t5_publisher import PlanPublisher
from tools.t5_publisher_llm import LLMPlanPublisher
from agent.query_logger import QueryLogger


AMAP_KEYWORD_LIMIT = 4
AMAP_SEARCH_OFFSET = 10
AMAP_SEARCH_CONCURRENCY = 4
AMAP_RUNTIME_CACHE_TTL_SECONDS = 600


def summarize_venue_issues(issues: List[Dict[str, Any]]) -> str:
    if not issues:
        return ""
    blocking = [item for item in issues if item.get("severity") == "high" or item.get("type") == "blocking"]
    warning = [item for item in issues if item not in blocking]
    parts = []
    if warning:
        parts.append("提醒：" + "；".join(item.get("tag") or item.get("message", "") for item in warning))
    if blocking:
        parts.append("需处理：" + "；".join(item.get("tag") or item.get("message", "") for item in blocking))
    return "场所校验：" + "；".join(parts)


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
        self.poi_db = poi_db or load_activity_poi_db()
        self.social_db = social_db or load_social_db()

        # Tool 层（T1 根据 LLM 开关自动选择版本）
        self.t1 = LLMIntentParser() if ENABLE_LLM else IntentParser()
        self.t2 = NearbyRecommender(self.poi_db)
        self.t4 = PlanExecutor()
        self.t5 = LLMPlanPublisher() if ENABLE_LLM else PlanPublisher()
        self.amap = AmapClient()
        self.t2_5 = SocialMediaChecker(self.social_db, opencli_available=False)
        self.t3 = VenueChecker(self.amap)
        self._runtime_poi_cache: Dict[str, Tuple[float, List[POI]]] = {}
        self._amap_keyword_cache: Dict[str, Tuple[float, List[POI]]] = {}
        self._last_amap_enrichment_meta: Dict[str, Any] = {}

        # 状态缓存
        self.state: str = "idle"
        self.current_intent: Optional[UserIntent] = None
        self.current_plans: List[Plan] = []
        self.confirmed_orders: Dict[str, Dict[str, Any]] = {}  # plan_id -> {plan, receipts}
        self.session_id: str = str(uuid.uuid4())[:8]

    async def plan(self, user_input: str, scene_hint: Optional[str] = None, start_time: Optional[str] = None) -> AgentState:
        """
        第一阶段：生成方案
        parsing -> planning -> social_checking -> checking -> awaiting_confirm
        """
        logger = QueryLogger(query=user_input, session_id=self.session_id)
        self.state = "parsing"

        # T1: 意图解析
        intent = self.t1.parse(user_input, {"scene_hint": scene_hint, "start_time": start_time})
        intent.explicit_poi_names = self._extract_explicit_pois(user_input)
        self.current_intent = intent
        logger.log_agent(
            agent_name="T1-IntentParser",
            input_data={"raw_query": user_input, "scene_hint": scene_hint, "start_time": start_time},
            output_data={
                "scene": intent.scene,
                "duration_minutes": intent.duration_minutes,
                "radius_km": intent.radius_km,
                "start_time": intent.start_time,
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

        # T2: 本地静态推荐 + 高德真实地点增强（出 3 套候选）
        runtime_poi_db = await self._build_runtime_poi_db(intent)
        recommender = NearbyRecommender(runtime_poi_db)
        plans = recommender.recommend(intent)
        logger.log_agent(
            agent_name="T2-Recommender",
            input_data={
                "intent": intent,
                "local_poi_count": len(self.poi_db),
                "runtime_poi_count": len(runtime_poi_db),
                "amap_enabled": ENABLE_AMAP,
            },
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
            plan.venue_issues = check_result["issues"]
            if check_result["is_feasible"]:
                if check_result["issues"]:
                    plan.red_flags.append(summarize_venue_issues(check_result["issues"]))
                feasible_plans.append(plan)
            else:
                plan.red_flags.append(summarize_venue_issues(check_result["issues"]))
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

    async def plan_stream(self, user_input: str, scene_hint: Optional[str] = None, start_time: Optional[str] = None):
        """流式生成方案：每完成一个后端阶段就 yield 一条状态事件。"""
        logger = QueryLogger(query=user_input, session_id=self.session_id)

        def event(state: str, label: str, message: str, payload: Optional[Dict[str, Any]] = None, done: bool = False):
            return {
                "state": state,
                "label": label,
                "message": message,
                "payload": payload or {},
                "done": done,
                "timestamp": datetime.now().isoformat(timespec="milliseconds"),
            }

        try:
            self.state = "parsing"
            yield event("parsing", "T1 意图解析", "正在理解人数、场景、品类偏好和约束条件")
            intent = self.t1.parse(user_input, {"scene_hint": scene_hint, "start_time": start_time})
            intent.explicit_poi_names = self._extract_explicit_pois(user_input)
            self.current_intent = intent
            intent_payload = {
                "scene": intent.scene,
                "duration_minutes": intent.duration_minutes,
                "radius_km": intent.radius_km,
                "category_preferences": intent.category_preferences,
                "soft_preferences": intent.soft_preferences,
                "budget_hint": intent.budget_hint,
                "constraints": intent.constraints,
                "weights": intent.weights,
            }
            logger.log_agent(
                agent_name="T1-IntentParser",
                input_data={"raw_query": user_input, "scene_hint": scene_hint},
                output_data=intent_payload,
                notes=f"T1 type: {type(self.t1).__name__}",
            )
            logger.log_state_transition("idle", "parsing", f"scene={intent.scene}, categories={intent.category_preferences}")
            yield event(
                "parsed",
                "T1 意图解析完成",
                f"已识别场景={intent.scene}，偏好={intent.category_preferences or ['未指定']}",
                intent_payload,
            )

            self.state = "planning"
            keywords = self._keywords_for_intent(intent)
            yield event(
                "real_data_enriching",
                "高德真实数据增强",
                "正在补充真实地点、距离、营业和天气信息",
                {
                    "amap_enabled": ENABLE_AMAP,
                    "keywords": keywords[:4],
                    "local_poi_count": len(self.poi_db),
                },
            )
            runtime_poi_db = await self._build_runtime_poi_db(intent)
            enrich_meta = self._last_amap_enrichment_meta
            enrich_message = (
                f"命中缓存，复用 {len(runtime_poi_db)} 个地点"
                if enrich_meta.get("cache_hit")
                else f"已并发查询 {enrich_meta.get('fetched_keyword_count', 0)}/{enrich_meta.get('keyword_count', 0)} 个关键词，合并 {len(runtime_poi_db)} 个地点"
            )
            yield event(
                "real_data_ready",
                "候选池合并完成",
                enrich_message,
                {
                    "local_poi_count": len(self.poi_db),
                    "runtime_poi_count": len(runtime_poi_db),
                    "source_counts": self._count_poi_sources(runtime_poi_db),
                    "amap_enrichment": enrich_meta,
                },
            )

            recommender = NearbyRecommender(runtime_poi_db)

            yield event("recalling", "T2 召回", "正在按场景、预算、停车和品类偏好召回候选地点")
            candidates = recommender._recall(intent)
            relaxed = False
            if len(candidates) < 3:
                relaxed = True
                yield event("recalling_relaxed", "T2 放宽召回", "候选不足，正在放宽部分约束重新召回")
                candidates = recommender._recall(intent, relaxed=True)
            yield event(
                "recalled",
                "T2 召回完成",
                f"召回 {len(candidates)} 个候选地点",
                {
                    "candidate_count": len(candidates),
                    "relaxed": relaxed,
                    "source_counts": self._count_poi_sources(candidates),
                    "category_counts": self._count_poi_categories(candidates),
                },
            )

            yield event("ranking", "T2 精排", "正在计算多目标权重，并提升用户点名品类")
            ranked = recommender._rank(candidates, intent)
            yield event(
                "ranked",
                "T2 精排完成",
                "已得到综合排序，准备组合行程",
                {"top_candidates": self._preview_pois(ranked[:6])},
            )

            yield event("sequencing", "T2 序列生成", "正在组合 免费活动 → 餐饮主力 → 娱乐收尾")
            sequences = recommender._build_sequences(
                ranked, intent.duration_minutes, intent.scene, intent.radius_km, intent.category_preferences, intent.start_time, intent.explicit_poi_names or []
            )
            yield event(
                "sequenced",
                "T2 序列生成完成",
                f"生成 {len(sequences)} 条候选动线",
                {
                    "sequence_count": len(sequences),
                    "sample_sequences": self._preview_sequences(sequences[:3]),
                },
            )

            yield event("diversifying", "T2 多样性重排", "正在去重主题，并保留不同活动组合")
            plans = recommender._diversify(sequences, 3, intent.scene, intent.category_preferences)
            yield event(
                "recommended",
                "T2 推荐完成",
                f"已产出 {len(plans)} 套候选方案",
                {"plans": self._preview_plans(plans)},
            )
            logger.log_agent(
                agent_name="T2-Recommender",
                input_data={
                    "intent": intent,
                    "local_poi_count": len(self.poi_db),
                    "runtime_poi_count": len(runtime_poi_db),
                    "amap_enabled": ENABLE_AMAP,
                },
                output_data={
                    "plan_count": len(plans),
                    "plans": self._preview_plans(plans),
                },
                notes="召回+精排+序列生成+多样性重排",
            )

            if not plans:
                result = AgentState(state="error", message="未能生成有效方案，请放宽条件重试")
                logger.finalize(result)
                yield event("error", "生成失败", result.message, {"result": result.model_dump()}, done=True)
                return

            self.state = "social_checking"
            yield event("social_checking", "T2.5 社交验证", "正在用百度真实热度信号、本地社交评价和 LLM 解释层检查方案风险")
            plans = await self.t2_5.check(plans, demo_mode=False)
            social_meta = getattr(self.t2_5, "last_check_meta", {})
            social_payload = {
                "plans": [
                    {
                        "plan_id": p.plan_id,
                        "social_adjusted": p.social_adjusted,
                        "red_flags": p.red_flags,
                    }
                    for p in plans
                ],
                "social_signal": social_meta,
            }
            logger.log_agent(
                agent_name="T2.5-SocialChecker",
                input_data={"plans": [p.plan_id for p in plans]},
                output_data=social_payload,
                notes="社交评价验证+RedFlag检测+自动替换",
            )
            logger.log_state_transition("planning", "social_checking")
            yield event(
                "social_checked",
                "T2.5 社交验证完成",
                f"百度命中 {social_meta.get('baidu_hit_count', 0)}/{social_meta.get('poi_count', 0)} 个地点，本地评价兜底 {social_meta.get('local_review_poi_count', 0)} 个地点",
                social_payload,
            )

            self.state = "checking"
            yield event("checking", "T3 场所校验", "正在校验营业时间、排队风险、天气和路线信息")
            feasible_plans = []
            t3_results = []
            for index, plan in enumerate(plans, start=1):
                yield event(
                    "venue_checking",
                    "T3 单方案校验",
                    f"正在校验方案 {index}/{len(plans)}：{plan.theme}",
                    {"plan_id": plan.plan_id, "theme": plan.theme},
                )
                check_result = await self.t3.check(plan)
                t3_results.append({"plan_id": plan.plan_id, "result": check_result})
                plan.venue_issues = check_result["issues"]
                if check_result["is_feasible"]:
                    if check_result["issues"]:
                        plan.red_flags.append(summarize_venue_issues(check_result["issues"]))
                    feasible_plans.append(plan)
                else:
                    plan.red_flags.append(summarize_venue_issues(check_result["issues"]))
                    feasible_plans.append(plan)
                yield event(
                    "venue_checked",
                    "T3 单方案校验完成",
                    f"{plan.theme}：{'可执行' if check_result['is_feasible'] else '存在风险'}",
                    {
                        "plan_id": plan.plan_id,
                        "is_feasible": check_result["is_feasible"],
                        "issues": check_result["issues"],
                    },
                )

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
            yield event(
                "awaiting_confirm",
                "方案生成完成",
                result.message,
                {"result": result.model_dump()},
                done=True,
            )
        except Exception as e:
            result = AgentState(state="error", message=f"生成方案失败：{e}")
            logger.finalize(result)
            yield event("error", "后端异常", result.message, {"result": result.model_dump()}, done=True)

    def _count_poi_sources(self, pois: List[POI]) -> Dict[str, int]:
        return dict(Counter((p.activity_source or p.source or "unknown") for p in pois))

    def _count_poi_categories(self, pois: List[POI]) -> Dict[str, int]:
        return dict(Counter((p.category_l2 or p.category_l1 or "其他") for p in pois))

    def _preview_pois(self, pois: List[POI]) -> List[Dict[str, Any]]:
        return [
            {
                "poi_id": p.poi_id,
                "name": p.name,
                "source": p.activity_source or p.source,
                "category_l1": p.category_l1,
                "category_l2": p.category_l2,
                "rating": p.rating,
            }
            for p in pois
        ]

    def _preview_sequences(self, sequences: List[List[Any]]) -> List[List[Dict[str, str]]]:
        return [
            [
                {
                    "poi_name": node.poi.name,
                    "source": node.poi.activity_source or node.poi.source,
                    "category": node.poi.category_l2,
                    "start": node.start_time,
                    "end": node.end_time,
                }
                for node in seq
            ]
            for seq in sequences
        ]

    def _preview_plans(self, plans: List[Plan]) -> List[Dict[str, Any]]:
        return [
            {
                "plan_id": p.plan_id,
                "theme": p.theme,
                "timeline": [
                    {
                        "poi_name": n.poi.name,
                        "source": n.poi.activity_source or n.poi.source,
                        "category": n.poi.category_l2,
                        "start": n.start_time,
                        "end": n.end_time,
                    }
                    for n in p.timeline
                ],
            }
            for p in plans
        ]

    async def _build_runtime_poi_db(self, intent: UserIntent) -> List[POI]:
        """按本次意图从高德补真实 POI，再和本地语义库合并。"""
        self._last_amap_enrichment_meta = {
            "enabled": getattr(self.amap, "enabled", False),
            "cache_hit": False,
            "keyword_count": 0,
            "fetched_keyword_count": 0,
            "amap_poi_count": 0,
        }
        if not self.amap.enabled:
            return self.poi_db

        radius = max(int(intent.radius_km * 1000), AMAP_RADIUS)
        keywords = self._keywords_for_intent(intent)[:AMAP_KEYWORD_LIMIT]
        cache_key = self._runtime_cache_key(intent, keywords, radius)
        cached = self._get_cache(self._runtime_poi_cache, cache_key)
        if cached is not None:
            self._last_amap_enrichment_meta.update({
                "cache_hit": True,
                "keyword_count": len(keywords),
                "runtime_poi_count": len(cached),
            })
            return cached

        amap_pois, fetched_keyword_count = await self._fetch_amap_pois_concurrently(keywords, radius)

        enriched_local = self._merge_amap_details(self.poi_db, amap_pois)
        runtime_pois = dedupe_pois(enriched_local + amap_pois)
        self._set_cache(self._runtime_poi_cache, cache_key, runtime_pois)
        self._last_amap_enrichment_meta.update({
            "keyword_count": len(keywords),
            "fetched_keyword_count": fetched_keyword_count,
            "amap_poi_count": len(amap_pois),
            "runtime_poi_count": len(runtime_pois),
        })
        return runtime_pois

    async def _fetch_amap_pois_concurrently(self, keywords: List[str], radius: int) -> Tuple[List[POI], int]:
        """并发拉取高德关键词候选，关键词级缓存命中时跳过网络。"""
        semaphore = asyncio.Semaphore(AMAP_SEARCH_CONCURRENCY)
        fetched_keyword_count = 0

        async def fetch_keyword(keyword: str) -> List[POI]:
            nonlocal fetched_keyword_count
            keyword_cache_key = self._amap_keyword_cache_key(keyword, radius)
            cached = self._get_cache(self._amap_keyword_cache, keyword_cache_key)
            if cached is not None:
                return cached

            async with semaphore:
                try:
                    raw_pois = await self.amap.search_around(
                        keywords=keyword,
                        location=AMAP_DEFAULT_LOCATION,
                        radius=radius,
                        city=AMAP_DEFAULT_CITY,
                        offset=AMAP_SEARCH_OFFSET,
                    )
                    fetched_keyword_count += 1
                except Exception as e:
                    print(f"[amap warning] search failed keyword={keyword}: {e}")
                    raw_pois = []

            mapped = []
            for raw in raw_pois:
                poi = amap_poi_to_model(raw, keyword=keyword)
                if poi:
                    mapped.append(poi)
            self._set_cache(self._amap_keyword_cache, keyword_cache_key, mapped)
            return mapped

        results = await asyncio.gather(*(fetch_keyword(keyword) for keyword in keywords))
        amap_pois = [poi for group in results for poi in group]
        return amap_pois, fetched_keyword_count

    def _runtime_cache_key(self, intent: UserIntent, keywords: List[str], radius: int) -> str:
        return "|".join([
            AMAP_DEFAULT_CITY,
            AMAP_DEFAULT_LOCATION,
            str(radius),
            intent.scene,
            ",".join(keywords),
        ])

    def _amap_keyword_cache_key(self, keyword: str, radius: int) -> str:
        return "|".join([AMAP_DEFAULT_CITY, AMAP_DEFAULT_LOCATION, str(radius), keyword])

    def _get_cache(self, cache: Dict[str, Tuple[float, Any]], key: str):
        item = cache.get(key)
        if not item:
            return None
        expires_at, value = item
        if expires_at < time.monotonic():
            cache.pop(key, None)
            return None
        return value

    def _set_cache(self, cache: Dict[str, Tuple[float, Any]], key: str, value: Any) -> None:
        cache[key] = (time.monotonic() + AMAP_RUNTIME_CACHE_TTL_SECONDS, value)

    def _merge_amap_details(self, local_pois: List[POI], amap_pois: List[POI]) -> List[POI]:
        """同名地点保留本地语义标签，同时补高德坐标/营业/距离等真实字段。"""
        amap_index = [(self._normalize_name(p.name), p) for p in amap_pois]
        result = []
        for poi in local_pois:
            local_name = self._normalize_name(poi.name)
            matched = None
            for amap_name, amap_poi in amap_index:
                if local_name and (local_name in amap_name or amap_name in local_name):
                    matched = amap_poi
                    break
            if not matched:
                result.append(poi)
                continue
            result.append(poi.copy(update={
                "source": "local+amap",
                "source_id": matched.source_id,
                "location": matched.location,
                "longitude": matched.longitude,
                "latitude": matched.latitude,
                "adcode": matched.adcode,
                "business_hours": matched.business_hours,
                "amap_type": matched.amap_type,
                "distance_m": matched.distance_m,
                "open_time": matched.open_time or poi.open_time,
                "rating": matched.rating or poi.rating,
                "avg_price": matched.avg_price or poi.avg_price,
                "address": matched.address or poi.address,
                "review_tags": list(dict.fromkeys(["高德已校准"] + poi.review_tags + matched.review_tags))[:6],
            }))
        return result

    def _normalize_name(self, name: str) -> str:
        text = re.sub(r"[\s·•\-_/（）()【】\[\]]", "", name or "")
        return text.lower()

    def _extract_explicit_pois(self, user_input: str) -> List[str]:
        """扫描用户输入，提取指名的 POI 名称（支持括号精简匹配）。"""
        if not user_input or not self.poi_db:
            return []
        query = self._normalize_name(user_input)
        matched = []
        seen = set()
        for poi in self.poi_db:
            # 取括号前的核心名称进行匹配，如 "Wagas(中关村店)" -> "Wagas"
            core_name = poi.name.split("(")[0].split("（")[0].strip()
            norm_core = self._normalize_name(core_name)
            norm_full = self._normalize_name(poi.name)
            if not norm_core or not norm_full:
                continue
            # 核心名称或完整名称出现在 query 中即视为命中
            if (norm_core in query or norm_full in query) and norm_core not in seen:
                matched.append(core_name)
                seen.add(norm_core)
        return matched

    def _keywords_for_intent(self, intent: UserIntent) -> List[str]:
        keywords = list(intent.category_preferences or [])
        if intent.scene == "family":
            keywords += ["亲子乐园", "儿童餐厅", "公园"]
        elif intent.scene == "friends":
            keywords += ["火锅", "展览", "咖啡"]
        elif intent.scene == "couple":
            keywords += ["西餐", "日料", "美术馆"]
        elif intent.scene == "elderly":
            keywords += ["粤菜", "公园", "茶馆"]
        else:
            keywords += ["展览", "商场", "餐厅"]

        result = []
        for keyword in keywords:
            if keyword and keyword not in result:
                result.append(keyword)
        return result or ["餐厅", "展览"]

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
