# 问题记录与修复方案存档

> 本文档记录用户向 Agent 提出的每个问题、根因分析和修复方案。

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
