"""T1 LLM 版：用 Claude API 做结构化意图抽取，失败时降级到规则版本"""
from typing import Optional

from models.schemas import UserIntent
from tools.t1_intent_parser import IntentParser
from tools.llm_wrapper import call_llm_with_fallback


# 与原规则一致的默认权重（Prompt 中用于指导 LLM）
_DEFAULT_WEIGHTS = {
    "family": {
        "kid_friendly_score": 0.35,
        "healthy_fit_score": 0.20,
        "social_photo_score": 0.05,
        "group_seat_score": 0.10,
        "romantic_score": 0.00,
        "elderly_score": 0.05,
        "rating": 0.15,
        "decision_weight": 0.10,
    },
    "friends": {
        "kid_friendly_score": 0.00,
        "healthy_fit_score": 0.05,
        "social_photo_score": 0.25,
        "group_seat_score": 0.30,
        "romantic_score": 0.00,
        "elderly_score": 0.00,
        "rating": 0.20,
        "decision_weight": 0.20,
    },
    "couple": {
        "kid_friendly_score": 0.00,
        "healthy_fit_score": 0.10,
        "social_photo_score": 0.25,
        "group_seat_score": 0.05,
        "romantic_score": 0.35,
        "elderly_score": 0.00,
        "rating": 0.15,
        "decision_weight": 0.10,
    },
    "elderly": {
        "kid_friendly_score": 0.00,
        "healthy_fit_score": 0.20,
        "social_photo_score": 0.00,
        "group_seat_score": 0.15,
        "romantic_score": 0.00,
        "elderly_score": 0.40,
        "rating": 0.15,
        "decision_weight": 0.10,
    },
    "explore": {
        "kid_friendly_score": 0.10,
        "healthy_fit_score": 0.10,
        "social_photo_score": 0.20,
        "group_seat_score": 0.10,
        "romantic_score": 0.10,
        "elderly_score": 0.00,
        "rating": 0.20,
        "decision_weight": 0.20,
    },
}


_SYSTEM_PROMPT = """你是一个本地出行意图解析专家。请将用户的自然语言输入解析为结构化JSON。

场景判断规则（严格遵循）：
1. 如果用户提到"老婆/孩子/带娃/亲子/宝宝/小孩/全家/5岁"，scene=family
2. 如果提到"朋友/兄弟/姐妹/聚会/4个人/男生/女生/哥们/闺蜜"，scene=friends
3. 如果提到"女朋友/男朋友/约会/二人世界/纪念日/情侣"，scene=couple
4. 如果提到"爸妈/父母/长辈/老人/带他们/爷爷/奶奶"，scene=elderly
5. 如果提到"远点/没去过/探索/全天/跨区/远一点/想走远点"，scene=explore
6. "老婆"单独出现（没有孩子相关词）可视为 couple；但"老婆"+"孩子/娃"必须视为 family
7. "周末""今天""明天"只是时间词，不要因此判断为 explore！

品类偏好提取（非常重要）：
- 从用户输入中提取明确的餐饮/娱乐品类偏好
- 常见品类：日料、火锅、烧烤、川菜、粤菜、西餐、披萨、轻食、咖啡、甜品、电影、展览、KTV、剧本杀
- 如果用户说"想吃日料""想吃火锅"，必须提取到 category_preferences 中
- 如果用户只提到"吃饭""聚餐"但没有具体品类，category_preferences 为空

开始时间提取：
- 如果用户明确提到出发/开始时间，请补充 start_time，格式统一为 HH:MM
- 如果用户提到餐次关键词，按以下规则推断 start_time（行程从餐前30分钟开始）：
  - "吃午饭"/"午餐"/"中午吃" → start_time="11:30"
  - "吃晚饭"/"晚餐"/"晚上吃"/"今晚吃" → start_time="17:30"
  - "吃早饭"/"早餐"/"早上吃" → start_time="08:30"
  - "下午茶" → start_time="14:30"
- 如果用户提到"下午"但没有具体时间且无餐次词 → start_time="14:00"
- 如果完全没有时间信息，start_time 置空字符串

时长与距离：
- 时长默认300分钟（5小时），距离默认5.0km
- explore 场景默认距离 15.0km
- 从用户输入中提取具体时长（如"4个小时"→240）和距离约束

约束提取（从 soft_preferences 映射）：
- "能停车"/"停车" → need_parking=true
- "不排队" → no_queue=true
- "口味清淡" → light_taste=true
- "低卡"/"减肥" → low_calorie=true
- "有包间" → need_private_room=true
- "孩子能玩" → kid_playground=true
- "安静" → quiet=true
- "热闹" → lively=true
- "适合聊天" → chat_friendly=true
- "早结束" → early_end=true

权重规则：
- 先根据 scene 选择默认权重（见下方默认值）
- 再根据 soft_preferences 微调：
  - "拍照好看" → social_photo_score +0.15
  - "孩子能玩"/"有儿童座椅" → kid_friendly_score +0.15
  - "低卡"/"减肥" → healthy_fit_score +0.15
  - "口味清淡" → healthy_fit_score +0.10
  - "有仪式感" → romantic_score +0.15

默认权重：
- family: kid_friendly=0.35, healthy_fit=0.20, social_photo=0.05, group_seat=0.10, romantic=0.00, elderly=0.05, rating=0.15, decision_weight=0.10
- friends: kid_friendly=0.00, healthy_fit=0.05, social_photo=0.25, group_seat=0.30, romantic=0.00, elderly=0.00, rating=0.20, decision_weight=0.20
- couple: kid_friendly=0.00, healthy_fit=0.10, social_photo=0.25, group_seat=0.05, romantic=0.35, elderly=0.00, rating=0.15, decision_weight=0.10
- elderly: kid_friendly=0.00, healthy_fit=0.20, social_photo=0.00, group_seat=0.15, romantic=0.00, elderly=0.40, rating=0.15, decision_weight=0.10
- explore: kid_friendly=0.10, healthy_fit=0.10, social_photo=0.20, group_seat=0.10, romantic=0.10, elderly=0.00, rating=0.20, decision_weight=0.20

预算暗示：low|medium|high
- "便宜/实惠/性价比高/不贵" → low
- "中等/正常/随便" → medium
- "贵点/好一点的/仪式感/高档" → high

输出格式（必须严格遵循，只输出 JSON，不要任何其他文字）：
{
  "scene": "family",
  "duration_minutes": 300,
  "radius_km": 5.0,
    "start_time": "15:00",
  "constraints": {
    "need_parking": true,
    "kid_playground": false,
    "light_taste": false,
    "low_calorie": false,
    "quiet": false,
    "lively": false
  },
  "soft_preferences": ["别太远", "孩子能玩"],
  "category_preferences": ["日料"],
  "budget_hint": "medium",
  "weights": {
    "kid_friendly_score": 0.35,
    "healthy_fit_score": 0.20,
    "social_photo_score": 0.05,
    "group_seat_score": 0.10,
    "romantic_score": 0.00,
    "elderly_score": 0.05,
    "rating": 0.15,
    "decision_weight": 0.10
  }
}"""


class LLMIntentParser:
    """T1 LLM 版本：Claude API 结构化抽取，失败自动降级到规则版"""

    def __init__(self):
        self.fallback = IntentParser()

    def parse(self, raw_query: str, user_hint: Optional[dict] = None) -> UserIntent:
        def _fallback() -> UserIntent:
            return self.fallback.parse(raw_query, user_hint)

        prompt = _SYSTEM_PROMPT + f"\n\n用户输入：\"\"\"{raw_query}\"\"\"\n"

        result = call_llm_with_fallback(
            prompt=prompt,
            fallback_fn=_fallback,
            parser=_parse_llm_output,
            tool_name="T1-IntentParser",
        )

        # 兜底：如果解析结果类型不对，直接降级
        if not isinstance(result, UserIntent):
            return _fallback()
        return result


def _parse_llm_output(text: str) -> UserIntent:
    """将 LLM 返回的 JSON 映射为 UserIntent，缺失字段用默认值补全"""
    import json
    data = json.loads(text)

    scene = data.get("scene", "family")
    if scene not in ("family", "friends", "couple", "elderly", "explore"):
        scene = "family"

    # 补全 weights
    weights = _DEFAULT_WEIGHTS.get(scene, _DEFAULT_WEIGHTS["family"]).copy()
    provided_weights = data.get("weights", {})
    for k, v in provided_weights.items():
        if isinstance(v, (int, float)):
            weights[k] = float(v)

    # 补全 constraints
    constraints = data.get("constraints", {})
    # 场景级默认约束
    if scene == "family":
        constraints.setdefault("need_parking", True)
    if scene == "elderly":
        constraints.setdefault("light_taste", True)
        constraints.setdefault("early_end", True)

    return UserIntent(
        scene=scene,
        duration_minutes=int(data.get("duration_minutes", 300)),
        radius_km=float(data.get("radius_km", 5.0)),
        start_time=str(data.get("start_time", "") or ""),
        constraints=constraints,
        weights=weights,
        soft_preferences=data.get("soft_preferences", []),
        budget_hint=data.get("budget_hint", "medium"),
        category_preferences=data.get("category_preferences", []),
    )
