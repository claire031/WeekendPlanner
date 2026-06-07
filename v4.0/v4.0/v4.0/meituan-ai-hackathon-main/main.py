from contextlib import asynccontextmanager
from typing import Optional, List, Any
from datetime import datetime
import json
import os

from dotenv import load_dotenv

# 加载 .env 环境变量（确保 IMAGE_API 等配置可用）
_env_path = os.path.join(os.path.dirname(os.path.abspath(__file__)), ".env")
if os.path.exists(_env_path):
    load_dotenv(dotenv_path=_env_path, override=True)

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import StreamingResponse
from pydantic import BaseModel, Field

from models.schemas import NoteCreateRequest, NoteGenerateTextRequest, NoteGenerateImageRequest, InviteRequest
from data.loader import load_activity_poi_db, load_poi_db, load_social_db
from data import trip_store, note_store
from agent.planner import PlanningAgent
from tools.llm_wrapper import call_llm_with_fallback
from config.amap_config import AMAP_DEFAULT_CITY, AMAP_DEFAULT_LOCATION, AMAP_RADIUS, ENABLE_AMAP
from config.baidu_config import BAIDU_DEFAULT_REGION, ENABLE_BAIDU_SOCIAL
from providers.amap_client import AmapClient
from providers.poi_mapper import amap_poi_to_model
from providers.baidu_place_client import BaiduPlaceClient

# 全局数据缓存，启动时加载
poi_db = []
social_db = {}

# 历史记录存储
chat_history: List[dict] = []
history_next_id = 1


# ---------- 用户信息存储 ----------
user_profile = {
    "avatar": None,  # Base64 图片或 None
    "name": "旅行达人小王",
    "level": "Lv.5 资深玩家",
}

# ---------- 行程存储 ----------
saved_trips: List[dict] = []

# ---------- 笔记存储 ----------
saved_notes: List[dict] = []

# ---------- 邀约通知存储 ----------
invitations: List[dict] = []
invite_next_id = 1


@asynccontextmanager
async def lifespan(app: FastAPI):
    """应用生命周期：启动时加载数据，关闭时清理"""
    global poi_db, social_db
    print("[lifespan] 正在加载 POI 数据...")
    try:
        poi_db = load_activity_poi_db()
        print(f"[lifespan] 已加载 {len(poi_db)} 条 POI")
    except Exception as e:
        print(f"[lifespan] POI 数据加载失败: {e}")
        poi_db = []

    print("[lifespan] 正在加载社交评价数据...")
    try:
        social_db = load_social_db()
        print(f"[lifespan] 已加载 {len(social_db)} 条 POI 的社交评价")
    except Exception as e:
        print(f"[lifespan] 社交评价加载失败: {e}")
        social_db = {}

    # 初始化行程数据库
    global saved_trips
    try:
        trip_store.init_db()
        saved_trips = trip_store.load_all()
        print(f"[lifespan] 已加载 {len(saved_trips)} 条历史行程")
    except Exception as e:
        print(f"[lifespan] 行程数据库加载失败: {e}")
        saved_trips = []

    # 初始化笔记数据库
    global saved_notes
    try:
        note_store.init_db()
        saved_notes = note_store.load_all()
        print(f"[lifespan] 已加载 {len(saved_notes)} 条笔记")
    except Exception as e:
        print(f"[lifespan] 笔记数据库加载失败: {e}")
        saved_notes = []

    # 实例化 Agent
    app.state.agent = PlanningAgent(poi_db=poi_db, social_db=social_db)
    print("[lifespan] Agent 已初始化")

    yield

    print("[lifespan] 应用关闭")


app = FastAPI(
    title="本地场景短时活动规划与执行 Agent",
    description="美团 Hackathon S2 Demo",
    version="0.1.0",
    lifespan=lifespan,
)

# CORS：允许前端开发服务器访问
app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        "http://localhost:3000",
        "http://localhost:5173",
        "http://127.0.0.1:5173",
        "http://localhost:5176",
        "http://127.0.0.1:5176",
    ],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


# ---------- 请求模型 ----------

class PlanRequest(BaseModel):
    user_input: str
    scene_hint: Optional[str] = None
    start_time: Optional[str] = None


class ExecuteRequest(BaseModel):
    plan_id: str


class ModifyRequest(BaseModel):
    plan_id: str
    replace_poi_id: str
    new_poi_id: str
    new_start_time: Optional[str] = None
    new_end_time: Optional[str] = None
    reason: Optional[str] = ""


class ModifyCandidateRequest(BaseModel):
    plan_id: str
    replace_poi_id: str
    limit: int = Field(default=5, ge=1, le=12)


class UserProfileRequest(BaseModel):
    avatar: Optional[str] = None  # Base64 图片数据


class TripRequest(BaseModel):
    id: str
    title: str
    timestamp: str
    plan: Optional[Any] = None
    exec_result: Optional[Any] = None
    im_payload: Optional[Any] = None
    receipts: List[Any] = Field(default_factory=list)


# ---------- 路由 ----------

@app.get("/health")
async def health_check():
    """健康检查"""
    return {
        "status": "ok",
        "poi_loaded": len(poi_db),
        "social_loaded": len(social_db),
        "amap_enabled": ENABLE_AMAP,
        "baidu_social_enabled": ENABLE_BAIDU_SOCIAL,
    }


@app.get("/debug/amap/search")
async def debug_amap_search(
    keywords: str = "火锅",
    location: str = AMAP_DEFAULT_LOCATION,
    radius: int = AMAP_RADIUS,
    city: str = AMAP_DEFAULT_CITY,
):
    """调试高德周边搜索。"""
    client = AmapClient()
    raw_pois = await client.search_around(
        keywords=keywords,
        location=location,
        radius=radius,
        city=city,
        offset=10,
    )
    mapped = [poi for poi in (amap_poi_to_model(raw, keyword=keywords) for raw in raw_pois) if poi]
    return {
        "enabled": client.enabled,
        "count": len(raw_pois),
        "pois": [poi.model_dump() for poi in mapped[:10]],
    }


@app.get("/debug/amap/weather")
async def debug_amap_weather(adcode: str = "110105"):
    """调试高德天气。"""
    client = AmapClient()
    weather = await client.weather(adcode)
    return {
        "enabled": client.enabled,
        "adcode": adcode,
        "weather": weather,
    }


@app.get("/debug/baidu/place")
async def debug_baidu_place(
    query: str = "海底捞",
    region: str = BAIDU_DEFAULT_REGION,
):
    """调试百度 Place 社交热度信号。"""
    client = BaiduPlaceClient()
    data = await client.search(query=query, region=region) if client.enabled else {"results": []}
    return {
        "enabled": client.enabled,
        "mode": client.mode,
        "query": query,
        "region": region,
        "count": len(data.get("results") or []),
        "results": (data.get("results") or [])[:3],
    }


@app.get("/api/history")
async def get_history(limit: int = 10):
    """获取历史记录"""
    return {"history": chat_history[-limit:]}


@app.get("/api/history/{history_id}")
async def get_history_item(history_id: int):
    """按 ID 获取单条历史记录，供前端直接恢复缓存方案。"""
    item = next((record for record in chat_history if record.get("id") == history_id), None)
    if not item:
        return {"state": "error", "message": f"未找到历史记录: {history_id}"}
    return item


@app.delete("/api/history")
async def clear_history():
    """清空历史记录"""
    global chat_history
    chat_history = []
    return {"message": "历史记录已清空"}


# ---------- 用户信息 API ----------

@app.get("/api/user/profile")
async def get_user_profile():
    """获取用户信息"""
    return {"state": "ok", "profile": user_profile}


@app.post("/api/user/profile")
async def update_user_profile(req: UserProfileRequest):
    """更新用户头像"""
    global user_profile
    if req.avatar is not None:
        user_profile["avatar"] = req.avatar
    return {"state": "ok", "profile": user_profile}


# ---------- 行程 API ----------

@app.get("/api/trips")
async def get_trips():
    """获取所有行程"""
    return {"state": "ok", "trips": saved_trips}


@app.post("/api/trips")
async def save_trip(req: TripRequest):
    """保存行程：内存 + SQLite 双写"""
    global saved_trips
    trip = {
        "id": req.id,
        "title": req.title,
        "timestamp": req.timestamp,
        "plan": req.plan,
        "exec_result": req.exec_result,
        "im_payload": req.im_payload,
        "receipts": req.receipts,
    }
    # 内存去重
    saved_trips = [t for t in saved_trips if t.get("id") != req.id]
    saved_trips.insert(0, trip)
    saved_trips = saved_trips[:50]
    # SQLite 持久化
    try:
        trip_store.save(trip)
    except Exception as e:
        print(f"[save_trip] SQLite 写入失败: {e}")
    return {"state": "ok", "trip": saved_trips[0]}


@app.delete("/api/trips/{trip_id}")
async def delete_trip(trip_id: str):
    """删除行程：内存 + SQLite 双删"""
    global saved_trips
    saved_trips = [t for t in saved_trips if t.get("id") != trip_id]
    try:
        trip_store.delete(trip_id)
    except Exception as e:
        print(f"[delete_trip] SQLite 删除失败: {e}")
    return {"state": "ok"}


def save_history_record(user_input: str, response: dict):
    """保存历史记录；相同 query 覆盖旧记录，避免重复点击刷屏。"""
    global chat_history, history_next_id
    chat_history = [
        item for item in chat_history
        if item.get("user_input") != user_input
    ]
    chat_history.append({
        "id": history_next_id,
        "user_input": user_input,
        "response": response,
        "timestamp": datetime.now().isoformat(),
    })
    history_next_id += 1


@app.post("/api/plan")
async def plan(req: PlanRequest):
    """
    第一阶段：生成方案
    parsing -> planning -> social_checking -> checking -> awaiting_confirm
    """
    agent: PlanningAgent = app.state.agent
    state = await agent.plan(req.user_input, req.scene_hint, req.start_time)
    result = state.model_dump()

    save_history_record(req.user_input, result)

    return result


@app.post("/api/plan/stream")
async def plan_stream(req: PlanRequest):
    """
    第一阶段流式生成方案。
    每条 SSE 数据格式：
    data: {"state": "...", "label": "...", "message": "...", "payload": {...}, "done": false}
    """
    agent: PlanningAgent = app.state.agent

    async def event_generator():
        final_result = None
        async for event in agent.plan_stream(req.user_input, req.scene_hint, req.start_time):
            if event.get("done"):
                final_result = event.get("payload", {}).get("result")
            yield "data: " + json.dumps(event, ensure_ascii=False) + "\n\n"

        if final_result:
            save_history_record(req.user_input, final_result)

    return StreamingResponse(
        event_generator(),
        media_type="text/event-stream",
        headers={
            "Cache-Control": "no-cache",
            "Connection": "keep-alive",
            "X-Accel-Buffering": "no",
        },
    )


@app.post("/api/execute")
async def execute(req: ExecuteRequest):
    """
    第二阶段：执行方案
    awaiting_confirm -> executing -> (fallback) -> done
    """
    agent: PlanningAgent = app.state.agent
    state = await agent.confirm_and_execute(req.plan_id)
    return state.model_dump()


def _find_plan_for_modify(agent: PlanningAgent, plan_id: str):
    for plan in agent.current_plans:
        if plan.plan_id == plan_id:
            return plan
    cached = agent.confirmed_orders.get(plan_id)
    if cached:
        return cached.get("plan")
    return None


def _candidate_reason(candidate, original) -> str:
    reasons = []
    if candidate.category_l2 and candidate.category_l2 == original.category_l2:
        reasons.append("同品类")
    elif candidate.category_l1 and candidate.category_l1 == original.category_l1:
        reasons.append("同大类")
    if candidate.function_tag and candidate.function_tag == original.function_tag:
        reasons.append("同时间段功能")
    if candidate.district and candidate.district == original.district:
        reasons.append("同区域")
    if candidate.rating >= original.rating:
        reasons.append(f"评分 {candidate.rating:.1f}")
    if not reasons:
        reasons.append("相似偏好")
    return " / ".join(reasons[:3])


def _candidate_score(candidate, original, used_ids: set[str]) -> float:
    if candidate.poi_id in used_ids or candidate.poi_id == original.poi_id:
        return -999

    score = 0.0
    if candidate.category_l2 and candidate.category_l2 == original.category_l2:
        score += 60
    elif candidate.category_l1 and candidate.category_l1 == original.category_l1:
        score += 32
    if candidate.function_tag and candidate.function_tag == original.function_tag:
        score += 24
    if candidate.district and candidate.district == original.district:
        score += 14
    if candidate.vibe_tag and candidate.vibe_tag == original.vibe_tag:
        score += 8
    score += float(candidate.rating or 0) * 4
    score += float(candidate.decision_weight or 0) * 10

    price_gap = abs(float(candidate.avg_price or 0) - float(original.avg_price or 0))
    if price_gap <= 30:
        score += 8
    elif price_gap >= 120:
        score -= 8
    return score


@app.post("/api/modify/candidates")
async def modify_candidates(req: ModifyCandidateRequest):
    """返回前端可直接展示的替换推荐，不要求用户手填 POI ID。"""
    agent: PlanningAgent = app.state.agent
    plan = _find_plan_for_modify(agent, req.plan_id)
    if not plan:
        return {"state": "error", "message": "未找到当前方案", "candidates": []}

    original_node = next(
        (node for node in plan.timeline if node.poi.poi_id == req.replace_poi_id),
        None,
    )
    if not original_node:
        return {"state": "error", "message": "未找到要替换的节点", "candidates": []}

    original = original_node.poi
    used_ids = {node.poi.poi_id for node in plan.timeline}
    ranked = sorted(
        (
            (poi, _candidate_score(poi, original, used_ids))
            for poi in poi_db
        ),
        key=lambda item: item[1],
        reverse=True,
    )
    candidates = [
        {
            "poi": poi.model_dump(),
            "reason": _candidate_reason(poi, original),
            "score": round(score, 2),
        }
        for poi, score in ranked
        if score > 0
    ][:req.limit]

    return {
        "state": "ok",
        "replace_poi_id": req.replace_poi_id,
        "replace_poi_name": original.name,
        "candidates": candidates,
    }


@app.post("/api/modify")
async def modify(req: ModifyRequest):
    """
    场景五：临时改计划
    """
    agent: PlanningAgent = app.state.agent

    # 从 poi_db 查找新 POI
    new_poi = next((p for p in poi_db if p.poi_id == req.new_poi_id), None)
    if not new_poi:
        return {"state": "error", "message": f"未找到 POI: {req.new_poi_id}"}

    old_poi = next((p for p in poi_db if p.poi_id == req.replace_poi_id), None)

    modify_request = {
        "plan_id": req.plan_id,
        "replace_poi_id": req.replace_poi_id,
        "new_poi": new_poi,
        "new_start_time": req.new_start_time,
        "new_end_time": req.new_end_time,
        "old_poi_name": old_poi.name if old_poi else "",
        "new_poi_name": new_poi.name,
        "reason": req.reason,
    }

    state = await agent.modify_plan(modify_request)
    return state.model_dump()


# ---------- 笔记 API ----------

@app.get("/api/notes")
async def get_notes():
    """获取所有动态笔记（不含静态笔记，前端自行合并）"""
    return {"state": "ok", "notes": saved_notes}


@app.post("/api/notes")
async def create_note(req: NoteCreateRequest):
    """保存笔记到社区"""
    global saved_notes
    import uuid
    note_id = req.id or f"note-{uuid.uuid4().hex[:8]}"
    note = {
        "id": note_id,
        "title": req.title,
        "content": req.content,
        "images": req.images,
        "author": req.author,
        "avatar": req.avatar,
        "area": req.area,
        "badge": req.badge,
        "tags": req.tags,
        "spots": req.spots,
        "likes": 0,
        "comments": 0,
        "collect": 0,
        "cover_gradient": req.cover_gradient,
        "cover_title": req.cover_title,
        "created_at": datetime.utcnow().isoformat() + "Z",
    }
    saved_notes = [n for n in saved_notes if n.get("id") != note_id]
    saved_notes.insert(0, note)
    try:
        note_store.save(note)
    except Exception as e:
        print(f"[create_note] SQLite 写入失败: {e}")
    return {"state": "ok", "note": note}


@app.delete("/api/notes/{note_id}")
async def delete_note(note_id: str):
    """删除笔记"""
    global saved_notes
    saved_notes = [n for n in saved_notes if n.get("id") != note_id]
    try:
        note_store.delete(note_id)
    except Exception as e:
        print(f"[delete_note] SQLite 删除失败: {e}")
    return {"state": "ok"}


@app.post("/api/notes/generate-text")
async def generate_note_text(req: NoteGenerateTextRequest):
    """AI 智能生成笔记文案"""
    timeline_lines = []
    for item in (req.timeline or []):
        poi_name = item.get("poi", {}).get("name", "") if isinstance(item.get("poi"), dict) else ""
        cat = item.get("poi", {}).get("category_l2", "") if isinstance(item.get("poi"), dict) else ""
        start = item.get("start_time", "")
        end = item.get("end_time", "")
        timeline_lines.append(f"- {start}~{end} {poi_name}（{cat}）")

    prompt = f"""请根据以下行程信息，生成一篇{req.style}的笔记文案。

行程主题：{req.theme}
时间线：
{chr(10).join(timeline_lines)}

用户额外要求：{req.user_hint or '无'}

要求：
1. 300-500字，口语化，真实感强
2. 包含具体时间和地点
3. 适当使用 emoji
4. 有个人体验评价和分享感
5. 不要出现"小红书"三个字，但保持那种风格

请直接输出文案内容，不要加任何前缀或解释。"""

    def _fallback():
        return {"text": f"{req.theme} 真的超棒！从早到晚安排得满满当当，每个地点都值得一去。推荐大家也来试试这条路线~"}

    def _parser(text: str):
        return {"text": text.strip()}

    result = call_llm_with_fallback(
        prompt=prompt,
        fallback_fn=_fallback,
        parser=_parser,
        tool_name="NoteGenerator",
    )
    return {"state": "ok", **result}


@app.post("/api/notes/generate-image")
async def generate_note_image(req: NoteGenerateImageRequest):
    """AI 生成图片 - 接入真实生图 API"""
    import os
    import httpx

    endpoint = os.getenv("IMAGE_API_ENDPOINT", "").strip()
    api_key = os.getenv("IMAGE_API_KEY", "").strip()
    model = os.getenv("IMAGE_MODEL_NAME", "gpt-image-2").strip()

    if not endpoint or not api_key:
        # fallback: 返回占位图
        import random
        image_url = f"https://images.unsplash.com/photo-{random.choice(['1501854140801-50d01698950b','1547592180-85f173990554','1517248135467-4c7edcad34c4'])}?w=800&q=80"
        return {"state": "ok", "image_url": image_url, "note": "生图 API 未配置，返回占位图"}

    # 构造 prompt
    prompt = req.prompt if req.prompt else "一张北京城市旅行照片，阳光明媚，氛围感强"
    if req.style:
        prompt += f"，{req.style}"

    payload = {
        "model": model,
        "messages": [{"role": "user", "content": prompt}],
    }
    headers = {
        "Content-Type": "application/json",
        "Authorization": f"Bearer {api_key}",
    }
    timeout = float(os.getenv("IMAGE_API_TIMEOUT_SECONDS", "120"))

    try:
        async with httpx.AsyncClient(timeout=timeout) as client:
            resp = await client.post(endpoint, json=payload, headers=headers)
            resp.raise_for_status()
            data = resp.json()

        # 解析图片 URL
        from tools.poster_generator import _extract_image_url
        image_url = _extract_image_url(data)
        if image_url:
            return {"state": "ok", "image_url": image_url}
        else:
            return {"state": "error", "message": "生图 API 未返回图片"}
    except Exception as e:
        return {"state": "error", "message": str(e)}


# ---------- 邀约 API ----------

@app.post("/api/notes/{note_id}/invite")
async def send_invite(note_id: str, req: InviteRequest):
    """发送邀约"""
    global invitations, invite_next_id
    note = next((n for n in saved_notes if n.get("id") == note_id), None)
    if not note:
        return {"state": "error", "message": "笔记不存在"}
    invite_id = f"inv-{invite_next_id:04d}"
    invite = {
        "id": invite_id,
        "note_id": note_id,
        "note_title": note.get("title", ""),
        "from_user": req.from_user,
        "to_author": note.get("author", ""),
        "message": req.message,
        "created_at": datetime.utcnow().isoformat() + "Z",
        "read": False,
    }
    invitations.append(invite)
    invite_next_id += 1
    return {"state": "ok", "invite": invite}


@app.get("/api/notifications")
async def get_notifications(author: str = "我"):
    """获取用户收到的通知"""
    user_invites = [inv for inv in invitations if inv.get("to_author") == author]
    return {"state": "ok", "notifications": user_invites}


@app.post("/api/notifications/{inv_id}/read")
async def mark_notification_read(inv_id: str):
    """标记通知为已读"""
    for inv in invitations:
        if inv.get("id") == inv_id:
            inv["read"] = True
            return {"state": "ok"}
    return {"state": "error", "message": "通知不存在"}


# ---------- 旅行海报生成 ----------

@app.post("/api/generate-poster")
async def generate_poster_api(body: dict):
    """根据 plan 数据生成 AI 旅行海报"""
    from tools.poster_generator import generate_poster
    plan = body.get("plan")
    if not plan:
        return {"state": "error", "message": "缺少 plan 数据"}
    try:
        result = await generate_poster(plan)
        return {"state": "ok", **result}
    except Exception as e:
        return {"state": "error", "message": str(e)}


# ---------- 静态文件服务（前端打包产物）----------
import os
from fastapi.staticfiles import StaticFiles
from fastapi.responses import FileResponse

_frontend_dist = os.path.join(os.path.dirname(__file__), "frontend", "dist")
if os.path.isdir(_frontend_dist):
    app.mount("/assets", StaticFiles(directory=os.path.join(_frontend_dist, "assets")), name="static-assets")

    @app.get("/{full_path:path}")
    async def serve_spa(full_path: str):
        """SPA fallback: 所有非 API 路径返回 index.html"""
        file_path = os.path.join(_frontend_dist, full_path)
        if os.path.isfile(file_path):
            return FileResponse(file_path)
        return FileResponse(os.path.join(_frontend_dist, "index.html"))


if __name__ == "__main__":
    import uvicorn
    uvicorn.run("main:app", host="0.0.0.0", port=8000, reload=False)
