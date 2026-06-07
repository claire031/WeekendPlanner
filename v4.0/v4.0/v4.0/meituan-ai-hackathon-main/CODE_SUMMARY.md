# 美团AI Hackathon - 代码逻辑总结

> 项目名称：本地场景短时活动规划与执行 Agent
> 文档日期：2026-05-22

---

## 📋 项目概述

这是一个基于 Agent 编排的本地活动规划与执行系统，通过自然语言输入自动生成、校验、执行本地出行方案，并支持动态修改。

### 核心特性

- **多阶段流水线**：意图解析 → 推荐生成 → 社交验证 → 场所校验 → 执行 → 发布
- **场景自适应**：支持家庭、朋友、情侣、长辈、探索 5 种场景
- **LLM 增强**：Claude API 用于意图解析和主题生成，失败时自动降级到规则版本
- **状态机编排**：完整的 Agent 状态流转和异常处理
- **Mock 执行**：模拟真实订座、购票、配送等操作

---

## 🏗️ 系统架构

### 整体架构图

```
┌─────────────────────────────────────────────────────────────┐
│                        Frontend (Vue)                        │
│  - 用户输入界面  - 方案展示  - 执行确认  - 动态修改         │
└──────────────────────┬──────────────────────────────────────┘
                       │ HTTP API
┌──────────────────────▼──────────────────────────────────────┐
│                   FastAPI Backend (main.py)                 │
│  - /api/plan      - 生成方案                                  │
│  - /api/execute   - 执行方案                                  │
│  - /api/modify    - 修改方案                                  │
└──────────────────────┬──────────────────────────────────────┘
                       │
┌──────────────────────▼──────────────────────────────────────┐
│              PlanningAgent (agent/planner.py)               │
│         状态机驱动的 Agent 编排核心                           │
└────┬─────────┬─────────┬─────────┬─────────┬───────────────┘
     │         │         │         │         │
    T1        T2       T2.5      T3        T4       T5
  意图解析   推荐引擎  社交验证  场所校验   执行器    发布器
```

### 目录结构

```
美团AI hackathon/
├── main.py                 # FastAPI 主入口
├── agent/
│   ├── planner.py          # Agent 编排核心（状态机）
│   └── query_logger.py     # 查询日志记录
├── models/
│   └── schemas.py          # Pydantic 数据模型
├── tools/
│   ├── t1_intent_parser.py          # T1 意图解析（规则版）
│   ├── t1_intent_parser_llm.py      # T1 意图解析（LLM版）
│   ├── t2_recommender.py            # T2 推荐引擎
│   ├── t2_5_social_checker.py       # T2.5 社交验证
│   ├── t3_venue_checker.py          # T3 场所校验
│   ├── t4_executor.py               # T4 执行器
│   ├── t5_publisher.py              # T5 发布器（规则版）
│   ├── t5_publisher_llm.py          # T5 发布器（LLM版）
│   └── llm_wrapper.py               # LLM 调用封装
├── data/
│   ├── loader.py           # 数据加载器
│   └── social_db.json      # 社交评价 Mock 数据
├── mock/
│   └── dispatch_center.py  # Mock 执行中心
├── config/
│   ├── llm_config.py       # LLM 配置
│   └── templates/          # Prompt 模板
└── frontend/               # Vue 前端项目
```

---

## 🔄 核心流程

### 阶段一：生成方案

```
用户输入
    │
    ▼
┌─────────────────┐
│  T1 意图解析    │
│  - 场景识别     │
│  - 约束提取     │
│  - 权重计算     │
└────────┬────────┘
         │ UserIntent
         ▼
┌─────────────────┐
│  T2 推荐引擎    │
│  - 召回         │
│  - 精排         │
│  - 序列生成     │
│  - 多样性重排   │
└────────┬────────┘
         │ Plan[] (3套方案)
         ▼
┌─────────────────┐
│ T2.5 社交验证   │
│  - 评价分析     │
│  - RedFlag检测  │
│  - 分数修正     │
└────────┬────────┘
         │ Plan[] (修正后)
         ▼
┌─────────────────┐
│  T3 场所校验    │
│  - 排队查询     │
│  - 余位检查     │
│  - 可行性判断   │
└────────┬────────┘
         │ Plan[] (校验后)
         ▼
┌─────────────────┐
│  awaiting_confirm│
│  等待用户确认   │
└─────────────────┘
```

### 阶段二：执行方案

```
用户确认方案
    │
    ▼
┌─────────────────┐
│   T4 执行器     │
│  - Action拆解   │
│  - 依赖编排     │
│  - 并行/串行执行│
│  - 降级处理     │
└────────┬────────┘
         │ Receipt[] / Failure[]
         ▼
┌─────────────────┐
│   T5 发布器     │
│  - 生成分享卡片 │
│  - 格式化输出   │
│  - 变更高亮     │
└────────┬────────┘
         │ IM Payload
         ▼
┌─────────────────┐
│     done        │
│   执行完成      │
└─────────────────┘
```

### 场景五：临时修改

```
用户提出修改
    │
    ▼
┌─────────────────┐
│ T4 差异执行     │
│  - 取消旧订单   │
│  - 预订新订单   │
│  - 计算差价     │
└────────┬────────┘
         │
         ▼
┌─────────────────┐
│ T5 更新发布     │
│  - 生成新卡片   │
│  - 变更标注     │
└─────────────────┘
```

---

## 🧩 核心模块详解

### 1. 数据模型 (`models/schemas.py`)

#### UserIntent - 用户意图
```python
class UserIntent(BaseModel):
    scene: Literal["family", "friends", "couple", "elderly", "explore"]
    duration_minutes: int          # 活动时长
    radius_km: float                # 搜索半径
    constraints: Dict[str, Any]    # 结构化约束
    weights: Dict[str, float]      # 评分权重
    soft_preferences: List[str]    # 软性偏好
    budget_hint: str               # 预算暗示
    category_preferences: List[str] # 品类偏好
```

#### POI - 兴趣点
```python
class POI(BaseModel):
    poi_id: str
    name: str
    district: str
    category_l1: str              # 一级分类（餐饮/电影/娱乐）
    category_l2: str              # 二级分类（火锅/影城/展览）

    # 场景标签
    kid_friendly_tag: bool
    social_tag: bool
    dating_tag: bool
    elderly_tag: bool
    explore_tag: bool

    # 功能/氛围
    function_tag: str             # 主力消费/过渡衔接/收尾点缀/开场放电
    vibe_tag: str                 # 热闹型/安静型/打卡型

    # 评分/价格
    rating: float
    avg_price: int
    recommend_dishes: List[str]
    review_tags: List[str]

    # 设施
    has_kids_meal: bool
    parking_easy: bool
    has_private_room: bool
    allow_pet: bool

    # 营业/时长
    is_paid: bool
    need_booking: bool
    open_time: str
    suggested_duration: int

    # 语义增强分数
    kid_friendly_score: float
    healthy_fit_score: float
    social_photo_score: float
    group_seat_score: float
    romantic_score: float
    elderly_score: float
    decision_weight: float
```

#### Plan - 完整方案
```python
class Plan(BaseModel):
    plan_id: str
    theme: str                    # 方案主题
    timeline: List[PlanPOI]       # 时间线
    total_cost: float             # 总费用
    travel_distance: float        # 总距离
    radar_scores: Dict[str, float] # 雷达图评分
    social_adjusted: bool         # 是否经社交验证修正
    red_flags: List[str]          # 风险标识
```

#### AgentState - Agent 状态
```python
class AgentState(BaseModel):
    state: Literal[
        "idle", "parsing", "planning", "social_checking",
        "checking", "awaiting_confirm", "executing",
        "fallback", "done", "error"
    ]
    message: str
    plans: List[Plan]
    selected_plan: Optional[Plan]
    receipts: List[Receipt]
    failures: List[Failure]
    im_payload: Optional[Dict[str, Any]]
    modify_history: List[Dict[str, Any]]
```

---

### 2. Agent 编排核心 (`agent/planner.py`)

#### 状态机状态流转

| 状态 | 说明 | 触发条件 |
|------|------|----------|
| `idle` | 空闲 | 初始状态 |
| `parsing` | 意图解析中 | 收到用户输入 |
| `planning` | 方案生成中 | 意图解析完成 |
| `social_checking` | 社交验证中 | 方案生成完成 |
| `checking` | 场所校验中 | 社交验证完成 |
| `awaiting_confirm` | 等待确认 | 校验完成，等待用户选择 |
| `executing` | 执行中 | 用户确认方案 |
| `fallback` | 降级处理 | 执行失败 |
| `done` | 完成 | 执行成功 |
| `error` | 错误 | 发生异常 |

#### 核心方法

**plan()** - 生成方案
```python
async def plan(user_input: str, scene_hint: Optional[str] = None) -> AgentState:
    1. T1 意图解析 → UserIntent
    2. T2 推荐引擎 → Plan[] (3套)
    3. T2.5 社交验证 → Plan[] (修正后)
    4. T3 场所校验 → Plan[] (校验后)
    5. 返回 awaiting_confirm 状态
```

**confirm_and_execute()** - 执行方案
```python
async def confirm_and_execute(plan_id: str) -> AgentState:
    1. 查找选中的方案
    2. T4 执行器执行
    3. T5 发布器生成分享内容
    4. 返回 done/fallback 状态
```

**modify_plan()** - 修改方案
```python
async def modify_plan(modify_request: Dict[str, Any]) -> AgentState:
    1. 解析修改请求
    2. T4 差异执行（取消旧 + 预订新）
    3. T5 生成带变更高亮的分享内容
    4. 返回 done 状态
```

---

### 3. 工具层详解

#### T1: 意图解析器

**规则版** (`t1_intent_parser.py`)
- 关键词匹配识别场景
- 正则提取数值约束
- 基于规则生成权重

**LLM 版** (`t1_intent_parser_llm.py`)
- Claude API 结构化抽取
- 复杂语义理解
- 失败自动降级到规则版

```python
class LLMIntentParser:
    def parse(self, raw_query: str) -> UserIntent:
        # 调用 Claude API
        result = call_llm_with_fallback(...)
        # 解析 JSON 输出
        return UserIntent(**data)
```

#### T2: 推荐引擎 (`t2_recommender.py`)

**四步流程**

1. **召回** (`_recall`)
   - 场景标签过滤
   - 距离过滤
   - 约束过滤
   - 品类偏好加权

2. **精排** (`_rank`)
   - 多目标加权评分
   - 公式：`score = Σ(weight_i * score_i)`
   - 品类偏好额外加分

3. **序列生成** (`_build_sequences`)
   - 三段式结构：开场 → 主力 → 收尾
   - 时间预算分配
   - 交通时间估算
   - 支持两段式降级

4. **多样性重排** (`_diversify`)
   - 按主题去重
   - 雷达图评分生成
   - LLM 生成生动主题名

**评分维度**
| 维度 | 权重示例（家庭场景） | 说明 |
|------|---------------------|------|
| kid_friendly_score | 0.35 | 亲子友好度 |
| healthy_fit_score | 0.20 | 健康适配度 |
| social_photo_score | 0.05 | 社交拍照度 |
| group_seat_score | 0.10 | 团体容纳度 |
| romantic_score | 0.00 | 浪漫氛围 |
| elderly_score | 0.05 | 长辈友好度 |
| rating | 0.15 | 评分 |
| decision_weight | 0.10 | 决策权重 |

#### T2.5: 社交验证器 (`t2_5_social_checker.py`)

```python
class SocialMediaChecker:
    async def check(plans: List[Plan], demo_mode: bool = False) -> List[Plan]:
        1. 遍历每个方案中的 POI
        2. 查询社交评价（小红书/微博/大众点评）
        3. 分析情感倾向（positive/negative/neutral）
        4. 标记 Red Flag
        5. 修正评分
        6. 自动替换问题 POI
```

**Red Flag 类型**
- 排队严重（>60分钟）
- 服务差评
- 卫生问题
- 临时闭店

#### T3: 场所校验器 (`t3_venue_checker.py`)

```python
class VenueChecker:
    async def check(plan: Plan) -> Dict:
        1. 遍历方案中的每个 POI
        2. Mock 查询实时状态
        3. 判断问题类型：
           - ok: 正常
           - warning: 排队30分钟/座位紧张
           - blocking: 满员/闭店
        4. 结合 T2.5 的 Red Flag 升级判断
        5. 返回可行性报告
```

#### T4: 执行器 (`t4_executor.py`)

**Action 拆解**
```python
# POI category → action type 映射
_DEFAULT_ACTION_MAP = {
    "火锅": "reserve_restaurant",
    "烧烤": "reserve_restaurant",
    "影城": "buy_ticket",
    "展览": "buy_ticket",
    "手工坊": "book_experience",
    "甜品": "order_delivery",
    # ...
}
```

**依赖编排**
```python
# 拓扑排序（Kahn 算法）
1. 构建依赖图
2. 计算入度
3. 分层执行
   - 组内并行
   - 组间串行
```

**局部修改支持**
```python
def _handle_partial_modify(original_plan, modify_request):
    1. 生成取消旧订单 Action
    2. 生成预订新 POI Action
    3. 更新 Plan timeline
    4. 计算差价
```

#### T5: 发布器 (`t5_publisher.py` / `t5_publisher_llm.py`)

**规则版**
```python
class PlanPublisher:
    def publish(plan, receipts, recipient, modify_history=None):
        1. 生成标题
        2. 生成摘要
        3. 按时间线格式化内容
        4. 生成费用汇总
        5. 变更高亮（modify_history）
```

**LLM 版**
- Claude API 生成更生动的描述
- 失败自动降级到规则版

---

### 4. 数据加载 (`data/loader.py`)

#### POI 数据加载流程

```python
def load_poi_db(path: Optional[str] = None) -> List[POI]:
    1. 读取 Excel/JSON 文件
    2. 字段映射（中文名 → 英文名）
    3. 类型转换
       - 布尔：是/否 → True/False
       - 数值：字符串 → float/int
       - 列表：推荐菜1-5 → List[str]
    4. 填充缺失字段
       - suggested_duration: 按分类推断
       - 语义分数: 按规则计算
    5. 构造 POI 对象（Pydantic 验证）
```

#### 字段映射表

| Excel 字段 | 英文字段 | 类型 |
|-----------|----------|------|
| poi_id | poi_id | str |
| 行政区 | district | str |
| 店名 | name | str |
| 一级分类 | category_l1 | str |
| 二级分类 | category_l2 | str |
| 适合亲子 | kid_friendly_tag | bool |
| 适合社交 | social_tag | bool |
| 适合约会 | dating_tag | bool |
| 功能标签 | function_tag | str |
| 氛围标签 | vibe_tag | str |
| 评分 | rating | float |
| 人均 | avg_price | int |
| 推荐菜1-5 | recommend_dishes | List[str] |
| 评论标签1-5 | review_tags | List[str] |
| 是否有儿童餐 | has_kids_meal | bool |
| 停车是否方便 | parking_easy | bool |
| 是否有包间 | has_private_room | bool |
| 地址 | address | str |

#### 语义分数计算规则

```python
# kid_friendly_score
score = 0.3
if kid_friendly_tag: score += 0.3
if has_kids_meal: score += 0.2
if parking_easy: score += 0.2

# healthy_fit_score
score = 0.3
if category_l2 in {"轻食", "粤菜", "西餐", "日料"}: score += 0.3
if vibe_tag == "安静型": score += 0.2

# social_photo_score
score = 0.3
if social_tag: score += 0.3
if vibe_tag in {"打卡型", "热闹型"}: score += 0.2
if dating_tag: score += 0.2

# group_seat_score
score = 0.3
if social_tag: score += 0.3
if has_private_room: score += 0.2
if vibe_tag == "热闹型": score += 0.2

# romantic_score
score = 0.3
if dating_tag: score += 0.3
if vibe_tag in {"安静型", "打卡型"}: score += 0.2
if category_l2 in {"日料", "西餐", "甜品"}: score += 0.2

# elderly_score
score = 0.3
if category_l2 in {"粤菜", "轻食", "早茶"}: score += 0.3
if parking_easy: score += 0.2
if vibe_tag == "安静型": score += 0.2

# decision_weight
score = 0.5 + (rating - 4.0) * 0.1 - (avg_price - 100) * 0.001
```

---

### 5. Mock 执行中心 (`mock/dispatch_center.py`)

```python
class MockDispatchCenter:
    async def dispatch(action_type, poi_id, poi_name, payload):
        # 模拟网络延迟
        await asyncio.sleep(random.uniform(0.5, 2.0))

        # 根据类型返回 Mock 结果
        if action_type == "reserve_restaurant":
            return {"success": True, "order_no": "R" + uuid, "status": "confirmed", ...}
        elif action_type == "buy_ticket":
            return {"success": True, "order_no": "T" + uuid, "qr_code": "...", ...}
        # ...
```

---

### 6. LLM 调用封装 (`tools/llm_wrapper.py`)

```python
def call_llm_with_fallback(prompt, fallback_fn, parser, tool_name):
    1. 调用 Claude API
    2. 如果成功：解析返回值
    3. 如果失败：执行 fallback_fn
    4. 返回结果
```

**降级策略**
- API 超时 → 使用 fallback
- 解析失败 → 使用 fallback
- 异常 → 使用 fallback

---

## 🎨 前端架构

### 技术栈
- **框架**: Vue 3
- **构建**: Vite
- **状态管理**: Pinia
- **UI 组件**: 自定义

### 核心页面
- **输入页**: 自然语言输入
- **方案页**: 3 套方案展示（雷达图、时间线）
- **执行页**: 执行状态、回执展示
- **修改页**: 动态修改界面

### API 调用
```javascript
// 生成方案
POST /api/plan
{
  "user_input": "周末带老婆孩子去玩",
  "scene_hint": null
}

// 执行方案
POST /api/execute
{
  "plan_id": "abc123"
}

// 修改方案
POST /api/modify
{
  "plan_id": "abc123",
  "replace_poi_id": "r001",
  "new_poi_id": "r002",
  "new_start_time": "14:00",
  "new_end_time": "16:00",
  "reason": "换个口味"
}
```

---

## 📊 数据流转示例

### 用户输入："周末带老婆孩子去玩，想吃日料"

```
┌─────────────────────────────────────────────────────────┐
│ 1. T1 意图解析                                           │
├─────────────────────────────────────────────────────────┤
│ 输入: "周末带老婆孩子去玩，想吃日料"                      │
│ 输出: UserIntent                                         │
│   scene: "family"                                        │
│   duration_minutes: 300                                  │
│   radius_km: 5.0                                         │
│   category_preferences: ["日料"]                         │
│   constraints: {"need_parking": true}                    │
│   weights: {kid_friendly: 0.35, ...}                    │
└─────────────────────────────────────────────────────────┘
                          │
                          ▼
┌─────────────────────────────────────────────────────────┐
│ 2. T2 推荐引擎                                           │
├─────────────────────────────────────────────────────────┤
│ 召回: 筛选 kid_friendly=true 且 category_l2="日料" 的POI  │
│ 精排: 按权重评分排序                                      │
│ 序列生成: 开场→日料→收尾                                  │
│ 多样性: 生成 3 套不同主题的方案                           │
│ 输出: Plan[] (3套)                                        │
│   - Plan A: "亲子日料之旅" [公园→日料店→甜品店]          │
│   - Plan B: "精致美食之旅" [书店→日料店→咖啡厅]          │
│   - Plan C: "文艺休闲之旅" [展览→日料店→书店]            │
└─────────────────────────────────────────────────────────┘
                          │
                          ▼
┌─────────────────────────────────────────────────────────┐
│ 3. T2.5 社交验证                                         │
├─────────────────────────────────────────────────────────┤
│ 查询小红书/大众点评评价                                   │
│ 发现 Plan A 的日料店有"排队严重"的 Red Flag              │
│ 修正评分: Plan A 评分 -0.2                               │
│ 输出: Plan[] (修正后)                                    │
└─────────────────────────────────────────────────────────┘
                          │
                          ▼
┌─────────────────────────────────────────────────────────┐
│ 4. T3 场所校验                                           │
├─────────────────────────────────────────────────────────┤
│ Mock 查询实时状态                                        │
│ Plan A: 正常                                             │
│ Plan B: 警告（排队30分钟）                               │
│ Plan C: 正常                                             │
│ 输出: Plan[] (校验后)                                    │
└─────────────────────────────────────────────────────────┘
                          │
                          ▼
┌─────────────────────────────────────────────────────────┐
│ 5. 用户确认 Plan A                                       │
├─────────────────────────────────────────────────────────┤
│ 用户选择: Plan A "亲子日料之旅"                          │
└─────────────────────────────────────────────────────────┘
                          │
                          ▼
┌─────────────────────────────────────────────────────────┐
│ 6. T4 执行器                                             │
├─────────────────────────────────────────────────────────┤
│ Action 拆解:                                             │
│   - book_experience(公园)                                │
│   - reserve_restaurant(日料店)                           │
│   - order_delivery(甜品店)                               │
│ 依赖编排: 按时间串行执行                                  │
│ 执行结果:                                                │
│   - Receipt: 公园门票订单 confirmed                       │
│   - Receipt: 日料店订座 confirmed                        │
│   - Receipt: 甜品外卖 confirmed                          │
└─────────────────────────────────────────────────────────┘
                          │
                          ▼
┌─────────────────────────────────────────────────────────┐
│ 7. T5 发布器                                             │
├─────────────────────────────────────────────────────────┤
│ 生成分享卡片:                                            │
│   标题: "周末亲子日料之旅"                               │
│   摘要: "公园漫步→日料午餐→甜品收尾"                     │
│   时间线: 14:00 公园 → 16:00 日料店 → 17:30 甜品         │
│   费用: ¥380/家庭                                        │
│ 输出: IM Payload (分享给老婆)                            │
└─────────────────────────────────────────────────────────┘
                          │
                          ▼
┌─────────────────────────────────────────────────────────┐
│ 8. 完成                                                  │
├─────────────────────────────────────────────────────────┤
│ 状态: done                                               │
│ 消息: "搞定了，方案已安排完毕！"                         │
└─────────────────────────────────────────────────────────┘
```

---

## 🚀 启动流程

### 后端启动

```bash
# 1. 安装依赖
pip install -r requirements.txt

# 2. 配置环境变量
# .env 文件
ANTHROPIC_API_KEY=your_key_here
ENABLE_LLM=true

# 3. 启动服务
python main.py
# 或
uvicorn main:app --host 0.0.0.0 --port 8000 --reload
```

### 前端启动

```bash
cd frontend

# 安装依赖
npm install

# 启动开发服务器
npm run dev
```

---

## 🔧 配置说明

### LLM 配置 (`config/llm_config.py`)

```python
ENABLE_LLM = True  # 是否启用 LLM（T1/T5）
ANTHROPIC_API_KEY = os.getenv("ANTHROPIC_API_KEY")
MODEL = "claude-sonnet-4-20240529"
MAX_TOKENS = 2048
TEMPERATURE = 0.3
```

### 场景权重配置

已在 `t1_intent_parser_llm.py` 中定义默认权重矩阵，每个场景有 8 个维度的权重配置。

---

## 📝 日志系统

### 查询日志 (`agent/query_logger.py`)

```python
class QueryLogger:
    def log_agent(agent_name, input_data, output_data, notes):
        # 记录每个 Agent 的调用

    def log_state_transition(from_state, to_state, reason):
        # 记录状态转换

    def finalize(result):
        # 记录最终结果
```

### 日志输出

- `agent/query_log.md`: 人类可读的日志
- `agent/query_log.jsonl`: 结构化 JSON 日志

---

## 🎯 关键设计决策

### 1. LLM 降级策略
- **原因**: LLM API 可能不稳定
- **实现**: 所有 LLM 调用都包裹在 `call_llm_with_fallback` 中
- **效果**: API 失败时自动切换到规则版本

### 2. 状态机编排
- **原因**: 复杂流程需要清晰的状态管理
- **实现**: AgentState 统一管理所有状态
- **效果**: 前端可以根据状态展示不同 UI

### 3. Mock 执行
- **原因**: Hackathon 场景无法接入真实 API
- **实现**: MockDispatchCenter 模拟各种执行结果
- **效果**: 完整展示执行流程，包括失败场景

### 4. 语义分数填充
- **原因**: Excel 数据可能缺少语义分数
- **实现**: `_fill_derived_scores` 基于已有字段计算
- **效果**: 数据缺失时自动补全，不影响核心流程

### 5. 多样性重排
- **原因**: 避免推荐 3 套相似方案
- **实现**: 按主题去重 + LLM 生成生动名称
- **效果**: 用户获得风格各异的方案选择

---

## 🔮 未来扩展方向

### 1. 真实 API 接入
- 美团餐饮订座 API
- 猫眼/淘票票购票 API
- 美团外卖 API
- 高德地图路径规划 API

### 2. 用户反馈学习
- 收集用户选择记录
- 调整场景权重
- 个性化推荐

### 3. 实时数据更新
- 排队信息实时同步
- 营业时间动态获取
- 优惠信息实时抓取

### 4. 多人协作
- 方案分享链接
- 在线投票选择
- 实时修改同步

---

## 📚 参考资料

- [开发需求文档](./本地场景短时活动规划与执行\ Agent\ —\ 开发需求文档\ v2.txt)
- [LLM 增强计划](./llm_enhancement_plan.md)
- [开发计划](./development_plan.md)
- [问题修复记录](./issues_and_fixes.md)
- [更新日志](./CHANGELOG.md)

---

## 👥 团队信息

**项目**: 美团AI Hackathon S2 Demo
**类型**: 本地场景短时活动规划与执行 Agent
**技术栈**: Python + FastAPI + Vue + Claude API
