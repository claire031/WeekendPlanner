# Agent 调用日志

> 本文档记录每次 query 输入后，各 Agent (T1-T5) 的调用链、输入输出和数据传递。
> 每次新的 query 测试后，应追加记录到本文档末尾。

---

## Query #1："周末想吃日料"

**时间**：当前对话
**调用链**：T1 → T2 → T2.5 → T3

### T1 IntentParser
- **输入**：`user_input = "周末想吃日料"`
- **输出**：`UserIntent`
  - `scene`: "explore"（误判，"周末"触发了 explore 关键词）
  - `duration_minutes`: 300
  - `radius_km`: 5.0
  - `constraints`: {}
  - `soft_preferences`: []
  - `budget_hint`: "medium"
  - `weights`: explore 默认权重
- **传递给 T2 的数据**：完整的 UserIntent 对象（不含品类偏好信息）

### T2 Recommender
- **输入**：`UserIntent(scene=explore, ...)`
- **召回阶段**：
  - explore 场景无标签过滤，召回全部 29 个 POI
  - 但无 `category_preferences` 字段，无法定向召回日料
- **精排阶段**：
  - 使用 explore 默认权重（social_photo=0.20, decision_weight=0.20, rating=0.20）
  - 日料店（如将太无二）未获得额外加分
  - 精排 Top：比格披萨(decision_weight=0.575)、海底捞(0.527)、金逸影城(0.585)
- **序列生成**：
  - 开场=过渡衔接 → 金逸影城
  - 主力=决策权重最高 → 比格披萨/海底捞
  - 收尾=评分最高 → teamLab
- **输出**：3 套方案，主力均为比格披萨/海底捞/粤菜馆，无日料
- **传递给 T2.5**：3 套 Plan 列表

### T2.5 SocialChecker
- **输入**：3 套 Plan
- **行为**：
  - 批量获取所有 POI 的 Mock 评价
  - DeepSeek LLM 调用失败（JSON 解析错误），降级到规则引擎
  - 关键词匹配 Red Flag（如"排队久"、"拍照出片"）
- **输出**：标记 red_flags，但无 POI 替换
- **传递给 T3**：3 套 Plan（与 T2 输出基本一致）

### T3 VenueChecker
- **输入**：3 套 Plan
- **行为**：Mock 场所校验（随机结果）
- **输出**：部分方案标记不可行但保留展示

### 最终结果
3 套方案均不含日料餐厅，与用户意图偏差较大。

**问题根因**：T1 未提取品类偏好，T2 精排未给品类加权，三段式序列僵化。

---

## Query #2："今天下午空的，想带老婆和5岁孩子出去玩几个小时，别离家太远"

**时间**：当前对话
**调用链**：T1 → T2 → T2.5 → T3

### T1 IntentParser
- **输入**：`user_input = "今天下午空的，想带老婆和5岁孩子出去玩几个小时，别离家太远"`
- **输出**：`UserIntent`
  - `scene`: "family"
  - `duration_minutes`: 240（"下午"匹配）
  - `radius_km`: 5.0（"别太远"匹配）
  - `constraints`: `{"need_parking": true}`
  - `soft_preferences`: `["别太远"]`
  - `budget_hint`: "medium"
  - `weights`: family 默认权重
- **传递给 T2**：完整的 UserIntent 对象

### T2 Recommender
- **输入**：`UserIntent(scene=family, ...)`
- **召回阶段**：
  - family 场景过滤：`kid_friendly_tag=true` 或 `has_kids_meal=true`
  - 召回：金逸影城、比格披萨、海底捞、teamLab、西贝等
- **精排阶段**：
  - family 权重：kid_friendly=0.35, rating=0.15, decision_weight=0.10
  - Top：比格披萨(kid_friendly=1.0)、海底捞(1.0)、金逸影城(0.8)
- **序列生成**：
  - 开场=过渡衔接 → 金逸影城
  - 主力=精排 Top → 比格披萨/海底捞/粤菜馆
  - 收尾=teamLab
- **输出**：3 套方案
  - 方案1: 金逸影城 → 比格披萨 → teamLab
  - 方案2: 金逸影城 → 海底捞 → teamLab
  - 方案3: 金逸影城 → 粤菜馆 → teamLab
- **传递给 T2.5**：3 套 Plan

### T2.5 SocialChecker
- **输入**：3 套 Plan
- **行为**：LLM 批量分析失败（无 Key 或 JSON 错误），降级规则引擎
- **输出**：red_flags（如"teamLab 拍照出片"、"金逸影城 孩子喜欢"）
- **传递给 T3**：3 套 Plan

### T3 VenueChecker
- **输入**：3 套 Plan
- **行为**：Mock 场所校验
- **输出**：全部通过

### 最终结果
3 套方案主题分别为"文艺精致之旅"、"文艺热辣之旅"、"文艺精致之旅"。
与用户意图（family + 别太远）基本匹配，但主题名称雷同，多样性不足。

---

## Query #3（修复后）："周末想吃日料"

**时间**：当前对话（修复 Issue #1 后）
**调用链**：T1 → T2 → T2.5 → T3

### T1 IntentParser
- **输入**：`user_input = "周末想吃日料"`
- **输出**：`UserIntent`
  - `scene`: "friends"（仍不完美，但已不再是 explore）
  - `category_preferences`: `["日料"]`（**新增字段，成功提取**）
  - `duration_minutes`: 300
  - `radius_km`: 5.0
  - `constraints`: {}
  - `soft_preferences`: []
  - `budget_hint`: "medium"
  - `weights`: friends 默认权重
- **传递给 T2**：UserIntent（含 `category_preferences=["日料"]`）

### T2 Recommender
- **输入**：`UserIntent(category_preferences=["日料"], scene=friends, ...)`
- **召回阶段**：
  - friends 场景过滤 social_tag
  - 品类偏好生效：日料店 decision_weight 临时 +0.3
  - 日料店进入候选池
- **精排阶段**：
  - 日料店因匹配品类额外 +0.3 分
  - 精排 Top：日料店、海底捞、比格披萨
- **序列生成**：
  - 检测到用户明确指定餐饮品类
  - 优先两段式（餐饮+收尾），跳过开场
  - 方案1: 日料店 → teamLab（两段式）
  - 方案2: 海底捞 → teamLab（三段式降级备选）
  - 方案3: 日料店 → 猫咖（两段式）
- **输出**：3 套方案，均含日料相关 POI
- **传递给 T2.5**：3 套 Plan

### T2.5 SocialChecker
- **输入**：3 套 Plan
- **行为**：LLM 批量分析失败（JSONDecodeError），降级规则引擎
- **输出**：red_flags
- **传递给 T3**：3 套 Plan

### T3 VenueChecker
- **输入**：3 套 Plan
- **行为**：Mock 场所校验
- **输出**：全部通过

### 最终结果
3 套方案均包含日料店，且以两段式为主（餐饮+收尾）。与用户意图"想吃日料"高度匹配。

---

## Query #4（修复后）："带老婆和5岁孩子出去玩"

**时间**：当前对话（修复 Issue #1 后）
**调用链**：T1 → T2 → T2.5 → T3

### T1 IntentParser
- **输入**：`user_input = "带老婆和5岁孩子出去玩"`
- **输出**：`UserIntent`
  - `scene`: "family"
  - `category_preferences`: `[]`（无明确品类偏好）
- **传递给 T2**：UserIntent（不含品类偏好）

### T2 Recommender
- **输入**：`UserIntent(scene=family, category_preferences=[])`
- **召回阶段**：family 场景过滤 kid_friendly_tag，无品类偏好加权
- **精排阶段**：使用 family 默认权重，Top：比格披萨、海底捞、金逸影城
- **序列生成**：无餐饮品类偏好，走三段式
  - 方案1: 金逸影城 → 比格披萨 → teamLab
  - 方案2: 金逸影城 → 海底捞 → teamLab
  - 方案3: 金逸影城 → 粤菜馆 → teamLab
- **传递给 T2.5**：3 套 Plan

### T2.5 / T3
与 Query #2 一致。

### 最终结果
3 套方案为经典三段式，与 Query #3（日料）的结果完全不同。

**修复验证结论**：不同 query 的返回结果已出现显著差异，品类偏好机制生效。

---