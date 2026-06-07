# 本地场景短时活动规划与执行 Agent — 开发计划 v1

**基于现状**：已有 `mt_hackathon_data_demo30.xlsx`（29条POI，27个字段），数据非终版，后续会增删字段/补充POI。
**核心原则**：框架与数据解耦，所有 Tool 代码不 hardcode 字段假设，缺失字段走默认值/运行时计算，数据更新只改加载层。

---

## 一、数据层现状与缺口分析

### 1.1 已有字段（27个）
`poi_id, 行政区, 店名, 一级分类, 二级分类, 适合亲子, 适合社交, 适合约会, 功能标签, 氛围标签, 评分, 人均, 推荐菜1-5, 评论标签1-5, 是否有儿童餐, 停车是否方便, 是否有包间, 是否可以携带宠物, 地址`

### 1.2 缺失字段（对比需求文档 v2，需默认值填充）
- **场景标签**：`elderly_tag`（长辈）、`explore_tag`（跨区探索）
- **语义增强分数**：`kid_friendly_score, healthy_fit_score, social_photo_score, group_seat_score, romantic_score, elderly_score, decision_weight`
- **营业/时长**：`is_paid, need_booking, open_time, suggested_duration`

### 1.3 结构性缺口
- **"开场放电"类 POI 缺失**：当前数据无公园、博物馆、展览馆等"开场"节点，只有"主力消费/过渡衔接/收尾点缀"。
- **餐饮占比过高**：21/29 是餐饮，非餐饮选择少。

### 1.4 应对策略（写入代码）
1. **数据加载层抽象化**：`load_poi_db()` 统一读取 Excel/JSON，自动将"是/否"转 bool，缺失字段填充默认值，输出标准 Pydantic `POI` 对象。
2. **语义分数运行时计算**：T2 精排阶段，若数据无 `*_score`，则按规则动态计算（如 `适合亲子=是 + 有儿童餐 + 停车方便 → kid_friendly_score=0.8`）。数据补充后，切换为直接读取。
3. **序列生成兼容两段式**：开场段允许为空或从"过渡衔接"降级充当开场，数据补充后自然恢复三段式。
4. **场景标签兜底**：`elderly` 场景临时用"安静型+停车方便+口味清淡（粤菜/轻食）"近似召回；`explore` 临时用"放宽距离+非本区"近似。

---

## 二、开发阶段与交付物

### Phase 1：骨架与数据无关层（1 天）
**目标**：搭起不依赖具体字段的代码骨架，后续数据变更只改 `load_poi_db`。

| 序号 | 文件 | 内容 | 数据无关性说明 |
|:---|:---|:---|:---|
| 1 | `models/schemas.py` | 全部 Pydantic 模型（POI 含所有 v2 字段，但给默认值） | 字段全定义，默认值兜底，数据加载层负责映射 |
| 2 | `data/loader.py` | `load_poi_db(path)` + `load_social_db(path)` | 唯一需要随数据变更修改的文件；支持 Excel/JSON；自动填充缺失字段 |
| 3 | `main.py` | FastAPI 骨架 + CORS + 健康检查 `/health` | 纯框架，与数据无关 |

**交付标准**：`python main.py` 能启动， `/health` 返回 200。

---

### Phase 2：T1 + T2 核心推荐引擎（1.5 天）
**目标**：跑通"意图解析 → 召回 → 精排 → 序列生成 → 多样性重排"，输出 3 套 Plan。

| 序号 | 文件 | 核心内容 | 数据变更应对 |
|:---|:---|:---|:---|
| 4 | `tools/t1_intent_parser.py` | 关键词规则匹配 5 种场景，提取时长/距离/偏好 | 与数据无关 |
| 5 | `tools/t2_recommender.py` | 召回（标签+距离过滤）→ 精排（权重*分数，支持运行时计算）→ 序列生成（兼容两段式）→ 多样性重排（top_k=3） | 精排分数优先读数据字段，缺失则运行时计算；序列生成不强制三段；function_tag 不 hardcode 具体值 |

**关键设计决策**：
- **精排分数**：`score = sum(weight_i * (poi.score_i or calc_score_i(poi)))`。`calc_score_i` 是纯函数，基于已有字段规则计算，数据补充后此函数可被覆盖。
- **序列生成**：`开场`段若召回为空，则退化为"主力+收尾"两段式；时间衔接逻辑通用化（start + duration + transit = end）。
- **距离**：当前数据无坐标，先用"同行政区=近距离，跨区=远距离"模拟，后续补充 lat/lng 后替换为真实距离计算。

**交付标准**：给定家庭亲子意图 → 输出 3 套不重复的 Plan（即使当前数据非餐饮选择少，也能出 3 套）。

---

### Phase 3：T2.5 + T3 验证层（1 天）
**目标**：社交验证（Mock 先行）+ 场所校验，标记 Red Flag 和 blocking。

| 序号 | 文件 | 核心内容 | 数据变更应对 |
|:---|:---|:---|:---|
| 6 | `data/social_db.json` | Mock 社交评价库（30条POI各2-3条） | 数据层，可随 POI 增删调整 |
| 7 | `tools/t2_5_social_checker.py` | 读取 social_db → 情感分析/RedFlag检测 → 分数修正 → 自动替换降级POI | 情感词典和 RedFlag 关键词外置为配置（`config/sentiment_rules.json`），不硬编码在代码里 |
| 8 | `tools/t3_venue_checker.py` | Mock 排队/余位/营业时间校验；结合 T2.5 red_flags 联合判断 | 与数据无关 |

**关键设计决策**：
- T2.5 的情感分析和 Red Flag 规则写入外置 JSON 配置，方便 Demo 时快速调整阈值和关键词。
- OpenCLI 真实抓取作为 **P1 增强**，先以 `demo_mode=False` 跑通 Mock 链路，框架里预埋 `_fetch_via_opencli` 接口即可。

**交付标准**：输入 3 套 Plan → 输出修正后的 3 套 Plan（含 red_flags）；T3 返回 feasibility 报告。

---

### Phase 4：T4 + T5 执行与发布层（1 天）
**目标**：Mock 下单/预订 + 生成 IM 分享卡片。

| 序号 | 文件 | 核心内容 | 数据变更应对 |
|:---|:---|:---|:---|
| 9 | `mock/dispatch_center.py` | Mock 履约中心：reserve/buy_ticket/order/delivery/cancel；支持失败率配置 | 与数据无关；失败率和响应延迟外置配置 |
| 10 | `tools/t4_executor.py` | Plan → Action 拆解 → 拓扑排序（并行/串行）→ Mock Dispatch → 结果分类（all_success/partial/failed） | Action 类型映射表外置（`config/action_map.json`），不 hardcode "餐饮=订位"规则 |
| 11 | `tools/t5_publisher.py` | 生成自然语言文案 + IM 卡片 Payload；支持 modify_history 高亮 | 文案模板外置（`config/templates/`），方便调整语气词和格式 |

**交付标准**：选中 Plan → 执行返回 receipts/failures → 生成可渲染的 IM Payload。

---

### Phase 5：状态机调度与 API 层（0.5 天）
**目标**：将 T1~T5 串成状态机，暴露 REST API。

| 序号 | 文件 | 核心内容 |
|:---|:---|:---|
| 12 | `agent/planner.py` | `PlanningAgent` 状态机：三个主入口 `plan()` / `confirm_and_execute()` / `modify_plan()` |
| 13 | `main.py`（补全） | `POST /api/plan`, `POST /api/execute`, `POST /api/modify` |

**状态定义**：`idle → parsing → planning → social_checking → checking → awaiting_confirm → executing → (fallback) → done`

**交付标准**：Postman/curl 可调通一次完整 happy path。

---

### Phase 6：前端最小可用界面（1 天）
**目标**：IM 聊天流 + 方案卡片 + 确认/结果页，能对接到后端 API。

| 序号 | 文件 | 核心内容 |
|:---|:---|:---|
| 14 | `frontend/src/components/ChatBubble.jsx` | 左用户右 Agent，支持文本/卡片混排 |
| 15 | `frontend/src/components/PlanCard.jsx` | 3 张方案卡片：主题+总价+时间线+red_flags+雷达评分+确认按钮 |
| 16 | `frontend/src/components/ConfirmPanel.jsx` | Action 清单状态展示 |
| 17 | `frontend/src/components/ResultCard.jsx` | 「搞定了」文案+凭证折叠+分享按钮 |
| 18 | `frontend/src/components/ModifyPanel.jsx` | 场景五局部修改（已确认置灰，未执行可替换，实时差价） |
| 19 | `frontend/src/App.jsx` | 页面状态机：chat → plans → confirm → result → modify |

**交付标准**：浏览器打开前端 → 输入一句话 → 看到 3 套方案 → 点击确认 → 看到执行结果 → 看到分享卡片。

---

### Phase 7：增强与收尾（0.5~1 天，弹性）
按优先级可选做：

| 优先级 | 内容 | 说明 |
|:---|:---|:---|
| P1 | OpenCLI 真实抓取接入 | 环境就绪后，改 `t2_5_social_checker.py` 的 `demo_mode` 开关即可 |
| P1 | 场景五完整链路 | `modify_plan` 端到端测试 |
| P1 | 设计文档 `design-doc.md` | ≤2 页，含架构图、状态机、核心决策逻辑 |
| P2 | 数据补全后的无缝切换 | 验证 `loader.py` 能正确读取新数据，不改动 Tool 代码 |
| P2 | 长辈/情侣/跨区 Demo | 数据有标签后自动支持，无需改代码 |

---

## 三、项目结构（终态）

```
meituan-hackathon-s2/
├── README.md
├── design-doc.md
├── development_plan.md          ← 本文件
├── main.py                      # FastAPI 入口
├── requirements.txt
├── config/                      ← 新增：外置配置，数据/规则变更不改动代码
│   ├── sentiment_rules.json     # T2.5 情感/RedFlag 规则
│   ├── action_map.json          # T4 POI→Action 映射
│   └── templates/               # T5 文案模板
├── data/
│   ├── mt_hackathon_data_demo30.xlsx   # 源数据（你的文件）
│   ├── poi_db.json              # 由 loader.py 生成的标准数据（可选缓存）
│   ├── social_db.json           # Mock 社交评价
│   └── loader.py                # 唯一随数据变更而修改的文件
├── models/
│   └── schemas.py               # Pydantic 模型，默认值兜底
├── tools/
│   ├── t1_intent_parser.py
│   ├── t2_recommender.py
│   ├── t2_5_social_checker.py
│   ├── t3_venue_checker.py
│   ├── t4_executor.py
│   └── t5_publisher.py
├── agent/
│   └── planner.py               # 状态机调度
├── mock/
│   └── dispatch_center.py
└── frontend/
    └── src/...
```

---

## 四、数据变更的「零代码改动」边界

以下变更发生时，**只需修改 `data/loader.py` 或配置文件，不改动 Tool/Agent 代码**：

| 变更类型 | 处理方式 |
|:---|:---|
| Excel 增删字段 | 改 `loader.py` 的映射字典 |
| POI 数量从 29 增加到 35 | 无需改动，代码按列表长度自适应 |
| 补充 `elderly_tag` / `explore_tag` | `loader.py` 读取新字段，默认值逻辑自动失效 |
| 补充语义增强分数 | `loader.py` 读取后填充，`t2_recommender.py` 优先用数据分数，存在即覆盖运行时计算 |
| 补充 `open_time` / `suggested_duration` | `loader.py` 读取，`t3_venue_checker.py` 和 `t2_recommender.py` 自动使用 |
| 补充公园/博物馆等"开场"POI | 无需改动，`t2_recommender.py` 的序列生成自动识别 function_tag 并放入开场段 |
| 调整情感分析关键词 | 改 `config/sentiment_rules.json` |
| 调整 Mock 失败率 | 改 `mock/dispatch_center.py` 的配置参数（外置） |

---

## 五、风险评估与应对

| 风险 | 应对 |
|:---|:---|
| 数据后续大幅调整字段名/结构 | `loader.py` 独立封装映射逻辑；Pydantic 模型用别名(alias)兼容 |
| "开场"类 POI 长期缺失 | 序列生成兼容两段式，开场段为空时前端展示"直接开始" |
| OpenCLI 环境不可用 | T2.5 以 Mock 模式跑通全部链路，OpenCLI 作为开关增强 |
| 前端时间不足 | 先用最简 React（单页面状态机），不交互动画，保证 Demo 流程完整 |
| 长辈/情侣/跨区场景数据暂不支持 | T1 可解析这些场景，T2 用兜底规则近似召回，数据补充后精度自然提升 |

---

请确认本计划后，我将按 **Phase 1 → Phase 2 → ...** 的顺序逐段交付代码。
