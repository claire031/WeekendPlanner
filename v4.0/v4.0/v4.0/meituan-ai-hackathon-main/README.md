# 美团 AI Hackathon 本地生活规划 Agent

一个本地生活短时活动规划与执行 Demo。项目包含 FastAPI 后端、React/Vite 前端，以及本地 POI 数据、高德真实地点/距离/天气增强、百度社交信号增强和 T1-T5 推荐执行链路。

## 功能概览

- T1 意图解析：识别场景、人数、预算、品类偏好和约束。
- T2 推荐链路：候选召回、精排、行程编排、多样性重排。
- T2.5 社交验证：百度真实评分/评论等信号 + 本地 social_db 兜底。
- T3 场所校验：营业时间、路线天气、排队/余位 mock，并输出结构化风险标签。
- 前端移动端交互：方案对比、详情、执行进度、历史缓存、替换候选。

## 快速启动

1. 安装后端依赖：

```bash
pip install -r requirements.txt
```

2. 配置环境变量：

```bash
cp docs/env.example .env
```

按需填写 `LLM_API_KEY`、`AMAP_WEB_KEY`、`BAIDU_MAP_AUTH_TOKEN` 等。

3. 启动后端：

```bash
uvicorn main:app --reload --port 8001
```

4. 启动前端：

```bash
cd frontend
npm install
npm run dev
```

默认前端访问 `http://127.0.0.1:5173/`。

## 注意

- `.env` 不会提交到仓库，请只提交 `docs/env.example`。
- `frontend/node_modules`、`frontend/dist`、日志和缓存文件已在 `.gitignore` 中排除。
- `export (10)` 目录保留了设计参考图。
