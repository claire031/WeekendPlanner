import re
from typing import Optional

from models.schemas import UserIntent


# 场景关键词映射
_SCENE_KEYWORDS = {
    "family": ["孩子", "老婆", "带娃", "亲子", "家庭", "5岁", "宝宝", "小孩", "全家"],
    "friends": ["朋友", "兄弟", "姐妹", "聚会", "4个人", "男生", "女生", "哥们", "闺蜜"],
    "couple": ["约会", "女朋友", "男朋友", "二人世界", "纪念日", "情侣", "老婆"],
    "elderly": ["爸妈", "父母", "长辈", "老人", "带他们", "爷爷", "奶奶"],
    "explore": ["远点", "没去过", "探索", "跨区", "远一点", "远一些"],
}

# 品类偏好关键词映射
_CATEGORY_KEYWORDS = {
    "日料": ["日料", "寿司", "刺身", "居酒屋", "烧鸟", "日式"],
    "火锅": ["火锅", "涮肉", "串串", "麻辣烫"],
    "烧烤": ["烧烤", "烤串", "烤肉", "BBQ"],
    "川菜": ["川菜", "麻辣", "火锅", "串串"],
    "粤菜": ["粤菜", "早茶", "茶餐厅", "广东菜"],
    "西餐": ["西餐", "牛排", "意大利面", "汉堡", "披萨"],
    "轻食": ["轻食", "沙拉", "简餐", "健康餐"],
    "咖啡": ["咖啡", "咖啡馆", "下午茶"],
    "甜品": ["甜品", "蛋糕", "冰淇淋", "糖水"],
    "电影": ["电影", "影城", "看片", "IMAX"],
    "展览": ["展览", "看展", "美术馆", "博物馆"],
    "KTV": ["KTV", "唱歌", " karaoke"],
}

# 时长关键词映射（分钟）
_DURATION_KEYWORDS = {
    "下午": 240,
    "半天": 240,
    "几小时": 240,
    "四五个小时": 270,
    "五六个小时": 330,
    "4-6小时": 300,
    "4到6小时": 300,
    "6-8小时": 420,
    "全天": 480,
}

# 距离关键词映射
_DISTANCE_KEYWORDS = {
    "别太远": 5.0,
    "近点": 3.0,
    "附近": 3.0,
    "周边": 5.0,
    "远点": 10.0,
    "远一点": 10.0,
    "跨区": 15.0,
    "全天": 15.0,
}

# 预算关键词
_BUDGET_HINTS = {
    "便宜": "low",
    "实惠": "low",
    "性价比高": "low",
    "不贵": "low",
    "中等": "medium",
    "正常": "medium",
    "随便": "medium",
    "贵点": "high",
    "好一点的": "high",
    "仪式感": "high",
    "高档": "high",
}

# 软偏好关键词
_SOFT_PREFERENCES = [
    "别太远", "不要太累", "有仪式感", "拍照好看", "安静", "热闹",
    "适合聊天", "孩子能玩", "能停车", "不排队", "口味清淡", "低卡",
    "减肥", "有儿童座椅", "有包间", "早结束",
]

# 各场景的默认权重向量（T2 精排用）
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


class IntentParser:
    """
    T1: 意图解析器
    将用户自然语言输入解析为结构化意图 + 场景权重向量
    """

    def parse(self, raw_query: str, user_hint: Optional[dict] = None) -> UserIntent:
        query = raw_query.lower()
        user_hint = user_hint or {}

        # 1. 场景识别
        scene = self._detect_scene(query)

        # 2. 提取时长
        duration = self._extract_duration(query)

        # 3. 提取距离
        radius = self._extract_radius(query, scene)

        # 4. 提取开始时间
        start_time = self._extract_start_time(query, user_hint)

        # 5. 提取预算暗示
        budget = self._extract_budget(query)

        # 6. 提取软偏好
        soft_prefs = self._extract_soft_preferences(query)

        # 7. 提取品类偏好
        category_prefs = self._extract_categories(query)

        # 8. 提取约束（从软偏好中解析结构化约束）
        constraints = self._build_constraints(soft_prefs, scene)

        # 9. 组装权重
        weights = _DEFAULT_WEIGHTS.get(scene, _DEFAULT_WEIGHTS["family"]).copy()

        # 根据软偏好微调权重
        weights = self._adjust_weights_by_preferences(weights, soft_prefs)

        intent = UserIntent(
            scene=scene,
            duration_minutes=duration,
            radius_km=radius,
            start_time=start_time,
            constraints=constraints,
            weights=weights,
            soft_preferences=soft_prefs,
            budget_hint=budget,
            category_preferences=category_prefs,
        )
        return intent

    def _extract_start_time(self, query: str, user_hint: Optional[dict] = None) -> str:
        """提取用户期望的开始时间；未命中则返回空串，交给推荐器动态兜底。"""
        hint = user_hint or {}
        explicit = hint.get("start_time") or hint.get("preferred_start_time")
        if explicit:
            normalized = self._normalize_time_text(str(explicit))
            if normalized:
                return normalized

        direct_match = re.search(r'(?<!\d)(\d{1,2}):(\d{2})(?!\d)', query)
        if direct_match:
            return self._normalize_time_parts(int(direct_match.group(1)), int(direct_match.group(2)), None)

        # 精确时间：X点X分 格式
        clock_match = re.search(r'(上午|早上|清晨|凌晨|中午|下午|傍晚|晚上|今晚|夜里|夜间)?\s*(\d{1,2})点(?:(半)|(\d{1,2})分?)?', query)
        if clock_match:
            prefix = clock_match.group(1) or ""
            hour = int(clock_match.group(2))
            minute = 30 if clock_match.group(3) else int(clock_match.group(4) or 0)
            return self._normalize_time_parts(hour, minute, prefix)

        # 餐次关键词推断（精确，行程从餐前30分钟开始）
        if any(kw in query for kw in ["吃晚饭", "晚餐", "今晚吃", "晚上吃", "吃个晚", "吃顿晚"]):
            return "17:30"
        if any(kw in query for kw in ["吃午饭", "午餐", "中午吃", "吃个午", "吃顿午"]):
            return "11:30"
        if any(kw in query for kw in ["吃早饭", "早餐", "早上吃"]):
            return "08:30"
        if "下午茶" in query:
            return "14:30"

        # 时段词推断（宽泛，没有精确时间时兜底）
        if any(kw in query for kw in ["今晚", "晚上", "傍晚", "夜里", "夜间"]):
            return "17:30"
        if "下午" in query:
            return "14:00"
        if "中午" in query:
            return "11:30"
        if any(kw in query for kw in ["上午", "早上", "清晨"]):
            return "09:00"

        return ""

    def _normalize_time_text(self, value: str) -> str:
        """把显式时间文本规范为 HH:MM。"""
        value = value.strip()
        if not value:
            return ""

        if re.fullmatch(r'\d{1,2}:\d{2}', value):
            hour_str, minute_str = value.split(':', 1)
            return self._normalize_time_parts(int(hour_str), int(minute_str), None)

        match = re.search(r'(上午|早上|清晨|凌晨|中午|下午|傍晚|晚上|今晚|夜里|夜间)?\s*(\d{1,2})点(?:(半)|(\d{1,2})分?)?', value)
        if not match:
            return ""
        prefix = match.group(1) or ""
        hour = int(match.group(2))
        minute = 30 if match.group(3) else int(match.group(4) or 0)
        return self._normalize_time_parts(hour, minute, prefix)

    def _normalize_time_parts(self, hour: int, minute: int, prefix: Optional[str]) -> str:
        if minute < 0 or minute >= 60:
            return ""

        prefix = prefix or ""
        if prefix in {"下午", "傍晚", "晚上", "今晚", "夜里", "夜间"} and hour < 12:
            hour += 12
        elif prefix == "中午" and hour == 0:
            hour = 12
        elif prefix in {"上午", "早上", "清晨", "凌晨"} and hour == 12:
            hour = 0

        if hour < 0 or hour >= 24:
            return ""
        return f"{hour:02d}:{minute:02d}"

    def _detect_scene(self, query: str) -> str:
        """关键词匹配判断 scene，命中多个时按优先级取最高"""
        # 预处理：把"女朋友"/"男朋友"替换为占位符，避免"朋友"被误计入 friends
        query_for_match = query.replace("女朋友", "【伴侣】").replace("男朋友", "【伴侣】")

        scores = {k: 0 for k in _SCENE_KEYWORDS}
        for scene, keywords in _SCENE_KEYWORDS.items():
            for kw in keywords:
                if kw in query_for_match:
                    scores[scene] += 1

        # 特判："老婆" + "孩子" → family（而非 couple）
        if "老婆" in query and ("孩子" in query or "娃" in query or "5岁" in query):
            scores["family"] += 5

        # 特判："女朋友"/"男朋友" 直接加强 couple
        if "女朋友" in query or "男朋友" in query:
            scores["couple"] += 3

        if max(scores.values(), default=0) == 0:
            return "family"  # 默认兜底

        return max(scores, key=scores.get)

    def _extract_duration(self, query: str) -> int:
        """提取时长，默认 300 分钟（5 小时）"""
        for kw, minutes in _DURATION_KEYWORDS.items():
            if kw in query:
                return minutes
        # 正则匹配 "X个小时" / "X小时"
        m = re.search(r'(\d+)[\-到\~]?(\d+)?\s*个?小时', query)
        if m:
            if m.group(2):
                return (int(m.group(1)) + int(m.group(2))) * 30
            return int(m.group(1)) * 60
        return 300

    def _extract_radius(self, query: str, scene: str) -> float:
        """提取距离约束"""
        for kw, km in _DISTANCE_KEYWORDS.items():
            if kw in query:
                return km
        # explore 场景默认 10km+
        if scene == "explore":
            return 15.0
        return 5.0

    def _extract_budget(self, query: str) -> str:
        """提取预算暗示"""
        for kw, level in _BUDGET_HINTS.items():
            if kw in query:
                return level
        return "medium"

    def _extract_soft_preferences(self, query: str) -> list:
        """提取软偏好关键词"""
        result = []
        for pref in _SOFT_PREFERENCES:
            if pref in query:
                result.append(pref)
        return result

    def _build_constraints(self, soft_prefs: list, scene: str) -> dict:
        """从软偏好和场景构建结构化约束"""
        constraints = {}
        if "能停车" in soft_prefs or "停车" in soft_prefs:
            constraints["need_parking"] = True
        if "不排队" in soft_prefs:
            constraints["no_queue"] = True
        if "口味清淡" in soft_prefs:
            constraints["light_taste"] = True
        if "低卡" in soft_prefs or "减肥" in soft_prefs:
            constraints["low_calorie"] = True
        if "有包间" in soft_prefs:
            constraints["need_private_room"] = True
        if "孩子能玩" in soft_prefs:
            constraints["kid_playground"] = True
        if "安静" in soft_prefs:
            constraints["quiet"] = True
        if "热闹" in soft_prefs:
            constraints["lively"] = True
        if "适合聊天" in soft_prefs:
            constraints["chat_friendly"] = True
        if "早结束" in soft_prefs:
            constraints["early_end"] = True

        # 场景级默认约束
        if scene == "family":
            constraints.setdefault("need_parking", True)
        if scene == "elderly":
            constraints.setdefault("light_taste", True)
            constraints.setdefault("early_end", True)

        return constraints

    def _adjust_weights_by_preferences(self, weights: dict, soft_prefs: list) -> dict:
        """根据软偏好微调权重"""
        if "拍照好看" in soft_prefs:
            weights["social_photo_score"] = weights.get("social_photo_score", 0) + 0.15
        if "孩子能玩" in soft_prefs or "有儿童座椅" in soft_prefs:
            weights["kid_friendly_score"] = weights.get("kid_friendly_score", 0) + 0.15
        if "低卡" in soft_prefs or "减肥" in soft_prefs:
            weights["healthy_fit_score"] = weights.get("healthy_fit_score", 0) + 0.15
        if "口味清淡" in soft_prefs:
            weights["healthy_fit_score"] = weights.get("healthy_fit_score", 0) + 0.10
        if "有仪式感" in soft_prefs:
            weights["romantic_score"] = weights.get("romantic_score", 0) + 0.15

        # 归一化（使总和不超过 1.5 即可，T2 精排时直接乘）
        return weights

    def _extract_categories(self, query: str) -> list:
        """提取品类偏好关键词"""
        result = []
        for category, keywords in _CATEGORY_KEYWORDS.items():
            for kw in keywords:
                if kw in query:
                    if category not in result:
                        result.append(category)
                    break
        return result
