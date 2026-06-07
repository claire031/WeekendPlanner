"""百度地图 Place API 客户端，用于 T2.5 社交热度信号。"""
from __future__ import annotations

import asyncio
import re
import time
from typing import Any, Dict, Optional, Tuple
from urllib.parse import urlencode
from urllib.request import urlopen

from config.baidu_config import (
    BAIDU_CACHE_TTL_SECONDS,
    BAIDU_DEFAULT_REGION,
    BAIDU_MAP_AUTH_TOKEN,
    BAIDU_MAP_AK,
    BAIDU_PAGE_SIZE,
    BAIDU_TIMEOUT,
    ENABLE_BAIDU_SOCIAL,
)
from models.schemas import POI


class BaiduPlaceClient:
    """封装百度 Place 搜索，失败时返回 None，不阻断推荐链路。"""

    base_url = "https://api.map.baidu.com"

    def __init__(self, auth_token: Optional[str] = None, ak: Optional[str] = None):
        self.auth_token = auth_token or BAIDU_MAP_AUTH_TOKEN
        self.ak = ak or BAIDU_MAP_AK
        self.enabled = ENABLE_BAIDU_SOCIAL and bool(self.auth_token or self.ak)
        self.mode = "agent_plan" if self.auth_token else "place_v2"
        self._cache: Dict[str, Tuple[float, Optional[Dict[str, Any]]]] = {}

    async def lookup_social_signal(
        self,
        poi: POI,
        region: str = BAIDU_DEFAULT_REGION,
    ) -> Optional[Dict[str, Any]]:
        """按 POI 名称检索百度 Place，提取评分/评论/热度信号。"""
        if not self.enabled or not poi.name:
            return None

        cache_key = f"{region}|{poi.name}|{poi.address}"
        cached = self._get_cache(cache_key)
        if cached is not _CACHE_MISS:
            return cached

        try:
            data = await self.search(query=poi.name, region=region)
        except Exception as e:
            print(f"[baidu warning] place search failed poi={poi.name}: {e}")
            self._set_cache(cache_key, None)
            return None

        result = self._best_match(poi, data.get("results") or [])
        signal = self._extract_signal(result) if result else None
        self._set_cache(cache_key, signal)
        return signal

    async def search(self, query: str, region: str = BAIDU_DEFAULT_REGION) -> Dict[str, Any]:
        if self.auth_token:
            return await self.search_agent_plan(query=query, region=region)
        return await self.search_place_v2(query=query, region=region)

    async def search_agent_plan(self, query: str, region: str = BAIDU_DEFAULT_REGION) -> Dict[str, Any]:
        params = {
            "user_raw_request": f"查找{region}{query}，返回评分、评论、图片和热度信息",
            "region": region,
            "sort": "relevance",
        }
        url = f"{self.base_url}/agent_plan/v1/place?{urlencode(params)}"
        headers = {"Authorization": f"Bearer {self.auth_token}"}
        return await asyncio.to_thread(self._fetch_json, url, headers)

    async def search_place_v2(self, query: str, region: str = BAIDU_DEFAULT_REGION) -> Dict[str, Any]:
        params = {
            "query": query,
            "region": region,
            "scope": 2,
            "output": "json",
            "ak": self.ak,
            "page_size": BAIDU_PAGE_SIZE,
            "page_num": 0,
            "region_limit": "false",
        }
        url = f"{self.base_url}/place/v2/search?{urlencode(params)}"
        return await asyncio.to_thread(self._fetch_json, url)

    def _fetch_json(self, url: str, headers: Optional[Dict[str, str]] = None) -> Dict[str, Any]:
        import json
        from urllib.request import Request

        request = Request(url, headers=headers or {})
        with urlopen(request, timeout=BAIDU_TIMEOUT) as resp:
            raw = resp.read().decode("utf-8")
        data = json.loads(raw)
        if data.get("message") == "ok" and isinstance(data.get("results"), list):
            return data
        status = str(data.get("status", ""))
        if status not in ("0", "OK"):
            return {"status": status, "results": []}
        return data

    def _best_match(self, poi: POI, results: list) -> Optional[Dict[str, Any]]:
        if not results:
            return None

        poi_name = self._normalize_name(poi.name)
        poi_address = self._normalize_name(poi.address)

        def score(item: Dict[str, Any]) -> int:
            name = self._normalize_name(str(item.get("name", "")))
            address = self._normalize_name(str(item.get("address", "")))
            value = 0
            if poi_name and name:
                if poi_name == name:
                    value += 100
                elif poi_name in name or name in poi_name:
                    value += 70
            if poi_address and address and (poi_address in address or address in poi_address):
                value += 20
            if item.get("detail_info"):
                value += 5
            return value

        ranked = sorted(results, key=score, reverse=True)
        best = ranked[0]
        return best if score(best) >= 20 else None

    def _extract_signal(self, result: Dict[str, Any]) -> Dict[str, Any]:
        detail = result.get("detail_info") if isinstance(result.get("detail_info"), dict) else {}
        comments = result.get("comments") if isinstance(result.get("comments"), list) else []
        rating = self._safe_float(
            detail.get("overall_rating")
            or result.get("overall_rating")
            or self._avg_comment_rating(comments)
        )
        comment_num = self._safe_int(detail.get("comment_num") or result.get("comment_num") or len(comments))
        image_num = self._safe_int(detail.get("image_num") or result.get("image_num") or self._comment_image_count(comments))
        favorite_num = self._safe_int(detail.get("favorite_num") or result.get("favorite_num"))
        checkin_num = self._safe_int(detail.get("checkin_num") or result.get("checkin_num"))
        heat_score = self._heat_score(comment_num, image_num, favorite_num, checkin_num)

        return {
            "source": "baidu_agent_plan" if self.auth_token else "baidu_place",
            "uid": str(result.get("uid", "")),
            "name": str(result.get("name", "")),
            "address": str(result.get("address", "")),
            "detail_url": str(detail.get("detail_url", "")),
            "overall_rating": rating,
            "comment_num": comment_num,
            "image_num": image_num,
            "favorite_num": favorite_num,
            "checkin_num": checkin_num,
            "price": self._safe_float(detail.get("price")),
            "shop_hours": str(detail.get("shop_hours", "")),
            "content_tag": str(detail.get("content_tag", "")),
            "heat_score": heat_score,
            "comments": [
                {
                    "content": str(item.get("content", ""))[:120],
                    "date": str(item.get("date", "")),
                    "overall_rating": self._safe_float(item.get("overall_rating")),
                    "source": str(item.get("source", "")),
                }
                for item in comments[:3]
                if isinstance(item, dict)
            ],
        }

    def _avg_comment_rating(self, comments: list) -> float:
        ratings = [
            self._safe_float(item.get("overall_rating"))
            for item in comments
            if isinstance(item, dict) and self._safe_float(item.get("overall_rating")) > 0
        ]
        if not ratings:
            return 0.0
        return round(sum(ratings) / len(ratings), 2)

    def _comment_image_count(self, comments: list) -> int:
        count = 0
        for item in comments:
            if not isinstance(item, dict):
                continue
            images = item.get("images")
            if isinstance(images, list):
                count += len(images)
        return count

    def _heat_score(
        self,
        comment_num: int,
        image_num: int,
        favorite_num: int,
        checkin_num: int,
    ) -> float:
        raw = (
            min(comment_num / 200, 1.0) * 0.45 +
            min(image_num / 80, 1.0) * 0.20 +
            min(favorite_num / 300, 1.0) * 0.20 +
            min(checkin_num / 500, 1.0) * 0.15
        )
        return round(raw, 3)

    def _normalize_name(self, value: str) -> str:
        text = re.sub(r"[\s·•\-_/（）()【】\[\]]", "", value or "")
        return text.lower()

    def _safe_float(self, value: Any) -> float:
        try:
            if value in (None, "", "[]"):
                return 0.0
            return float(value)
        except (TypeError, ValueError):
            return 0.0

    def _safe_int(self, value: Any) -> int:
        try:
            if value in (None, "", "[]"):
                return 0
            return int(float(value))
        except (TypeError, ValueError):
            return 0

    def _get_cache(self, key: str):
        item = self._cache.get(key)
        if not item:
            return _CACHE_MISS
        expires_at, value = item
        if expires_at < time.monotonic():
            self._cache.pop(key, None)
            return _CACHE_MISS
        return value

    def _set_cache(self, key: str, value: Optional[Dict[str, Any]]) -> None:
        self._cache[key] = (time.monotonic() + BAIDU_CACHE_TTL_SECONDS, value)


_CACHE_MISS = object()
