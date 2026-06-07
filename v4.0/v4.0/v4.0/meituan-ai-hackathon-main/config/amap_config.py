"""高德 Web 服务 API 配置。"""
import os
from pathlib import Path

from dotenv import load_dotenv

_env_path = Path(__file__).resolve().parent.parent / ".env"
if _env_path.exists():
    load_dotenv(dotenv_path=_env_path, override=True)

ENABLE_AMAP = os.getenv("ENABLE_AMAP", "false").lower() in ("1", "true", "yes", "on")
AMAP_WEB_KEY = os.getenv("AMAP_WEB_KEY", "")
AMAP_DEFAULT_CITY = os.getenv("AMAP_DEFAULT_CITY", "北京")
AMAP_DEFAULT_LOCATION = os.getenv("AMAP_DEFAULT_LOCATION", "116.481488,39.990464")
AMAP_RADIUS = int(os.getenv("AMAP_RADIUS", "5000"))
AMAP_TIMEOUT = float(os.getenv("AMAP_TIMEOUT", "8.0"))
