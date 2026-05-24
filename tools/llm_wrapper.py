"""LLM 统一封装：调用通用 OpenAI 兼容 API，失败时自动降级"""
import json
import logging
from typing import Callable, Any, Optional

from config.llm_config import (
    ENABLE_LLM, LLM_API_KEY, LLM_API_BASE, LLM_MODEL, LLM_MAX_TOKENS, LLM_TIMEOUT
)

logger = logging.getLogger(__name__)

_openai_client = None


def _get_client():
    global _openai_client
    if _openai_client is None and LLM_API_KEY:
        try:
            from openai import OpenAI
            _openai_client = OpenAI(
                api_key=LLM_API_KEY,
                base_url=LLM_API_BASE,
                timeout=LLM_TIMEOUT,
            )
        except Exception as e:
            logger.warning(f"[LLM] OpenAI client init failed: {e}")
    return _openai_client


def call_llm_with_fallback(
    prompt: str,
    fallback_fn: Callable[[], Any],
    parser: Callable[[str], Any] = json.loads,
    tool_name: str = "unknown",
) -> Any:
    """
    调用通用 OpenAI 兼容 LLM API，失败或不可用时执行 fallback_fn。

    Args:
        prompt: 发送给 LLM 的完整 prompt（已包含 system + user）
        fallback_fn: LLM 不可用时执行的降级函数，应返回与 parser 输出同类型的对象
        parser: 将 LLM 返回的文本解析为结构化数据的函数，默认 json.loads
        tool_name: 用于日志标记的 Tool 名称
    """
    if not ENABLE_LLM or not LLM_API_KEY:
        return fallback_fn()

    client = _get_client()
    if client is None:
        logger.warning(f"[{tool_name}] LLM client unavailable, fallback to rule-based")
        return fallback_fn()

    try:
        response = client.chat.completions.create(
            model=LLM_MODEL,
            max_tokens=LLM_MAX_TOKENS,
            messages=[{"role": "user", "content": prompt}],
        )
        text = response.choices[0].message.content.strip()

        # 尝试提取 JSON 代码块
        if text.startswith("```json"):
            text = text[7:]
        if text.startswith("```"):
            text = text[3:]
        if text.endswith("```"):
            text = text[:-3]
        text = text.strip()

        result = parser(text)
        logger.info(f"[{tool_name}] LLM call succeeded")
        return result
    except Exception as e:
        logger.warning(f"[{tool_name}] LLM failed ({type(e).__name__}: {e}), fallback to rule-based")
        return fallback_fn()
