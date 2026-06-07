"""LLM 全局配置（通用 OpenAI 兼容格式）"""
import os
from pathlib import Path

# 自动加载项目根目录的 .env 文件
from dotenv import load_dotenv

_env_path = Path(__file__).resolve().parent.parent / ".env"
if _env_path.exists():
    load_dotenv(dotenv_path=_env_path, override=True)

# API 配置（通用 OpenAI 兼容格式）
LLM_API_KEY = os.getenv("LLM_API_KEY", "")
LLM_API_BASE = os.getenv("LLM_API_BASE", "https://api.openai.com/v1")
LLM_MODEL = os.getenv("LLM_MODEL", "gpt-4o-mini")
LLM_MAX_TOKENS = int(os.getenv("LLM_MAX_TOKENS", "1024"))
LLM_TIMEOUT = float(os.getenv("LLM_TIMEOUT", "10.0"))

USE_LLM = os.getenv("USE_LLM", "auto").lower()

# 自动模式：有 key 就开启 LLM
if USE_LLM == "auto":
    ENABLE_LLM = bool(LLM_API_KEY)
elif USE_LLM in ("1", "true", "yes", "on"):
    ENABLE_LLM = True
else:
    ENABLE_LLM = False

# 向后兼容：旧环境变量名也支持（优先 LLM_* 前缀）
if not LLM_API_KEY:
    LLM_API_KEY = os.getenv("ANTHROPIC_API_KEY", "")
    LLM_MODEL = os.getenv("ANTHROPIC_MODEL", LLM_MODEL)
    LLM_MAX_TOKENS = int(os.getenv("ANTHROPIC_MAX_TOKENS", str(LLM_MAX_TOKENS)))
    LLM_TIMEOUT = float(os.getenv("ANTHROPIC_TIMEOUT", str(LLM_TIMEOUT)))
