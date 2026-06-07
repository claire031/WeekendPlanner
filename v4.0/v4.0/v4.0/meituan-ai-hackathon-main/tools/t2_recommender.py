import uuid
import random
import re
from typing import List, Dict, Tuple, Optional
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
            ranked,
            intent.duration_minutes,
            intent.scene,
            intent.radius_km,
            intent.category_preferences,
            intent.start_time,
            intent.explicit_poi_names or [],
        )

        # 4. 多样性重排
        plans = self._diversify(sequences, top_k, intent.scene, intent.category_preferences, intent.explicit_poi_names or [])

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
            is_explicit = self._is_explicit_poi(poi, intent.explicit_poi_names or [])

            # 场景标签过滤（显式指名的POI豁免）
            if not is_explicit and not relaxed:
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
            if not is_explicit and not relaxed and scene != "explore":
                if radius <= 5.0 and poi.district != "朝阳区":
                    # 假设用户默认在朝阳区，非朝阳区视为较远（临时策略）
                    # 后续有真实坐标后替换为 haversine 距离
                    pass  # 暂时不过滤，避免数据太少

            # 结构化约束过滤（显式指名的POI豁免，但保留口味偏好）
            if not is_explicit and not relaxed:
                if constraints.get("need_parking") and not poi.parking_easy and poi.source != "amap":
                    continue
                if constraints.get("need_private_room") and not poi.has_private_room:
                    continue
                if constraints.get("light_taste") and poi.category_l2 in {"火锅", "烧烤", "川菜", "东北菜"}:
                    continue
                if constraints.get("low_calorie") and poi.category_l2 in {"火锅", "烧烤", "披萨", "自助"}:
                    continue

            # 预算过滤（显式指名的POI豁免）
            if not is_explicit and not relaxed:
                if intent.budget_hint == "low" and poi.avg_price > 120:
                    continue
                if intent.budget_hint == "high" and poi.avg_price < 80:
                    continue

            # 品类偏好：临时提升匹配 POI 的决策权重，确保进入候选池
            if category_prefs and self._match_category(poi, category_prefs):
                # 浅拷贝 POI 并提升 decision_weight（不影响原始数据）
                poi = poi.copy(update={"decision_weight": min(poi.decision_weight + 0.3, 1.0)})

            candidates.append(poi)

        return candidates

    def _is_explicit_poi(self, poi: POI, explicit_names: List[str]) -> bool:
        if not explicit_names:
            return False
        core = poi.name.split("(")[0].split("（")[0].strip()
        for en in explicit_names:
            if en in poi.name or poi.name in en or en == core or core == en:
                return True
        return False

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

            # 显式指名POI大幅加权（最强信号）
            if self._is_explicit_poi(poi, intent.explicit_poi_names or []):
                score += 3.0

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
        start_time: str = "",
        explicit_poi_names: Optional[List[str]] = None,
    ) -> List[List[PlanPOI]]:
        """按数据来源和活动类型生成：免费活动开场 -> 餐饮主力 -> 娱乐收尾。"""
        if not ranked:
            return []

        category_preferences = category_preferences or []
        dining_categories = {"日料", "火锅", "烧烤", "川菜", "粤菜", "西餐", "披萨", "轻食", "甜品", "咖啡"}
        has_dining_pref = bool(set(category_preferences) & dining_categories)

        opening_pool = self._pool_for(ranked, "opening", scene)
        main_pool = self._pool_for(ranked, "main", scene)
        transition_pool = self._pool_for(ranked, "transition", scene)
        ending_pool = self._pool_for(ranked, "ending", scene)

        if not opening_pool and transition_pool:
            opening_pool = transition_pool[:]
        if not ending_pool and transition_pool:
            ending_pool = transition_pool[:]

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

        if opening_pool and main_pool and ending_pool:
            sequences = self._build_typed_sequences(
                opening_pool=opening_pool,
                main_pool=main_pool,
                ending_pool=ending_pool,
                duration=duration,
                open_budget=open_budget,
                main_budget=main_budget,
                end_budget=end_budget,
                category_preferences=category_preferences,
                start_time=start_time,
                explicit_poi_names=explicit_poi_names,
                limit=30,
            )

        # 用户只想先找餐厅、或三段式材料不足时，降级为餐饮 + 收尾。
        if not sequences and has_dining_pref and main_pool and ending_pool:
            prioritized_main = self._prioritize_by_category(main_pool, category_preferences, explicit_poi_names)
            prioritized_end = self._prioritize_by_category(ending_pool, category_preferences, explicit_poi_names)

            for main_candidate in prioritized_main[:6]:
                for end_candidate in prioritized_end[:6]:
                    if end_candidate.poi_id == main_candidate.poi_id:
                        continue
                    timeline = self._make_timeline(
                        [main_candidate, end_candidate],
                        [main_budget + open_budget, end_budget],
                        ["main", "ending"],
                        start_time,
                    )
                    if self._stop_minutes(timeline) > duration + 60:
                        continue

                    sequences.append(timeline)
                    if len(sequences) >= 10:
                        break
                if len(sequences) >= 10:
                    break

        # 非餐饮偏好或三段材料不足时，用可用角色做两段式兜底。
        if not sequences and main_pool:
            first_pool = opening_pool or main_pool
            second_pool = ending_pool or [p for p in main_pool if p.poi_id != first_pool[0].poi_id]
            first_budget = open_budget if opening_pool else main_budget + open_budget
            second_budget = main_budget + end_budget if opening_pool and not ending_pool else end_budget

            for first_candidate in self._prioritize_by_category(first_pool, category_preferences, explicit_poi_names)[:6]:
                for second_candidate in self._prioritize_by_category(second_pool, category_preferences, explicit_poi_names)[:6]:
                    if first_candidate.poi_id == second_candidate.poi_id:
                        continue
                    timeline = self._make_timeline(
                        [first_candidate, second_candidate],
                        [first_budget, second_budget],
                        ["opening" if opening_pool else "main", "ending" if ending_pool else "main"],
                        start_time,
                    )
                    if self._stop_minutes(timeline) > duration + 60:
                        continue
                    sequences.append(timeline)
                    if len(sequences) >= 10:
                        break
                if len(sequences) >= 10:
                    break

        if not sequences and main_pool and ending_pool:
            for main_candidate in main_pool[:5]:
                for end_candidate in ending_pool[:5]:
                    if end_candidate.poi_id == main_candidate.poi_id:
                        continue
                    timeline = self._make_timeline(
                        [main_candidate, end_candidate],
                        [main_candidate.suggested_duration, end_candidate.suggested_duration],
                        ["main", "ending"],
                        start_time,
                    )
                    sequences.append(timeline)
                    if len(sequences) >= 10:
                        break
                if len(sequences) >= 10:
                    break

        if not sequences and main_pool:
            for main_candidate in main_pool[:3]:
                sequences.append(self._make_timeline(
                    [main_candidate],
                    [min(main_candidate.suggested_duration, duration)],
                    ["main"],
                    start_time,
                ))

        return sequences

    def _pool_for(self, ranked: List[POI], role: str, scene: str = "family") -> List[POI]:
        """按三份数据的来源和分类，抽取某个行程角色的候选池。"""
        opening_categories = {"公园", "爬山", "绿道", "湖泊", "滨江", "citywalk", "免费展览", "工业遗址"}
        ending_categories = {
            "电影院", "影城", "展览", "博物馆", "剧院", "游乐园",
            "KTV", "密室逃脱", "剧本杀", "脱口秀", "手工坊", "猫咖",
            "咖啡", "甜品",
        }
        primary: List[POI] = []
        fallback: List[POI] = []

        for poi in ranked:
            if self._poor_scene_fit(poi, scene, role):
                continue

            source = poi.activity_source or poi.source
            category_l1 = poi.category_l1
            category_l2 = poi.category_l2
            function_tag = poi.function_tag

            if role == "opening":
                if source == "free_activity":
                    primary.append(poi)
                elif function_tag == "开场放电" or category_l2 in opening_categories:
                    fallback.append(poi)
            elif role == "main":
                if source == "restaurant":
                    primary.append(poi)
                elif category_l1 in {"餐饮", "美食"} or function_tag == "主力消费":
                    fallback.append(poi)
            elif role == "ending":
                if source == "entertainment":
                    primary.append(poi)
                elif category_l1 in {"电影"} or category_l2 in ending_categories:
                    primary.append(poi)
                elif function_tag == "收尾点缀" and category_l2 not in opening_categories:
                    primary.append(poi)
                elif source == "free_activity" or category_l2 in opening_categories:
                    fallback.append(poi)
            elif role == "transition":
                if function_tag == "过渡衔接":
                    primary.append(poi)
                elif source == "free_activity":
                    fallback.append(poi)

        return self._unique_pois(primary + fallback)

    def _poor_scene_fit(self, poi: POI, scene: str, role: str) -> bool:
        """过滤掉明显不适合当前人群的活动，避免硬塞进三段式。"""
        category_l2 = poi.category_l2
        if scene == "family":
            return category_l2 in {"KTV", "密室逃脱", "剧本杀", "脱口秀"}
        if scene == "elderly":
            if category_l2 in {"KTV", "密室逃脱", "剧本杀", "游乐园", "爬山"}:
                return True
            return role != "main" and poi.vibe_tag == "热闹型"
        return False

    def _build_typed_sequences(
        self,
        opening_pool: List[POI],
        main_pool: List[POI],
        ending_pool: List[POI],
        duration: int,
        open_budget: int,
        main_budget: int,
        end_budget: int,
        category_preferences: List[str],
        start_time: str = "",
        explicit_poi_names: Optional[List[str]] = None,
        limit: int = 24,
    ) -> List[List[PlanPOI]]:
        sequences: List[List[PlanPOI]] = []
        opening_candidates = self._prioritize_by_category(opening_pool, category_preferences, explicit_poi_names)[:6]
        main_candidates = self._prioritize_by_category(main_pool, category_preferences, explicit_poi_names)[:8]
        ending_candidates = self._prioritize_by_category(ending_pool, category_preferences, explicit_poi_names)[:8]

        for open_candidate in opening_candidates:
            for main_candidate in main_candidates:
                if open_candidate.poi_id == main_candidate.poi_id:
                    continue
                for end_candidate in ending_candidates:
                    if end_candidate.poi_id in {open_candidate.poi_id, main_candidate.poi_id}:
                        continue

                    timeline = self._make_timeline(
                        [open_candidate, main_candidate, end_candidate],
                        [open_budget, main_budget, end_budget],
                        ["opening", "main", "ending"],
                        start_time,
                    )
                    if self._stop_minutes(timeline) > duration + 60:
                        continue

                    sequences.append(timeline)
                    if len(sequences) >= limit:
                        return sequences

        return sequences

    def _prioritize_by_category(self, pool: List[POI], category_preferences: List[str], explicit_poi_names: Optional[List[str]] = None) -> List[POI]:
        if not category_preferences and not explicit_poi_names:
            return pool
        explicit = [p for p in pool if self._is_explicit_poi(p, explicit_poi_names or [])]
        cat_matched = [p for p in pool if self._match_category(p, category_preferences) and not self._is_explicit_poi(p, explicit_poi_names or [])]
        matched_ids = {p.poi_id for p in explicit + cat_matched}
        return explicit + cat_matched + [p for p in pool if p.poi_id not in matched_ids]

    def _unique_pois(self, pois: List[POI]) -> List[POI]:
        seen = set()
        result = []
        for poi in pois:
            key = poi.poi_id or (poi.name, poi.address)
            if key in seen:
                continue
            seen.add(key)
            result.append(poi)
        return result

    def _make_timeline(self, pois: List[POI], budgets: List[int], roles: List[str], start_time: str = "") -> List[PlanPOI]:
        timeline: List[PlanPOI] = []
        current_time = self._resolve_start_time(start_time)
        for idx, poi in enumerate(pois):
            role = roles[idx] if idx < len(roles) else "main"
            budget = budgets[idx] if idx < len(budgets) else poi.suggested_duration
            planned_duration = self._planned_duration(poi, budget, role)
            timeline.append(self._make_plan_poi(poi, current_time, planned_duration))
            if idx < len(pois) - 1:
                current_time += timedelta(minutes=planned_duration + self._transit_time(poi, pois[idx + 1]))
        return timeline

    def _resolve_start_time(self, start_time: str) -> datetime:
        """把用户输入的开始时间归一化为当天的 datetime；未命中则动态兜底。"""
        if start_time:
            normalized = self._normalize_start_time(start_time)
            if normalized:
                return normalized
            # 如果start_time不为空但无法解析，打印警告
            print(f"[WARNING] 无法解析start_time={repr(start_time)}，使用当前时间兜底")

        # 兜底：按当前时段选合理默认起始时间
        now = datetime.now()
        hour = now.hour
        if hour < 10:
            default_hour = 9
        elif hour < 13:
            default_hour = 11  # 上午 → 午饭时段
        elif hour < 17:
            default_hour = 14  # 下午
        else:
            default_hour = 18  # 傍晚 → 晚饭时段
        return now.replace(hour=default_hour, minute=0, second=0, microsecond=0)

    def _normalize_start_time(self, start_time: str) -> Optional[datetime]:
        if not start_time:
            return None

        value = str(start_time).strip()
        if not value:
            return None

        # 支持多种格式：HH:MM、H:MM、H:M（带容错）
        if re.match(r"^\d{1,2}:\d{1,2}$", value):
            parts = value.split(":")
            hour = int(parts[0])
            minute = int(parts[1])
            return self._safe_datetime(hour, minute)

        match = re.search(r'(上午|早上|清晨|凌晨|中午|下午|傍晚|晚上|今晚|夜里|夜间)?\s*(\d{1,2})点(?:(半)|(\d{1,2})分?)?', value)
        if not match:
            return None

        prefix = match.group(1) or ""
        hour = int(match.group(2))
        minute = 30 if match.group(3) else int(match.group(4) or 0)
        if prefix in {"下午", "傍晚", "晚上", "今晚", "夜里", "夜间"} and hour < 12:
            hour += 12
        elif prefix == "中午" and hour == 0:
            hour = 12
        elif prefix in {"上午", "早上", "清晨", "凌晨"} and hour == 12:
            hour = 0

        return self._safe_datetime(hour, minute)

    def _safe_datetime(self, hour: int, minute: int) -> Optional[datetime]:
        if hour < 0 or hour >= 24 or minute < 0 or minute >= 60:
            return None
        now = datetime.now()
        return now.replace(hour=hour, minute=minute, second=0, microsecond=0)

    def _planned_duration(self, poi: POI, budget: int, role: str) -> int:
        min_by_role = {"opening": 60, "main": 90, "ending": 60}
        extra_by_role = {"opening": 15, "main": 30, "ending": 60}
        suggested = max(30, int(poi.suggested_duration or 90))
        upper = max(min_by_role.get(role, 60), int(budget) + extra_by_role.get(role, 30))
        return min(suggested, upper)

    def _stop_minutes(self, timeline: List[PlanPOI]) -> int:
        """计算timeline的总时长（分钟），正确处理跨午夜情况"""
        total = 0
        for node in timeline:
            start_dt = datetime.strptime(node.start_time, "%H:%M")
            end_dt = datetime.strptime(node.end_time, "%H:%M")
            
            # 处理跨午夜的情况：如果end_time < start_time，说明跨越了午夜
            if end_dt < start_dt:
                end_dt = end_dt.replace(day=end_dt.day + 1)
            
            delta_minutes = (end_dt - start_dt).total_seconds() / 60
            total += int(delta_minutes)
        return total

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

    def _diversify(
        self,
        sequences: List[List[PlanPOI]],
        top_k: int,
        scene: str = "family",
        category_preferences: List[str] = None,
        explicit_poi_names: Optional[List[str]] = None,
    ) -> List[Plan]:
        """
        多样性控制：top_k 套方案覆盖不同主题和氛围。
        如果 LLM 可用，用 LLM 批量生成更生动的主题名称。
        """
        if not sequences:
            return []
        category_preferences = category_preferences or []

        # 先按总评分粗略排序（含显式POI的方案大幅加分）
        def _seq_score(seq: List[PlanPOI]) -> float:
            rating_score = sum(p.poi.rating for p in seq) / len(seq)
            preference_bonus = 0.35 * sum(
                1 for p in seq if self._match_category(p.poi, category_preferences)
            )
            source_bonus = 0.15 if len({p.poi.activity_source for p in seq if p.poi.activity_source}) >= 3 else 0
            explicit_bonus = 2.0 * sum(1 for p in seq if self._is_explicit_poi(p.poi, explicit_poi_names or []))
            return rating_score + preference_bonus + source_bonus + explicit_bonus

        sequences.sort(key=_seq_score, reverse=True)

        selected = []
        used_themes = set()
        used_sequences = set()

        for seq in sequences:
            # 提取主题特征（按 category_l2 组合）
            theme_key = "+".join(sorted([p.poi.category_l2 for p in seq]))
            seq_key = self._sequence_signature(seq)
            has_explicit = any(self._is_explicit_poi(p.poi, explicit_poi_names or []) for p in seq)

            # 去重：避免 category_l2 组合完全相同的方案（含显式POI的方案豁免）
            if (theme_key in used_themes or seq_key in used_sequences) and not has_explicit:
                continue

            selected.append(self._make_plan(seq))
            used_themes.add(theme_key)
            used_sequences.add(seq_key)

            if len(selected) >= top_k:
                break

        # 如果多样性过滤后不足 top_k，放宽去重条件再补
        if len(selected) < top_k:
            for seq in sequences:
                theme_key = "+".join(sorted([p.poi.category_l2 for p in seq]))
                seq_key = self._sequence_signature(seq)
                has_explicit = any(self._is_explicit_poi(p.poi, explicit_poi_names or []) for p in seq)
                if theme_key not in used_themes and not has_explicit:
                    continue  # 上面已经筛过
                if seq_key in used_sequences:
                    continue
                # 允许 vibe 不同的重复主题（含显式POI的方案豁免 vibe 去重）
                vibe_key = "+".join(sorted(set([p.poi.vibe_tag for p in seq if p.poi.vibe_tag])))
                if not has_explicit and any(vibe_key == "+".join(sorted(set([p.poi.vibe_tag for p in s.timeline if p.poi.vibe_tag]))) for s in selected):
                    continue

                selected.append(self._make_plan(seq))
                used_sequences.add(seq_key)
                if len(selected) >= top_k:
                    break

        # 还是不够就硬补
        for seq in sequences:
            if len(selected) >= top_k:
                break
            seq_key = self._sequence_signature(seq)
            if seq_key in used_sequences:
                continue
            selected.append(self._make_plan(seq))
            used_sequences.add(seq_key)

        # LLM 批量生成更生动的主题名称（失败时保持规则版主题）
        llm_themes = self._generate_themes_with_llm(selected, scene)
        if llm_themes:
            for plan in selected:
                if plan.plan_id in llm_themes:
                    plan.theme = llm_themes[plan.plan_id]

        return selected

    def _sequence_signature(self, seq: List[PlanPOI]) -> tuple:
        """用 POI 序列做强签名，防止三套方案完全重复。"""
        return tuple(node.poi.poi_id or f"{node.poi.name}|{node.poi.address}" for node in seq)

    def _make_plan(self, seq: List[PlanPOI]) -> Plan:
        total_cost = sum(p.poi.avg_price for p in seq)
        travel_distance = self._estimate_travel_distance(seq)
        start_time = seq[0].start_time if seq else ""
        radar = {
            "性价比": round(5.0 - total_cost / 100, 2),
            "氛围": round(sum(p.poi.rating for p in seq) / len(seq), 2),
            "便利性": round(len([p for p in seq if p.poi.parking_easy]) / len(seq) * 5, 2),
            "多样性": len(set(p.poi.category_l2 for p in seq)),
        }
        return Plan(
            plan_id=str(uuid.uuid4())[:8],
            theme=self._generate_theme_name(seq),
            start_time=start_time,
            timeline=seq,
            total_cost=total_cost,
            travel_distance=travel_distance,
            radar_scores=radar,
        )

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
