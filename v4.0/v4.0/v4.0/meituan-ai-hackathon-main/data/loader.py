import json
import os
from pathlib import Path
from typing import List, Dict, Any, Optional, Tuple

import pandas as pd

from models.schemas import POI, SocialReview


# Excel 中文字段 → 英文字段映射
_EXCEL_FIELD_MAP = {
    "poi_id": "poi_id",
    "行政区": "district",
    "店名": "name",
    "活动名称": "name",
    "一级分类": "category_l1",
    "二级分类": "category_l2",
    "活动类型": "category_l2",
    "适合亲子": "kid_friendly_tag",
    "适合社交": "social_tag",
    "适合约会": "dating_tag",
    "功能标签": "function_tag",
    "氛围标签": "vibe_tag",
    "评分": "rating",
    "人均": "avg_price",
    "人均消费": "avg_price",
    "推荐菜1": "recommend_dishes",
    "推荐菜2": "recommend_dishes",
    "推荐菜3": "recommend_dishes",
    "推荐菜4": "recommend_dishes",
    "推荐菜5": "recommend_dishes",
    "评论标签1": "review_tags",
    "评论标签2": "review_tags",
    "评论标签3": "review_tags",
    "评论标签4": "review_tags",
    "评论标签5": "review_tags",
    "是否有儿童餐": "has_kids_meal",
    "停车是否方便": "parking_easy",
    "是否有停车场": "parking_easy",
    "是否有包间": "has_private_room",
    "可预定-包间": "has_private_room",
    "是否可以携带宠物": "allow_pet",
    "地址": "address",
    "营业时间": "open_time",
    "开放时间": "open_time",
    "预计游玩时长": "suggested_duration",
}

_MULTI_FILE_SOURCES: List[Tuple[str, str]] = [
    ("restaurant", "mt_hackathon_data_restaurant.xlsx"),
    ("free_activity", "mt_hackathon_data_free_activity.xlsx"),
    ("entertainment", "mt_hackathon_data_entertainment.xlsx"),
]


def _parse_bool(val: Any) -> bool:
    """将 Excel 中的 是/否/True/False/1/0 转为 bool"""
    if isinstance(val, bool):
        return val
    if isinstance(val, (int, float)):
        return bool(val)
    if isinstance(val, str):
        return val.strip() in ("是", "Yes", "yes", "Y", "y", "True", "true", "1")
    return False


def _collect_list_fields(row: Dict[str, Any], prefix: str, max_n: int = 5) -> List[str]:
    """收集推荐菜1-5、评论标签1-5 等非空值到列表"""
    result = []
    for i in range(1, max_n + 1):
        key = f"{prefix}{i}"
        val = row.get(key)
        if val and str(val).strip() and str(val).strip() != "nan":
            result.append(str(val).strip())
    return result


def _infer_suggested_duration(category_l1: str, category_l2: str) -> int:
    """根据分类推断建议停留时长（分钟）"""
    if category_l1 == "电影":
        return 150
    if category_l1 == "娱乐":
        return 120
    if category_l2 in {"火锅", "烧烤", "日料", "西餐", "粤菜"}:
        return 120
    if category_l2 in {"轻食", "甜品", "咖啡"}:
        return 60
    return 90


def _infer_activity_source(path: str, explicit: Optional[str] = None) -> str:
    if explicit:
        return explicit
    name = Path(path).name.lower()
    if "restaurant" in name:
        return "restaurant"
    if "free_activity" in name or "free" in name:
        return "free_activity"
    if "entertainment" in name:
        return "entertainment"
    return "local"


def _normalize_function_tag(mapped: Dict[str, Any], activity_source: str) -> None:
    original = str(mapped.get("function_tag", "") or "")
    category_l1 = str(mapped.get("category_l1", "") or "")
    category_l2 = str(mapped.get("category_l2", "") or "")

    if activity_source == "restaurant" or category_l1 in {"餐饮", "美食"}:
        mapped["function_tag"] = "主力消费"
        return
    if activity_source == "free_activity":
        if category_l2 in {"公园", "爬山", "绿道", "湖泊", "滨江", "citywalk", "工业遗址"}:
            mapped["function_tag"] = "开场放电"
        else:
            mapped["function_tag"] = "过渡衔接"
        return
    if activity_source == "entertainment":
        if category_l2 in {"电影院", "KTV", "剧本杀", "密室逃脱", "脱口秀", "剧院"}:
            mapped["function_tag"] = "收尾点缀"
        elif category_l2 in {"展览", "博物馆", "手工坊", "猫咖", "游乐园"}:
            mapped["function_tag"] = "收尾点缀"
        else:
            mapped["function_tag"] = "过渡衔接"
        return
    if original not in {"开场放电", "主力消费", "过渡衔接", "收尾点缀"}:
        mapped["function_tag"] = "主力消费" if category_l1 in {"餐饮", "美食"} else "收尾点缀"


def _normalize_category_l1(mapped: Dict[str, Any], activity_source: str) -> None:
    category_l1 = str(mapped.get("category_l1", "") or "")
    if category_l1 == "美食":
        mapped["category_l1"] = "餐饮"
    elif category_l1 == "休闲娱乐":
        mapped["category_l1"] = "娱乐"
    elif activity_source == "free_activity":
        mapped["category_l1"] = "免费活动"


def _normalize_vibe_tag(mapped: Dict[str, Any]) -> None:
    vibe = str(mapped.get("vibe_tag", "") or "")
    category_l2 = str(mapped.get("category_l2", "") or "")
    if vibe in {"热闹型", "安静型", "打卡型"}:
        return
    text = f"{vibe},{category_l2},{mapped.get('name', '')}"
    if any(word in text for word in ("拍照", "艺术", "梦幻", "观景", "网红", "展览", "画廊", "citywalk")):
        mapped["vibe_tag"] = "打卡型"
    elif any(word in text for word in ("热闹", "活泼", "欢乐", "刺激", "市井", "聚会", "KTV", "火锅", "烧烤")):
        mapped["vibe_tag"] = "热闹型"
    else:
        mapped["vibe_tag"] = "安静型"


def _normalize_scene_tags(mapped: Dict[str, Any], activity_source: str) -> None:
    text = ",".join(str(mapped.get(k, "") or "") for k in ("name", "category_l2", "function_tag", "vibe_tag"))
    if activity_source == "free_activity":
        mapped.setdefault("kid_friendly_tag", True)
        mapped.setdefault("social_tag", True)
        mapped.setdefault("dating_tag", any(word in text for word in ("citywalk", "798", "艺术", "胡同", "滨水")))
        mapped["elderly_tag"] = any(word in text for word in ("公园", "胡同", "绿道", "湿地", "森林"))
        mapped["explore_tag"] = True
    elif activity_source == "restaurant":
        mapped["elderly_tag"] = any(word in text for word in ("粤菜", "早茶", "老字号", "家庭聚餐", "西北菜"))
        mapped["explore_tag"] = False
    elif activity_source == "entertainment":
        mapped["elderly_tag"] = any(word in text for word in ("博物馆", "剧院", "展览"))
        mapped["explore_tag"] = any(word in text for word in ("展览", "博物馆", "剧院", "艺术"))


def _normalize_record(mapped: Dict[str, Any], activity_source: str) -> Dict[str, Any]:
    mapped["activity_source"] = activity_source
    original_id = str(mapped.get("poi_id", "") or "")
    if original_id and not original_id.startswith(("rest_", "free_", "ent_", "amap_")):
        prefix = {"restaurant": "rest", "free_activity": "free", "entertainment": "ent"}.get(activity_source)
        if prefix:
            mapped["poi_id"] = f"{prefix}_{original_id}"

    if activity_source == "free_activity":
        mapped.setdefault("avg_price", 0)
        mapped["is_paid"] = False
        mapped["need_booking"] = "预约" in str(mapped.get("review_tags", "")) or "预约" in str(mapped.get("open_time", ""))
    elif activity_source == "restaurant":
        mapped["is_paid"] = False
        mapped["need_booking"] = bool(mapped.get("has_private_room")) or "聚餐" in str(mapped.get("function_tag", ""))
    elif activity_source == "entertainment":
        mapped["is_paid"] = True
        mapped["need_booking"] = True

    _normalize_category_l1(mapped, activity_source)
    _normalize_function_tag(mapped, activity_source)
    _normalize_vibe_tag(mapped)
    _normalize_scene_tags(mapped, activity_source)
    return mapped


def _fill_derived_scores(poi_dict: Dict[str, Any]) -> Dict[str, Any]:
    """
    当数据缺少语义增强分数时，基于已有字段规则计算临时分数。
    数据后续补充这些字段后，此函数将自然失效（已有值直接保留）。
    """
    def _get(key: str, default: Any = None):
        return poi_dict.get(key, default)

    # 辅助判断
    c1 = _get("category_l1", "")
    c2 = _get("category_l2", "")
    vibe = _get("vibe_tag", "")
    kid = _get("kid_friendly_tag", False)
    social = _get("social_tag", False)
    dating = _get("dating_tag", False)
    parking = _get("parking_easy", False)
    kids_meal = _get("has_kids_meal", False)
    private_room = _get("has_private_room", False)

    # kid_friendly_score
    if "kid_friendly_score" not in poi_dict or poi_dict["kid_friendly_score"] == 0.0:
        score = 0.3
        if kid:
            score += 0.3
        if kids_meal:
            score += 0.2
        if parking:
            score += 0.2
        poi_dict["kid_friendly_score"] = min(round(score, 2), 1.0)

    # healthy_fit_score
    if "healthy_fit_score" not in poi_dict or poi_dict["healthy_fit_score"] == 0.0:
        score = 0.3
        if c2 in {"轻食", "粤菜", "西餐", "日料"}:
            score += 0.3
        if vibe == "安静型":
            score += 0.2
        poi_dict["healthy_fit_score"] = min(round(score, 2), 1.0)

    # social_photo_score
    if "social_photo_score" not in poi_dict or poi_dict["social_photo_score"] == 0.0:
        score = 0.3
        if social:
            score += 0.3
        if vibe in {"打卡型", "热闹型"}:
            score += 0.2
        if dating:
            score += 0.2
        poi_dict["social_photo_score"] = min(round(score, 2), 1.0)

    # group_seat_score
    if "group_seat_score" not in poi_dict or poi_dict["group_seat_score"] == 0.0:
        score = 0.3
        if social:
            score += 0.3
        if private_room:
            score += 0.2
        if vibe == "热闹型":
            score += 0.2
        poi_dict["group_seat_score"] = min(round(score, 2), 1.0)

    # romantic_score
    if "romantic_score" not in poi_dict or poi_dict["romantic_score"] == 0.0:
        score = 0.3
        if dating:
            score += 0.3
        if vibe in {"安静型", "打卡型"}:
            score += 0.2
        if c2 in {"日料", "西餐", "甜品"}:
            score += 0.2
        poi_dict["romantic_score"] = min(round(score, 2), 1.0)

    # elderly_score
    if "elderly_score" not in poi_dict or poi_dict["elderly_score"] == 0.0:
        score = 0.3
        if c2 in {"粤菜", "轻食", "早茶"}:
            score += 0.3
        if parking:
            score += 0.2
        if vibe == "安静型":
            score += 0.2
        poi_dict["elderly_score"] = min(round(score, 2), 1.0)

    # decision_weight
    if "decision_weight" not in poi_dict or poi_dict["decision_weight"] == 0.5:
        rating = _get("rating", 4.0)
        avg_price = _get("avg_price", 100)
        score = 0.5 + (rating - 4.0) * 0.1 - (avg_price - 100) * 0.001
        poi_dict["decision_weight"] = round(max(0.1, min(1.0, score)), 3)

    return poi_dict


def load_poi_db(path: Optional[str] = None, activity_source: Optional[str] = None) -> List[POI]:
    """
    加载 POI 数据。
    支持 .xlsx / .json。
    自动映射中文字段、转换类型、填充缺失字段、计算派生分数。
    """
    if path is None:
        # 默认查找项目根目录下的 Excel
        candidates = [
            "mt_hackathon_data_demo30.xlsx",
            "data/mt_hackathon_data_demo30.xlsx",
            "../mt_hackathon_data_demo30.xlsx",
        ]
        for c in candidates:
            if os.path.exists(c):
                path = c
                break
        if path is None:
            raise FileNotFoundError("未找到 POI 数据文件，请显式传入 path")

    path_obj = Path(path)
    if not path_obj.exists():
        raise FileNotFoundError(f"POI 数据文件不存在: {path}")

    raw_records: List[Dict[str, Any]] = []

    if path_obj.suffix.lower() in (".xlsx", ".xls"):
        df = pd.read_excel(path)
        # 替换 nan 为 None
        df = df.where(pd.notnull(df), None)
        raw_records = df.to_dict(orient="records")
    elif path_obj.suffix.lower() == ".json":
        with open(path, "r", encoding="utf-8") as f:
            raw_records = json.load(f)
    else:
        raise ValueError(f"不支持的文件格式: {path_obj.suffix}")

    poi_list: List[POI] = []
    source_name = _infer_activity_source(path, activity_source)
    for row in raw_records:
        mapped: Dict[str, Any] = {}

        # 遍历 Excel 原始字段，做映射
        for raw_key, raw_val in row.items():
            if raw_val is None:
                continue
            # 如果是已知的布尔字段，做转换
            if raw_key in {
                "适合亲子", "适合社交", "适合约会", "是否有儿童餐", "停车是否方便",
                "是否有停车场", "是否有包间", "可预定-包间", "是否可以携带宠物",
                "是否需要预约", "是否地铁直达", "是否有厕所", "是否有便利店/售货机",
                "是否有休息区/长椅", "是否有团购券", "是否有优惠套餐",
            }:
                if raw_key in _EXCEL_FIELD_MAP:
                    mapped[_EXCEL_FIELD_MAP[raw_key]] = _parse_bool(raw_val)
                else:
                    mapped[raw_key] = _parse_bool(raw_val)
            elif raw_key in {"评分"}:
                try:
                    mapped[_EXCEL_FIELD_MAP[raw_key]] = float(raw_val)
                except (ValueError, TypeError):
                    mapped[_EXCEL_FIELD_MAP[raw_key]] = 4.0
            elif raw_key in {"人均", "人均消费"}:
                try:
                    mapped[_EXCEL_FIELD_MAP[raw_key]] = int(float(raw_val))
                except (ValueError, TypeError):
                    mapped[_EXCEL_FIELD_MAP[raw_key]] = 100
            elif raw_key in {"预计游玩时长"}:
                try:
                    mapped[_EXCEL_FIELD_MAP[raw_key]] = int(float(raw_val))
                except (ValueError, TypeError):
                    mapped[_EXCEL_FIELD_MAP[raw_key]] = 120
            elif raw_key.startswith("推荐菜"):
                # 收集到列表
                if "recommend_dishes" not in mapped:
                    mapped["recommend_dishes"] = []
                if str(raw_val).strip() and str(raw_val).strip() != "nan":
                    mapped["recommend_dishes"].append(str(raw_val).strip())
            elif raw_key.startswith("评论标签"):
                if "review_tags" not in mapped:
                    mapped["review_tags"] = []
                if str(raw_val).strip() and str(raw_val).strip() != "nan":
                    mapped["review_tags"].append(str(raw_val).strip())
            elif raw_key in _EXCEL_FIELD_MAP:
                mapped[_EXCEL_FIELD_MAP[raw_key]] = raw_val
            else:
                # 未知字段直接透传（方便后续数据新增字段无需改代码）
                mapped[raw_key] = raw_val

        # 确保 recommend_dishes / review_tags 存在
        if "recommend_dishes" not in mapped:
            mapped["recommend_dishes"] = []
        if "review_tags" not in mapped:
            mapped["review_tags"] = []

        # 推断 suggested_duration（如果数据没给）
        if "suggested_duration" not in mapped:
            mapped["suggested_duration"] = _infer_suggested_duration(
                mapped.get("category_l1", ""), mapped.get("category_l2", "")
            )

        mapped = _normalize_record(mapped, source_name)

        # 填充派生语义分数
        mapped = _fill_derived_scores(mapped)

        # 构造 POI（Pydantic 会自动处理缺失字段的默认值）
        try:
            poi = POI(**mapped)
            poi_list.append(poi)
        except Exception as e:
            # 某行异常不阻断整体，打印警告跳过
            print(f"[loader warning] 跳过异常行 {mapped.get('poi_id', '?')}: {e}")
            continue

    return poi_list


def load_activity_poi_db() -> List[POI]:
    """加载拆分后的餐饮 / 免费活动 / 娱乐三份数据，并统一为 POI 列表。"""
    poi_list: List[POI] = []
    found_any = False
    for source, path in _MULTI_FILE_SOURCES:
        if os.path.exists(path):
            found_any = True
            poi_list.extend(load_poi_db(path, activity_source=source))
    if found_any:
        return poi_list
    return load_poi_db()


def load_social_db(path: Optional[str] = None) -> Dict[str, List[SocialReview]]:
    """
    加载社交评价 Mock 库。
    若文件不存在，返回空 dict（T2.5 会自行处理兜底）。
    """
    if path is None:
        path = "data/social_db.json"

    if not os.path.exists(path):
        return {}

    with open(path, "r", encoding="utf-8") as f:
        data = json.load(f)

    result: Dict[str, List[SocialReview]] = {}
    for poi_id, reviews in data.items():
        result[poi_id] = [SocialReview(**r) for r in reviews]
    return result
