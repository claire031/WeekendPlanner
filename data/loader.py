import json
import os
from pathlib import Path
from typing import List, Dict, Any, Optional

import pandas as pd

from models.schemas import POI, SocialReview


# Excel 中文字段 → 英文字段映射
_EXCEL_FIELD_MAP = {
    "poi_id": "poi_id",
    "行政区": "district",
    "店名": "name",
    "一级分类": "category_l1",
    "二级分类": "category_l2",
    "适合亲子": "kid_friendly_tag",
    "适合社交": "social_tag",
    "适合约会": "dating_tag",
    "功能标签": "function_tag",
    "氛围标签": "vibe_tag",
    "评分": "rating",
    "人均": "avg_price",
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
    "是否有包间": "has_private_room",
    "是否可以携带宠物": "allow_pet",
    "地址": "address",
}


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


def load_poi_db(path: Optional[str] = None) -> List[POI]:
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
    for row in raw_records:
        mapped: Dict[str, Any] = {}

        # 遍历 Excel 原始字段，做映射
        for raw_key, raw_val in row.items():
            if raw_val is None:
                continue
            # 如果是已知的布尔字段，做转换
            if raw_key in {"适合亲子", "适合社交", "适合约会", "是否有儿童餐", "停车是否方便", "是否有包间", "是否可以携带宠物"}:
                mapped[_EXCEL_FIELD_MAP[raw_key]] = _parse_bool(raw_val)
            elif raw_key in {"评分"}:
                try:
                    mapped[_EXCEL_FIELD_MAP[raw_key]] = float(raw_val)
                except (ValueError, TypeError):
                    mapped[_EXCEL_FIELD_MAP[raw_key]] = 4.0
            elif raw_key in {"人均"}:
                try:
                    mapped[_EXCEL_FIELD_MAP[raw_key]] = int(float(raw_val))
                except (ValueError, TypeError):
                    mapped[_EXCEL_FIELD_MAP[raw_key]] = 100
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
