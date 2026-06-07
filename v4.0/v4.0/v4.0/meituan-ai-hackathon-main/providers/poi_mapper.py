"""高德 POI 到项目 POI 模型的映射。"""
from __future__ import annotations

import hashlib
from typing import Any, Dict, List, Optional

from models.schemas import POI


DINING_KEYWORDS = ("餐饮", "中餐", "火锅", "烧烤", "西餐", "日本", "咖啡", "甜品", "快餐")
ENTERTAINMENT_KEYWORDS = ("体育休闲", "影剧院", "电影院", "博物馆", "展览", "风景名胜", "公园", "游乐")


def amap_poi_to_model(raw: Dict[str, Any], keyword: str = "") -> Optional[POI]:
    name = _as_text(raw.get("name"))
    if not name:
        return None

    location = _as_text(raw.get("location"))
    longitude, latitude = _parse_location(location)
    type_text = _as_text(raw.get("type"))
    category_l1, category_l2 = _infer_categories(type_text, keyword)
    tags = _infer_tags(name, type_text, category_l1, category_l2, keyword)
    biz_ext = raw.get("biz_ext") if isinstance(raw.get("biz_ext"), dict) else {}

    poi_id = "amap_" + hashlib.md5(_as_text(raw.get("id"), name).encode("utf-8")).hexdigest()[:10]
    rating = _safe_float(biz_ext.get("rating"), 4.2)
    avg_price = int(_safe_float(biz_ext.get("cost"), _default_price(category_l2)))
    open_time = _first_non_empty(
        raw.get("opentime_today"),
        raw.get("opentime"),
        biz_ext.get("opentime"),
        "09:00-22:00",
    )

    return POI(
        poi_id=poi_id,
        name=name,
        district=_as_text(raw.get("adname")),
        category_l1=category_l1,
        category_l2=category_l2,
        kid_friendly_tag=tags["kid_friendly_tag"],
        social_tag=tags["social_tag"],
        dating_tag=tags["dating_tag"],
        elderly_tag=tags["elderly_tag"],
        explore_tag=True,
        function_tag=tags["function_tag"],
        vibe_tag=tags["vibe_tag"],
        rating=rating,
        avg_price=avg_price,
        recommend_dishes=[],
        review_tags=_review_tags(raw, type_text, keyword),
        has_kids_meal=tags["kid_friendly_tag"] and category_l1 == "餐饮",
        parking_easy=False,
        has_private_room=False,
        allow_pet=False,
        is_paid=category_l1 in {"娱乐", "电影"},
        need_booking=category_l1 in {"餐饮", "电影", "娱乐"},
        open_time=open_time,
        suggested_duration=_suggested_duration(category_l1, category_l2),
        address=_as_text(raw.get("address"), _as_text(raw.get("pname")) + _as_text(raw.get("adname"))),
        source="amap",
        source_id=_as_text(raw.get("id")),
        location=location,
        longitude=longitude,
        latitude=latitude,
        adcode=_as_text(raw.get("adcode")),
        business_hours=open_time,
        amap_type=type_text,
        distance_m=_safe_int(raw.get("distance"), 0),
        kid_friendly_score=1.0 if tags["kid_friendly_tag"] else 0.35,
        healthy_fit_score=_healthy_score(category_l2, tags["vibe_tag"]),
        social_photo_score=0.9 if tags["vibe_tag"] == "打卡型" else (0.75 if tags["social_tag"] else 0.35),
        group_seat_score=0.75 if tags["social_tag"] else 0.35,
        romantic_score=0.9 if tags["dating_tag"] else 0.35,
        elderly_score=0.85 if tags["elderly_tag"] else 0.35,
        decision_weight=round(min(1.0, 0.45 + (rating - 4.0) * 0.12), 3),
    )


def dedupe_pois(pois: List[POI]) -> List[POI]:
    seen = set()
    result = []
    for poi in pois:
        key = (poi.source, poi.source_id) if poi.source_id else ("name", poi.name, poi.address)
        if key in seen:
            continue
        seen.add(key)
        result.append(poi)
    return result


def _infer_categories(type_text: str, keyword: str) -> tuple[str, str]:
    text = f"{type_text};{keyword}"
    if any(k in text for k in DINING_KEYWORDS):
        return "餐饮", _match_l2(text, {
            "火锅": ("火锅",),
            "日料": ("日本", "日式", "寿司", "日料"),
            "烧烤": ("烧烤",),
            "西餐": ("西餐", "披萨"),
            "甜品": ("甜品", "饮品"),
            "咖啡": ("咖啡",),
            "粤菜": ("粤菜", "广东"),
        }, "餐饮")
    if "电影" in text or "影城" in text or "影剧院" in text:
        return "电影", "影城"
    if any(k in text for k in ENTERTAINMENT_KEYWORDS):
        return "娱乐", _match_l2(text, {
            "展览": ("展览", "博物馆", "美术馆"),
            "公园": ("公园", "风景名胜"),
            "游乐": ("游乐", "亲子", "儿童"),
            "运动": ("体育", "健身", "运动"),
        }, "娱乐")
    return "娱乐", keyword or "休闲"


def _infer_tags(name: str, type_text: str, category_l1: str, category_l2: str, keyword: str) -> Dict[str, Any]:
    text = f"{name};{type_text};{keyword}"
    kid = any(k in text for k in ("儿童", "亲子", "乐园", "公园", "披萨", "自助", "海底捞"))
    dating = any(k in text for k in ("西餐", "日料", "咖啡", "甜品", "展览", "美术馆", "电影"))
    social = category_l1 in {"餐饮", "娱乐", "电影"} and category_l2 not in {"轻食"}
    elderly = any(k in text for k in ("粤菜", "茶", "公园", "博物馆")) or category_l2 in {"粤菜", "公园"}

    if category_l1 == "餐饮":
        function_tag = "主力消费"
    elif category_l2 in {"咖啡", "甜品"}:
        function_tag = "收尾点缀"
    elif category_l2 in {"展览", "公园", "影城", "游乐"}:
        function_tag = "收尾点缀"
    else:
        function_tag = "过渡衔接"

    if any(k in text for k in ("展览", "美术馆", "咖啡", "甜品", "景区")):
        vibe = "打卡型"
    elif category_l2 in {"火锅", "烧烤", "餐饮", "影城", "游乐"}:
        vibe = "热闹型"
    else:
        vibe = "安静型"

    return {
        "kid_friendly_tag": kid,
        "social_tag": social,
        "dating_tag": dating,
        "elderly_tag": elderly,
        "function_tag": function_tag,
        "vibe_tag": vibe,
    }


def _review_tags(raw: Dict[str, Any], type_text: str, keyword: str) -> List[str]:
    tags = ["高德实时地点"]
    if keyword:
        tags.append(keyword)
    if type_text:
        tags.append(type_text.split(";")[0])
    if raw.get("distance"):
        tags.append(f"距你约{raw.get('distance')}米")
    return tags[:5]


def _match_l2(text: str, mapping: Dict[str, tuple[str, ...]], default: str) -> str:
    for label, words in mapping.items():
        if any(word in text for word in words):
            return label
    return default


def _parse_location(location: str) -> tuple[float, float]:
    try:
        lng, lat = location.split(",", 1)
        return float(lng), float(lat)
    except (ValueError, AttributeError):
        return 0.0, 0.0


def _suggested_duration(category_l1: str, category_l2: str) -> int:
    if category_l1 == "电影":
        return 150
    if category_l2 in {"展览", "公园", "游乐"}:
        return 120
    if category_l1 == "餐饮":
        return 120
    if category_l2 in {"咖啡", "甜品"}:
        return 60
    return 90


def _default_price(category_l2: str) -> int:
    return {
        "火锅": 130,
        "日料": 160,
        "烧烤": 120,
        "西餐": 150,
        "粤菜": 130,
        "咖啡": 45,
        "甜品": 50,
        "影城": 70,
        "展览": 120,
        "公园": 30,
    }.get(category_l2, 100)


def _healthy_score(category_l2: str, vibe: str) -> float:
    score = 0.35
    if category_l2 in {"粤菜", "日料", "西餐", "咖啡"}:
        score += 0.25
    if vibe == "安静型":
        score += 0.2
    return round(min(score, 1.0), 2)


def _safe_float(value: Any, default: float) -> float:
    try:
        if value in (None, "", "[]"):
            return default
        return float(value)
    except (TypeError, ValueError):
        return default


def _safe_int(value: Any, default: int) -> int:
    try:
        if value in (None, "", "[]"):
            return default
        return int(float(value))
    except (TypeError, ValueError):
        return default


def _as_text(value: Any, default: str = "") -> str:
    if value in (None, [], "[]"):
        return default
    return str(value).strip()


def _first_non_empty(*values: Any) -> str:
    for value in values:
        text = _as_text(value)
        if text:
            return text
    return ""
