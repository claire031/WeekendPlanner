"""百度地图 Web 服务 API 配置。"""
import os
from pathlib import Path

from dotenv import load_dotenv

_env_path = Path(__file__).resolve().parent.parent / ".env"
if _env_path.exists():
    load_dotenv(dotenv_path=_env_path, override=True)

BAIDU_MAP_AUTH_TOKEN = os.getenv("BAIDU_MAP_AUTH_TOKEN", "")
BAIDU_MAP_AK = os.getenv("BAIDU_MAP_AK", "") or os.getenv("BAIDU_AK", "")
BAIDU_DEFAULT_REGION = os.getenv("BAIDU_DEFAULT_REGION", os.getenv("AMAP_DEFAULT_CITY", "北京"))
BAIDU_TIMEOUT = float(os.getenv("BAIDU_TIMEOUT", "6.0"))
BAIDU_PAGE_SIZE = int(os.getenv("BAIDU_PAGE_SIZE", "5"))
BAIDU_CACHE_TTL_SECONDS = int(os.getenv("BAIDU_CACHE_TTL_SECONDS", "600"))

_USE_BAIDU_SOCIAL = os.getenv("ENABLE_BAIDU_SOCIAL", "auto").lower()
if _USE_BAIDU_SOCIAL == "auto":
    ENABLE_BAIDU_SOCIAL = bool(BAIDU_MAP_AUTH_TOKEN or BAIDU_MAP_AK)
elif _USE_BAIDU_SOCIAL in ("1", "true", "yes", "on"):
    ENABLE_BAIDU_SOCIAL = True
else:
    ENABLE_BAIDU_SOCIAL = False
