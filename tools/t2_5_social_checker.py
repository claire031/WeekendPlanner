import json
import os
import asyncio
import subprocess
from typing import List, Dict, Optional

from models.schemas import Plan, POI, SocialReview, SocialCheckOutput
from tools.llm_wrapper import call_llm_with_fallback


# 加载外置配置
_RULES_PATH = "config/sentiment_rules.json"
_SENTIMENT_RULES = {}


def _load_rules():
    global _SENTIMENT_RULES
    if not _SENTIMENT_RULES and os.path.exists(_RULES_PATH):
        with open(_RULES_PATH, "r", encoding="utf-8") as f:
            _SENTIMENT_RULES = json.load(f)


_load_rules()


class SocialMediaChecker:
    """
    T2.5: 社交验证器
    基于 Mock 社交评价库（或 OpenCLI）对候选方案做动态验证与分数修正。
    """

    def __init__(self, social_db: Dict[str, List[SocialReview]], opencli_available: bool = False):
        self.social_db = social_db
        self.opencli_available = opencli_available
        self.rules = _SENTIMENT_RULES
        self._llm_cache: Dict[str, dict] = {}  # poi_id -> LLM 分析结果

    async def check(self, plans: List[Plan], demo_mode: bool = False) -> List[Plan]:
        """
        遍历 3 套方案的每个 POI，获取社交评价，做情感分析与 Red Flag 检测，修正分数。
        """
        # 收集所有需要查询的 POI
        all_poi_ids = set()
        for plan in plans:
            for node in plan.timeline:
                all_poi_ids.add(node.poi.poi_id)

        # 批量获取评价（Mock 模式）
        poi_reviews: Dict[str, List[SocialReview]] = {}
        poi_map: Dict[str, POI] = {}
        for plan in plans:
            for node in plan.timeline:
                poi_map[node.poi.poi_id] = node.poi
                if node.poi.poi_id not in poi_reviews:
                    reviews = await self._fetch_reviews(node.poi.poi_id, demo_mode)
                    poi_reviews[node.poi.poi_id] = reviews

        # LLM 批量分析（一次性分析所有 POI，减少 API 调用次数）
        self._llm_cache = self._batch_analyze_with_llm(poi_reviews, poi_map)

        # 逐 Plan 处理
        for plan in plans:
            adjusted_scores: Dict[str, float] = {}
            red_flags: List[str] = []
            downgrade_reasons: Dict[str, str] = {}
            replaced_pois: Dict[str, str] = {}

            # 先对每个 POI 做分析
            for node in plan.timeline:
                poi = node.poi
                reviews = poi_reviews.get(poi.poi_id, [])

                if not reviews:
                    adjusted_scores[poi.poi_id] = poi.rating
                    continue

                # 情感聚合分数
                sentiment_delta = self._analyze_sentiment(reviews)
                adjusted_score = round(poi.rating + sentiment_delta, 2)
                adjusted_scores[poi.poi_id] = adjusted_score

                # Red Flag 检测
                flags = self._detect_red_flags(reviews, poi)
                red_flags.extend(flags)

                # 阻断级：直接标记替换
                blocking_flags = [f for f in flags if "建议替换" in f]
                if blocking_flags:
                    downgrade_reasons[poi.poi_id] = blocking_flags[0]

                # 降级：修正后分数低于阈值
                threshold = self.rules.get("replacement_threshold", 3.5)
                if adjusted_score < threshold and poi.poi_id not in downgrade_reasons:
                    downgrade_reasons[poi.poi_id] = f"{poi.name} 社交评分修正后降至 {adjusted_score}，低于阈值 {threshold}"

            # 执行替换（对降级的 POI）
            new_timeline = []
            for node in plan.timeline:
                poi = node.poi
                if poi.poi_id in downgrade_reasons:
                    fallback = self._find_fallback_poi(
                        poi, plans, plan, poi_reviews
                    )
                    if fallback and fallback.poi_id != poi.poi_id:
                        replaced_pois[poi.poi_id] = fallback.poi_id
                        # 替换 POI，保留时间槽
                        new_node = node.copy(update={"poi": fallback})
                        new_timeline.append(new_node)
                        red_flags.append(
                            f"已将 {poi.name} 替换为 {fallback.name}，原因：{downgrade_reasons[poi.poi_id]}"
                        )
                        continue
                    else:
                        red_flags.append(
                            f"⚠️ {poi.name}：{downgrade_reasons[poi.poi_id]}，未找到合适备选"
                        )
                new_timeline.append(node)

            plan.timeline = new_timeline
            plan.social_adjusted = True
            plan.red_flags = red_flags

        return plans

    async def _fetch_reviews(self, poi_id: str, demo_mode: bool) -> List[SocialReview]:
        """
        获取某 POI 的社交评价。
        当前先走 Mock 库；OpenCLI 真实抓取作为 P1 增强预留。
        """
        # OpenCLI 预留（环境就绪后开启）
        if self.opencli_available and demo_mode:
            # 这里可以调用 _fetch_via_opencli
            pass

        # Mock 库兜底
        reviews = self.social_db.get(poi_id, [])
        return reviews

    async def _fetch_via_opencli(self, poi_name: str, platform: str = "xiaohongshu") -> List[SocialReview]:
        """
        通过 OpenCLI 实时抓取社交平台评价（预留接口）。
        命令格式：opencli {platform} search "{poi_name}" --limit 10 -f json
        """
        if not self.opencli_available:
            return []

        cmd = f'opencli {platform} search "{poi_name}" --limit 10 -f json'
        try:
            proc = await asyncio.create_subprocess_shell(
                cmd,
                stdout=asyncio.subprocess.PIPE,
                stderr=asyncio.subprocess.PIPE,
            )
            stdout, stderr = await asyncio.wait_for(proc.communicate(), timeout=30.0)
            if proc.returncode != 0:
                return []
            raw = json.loads(stdout.decode("utf-8"))
            return self._parse_opencli_output(raw, poi_name)
        except Exception:
            return []

    def _parse_opencli_output(self, raw_json: dict, poi_name: str) -> List[SocialReview]:
        """将 OpenCLI 原始输出映射为 SocialReview 列表"""
        results = []
        items = raw_json.get("data", []) if isinstance(raw_json, dict) else raw_json
        for item in items:
            results.append(SocialReview(
                source=item.get("platform", "unknown"),
                sentiment=item.get("sentiment", "neutral"),
                key_quote=item.get("text", "")[:30],
                recency=item.get("time", "1月内"),
            ))
        return results

    def _analyze_sentiment(self, reviews: List[SocialReview], poi_id: str = "") -> float:
        """对单 POI 的多条评价做聚合情感打分，返回 delta。优先使用 LLM 缓存结果。"""
        if not reviews:
            return 0.0

        # LLM 缓存命中
        if poi_id and poi_id in self._llm_cache:
            return self._llm_cache[poi_id].get("score_adjustment", 0.0)

        total_delta = 0.0
        for review in reviews:
            sentiment = review.sentiment
            rule = self.rules.get("sentiment_adjustments", {}).get(sentiment, {})
            base_delta = rule.get("base_delta", 0.0)
            delta = base_delta

            # 关键词额外奖惩
            if sentiment == "positive":
                bonus = rule.get("bonus_keywords", {})
                for kw, val in bonus.items():
                    if kw in review.key_quote:
                        delta += val
            elif sentiment == "negative":
                penalty = rule.get("penalty_keywords", {})
                for kw, val in penalty.items():
                    if kw in review.key_quote:
                        delta += val  # val 本身是负数

            # 截断
            max_delta = rule.get("max_delta", base_delta)
            if delta > 0:
                delta = min(delta, max_delta)
            else:
                delta = max(delta, max_delta)

            total_delta += delta

        # 平均 delta（风险厌恶：负面评价权重更高）
        avg_delta = total_delta / len(reviews)
        return round(avg_delta, 2)

    def _detect_red_flags(self, reviews: List[SocialReview], poi: POI) -> List[str]:
        """检测 Red Flag。优先使用 LLM 语义分析结果，失败回退到关键词规则。"""
        # LLM 缓存命中
        if poi.poi_id in self._llm_cache:
            result = self._llm_cache[poi.poi_id]
            flags = []
            for tag in result.get("risk_tags", []):
                if tag in ("排队久", "环境差/装修异味", "服务差", "已闭店/暂停营业"):
                    flags.append(f"{poi.name} 近期评价提及 '{tag}'，可能需要注意")
                else:
                    flags.append(f"{poi.name} 被评价为 '{tag}'，相关加分")
            for kp in result.get("key_points", [])[:2]:
                if any(risk in kp for risk in ("排队", "装修", "服务", "闭店", "暂停")):
                    if not any(kp in f for f in flags):
                        flags.append(f"{poi.name} 近期评价提及 '{kp}'，可能需要注意")
            return flags

        # 回退到关键词规则
        flags = []
        red_flag_rules = self.rules.get("red_flags", {})

        for review in reviews:
            text = review.key_quote
            for rule_name, rule in red_flag_rules.items():
                for kw in rule.get("keywords", []):
                    if kw in text:
                        msg = rule.get("message_template", "").format(
                            poi_name=poi.name, keyword=kw
                        )
                        if msg not in flags:
                            flags.append(msg)
                        break  # 同 rule 下只报一次
        return flags

    def _find_fallback_poi(
        self,
        original: POI,
        all_plans: List[Plan],
        current_plan: Plan,
        poi_reviews: Dict[str, List[SocialReview]],
    ) -> Optional[POI]:
        """
        当某 POI 被降级后，从同行政区同 function_tag 的备选池找最高分替换。
        优先选择未被当前方案使用且社交评分不差的 POI。
        """
        # 收集所有已用 poi_id（避免重复）
        used_ids = {node.poi.poi_id for plan in all_plans for node in plan.timeline}
        current_ids = {node.poi.poi_id for node in current_plan.timeline}

        candidates = []
        for plan in all_plans:
            for node in plan.timeline:
                p = node.poi
                if p.poi_id in current_ids:
                    continue
                if p.poi_id == original.poi_id:
                    continue
                # 同行政区 + 同 function_tag
                if p.district == original.district and p.function_tag == original.function_tag:
                    # 检查该候选的社交评分
                    reviews = poi_reviews.get(p.poi_id, [])
                    adjusted = p.rating
                    if reviews:
                        adjusted = round(p.rating + self._analyze_sentiment(reviews, p.poi_id), 2)
                    # 只选不低于阈值的
                    threshold = self.rules.get("replacement_threshold", 3.5)
                    if adjusted >= threshold:
                        candidates.append((p, adjusted))

        if not candidates:
            # 放宽：不同行政区但同 function_tag
            for plan in all_plans:
                for node in plan.timeline:
                    p = node.poi
                    if p.poi_id in current_ids:
                        continue
                    if p.poi_id == original.poi_id:
                        continue
                    if p.function_tag == original.function_tag:
                        reviews = poi_reviews.get(p.poi_id, [])
                        adjusted = p.rating
                        if reviews:
                            adjusted = round(p.rating + self._analyze_sentiment(reviews, p.poi_id), 2)
                        threshold = self.rules.get("replacement_threshold", 3.5)
                        if adjusted >= threshold:
                            candidates.append((p, adjusted))

        if not candidates:
            return None

        # 按 adjusted 分数排序，取最高
        candidates.sort(key=lambda x: x[1], reverse=True)
        return candidates[0][0]

    def _batch_analyze_with_llm(
        self,
        poi_reviews: Dict[str, List[SocialReview]],
        poi_map: Dict[str, POI],
    ) -> Dict[str, dict]:
        """
        批量调用 LLM 对所有 POI 的评价做语义分析。
        返回 dict: poi_id -> {"sentiment": str, "key_points": list, "risk_tags": list, "score_adjustment": float}
        LLM 不可用时返回空 dict，让上层自动降级到规则。
        """
        if not poi_reviews:
            return {}

        # 构造 Prompt
        lines = []
        for idx, (poi_id, reviews) in enumerate(poi_reviews.items(), 1):
            poi = poi_map.get(poi_id)
            name = poi.name if poi else poi_id
            rating = poi.rating if poi else 4.0
            lines.append(f"{idx}. {name}（当前评分：{rating}）")
            if reviews:
                for r in reviews:
                    lines.append(f"   - [{r.sentiment}] {r.key_quote}")
            else:
                lines.append("   - 暂无评价")
            lines.append("")

        prompt = (
            "你是一位社交平台评价分析专家。请分析以下各POI的用户评价，输出结构化分析。\n\n"
            "POI列表：\n"
            + "\n".join(lines)
            + "\n要求：\n"
            "1. 对每个POI判断整体情感倾向：positive / negative / neutral\n"
            "2. 提取关键反馈点（最多3条）\n"
            "3. 标记风险标签（可多选）：排队久、环境差/装修异味、服务差、已闭店/暂停营业、亲子友好、拍照出片、适合约会\n"
            "4. 给出修正分数建议：在当前评分基础上，建议增减多少（-0.5 ~ +0.3）\n\n"
            "输出JSON格式（必须严格遵循，只输出 JSON）：\n"
            "{\n"
            '  "{poi_id_1}": {"sentiment": "negative", "key_points": ["排队2小时"], "risk_tags": ["排队久"], "score_adjustment": -0.4},\n'
            "  ...\n"
            "}"
        )

        def _fallback() -> Dict[str, dict]:
            return {}

        def _parser(text: str) -> Dict[str, dict]:
            import json
            data = json.loads(text)
            result = {}
            for poi_id in poi_reviews:
                if poi_id in data:
                    entry = data[poi_id]
                    result[poi_id] = {
                        "sentiment": entry.get("sentiment", "neutral"),
                        "key_points": entry.get("key_points", []),
                        "risk_tags": entry.get("risk_tags", []),
                        "score_adjustment": float(entry.get("score_adjustment", 0.0)),
                    }
            return result

        return call_llm_with_fallback(
            prompt=prompt,
            fallback_fn=_fallback,
            parser=_parser,
            tool_name="T2.5-SocialChecker",
        )
