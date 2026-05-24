from contextlib import asynccontextmanager
from typing import Optional

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, Field

from data.loader import load_poi_db, load_social_db
from agent.planner import PlanningAgent

# 全局数据缓存，启动时加载
poi_db = []
social_db = {}


@asynccontextmanager
async def lifespan(app: FastAPI):
    """应用生命周期：启动时加载数据，关闭时清理"""
    global poi_db, social_db
    print("[lifespan] 正在加载 POI 数据...")
    try:
        poi_db = load_poi_db()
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
    allow_origins=["http://localhost:3000", "http://localhost:5173"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


# ---------- 请求模型 ----------

class PlanRequest(BaseModel):
    user_input: str
    scene_hint: Optional[str] = None


class ExecuteRequest(BaseModel):
    plan_id: str


class ModifyRequest(BaseModel):
    plan_id: str
    replace_poi_id: str
    new_poi_id: str
    new_start_time: Optional[str] = None
    new_end_time: Optional[str] = None
    reason: Optional[str] = ""


# ---------- 路由 ----------

@app.get("/health")
async def health_check():
    """健康检查"""
    return {
        "status": "ok",
        "poi_loaded": len(poi_db),
        "social_loaded": len(social_db),
    }


@app.post("/api/plan")
async def plan(req: PlanRequest):
    """
    第一阶段：生成方案
    parsing -> planning -> social_checking -> checking -> awaiting_confirm
    """
    agent: PlanningAgent = app.state.agent
    state = await agent.plan(req.user_input, req.scene_hint)
    return state.model_dump()


@app.post("/api/execute")
async def execute(req: ExecuteRequest):
    """
    第二阶段：执行方案
    awaiting_confirm -> executing -> (fallback) -> done
    """
    agent: PlanningAgent = app.state.agent
    state = await agent.confirm_and_execute(req.plan_id)
    return state.model_dump()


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
        "new_start_time": req.new_start_time or "14:00",
        "new_end_time": req.new_end_time or "16:00",
        "old_poi_name": old_poi.name if old_poi else "",
        "new_poi_name": new_poi.name,
        "reason": req.reason,
    }

    state = await agent.modify_plan(modify_request)
    return state.model_dump()


if __name__ == "__main__":
    import uvicorn
    uvicorn.run("main:app", host="0.0.0.0", port=8000, reload=False)
