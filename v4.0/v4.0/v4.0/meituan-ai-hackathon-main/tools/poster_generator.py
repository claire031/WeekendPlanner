"""旅行海报生成器：将 plan 数据转为 AI 生成的旅行海报图片"""

import os
import json
import httpx
from typing import Any, Dict, List, Optional


def _plan_to_prompt(plan: Dict[str, Any]) -> str:
    """将 plan 数据构造为生图 prompt"""
    timeline = plan.get("timeline", [])
    theme = plan.get("theme", "周末出游")
    total_cost = plan.get("total_cost", 0)

    # 提取地点列表
    places = []
    for node in timeline:
        poi = node.get("poi", {})
        name = poi.get("name", "")
        if name:
            places.append(name)

    place_text = "、".join(places[:8]) if places else "周末目的地"

    # 提取品类信息
    categories = []
    for node in timeline:
        poi = node.get("poi", {})
        cat = poi.get("category_l2", "")
        if cat and cat not in categories:
            categories.append(cat)
    category_text = "、".join(categories[:4]) if categories else "美食休闲"

    # 构造 prompt
    prompt = (
        f"生成一张竖版 3:4 的周末旅行分享海报，主题是「{theme}」。"
        f"整体风格：手绘水彩旅行地图，城市文化名片，旅行手帐，小红书攻略海报，复古纸张纹理，温柔清新，细节精致但干净。"
        f"整体采用竖版路线攻略海报布局。"
        f"左侧为路线主视觉区：用绿色编号圆圈①②③④标记每一站，站与站之间用虚线+脚印/箭头图标连接。"
        f"每一站旁边配一张该地点的手绘水彩插画（地标建筑、街景、美食场景等）。"
        f"路线包含以下站点：{place_text}。"
        f"涉及的品类：{category_text}。"
        f"右下角或底部放一个「小贴士」卡片区域。"
        f"加入地标建筑插画、街道、树木、花朵、行人、相机、票根、贴纸、旅行印章等元素。"
        f"画面需要像一张已经排版完成的高质量社交媒体旅行攻略图，整体完成度高，可直接用于分享。"
        f"只允许少量清晰大字，例如城市名、周末出游；不要生成密集中文小字。"
    )
    return prompt


async def generate_poster(plan: Dict[str, Any]) -> Dict[str, Any]:
    """调用生图 API 生成旅行海报，返回 image_url"""
    endpoint = os.getenv("IMAGE_API_ENDPOINT", "").strip()
    api_key = os.getenv("IMAGE_API_KEY", "").strip()
    model = os.getenv("IMAGE_MODEL_NAME", "gpt-image-2").strip()

    if not endpoint:
        raise RuntimeError("IMAGE_API_ENDPOINT 未配置")
    if not api_key:
        raise RuntimeError("IMAGE_API_KEY 未配置")

    prompt = _plan_to_prompt(plan)

    # gpt-image-2 使用 chat completions 格式
    payload = {
        "model": model,
        "messages": [
            {"role": "user", "content": prompt}
        ],
    }

    headers = {
        "Content-Type": "application/json",
        "Authorization": f"Bearer {api_key}",
    }

    timeout = float(os.getenv("IMAGE_API_TIMEOUT_SECONDS", "120"))

    async with httpx.AsyncClient(timeout=timeout) as client:
        resp = await client.post(endpoint, json=payload, headers=headers)
        resp.raise_for_status()
        data = resp.json()

    # 解析响应 - 支持多种常见格式
    image_url = _extract_image_url(data)
    if not image_url:
        raise RuntimeError(f"生图 API 未返回图片: {json.dumps(data, ensure_ascii=False)[:200]}")

    return {"image_url": image_url}


def _extract_image_url(data: Dict[str, Any]) -> Optional[str]:
    """从 API 响应中提取图片 URL，支持多种格式"""
    import re

    # OpenAI images 格式: {"data": [{"url": "..."}]}
    if "data" in data and isinstance(data["data"], list) and data["data"]:
        item = data["data"][0]
        if isinstance(item, dict):
            if "url" in item:
                return item["url"]
            if "b64_json" in item:
                return f"data:image/png;base64,{item['b64_json']}"

    # 直接 url
    if "image_url" in data:
        return data["image_url"]
    if "url" in data:
        return data["url"]

    # OpenAI chat completions with image in content
    choices = data.get("choices", [])
    if choices:
        msg = choices[0].get("message", {})
        content = msg.get("content", "")
        if isinstance(content, str):
            # Markdown 格式: ![...](data:image/png;base64,xxx) 或 ![...](https://...)
            md_match = re.search(r'!\[.*?\]\(((?:data:image/[^)]+|https?://[^)]+))\)', content)
            if md_match:
                return md_match.group(1)
            # 纯 URL
            if content.startswith("http"):
                return content
            # 纯 base64
            if content.startswith("data:image/"):
                return content
        # multimodal content list
        if isinstance(content, list):
            for part in content:
                if isinstance(part, dict) and part.get("type") == "image_url":
                    return part.get("image_url", {}).get("url", "")

    return None
