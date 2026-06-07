"""高德 Web 服务 API 客户端。"""
from __future__ import annotations

import asyncio
from typing import Any, Dict, List, Optional
from urllib.parse import urlencode
from urllib.request import urlopen

from config.amap_config import (
    AMAP_DEFAULT_CITY,
    AMAP_DEFAULT_LOCATION,
    AMAP_RADIUS,
    AMAP_TIMEOUT,
    AMAP_WEB_KEY,
    ENABLE_AMAP,
)


class AmapClient:
    """对高德 Web 服务做最小封装，失败时返回空结果而不阻断 Demo。"""

    base_url = "https://restapi.amap.com/v3"

    def __init__(self, key: Optional[str] = None):
        self.key = key or AMAP_WEB_KEY
        self.enabled = ENABLE_AMAP and bool(self.key)

    async def search_around(
        self,
        keywords: str,
        location: str = AMAP_DEFAULT_LOCATION,
        radius: int = AMAP_RADIUS,
        city: str = AMAP_DEFAULT_CITY,
        offset: int = 20,
    ) -> List[Dict[str, Any]]:
        params = {
            "keywords": keywords,
            "location": location,
            "radius": radius,
            "city": city,
            "offset": offset,
            "page": 1,
            "extensions": "all",
        }
        data = await self._get("/place/around", params)
        return data.get("pois", []) if data.get("status") == "1" else []

    async def search_text(
        self,
        keywords: str,
        city: str = AMAP_DEFAULT_CITY,
        offset: int = 20,
    ) -> List[Dict[str, Any]]:
        params = {
            "keywords": keywords,
            "city": city,
            "offset": offset,
            "page": 1,
            "extensions": "all",
        }
        data = await self._get("/place/text", params)
        return data.get("pois", []) if data.get("status") == "1" else []

    async def distance(self, origins: str, destination: str, distance_type: str = "1") -> Optional[int]:
        params = {
            "origins": origins,
            "destination": destination,
            "type": distance_type,
        }
        data = await self._get("/distance", params)
        if data.get("status") != "1":
            return None
        results = data.get("results") or []
        if not results:
            return None
        try:
            return int(float(results[0].get("distance", 0)))
        except (TypeError, ValueError):
            return None

    async def driving_route(self, origin: str, destination: str) -> Dict[str, Optional[int]]:
        params = {
            "origin": origin,
            "destination": destination,
            "extensions": "base",
        }
        data = await self._get("/direction/driving", params)
        if data.get("status") != "1":
            return {"distance_m": None, "duration_minutes": None}
        paths = ((data.get("route") or {}).get("paths") or [])
        if not paths:
            return {"distance_m": None, "duration_minutes": None}
        path = paths[0]
        try:
            distance_m = int(float(path.get("distance", 0)))
        except (TypeError, ValueError):
            distance_m = None
        try:
            duration_minutes = round(int(float(path.get("duration", 0))) / 60)
        except (TypeError, ValueError):
            duration_minutes = None
        return {"distance_m": distance_m, "duration_minutes": duration_minutes}

    async def weather(self, city_adcode: str) -> Optional[Dict[str, Any]]:
        if not city_adcode:
            return None
        params = {
            "city": city_adcode,
            "extensions": "base",
        }
        data = await self._get("/weather/weatherInfo", params)
        if data.get("status") != "1":
            return None
        lives = data.get("lives") or []
        return lives[0] if lives else None

    async def _get(self, path: str, params: Dict[str, Any]) -> Dict[str, Any]:
        if not self.enabled:
            return {"status": "0", "info": "AMAP disabled"}
        safe_params = {k: v for k, v in params.items() if v not in (None, "")}
        safe_params["key"] = self.key
        safe_params["output"] = "json"
        url = f"{self.base_url}{path}?{urlencode(safe_params)}"
        return await asyncio.to_thread(self._fetch_json, url)

    def _fetch_json(self, url: str) -> Dict[str, Any]:
        import json

        with urlopen(url, timeout=AMAP_TIMEOUT) as resp:
            raw = resp.read().decode("utf-8")
        return json.loads(raw)
