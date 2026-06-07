# Agent LLM 增强计划

**目标**：在现有规则+Mock骨架基础上，选择性接入通用 LLM API（OpenAI 兼容格式），将关键节点从"硬编码规则"升级为"LLM驱动"，显著提升 Demo 的"智能感"。

> 支持任意 OpenAI 兼容 API：OpenAI、Moonshot、DeepSeek、GLM、本地 vLLM 等。只需在 `.env` 中配置 `LLM_API_KEY`、`LLM_API_BASE`、`LLM_MODEL` 即可切换。

**原则**：
- 不破坏现有状态机、API 契约、前后端接口
- LLM 作为"增强层"插入，失败时自动降级到原规则引擎
- Hackathon Demo 导向，优先接入"用户感知最强"的节点

---

## 各节点 LLM 化评估

| Tool | 当前实现 | LLM价值 | 优先级 | 策略 |
|:---|:---|:---|:---|:---|
| **T1 IntentParser** | 关键词规则匹配 | **高**。解决规则覆盖不全、理解模糊/复杂表达、抽取隐含约束 | **P0** | **替换**：LLM抽取结构化意图 |
| **T2 Recommender** | 标签过滤+加权打分 | **中**。推荐理由更自然、跨场景泛化更强 | **P2** | **增强**：保留规则召回，LLM做推荐理由生成+精排辅助 |
| **T2.5 SocialChecker** | 关键词情感匹配 | **高**（有真实UGC时）。语义级情感理解、多维度归因 | **P1** | **增强**：OpenCLI/Mock数据 → LLM批量总结 → Red Flag生成 |
| **T3 VenueChecker** | 随机Mock | **无**。T3是"实时数据"层，LLM无法提供真实排队信息 | **不做** | 保持Mock |
| **T4 Executor** | Mock Dispatch | **无**。T4是"履约"层，LLM不能真正下单 | **不做** | 保持Mock |
| **T5 Publisher** | 字符串模板填充 | **极高**。从机械模板变为真正个性化、有温度、上下文-aware的文案 | **P0** | **替换**：LLM生成完整分享文案 |

---

## Phase A：T1 LLM化 + 基础设施（预计 1 小时）

### A1. 目标
将 T1 从"关键词规则匹配"升级为"通用 LLM API 结构化抽取"，使 Agent 真正理解自然语言中的隐含意图、复杂约束、情绪倾向。

### A2. 改动范围
- **新增**：`tools/t1_intent_parser_llm.py`（LLM版本，保留原 `t1_intent_parser.py`作为降级）
- **新增**：`config/llm_config.py`（API Key、模型选择、超时配置）
- **修改**：`agent/planner.py`（T1 初始化时根据 `USE_LLM` 开关选择版本）

### A3. LLM Prompt 设计

```
你是一个本地出行意图解析专家。请将用户的自然语言输入解析为结构化JSON。

输入示例："今天下午空的，想带老婆和5岁孩子出去玩几个小时，别离家太远，帮我安排一下"

输出格式（必须严格遵循）：
{
  "scene": "family",  // family|friends|couple|elderly|explore
  "duration_minutes": 300,
  "radius_km": 5.0,
  "constraints": {
    "need_parking": true,
    "kid_playground": false,
    "light_taste": false,
    "low_calorie": false,
    "quiet": false,
    "lively": false
  },
  "soft_preferences": ["别太远", "孩子能玩"],
  "budget_hint": "medium",  // low|medium|high
  "weights": {
    "kid_friendly_score": 0.35,
    "healthy_fit_score": 0.20,
    "social_photo_score": 0.05,
    "group_seat_score": 0.10,
    "romantic_score": 0.00,
    "elderly_score": 0.05,
    "rating": 0.15,
    "decision_weight": 0.10
  }
}

注意：
1. 如果用户提到"老婆/孩子/带娃/亲子"，scene=family
2. 如果提到"朋友/聚会/4个人"，scene=friends
3. 如果提到"女朋友/约会/纪念日"，scene=couple
4. 如果提到"爸妈/长辈/老人"，scene=elderly
5. 如果提到"远点/没去过/探索"，scene=explore
6. 时长默认300分钟，距离默认5km
7. 从用户话语中提取所有soft_preferences（如"不要太累""有仪式感""拍照好看"）
8. weights根据scene自动选择默认值，再根据soft_preferences微调

用户输入："""{user_input}"""
```

### A4. 降级策略
- LLM 调用失败（网络超时/API错误/返回非JSON）→ 自动降级到原关键词规则版本
- 降级时打印日志 `[T1] LLM failed, fallback to rule-based`

### A5. 预期效果
- 用户说"带老婆孩子去放电" → LLM 正确识别 `scene=family` + `soft_preferences=["放电"]`
- 用户说"和妹子第一次约会，不要太俗" → LLM 识别 `scene=couple` + `soft_preferences=["不要太俗", "有仪式感"]`
- 用户说"4个哥们聚一聚，能喝酒能聊天的地方" → LLM 识别 `scene=friends` + `constraints.lively=true`

---

## Phase B：T5 LLM化（预计 1 小时）

### B1. 目标
将 T5 从"字符串模板填充"升级为"通用 LLM API 生成个性化文案"，使分享卡片有温度、有上下文感知、能根据 recipient 调整语气。

### B2. 改动范围
- **新增**：`tools/t5_publisher_llm.py`（LLM版本，保留原 `t5_publisher.py`作为降级）
- **修改**：`agent/planner.py`（T5 初始化时根据 `USE_LLM` 开关选择版本）

### B3. LLM Prompt 设计

```
你是一个贴心的出行助手，正在帮用户把安排好的行程用自然语言分享给家人/朋友。

行程信息：
- 场景：{scene}（family=家庭出行, friends=朋友聚会, couple=情侣约会, elderly=长辈出行）
- 主题：{theme}
- 时间线：
{timeline}
- 总花费：{total_cost}元
- 订单凭证：
{receipts}

分享对象：{recipient}（老婆/朋友/女朋友/爸妈）

要求：
1. 用第一人称"我"来写，语气亲切自然，像发给微信消息
2. 根据 recipient 调整侧重点：
   - 发给老婆：强调低卡菜单、孩子座椅、美甲服务（如果有）
   - 发给朋友：强调拍照点、氛围感、包间
   - 发给爸妈：强调口味清淡、少走、早结束
3. 包含具体时间和每个地点的一句话亮点
4. 如果有订单号/二维码，自然融入文案（如"电影票已买好，订单号是XXX"）
5. 总字数控制在 150 字以内
6. 开头用"搞定了"或"安排好了"

输出格式：
{
  "title": "卡片标题",
  "summary": "自然语言文案",
  "recipient_tips": "给recipient的额外提示"
}
```

### B4. 降级策略
- LLM 调用失败 → 自动降级到原字符串模板版本

### B5. 预期效果
**模板版本**：
> "搞定了，14:00出发，先带小朋友去金逸影城（朝阳大悦城店），那边有儿童餐，停车方便，氛围安静型。然后到比格披萨自助（太阳宫凯德店）吃饭，有儿童餐，停车方便，氛围热闹型，孩子座椅已备注。最后去teamLab无相艺术空间收尾，有儿童餐，停车方便，氛围打卡型。"

**LLM版本**：
> "搞定了！下午2点带宝贝先去朝阳大悦城的金逸影城看场动画，那边有儿童座椅、停车也方便。4点到太阳宫凯德吃比格自助，披萨和冰淇淋孩子肯定喜欢，已预留了靠窗的位置。最后一起去teamLab看光影展，拍照很出片！电影票和餐厅都订好了，你安心带娃出门就行~"

---

## Phase C：T2.5 LLM情感分析（预计 1 小时）

### C1. 目标
当 OpenCLI 或 Mock 抓取到原始 UGC 文本后，用 LLM 做批量语义分析，替代当前的关键词匹配，生成更准确的情感判断和 Red Flag。

### C2. 改动范围
- **修改**：`tools/t2_5_social_checker.py` 中的 `_analyze_sentiment` 和 `_detect_red_flags`
- **新增**：LLM 批量分析接口

### C3. LLM Prompt 设计

```
你是一位社交平台评价分析专家。请分析以下用户对"{poi_name}"的评价，输出结构化分析。

评价列表：
{reviews}

要求：
1. 判断整体情感倾向：positive / negative / neutral
2. 提取关键反馈点（最多3条）
3. 标记风险标签（可多选）：
   - 排队久
   - 环境差/装修异味
   - 服务差
   - 已闭店/暂停营业
   - 亲子友好
   - 拍照出片
   - 适合约会
4. 给出修正分数建议：在当前评分 {current_rating} 基础上，建议增减多少（-0.5 ~ +0.3）

输出JSON格式：
{
  "sentiment": "negative",
  "key_points": ["排队2小时", "装修味道大"],
  "risk_tags": ["排队久", "环境差/装修异味"],
  "score_adjustment": -0.4
}
```

### C4. 降级策略
- LLM 调用失败 → 回退到当前关键词规则

### C5. 预期效果
**关键词版本**：看到"排队2小时"就标记"排队久"
**LLM版本**：
- 能理解"周末千万别去，排了两个小时" → 负面，排队久，但"周末"暗示时间相关性
- 能理解"装修完味道散了之后应该不错" → 中性偏正面，当前环境差但未来可期
- 能理解"带娃去了三次，每次都很开心" → 正面，亲子友好（即使没有出现"适合带娃"关键词）

---

## Phase D：T2 LLM推荐理由（P2，可选，预计 1 小时）

### D1. 目标
保留现有规则召回和精排，但在最终输出的 3 套方案上，用 LLM 生成每套方案的"推荐理由"，替代当前硬编码的 theme 名称。

### D2. 改动范围
- **修改**：`tools/t2_recommender.py` 的 `_generate_theme_name`
- **新增**：LLM 推荐理由接口

### D3. Prompt 示例

```
请为以下出行方案生成一个吸引人的主题名称（8个字以内）和一句推荐理由（30字以内）。

场景：{scene}
行程：
{timeline}

输出：
{
  "theme": "主题名称",
  "reason": "推荐理由"
}
```

### D4. 预期效果
- 从「精致文艺之旅」→ 「光影童话漫游：下午带娃看展+吃披萨，拍照遛娃两不误」

---

## 基础设施需求

### 1. API Key 配置
新增 `config/llm_config.py`（通用 OpenAI 兼容格式）：
```python
import os

# 通用 LLM API 配置（支持 OpenAI、Moonshot、DeepSeek、GLM、本地 vLLM 等）
LLM_API_KEY = os.getenv("LLM_API_KEY", "")
LLM_API_BASE = os.getenv("LLM_API_BASE", "https://api.openai.com/v1")
LLM_MODEL = os.getenv("LLM_MODEL", "gpt-4o-mini")
LLM_MAX_TOKENS = int(os.getenv("LLM_MAX_TOKENS", "1024"))
LLM_TIMEOUT = float(os.getenv("LLM_TIMEOUT", "10.0"))
USE_LLM = os.getenv("USE_LLM", "auto").lower()

ENABLE_LLM = bool(LLM_API_KEY) if USE_LLM == "auto" else USE_LLM in ("1", "true", "on")
```

### 2. 依赖增加
`requirements.txt` 新增：
```
openai>=1.30.0
python-dotenv>=1.0.0
```

### 3. 降级机制统一封装
新增 `tools/llm_wrapper.py`（OpenAI 兼容客户端）：
```python
from openai import OpenAI

def call_llm_with_fallback(prompt: str, fallback_fn) -> dict:
    """调用通用 OpenAI 兼容 LLM API，失败时执行 fallback 函数"""
    if not ENABLE_LLM:
        return fallback_fn()
    try:
        client = OpenAI(api_key=LLM_API_KEY, base_url=LLM_API_BASE, timeout=LLM_TIMEOUT)
        response = client.chat.completions.create(
            model=LLM_MODEL,
            max_tokens=LLM_MAX_TOKENS,
            messages=[{"role": "user", "content": prompt}],
        )
        return json.loads(response.choices[0].message.content)
    except Exception:
        return fallback_fn()
```

---

## 开发顺序建议

| Phase | 节点 | 耗时 | 用户感知提升 |
|:---|:---|:---|:---|
| **Phase A** | T1 LLM化 | ~1h | **极高**。Agent 从"只会匹配关键词"变成"真正理解我在说什么" |
| **Phase B** | T5 LLM化 | ~1h | **极高**。分享文案从机械模板变成有温度的人话 |
| **Phase C** | T2.5 LLM情感分析 | ~1h | **高**。社交验证从关键词变成语义理解，Red Flag 更准确 |
| **Phase D** | T2 LLM推荐理由 | ~1h | **中**。方案主题更生动，Demo 展示更吸引人 |

---

## 风险与应对

| 风险 | 应对 |
|:---|:---|
| LLM API 调用慢（1-3s） | T1/T5 串行流程中调用，前端显示"思考中..."；T2.5 用 LLM 批量分析多个POI，减少API调用次数 |
| API Key 未配置/额度用完 | `USE_LLM` 开关，无 key 时 100% 走原规则引擎，Demo 不受影响 |
| LLM 返回非标准 JSON | Prompt 中强调"必须严格遵循输出格式"，并加 try/except + json_repair 兜底 |
| Hackathon 现场无网络 | 所有 LLM 增强点都有离线降级，无网络时 Demo 仍可用 |

---

## 决策点

请在以下选项中确认：

1. **先做 Phase A + B**（T1 + T5 LLM化，用户感知最强，2小时）
2. **先做 Phase A + B + C**（T1 + T5 + T2.5，3小时）
3. **全部做 A+B+C+D**（完整 LLM 增强，4小时）
4. **暂不接入 LLM**，先完善现有规则引擎的边界 case

请确认后，我将按 Phase 开始执行。
