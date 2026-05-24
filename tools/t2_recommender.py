import uuid
import random
from typing import List, Dict, Tuple
from datetime import datetime, timedelta

from models.schemas import UserIntent, POI, PlanPOI, Plan
from tools.llm_wrapper import call_llm_with_fallback


class NearbyRecommender:
    """
    T2: 本地推荐引擎
    级联四步走：召回 -> 精排 -> 序列生成 -> 多样性重排
    """

    def __init__(self, poi_db: List[POI]):
        self.poi_db = poi_db

    def recommend(self, intent: UserIntent, top_k: int = 3) -> List[Plan]:
        """主入口：从意图到 3 套方案"""
        # 1. 召回
        candidates = self._recall(intent)
        if len(candidates) < 3:
            # 召回太少时放宽约束重试
            candidates = self._recall(intent, relaxed=True)

        # 2. 精排（传入 intent 以便按品类偏好加权）
        ranked = self._rank(candidates, intent)

        # 3. 序列生成
        sequences = self._build_sequences(
            ranked, intent.duration_minutes, intent.scene, intent.radius_km, intent.category_preferences
        )

        # 4. 多样性重排
        plans = self._diversify(sequences, top_k, intent.scene, intent.category_preferences)

        return plans

    def _recall(self, intent: UserIntent, relaxed: bool = False) -> List[POI]:
        """
        快速候选召回：标签过滤 + 距离过滤 + 时长过滤 + 品类偏好加权
        """
        scene = intent.scene
        radius = intent.radius_km
        duration = intent.duration_minutes
        constraints = intent.constraints
        category_prefs = intent.category_preferences

        candidates = []
        for poi in self.poi_db:
            # 场景标签过滤
            if not relaxed:
                if scene == "family" and not poi.kid_friendly_tag:
                    # family 场景没有 kid_friendly_tag 时，看是否有儿童餐
                    if not poi.has_kids_meal:
                        continue
                if scene == "friends" and not poi.social_tag:
                    continue
                if scene == "couple" and not poi.dating_tag:
                    continue
                if scene == "elderly":
                    # elderly 标签缺失，用氛围/分类近似
                    if poi.vibe_tag == "热闹型" and poi.category_l2 in {"火锅", "烧烤", "川菜"}:
                        continue

            # 距离过滤（无坐标时用行政区近似）
            # explore 场景放宽距离
            if not relaxed and scene != "explore":
                if radius <= 5.0 and poi.district != "朝阳区":
                    # 假设用户默认在朝阳区，非朝阳区视为较远（临时策略）
                    # 后续有真实坐标后替换为 haversine 距离
                    pass  # 暂时不过滤，避免数据太少

            # 结构化约束过滤
            if constraints.get("need_parking") and not poi.parking_easy:
                if not relaxed:
                    continue
            if constraints.get("need_private_room") and not poi.has_private_room:
                if not relaxed:
                    continue
            if constraints.get("light_taste") and poi.category_l2 in {"火锅", "烧烤", "川菜", "东北菜"}:
                if not relaxed:
                    continue
            if constraints.get("low_calorie") and poi.category_l2 in {"火锅", "烧烤", "披萨", "自助"}:
                if not relaxed:
                    continue

            # 预算过滤
            if intent.budget_hint == "low" and poi.avg_price > 120:
                if not relaxed:
                    continue
            if intent.budget_hint == "high" and poi.avg_price < 80:
                if not relaxed:
                    continue

            # 品类偏好：临时提升匹配 POI 的决策权重，确保进入候选池
            if category_prefs and self._match_category(poi, category_prefs):
                # 浅拷贝 POI 并提升 decision_weight（不影响原始数据）
                poi = poi.copy(update={"decision_weight": min(poi.decision_weight + 0.3, 1.0)})

            candidates.append(poi)

        return candidates

    def _match_category(self, poi: POI, category_prefs: List[str]) -> bool:
        """检查 POI 是否匹配用户品类偏好"""
        if not category_prefs:
            return False
        # 直接匹配 category_l2
        if poi.category_l2 in category_prefs:
            return True
        # 模糊匹配（如"日料"匹配"寿司"）
        for pref in category_prefs:
            if pref in poi.category_l2 or poi.category_l2 in pref:
                return True
            if any(pref in tag or tag in pref for tag in poi.review_tags):
                return True
        return False

    def _rank(self, candidates: List[POI], intent: UserIntent) -> List[POI]:
        """
        多目标加权精排：sum(weight_i * score_i)
        如果用户有品类偏好，匹配品类的 POI 额外 +0.3 分
        """
        weights = intent.weights
        category_prefs = intent.category_preferences
        scored = []
        for poi in candidates:
            score = 0.0
            # 语义增强分数
            score += weights.get("kid_friendly_score", 0) * poi.kid_friendly_score
            score += weights.get("healthy_fit_score", 0) * poi.healthy_fit_score
            score += weights.get("social_photo_score", 0) * poi.social_photo_score
            score += weights.get("group_seat_score", 0) * poi.group_seat_score
            score += weights.get("romantic_score", 0) * poi.romantic_score
            score += weights.get("elderly_score", 0) * poi.elderly_score
            # 基础分
            score += weights.get("rating", 0) * (poi.rating / 5.0)
            score += weights.get("decision_weight", 0) * poi.decision_weight

            # 品类偏好额外加分
            if category_prefs and self._match_category(poi, category_prefs):
                score += 0.3

            scored.append((poi, score))

        scored.sort(key=lambda x: x[1], reverse=True)
        return [p for p, _ in scored]

    def _build_sequences(
        self,
        ranked: List[POI],
        duration: int,
        scene: str,
        radius: float,
        category_preferences: List[str] = None,
    ) -> List[List[PlanPOI]]:
        """
        三段式序列生成：开场 -> 主力 -> 收尾
        当前数据无"开场放电"POI，兼容两段式（主力+收尾或过渡+主力+收尾）
        如果用户明确指定餐饮品类，优先两段式（餐饮+收尾），跳过开场
        """
        if not ranked:
            return []

        category_preferences = category_preferences or []
        # 判断用户是否明确指定了餐饮品类
        dining_categories = {"日料", "火锅", "烧烤", "川菜", "粤菜", "西餐", "披萨", "轻食", "甜品", "咖啡"}
        has_dining_pref = bool(set(category_preferences) & dining_categories)

        # 按 function_tag 分组
        opening_pool = [p for p in ranked if p.function_tag == "开场放电"]
        main_pool = [p for p in ranked if p.function_tag == "主力消费"]
        transition_pool = [p for p in ranked if p.function_tag == "过渡衔接"]
        ending_pool = [p for p in ranked if p.function_tag == "收尾点缀"]

        # 当前数据无开场，用过渡衔接降级充当，或直接从主力/过渡中选
        if not opening_pool and transition_pool:
            opening_pool = transition_pool[:]

        # 场景调整时长配比（分钟）
        if scene == "family":
            open_budget = int(duration * 0.35)
            main_budget = int(duration * 0.40)
            end_budget = int(duration * 0.25)
        elif scene == "elderly":
            open_budget = int(duration * 0.20)
            main_budget = int(duration * 0.60)
            end_budget = int(duration * 0.20)
        elif scene == "couple":
            open_budget = int(duration * 0.30)
            main_budget = int(duration * 0.40)
            end_budget = int(duration * 0.30)
        else:
            # friends / explore 默认均分
            open_budget = int(duration * 0.30)
            main_budget = int(duration * 0.40)
            end_budget = int(duration * 0.30)

        sequences = []

        # 如果用户明确想吃某类餐饮，优先两段式（餐饮+收尾），跳过开场
        if has_dining_pref:
            # 从 main_pool 中优先选匹配品类的
            dining_main = [p for p in main_pool if self._match_category(p, category_preferences)]
            other_main = [p for p in main_pool if p not in dining_main]
            prioritized_main = dining_main + other_main

            for main_candidate in prioritized_main[:5]:
                for end_candidate in ending_pool[:5]:
                    if end_candidate.poi_id == main_candidate.poi_id:
                        continue
                    current_time = datetime.strptime("14:00", "%H:%M")
                    timeline = []
                    # 餐饮主力（时长并入开场预算）
                    main_dur = min(main_candidate.suggested_duration, main_budget + open_budget)
                    timeline.append(self._make_plan_poi(main_candidate, current_time, main_dur))
                    current_time += timedelta(minutes=main_dur + self._transit_time(main_candidate, end_candidate))
                    # 收尾
                    end_dur = min(end_candidate.suggested_duration, end_budget)
                    timeline.append(self._make_plan_poi(end_candidate, current_time, end_dur))

                    # 检查总时长
                    actual_total = sum(
                        (datetime.strptime(p.end_time, "%H:%M") - datetime.strptime(p.start_time, "%H:%M")).seconds // 60
                        for p in timeline
                    )
                    if actual_total > duration + 30:
                        continue

                    sequences.append(timeline)
                    if len(sequences) >= 10:
                        break
                if len(sequences) >= 10:
                    break

        # 否则尝试三段式
        if not sequences:
            for open_candidate in (opening_pool[:3] if opening_pool else [None]):
                for main_candidate in main_pool[:5]:
                    # 开场和主力不能重复
                    if open_candidate and open_candidate.poi_id == main_candidate.poi_id:
                        continue

                    for end_candidate in ending_pool[:5]:
                        if end_candidate.poi_id == main_candidate.poi_id:
                            continue
                        if open_candidate and end_candidate.poi_id == open_candidate.poi_id:
                            continue

                        timeline = []
                        current_time = datetime.strptime("14:00", "%H:%M")

                        # 开场（可选）
                        if open_candidate:
                            open_dur = min(open_candidate.suggested_duration, open_budget)
                            timeline.append(self._make_plan_poi(open_candidate, current_time, open_dur))
                            current_time += timedelta(minutes=open_dur + self._transit_time(open_candidate, main_candidate))
                        else:
                            # 无开场时，开场预算并入主力
                            open_budget_shift = open_budget

                        # 主力
                        main_dur = min(main_candidate.suggested_duration, main_budget + (open_budget_shift if not open_candidate else 0))
                        timeline.append(self._make_plan_poi(main_candidate, current_time, main_dur))
                        current_time += timedelta(minutes=main_dur + self._transit_time(main_candidate, end_candidate))

                        # 收尾
                        end_dur = min(end_candidate.suggested_duration, end_budget)
                        timeline.append(self._make_plan_poi(end_candidate, current_time, end_dur))

                        # 确保不超出总时长太多（允许 +/- 30 分钟浮动）
                        # 用实际分配时长（不含交通时间）检查
                        actual_total = sum(
                            (datetime.strptime(p.end_time, "%H:%M") - datetime.strptime(p.start_time, "%H:%M")).seconds // 60
                            for p in timeline
                        )
                        if actual_total > duration + 30:
                            continue

                        # 检查 function_tag 不重复
                        funcs = [p.poi.function_tag for p in timeline]
                        if len(set(funcs)) != len(funcs):
                            continue

                        # 检查氛围变化（不要连续相同氛围）
                        vibes = [p.poi.vibe_tag for p in timeline if p.poi.vibe_tag]
                        if len(vibes) >= 2 and all(v == vibes[0] for v in vibes):
                            continue

                        sequences.append(timeline)

                        if len(sequences) >= 20:
                            break
                    if len(sequences) >= 20:
                        break
                if len(sequences) >= 20:
                    break

        # 如果三段式生成失败，退化为两段式（主力+收尾）
        if not sequences:
            for main_candidate in main_pool[:5]:
                for end_candidate in ending_pool[:5]:
                    if end_candidate.poi_id == main_candidate.poi_id:
                        continue
                    current_time = datetime.strptime("14:00", "%H:%M")
                    timeline = []
                    timeline.append(self._make_plan_poi(main_candidate, current_time, main_candidate.suggested_duration))
                    current_time += timedelta(minutes=main_candidate.suggested_duration + self._transit_time(main_candidate, end_candidate))
                    timeline.append(self._make_plan_poi(end_candidate, current_time, end_candidate.suggested_duration))
                    sequences.append(timeline)
                    if len(sequences) >= 10:
                        break
                if len(sequences) >= 10:
                    break

        return sequences

    def _make_plan_poi(self, poi: POI, start_dt: datetime, duration: int) -> PlanPOI:
        """构造 PlanPOI"""
        end_dt = start_dt + timedelta(minutes=duration)
        return PlanPOI(
            poi=poi,
            start_time=start_dt.strftime("%H:%M"),
            end_time=end_dt.strftime("%H:%M"),
        )

    def _transit_time(self, from_poi: POI, to_poi: POI) -> int:
        """交通时间（分钟），同行政区 15min，跨区 30min，后续替换为真实距离"""
        if from_poi.district == to_poi.district:
            return 15
        return 30

    def _diversify(self, sequences: List[List[PlanPOI]], top_k: int, scene: str = "family", category_preferences: List[str] = None) -> List[Plan]:
        """
        多样性控制：top_k 套方案覆盖不同主题和氛围。
        如果 LLM 可用，用 LLM 批量生成更生动的主题名称。
        如果用户有明确的品类偏好，优先保证包含该品类的方案进入前 top_k。
        """
        if not sequences:
            return []

        category_preferences = category_preferences or []

        # 先按总评分粗略排序；若匹配用户品类偏好则额外加分，确保不被多样性过滤筛掉
        def _seq_score(seq: List[PlanPOI]) -> float:
            base = sum(p.poi.rating for p in seq) / len(seq)
            if category_preferences and any(self._match_category(p.poi, category_preferences) for p in seq):
                base += 0.5
            return base

        sequences.sort(key=_seq_score, reverse=True)

        selected = []
        used_themes = set()

        for seq in sequences:
            # 提取主题特征（按 category_l2 组合）
            theme_key = "+".join(sorted([p.poi.category_l2 for p in seq]))
            vibe_key = "+".join(sorted(set([p.poi.vibe_tag for p in seq if p.poi.vibe_tag])))

            # 去重：避免 category_l2 组合完全相同的方案
            if theme_key in used_themes:
                continue

            # 构造 Plan
            total_cost = sum(p.poi.avg_price for p in seq)
            travel_distance = self._estimate_travel_distance(seq)

            # 雷达评分（用于前端展示）
            radar = {
                "性价比": round(5.0 - total_cost / 100, 2),
                "氛围": round(sum(p.poi.rating for p in seq) / len(seq), 2),
                "便利性": round(len([p for p in seq if p.poi.parking_easy]) / len(seq) * 5, 2),
                "多样性": len(set(p.poi.category_l2 for p in seq)),
            }

            plan = Plan(
                plan_id=str(uuid.uuid4())[:8],
                theme=self._generate_theme_name(seq),
                timeline=seq,
                total_cost=total_cost,
                travel_distance=travel_distance,
                radar_scores=radar,
            )

            selected.append(plan)
            used_themes.add(theme_key)

            if len(selected) >= top_k:
                break

        # 如果多样性过滤后不足 top_k，放宽去重条件再补
        if len(selected) < top_k:
            for seq in sequences:
                theme_key = "+".join(sorted([p.poi.category_l2 for p in seq]))
                if theme_key not in used_themes:
                    continue  # 上面已经筛过
                # 允许 vibe 不同的重复主题
                vibe_key = "+".join(sorted(set([p.poi.vibe_tag for p in seq if p.poi.vibe_tag])))
                if any(vibe_key == "+".join(sorted(set([p.poi.vibe_tag for p in s.timeline if p.poi.vibe_tag]))) for s in selected):
                    continue

                total_cost = sum(p.poi.avg_price for p in seq)
                travel_distance = self._estimate_travel_distance(seq)
                radar = {
                    "性价比": round(5.0 - total_cost / 100, 2),
                    "氛围": round(sum(p.poi.rating for p in seq) / len(seq), 2),
                    "便利性": round(len([p for p in seq if p.poi.parking_easy]) / len(seq) * 5, 2),
                    "多样性": len(set(p.poi.category_l2 for p in seq)),
                }
                plan = Plan(
                    plan_id=str(uuid.uuid4())[:8],
                    theme=self._generate_theme_name(seq),
                    timeline=seq,
                    total_cost=total_cost,
                    travel_distance=travel_distance,
                    radar_scores=radar,
                )
                selected.append(plan)
                if len(selected) >= top_k:
                    break

        # 还是不够就硬补
        while len(selected) < top_k and sequences:
            for seq in sequences:
                if seq not in [s.timeline for s in selected]:
                    total_cost = sum(p.poi.avg_price for p in seq)
                    travel_distance = self._estimate_travel_distance(seq)
                    radar = {
                        "性价比": round(5.0 - total_cost / 100, 2),
                        "氛围": round(sum(p.poi.rating for p in seq) / len(seq), 2),
                        "便利性": round(len([p for p in seq if p.poi.parking_easy]) / len(seq) * 5, 2),
                        "多样性": len(set(p.poi.category_l2 for p in seq)),
                    }
                    plan = Plan(
                        plan_id=str(uuid.uuid4())[:8],
                        theme=self._generate_theme_name(seq),
                        timeline=seq,
                        total_cost=total_cost,
                        travel_distance=travel_distance,
                        radar_scores=radar,
                    )
                    selected.append(plan)
                    break
            else:
                break

        # LLM 批量生成更生动的主题名称（失败时保持规则版主题）
        llm_themes = self._generate_themes_with_llm(selected, scene)
        if llm_themes:
            for plan in selected:
                if plan.plan_id in llm_themes:
                    plan.theme = llm_themes[plan.plan_id]

        return selected

    def _estimate_travel_distance(self, seq: List[PlanPOI]) -> float:
        """估算总移动距离（km），同区按 2km，跨区按 8km"""
        total = 0.0
        for i in range(len(seq) - 1):
            if seq[i].poi.district == seq[i + 1].poi.district:
                total += 2.0
            else:
                total += 8.0
        return round(total, 1)

    def _generate_theme_name(self, seq: List[PlanPOI]) -> str:
        """根据 POI 组合生成主题名（规则版，LLM 失败时降级使用）"""
        tags = []
        for p in seq:
            if p.poi.category_l2 in {"火锅", "烧烤", "川菜"}:
                tags.append("热辣")
            elif p.poi.category_l2 in {"日料", "西餐", "粤菜", "轻食"}:
                tags.append("精致")
            elif p.poi.category_l2 in {"展览", "影城"}:
                tags.append("文艺")
            elif p.poi.category_l2 in {"甜品", "咖啡", "猫咖"}:
                tags.append("惬意")
            elif p.poi.category_l2 in {"手工坊"}:
                tags.append("手作")
            elif p.poi.function_tag == "收尾点缀":
                tags.append("收尾")

        if not tags:
            return "休闲出行"
        return "".join(tags[:2]) + "之旅"

    def _generate_themes_with_llm(self, plans: List[Plan], scene: str = "family") -> Dict[str, str]:
        """
        批量调用 LLM 为每套方案生成生动的主题名称。
        返回 dict: plan_id -> theme。LLM 失败时返回空 dict。
        """
        if not plans:
            return {}

        # 构造 Prompt
        scene_name = {
            "family": "家庭出行", "friends": "朋友聚会",
            "couple": "情侣约会", "elderly": "长辈出行", "explore": "跨区探索",
        }.get(scene, "出行")

        lines = []
        for idx, plan in enumerate(plans):
            timeline_str = " → ".join(
                f"{n.start_time} {n.poi.name}（{n.poi.category_l2}）"
                for n in plan.timeline
            )
            lines.append(f"方案{idx + 1}：{timeline_str}")

        prompt = (
            f"请为以下{scene_name}方案分别生成一个吸引人的主题名称（8个字以内）。\n\n"
            + "\n".join(lines)
            + "\n\n要求：\n"
            "1. 主题名称要生动、有画面感，避免机械拼接\n"
            "2. 8个字以内，不要加'之旅'后缀\n"
            "3. 体现行程亮点（如看展、美食、拍照等）\n\n"
            "输出JSON格式（必须严格遵循，只输出 JSON）：\n"
            "{\n"
            '  "plan_0": "主题名称1",\n'
            '  "plan_1": "主题名称2",\n'
            "  ...\n"
            "}"
        )

        def _fallback() -> Dict[str, str]:
            return {}

        def _parser(text: str) -> Dict[str, str]:
            import json
            data = json.loads(text)
            result = {}
            for idx, plan in enumerate(plans):
                key = f"plan_{idx}"
                if key in data and data[key]:
                    result[plan.plan_id] = data[key]
            return result

        return call_llm_with_fallback(
            prompt=prompt,
            fallback_fn=_fallback,
            parser=_parser,
            tool_name="T2-Recommender",
        )
