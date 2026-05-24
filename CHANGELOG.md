# 项目变更日志

> 记录每次关键代码修改：时间、背景、修改内容、实现效果。

---

## 2026-05-18 | LLM 增强 Phase A-D + 品类偏好修复

**背景**：
1. 用户指出当前框架只是 demo，Agent 没有调用 LLM，结果是提前设定好的。
2. 用户输入"周末想吃日料"，返回结果固定且不含日料，不同 query 返回雷同。

**修改内容**：
1. 新增 `config/llm_config.py`：通用 OpenAI 兼容 API 配置（支持 DeepSeek/Moonshot/GLM 等）
2. 新增 `tools/llm_wrapper.py`：统一 LLM 调用封装，含 JSON 提取、异常降级
3. 新增 `tools/t1_intent_parser_llm.py`：LLM 版 T1，结构化抽取 scene/时长/约束/权重/品类偏好
4. 新增 `tools/t5_publisher_llm.py`：LLM 版 T5，生成个性化 IM 文案
5. 新增 `tools/t2_5_social_checker.py` LLM 批量分析：语义情感/风险标签/分数修正
6. 新增 `tools/t2_recommender.py` LLM 主题生成：批量生成生动主题名称
7. `models/schemas.py`：UserIntent 新增 `category_preferences` 字段
8. `tools/t1_intent_parser.py`：规则版同步增加品类提取逻辑
9. `tools/t2_recommender.py`：召回/精排/序列生成增加品类偏好加权逻辑
10. `agent/planner.py`：根据 `ENABLE_LLM` 自动选择 T1/T5 版本
11. `.env`：通用 LLM API 配置模板
12. `requirements.txt`：`anthropic` → `openai>=1.30.0`

**实现效果**：
- 无 API Key 时：100% 规则引擎，Demo 不受影响
- 有 Key 时：T1/T2/T2.5/T5 全部启用 DeepSeek 增强
- LLM 调用失败：自动降级，打印 `[Tool] LLM failed, fallback to rule-based`
- "周末想吃日料" → 返回日料相关方案（两段式）
- "带老婆孩子出去玩" → 返回 family 三段式方案
- 不同 query 结果出现显著差异

---

## 2026-05-18 | 前端 Loading 状态 + 调试日志系统

**背景**：
1. LLM 调用耗时 1-3 秒，前端无反馈，用户体验差
2. 用户需要追踪每次 query 的 Agent 调用链路，便于排查问题
3. 用户需要记录代码修改历史

**修改内容**：
1. `frontend/src/App.jsx`：
   - 新增 `loadingText` 状态
   - Header 增加旋转 spinner + 状态文字
   - 聊天界面增加跳动圆点气泡（"AI 正在思考方案..."）
   - 确认页/修改页增加白色半透明遮罩 + 大 spinner
2. `frontend/index.html`：增加 `spin` / `bounce` CSS 动画
3. 新增 `agent/query_logger.py`：QueryLogger 类，自动记录每次 query 的 Agent 调用链路
4. `agent/planner.py`：在每个 Agent 调用前后插入 `logger.log_agent()` 和 `logger.log_state_transition()`
5. 新增 `CHANGELOG.md`：本文件，记录项目代码变更历史

**实现效果**：
- 前端发送 query 后显示"AI 正在思考方案..."
- 预订时显示"正在为您预订..."
- 每次 query 自动记录到 `agent/query_log.md` 和 `agent/query_log.jsonl`
- 日志包含：query 内容、时间、每个 Agent 的输入输出、状态跳转、最终方案

---
## Issue #1：不同 query 返回结果雷同，且未按用户品类偏好推荐

**提出时间**：当前对话

**现象**：
- 输入 "周末想吃日料"，返回方案中没有日料餐厅
- 输入 "带老婆孩子出去玩"、"和女朋友约会"、"4个哥们聚一聚"，返回的 POI 组合高度雷同
- 所有方案几乎总是：金逸影城 → 比格披萨/海底捞 → teamLab

**根因分析**：
1. **T1 丢失品类偏好**：`UserIntent` 模型没有 `category_preferences` 字段，"日料"这个关键信息未被提取
2. **T1 场景误判**："周末想吃日料"被 LLM 解析为 `scene=explore`，因为 Prompt 中"周末"未做任何限制
3. **T2 召回只看场景标签**：没有根据用户明确的品类偏好（如日料/火锅/西餐）做定向召回
4. **T2 精排未给品类偏好加权**：匹配的品类没有额外加分，日料店在精排中排名靠后
5. **三段式序列僵化**：开场总是影城（过渡衔接），主力总是 pizza/火锅（高 decision_weight），收尾总是 teamLab（高评分），导致所有 query 结果趋同

**修复方案**：
1. `models/schemas.py`：给 `UserIntent` 增加 `category_preferences: List[str]` 字段
2. `tools/t1_intent_parser_llm.py`：
   - Prompt 中增加品类提取规则（日料/火锅/西餐/粤菜/展览/电影等）
   - 修复场景误判："周末"不应触发 explore
3. `tools/t2_recommender.py`：
   - 召回阶段：如果有 `category_preferences`，将该品类 POI 的 `decision_weight` 临时提升，确保进入候选池
   - 精排阶段：对匹配品类的 POI 额外 +0.3 分
   - 序列生成：如果用户明确指定品类，允许两段式（餐饮+收尾），不要强制插入过渡衔接
4. `tools/t1_intent_parser.py`（规则版降级）：同步增加品类提取逻辑

**修复状态**：已完成

**实际修复内容**：
1. `models/schemas.py`：`UserIntent` 增加 `category_preferences: List[str]` 字段
2. `tools/t1_intent_parser_llm.py`：
   - Prompt 增加品类提取规则（日料/火锅/烧烤/川菜/粤菜/西餐/披萨/轻食/咖啡/甜品/电影/展览/KTV/剧本杀）
   - 修复场景误判：明确"周末"只是时间词，不应触发 explore
   - `_parse_llm_output` 解析 `category_preferences`
3. `tools/t1_intent_parser.py`（规则版降级）：
   - 增加 `_CATEGORY_KEYWORDS` 映射
   - 增加 `_extract_categories` 方法
   - 从 explore 关键词中移除"全天"
4. `tools/t2_recommender.py`：
   - `_recall`：匹配品类的 POI `decision_weight` 临时 +0.3
   - `_rank`：匹配品类的 POI 精排额外 +0.3 分
   - `_build_sequences`：如果用户明确指定餐饮品类，优先两段式（餐饮+收尾），跳过开场

**验证结果**：
- "周末想吃日料" → category_preferences=['日料']，方案为日料店→teamLab（两段式）
- "带老婆孩子出去玩" → category_preferences=[]，方案为影城→餐饮→teamLab（三段式）
- 不同 query 返回结果已出现明显差异

---

## Issue #2：API Key 暴露

**提出时间**：当前对话

**现象**：用户在对话中直接贴出了 DeepSeek API Key

**根因分析**：对话环境不安全，API Key 一旦输出到对话中即被记录

**修复方案**：
- 已提醒用户到 DeepSeek 控制台轮换 Key
- `.gitignore` 已忽略 `.env` 文件

**修复状态**：已提醒，需用户自行操作

---
