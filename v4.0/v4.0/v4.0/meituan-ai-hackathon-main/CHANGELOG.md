# 项目变更日志

> 记录每次关键代码修改：时间、背景、修改内容、实现效果。

---

## 2026-06-07 | 新增前端演示登录页（写死账号 admin/123456），登录后跳转首页

**修改内容**：
1. 新增前端演示登录页（写死账号 admin/123456），登录后跳转首页

**涉及文件**：
- `agent/query_log.md`（M）
- `frontend/src/App.jsx`（M）
- `frontend/src/components/LoginPage.jsx`（M）

**改动摘要**：
```diff
.gitignore                               |   34 -
 CHANGELOG.md                             |  127 -
 CLAUDE.md                                |    0
 agent/mannual_agent_log.md               |  196 --
 agent/planner.py                         |  382 ---
 agent/query_log.jsonl                    |   22 -
 agent/query_log.md                       | 5012 ------------------------------
 agent/query_logger.py                    |  181 --
 api_test.txt                             |   11 -
 api_test2.txt                            |    9 -
 api_test3.txt                            |    9 -
 api_test4.txt                            |    9 -
```

---

## 2026-06-07 | 首页写死笔记转为可编辑并放入我的行程，保留原作者；修复笔记编辑页AI生图按钮因图片超限被隐藏；后端加载.env确保IMAGE_API生效；NotesHome笔记去重

**修改内容**：
1. 首页写死笔记转为可编辑并放入我的行程，保留原作者；修复笔记编辑页AI生图按钮因图片超限被隐藏；后端加载.env确保IMAGE_API生效；NotesHome笔记去重

**涉及文件**：
- `main.py`（M）
- `.claude/settings.local.json`（M）
- `frontend/package-lock.json`（M）
- `frontend/src/App.jsx`（M）
- `frontend/src/components/MyTripsPage.jsx`（M）
- `frontend/src/components/NotesHome.jsx`（M）

**改动摘要**：
```diff
.gitignore                               |   34 -
 CHANGELOG.md                             |  127 -
 CLAUDE.md                                |    0
 agent/mannual_agent_log.md               |  196 --
 agent/planner.py                         |  382 ---
 agent/query_log.jsonl                    |   22 -
 agent/query_log.md                       | 5012 ------------------------------
 agent/query_logger.py                    |  181 --
 api_test.txt                             |   11 -
 api_test2.txt                            |    9 -
 api_test3.txt                            |    9 -
 api_test4.txt                            |    9 -
```

---

## 2026-06-07 | NoteEditor区分找搭子/普通笔记两种模式：普通笔记隐藏搭子信息和搭子要求，标题改为'发布笔记'，按钮改为'发布笔记'，AI按钮改为'AI生成文案'，发布时不再强制加找搭子tag

**修改内容**：
1. NoteEditor区分找搭子/普通笔记两种模式：普通笔记隐藏搭子信息和搭子要求，标题改为'发布笔记'，按钮改为'发布笔记'，AI按钮改为'AI生成文案'，发布时不再强制加找搭子tag

**涉及文件**：
- `frontend/src/components/NoteEditor.jsx`（M）


---

## 2026-06-07 | 后端/api/notes/generate-image接入真实gpt-image-2生图API(复用poster_generator)，找搭子发布页添加照片区新增AI生图按钮(带loading转圈)

**修改内容**：
1. 后端/api/notes/generate-image接入真实gpt-image-2生图API(复用poster_generator)，找搭子发布页添加照片区新增AI生图按钮(带loading转圈)

**涉及文件**：
- `main.py`（M）
- `frontend/src/App.jsx`（M）
- `frontend/src/components/HomePage.jsx`（M）
- `frontend/src/components/NoteDetail.jsx`（M）
- `frontend/src/components/UserCenter.jsx`（M）
- `frontend/src/components/NotesHome.jsx`（M）
- `frontend/src/components/ExecutionProgress.jsx`（M）
- `frontend/src/components/PlanDetail.jsx`（M）


---

## 2026-06-07 | NoteDetail笔记详情页增加复刻模式：根据isBuddy区分找搭子vs可复刻两种展示，复刻模式增加'可复刻'标签、AI已识别复刻路线、节点保留/换个餐厅按钮、适合人群标签、底部按我的需求调整+一键复刻

**修改内容**：
1. NoteDetail笔记详情页增加复刻模式：根据isBuddy区分找搭子vs可复刻两种展示，复刻模式增加'可复刻'标签、AI已识别复刻路线、节点保留/换个餐厅按钮、适合人群标签、底部按我的需求调整+一键复刻

**涉及文件**：
- `frontend/src/App.jsx`（M）
- `frontend/src/components/NoteDetail.jsx`（M）


---

## 2026-06-07 | 重写笔记详情页(NoteDetail)：Hero卡片(找搭子标签+标题+时间/地点/地点数+描述+作者+数据)+图片画廊横滑+AI识别路线卡片+路线时间轴+搭子要求标签+完整笔记节选+底部栏(收藏/评论/分享+生成路线+发送邀约)

**修改内容**：
1. 重写笔记详情页(NoteDetail)：Hero卡片(找搭子标签+标题+时间/地点/地点数+描述+作者+数据)+图片画廊横滑+AI识别路线卡片+路线时间轴+搭子要求标签+完整笔记节选+底部栏(收藏/评论/分享+生成路线+发送邀约)

**涉及文件**：
- `frontend/src/components/NoteDetail.jsx`（M）
- `frontend/src/components/UserCenter.jsx`（M）


---

## 2026-06-07 | 重写'我的'页面(UserCenter)：新增Hero区天坛装饰+头像编辑+等级+编辑资料+四格数据卡片(出行/行程/笔记/收藏)+我的功能双列卡片+智能偏好设置+服务与设置列表

**修改内容**：
1. 重写'我的'页面(UserCenter)：新增Hero区天坛装饰+头像编辑+等级+编辑资料+四格数据卡片(出行/行程/笔记/收藏)+我的功能双列卡片+智能偏好设置+服务与设置列表

**涉及文件**：
- `frontend/src/components/UserCenter.jsx`（M）
- `agent/query_log.md`（M）


---

## 2026-06-07 | 合并ResultCard到行程详情页(ExecutionProgress)：去掉独立结果页，分享/海报/订单凭证合并到节点列表下方，底部栏根据完成状态切换按钮，修改行程后回到本页

**修改内容**：
1. 合并ResultCard到行程详情页(ExecutionProgress)：去掉独立结果页，分享/海报/订单凭证合并到节点列表下方，底部栏根据完成状态切换按钮，修改行程后回到本页

**涉及文件**：
- `frontend/src/App.jsx`（M）
- `frontend/src/components/ExecutionProgress.jsx`（M）


---

## 2026-06-07 | 首页快捷标签新增'找搭子'放在第一个，点击标签筛选瀑布流内容(再次点击取消筛选)，选中态高亮橙色

**修改内容**：
1. 首页快捷标签新增'找搭子'放在第一个，点击标签筛选瀑布流内容(再次点击取消筛选)，选中态高亮橙色

**涉及文件**：
- `frontend/src/components/NotesHome.jsx`（M）
- `agent/query_log.md`（M）


---

## 2026-06-07 | 重写执行进度页(ExecutionProgress)+修改行程底部抽屉(ModifyPanel)+执行结果页(ResultCard)：新增4步状态进度条、方案概要卡片、节点列表带状态标签、底部抽屉式修改、结果页操作按钮grid布局

**修改内容**：
1. 重写执行进度页(ExecutionProgress)+修改行程底部抽屉(ModifyPanel)+执行结果页(ResultCard)：新增4步状态进度条、方案概要卡片、节点列表带状态标签、底部抽屉式修改、结果页操作按钮grid布局

**涉及文件**：
- `frontend/src/components/ResultCard.jsx`（M）
- `frontend/src/components/ExecutionProgress.jsx`（M）
- `frontend/src/components/ModifyPanel.jsx`（M）


---

## 2026-06-07 | 重写找搭子发布页(NoteEditor)：邀约标题+字数统计+已选路线卡片(时间轴)+搭子信息表单(6项grid)+搭子要求多选标签+AI写邀约+照片上传+内容标签+发布范围+底部双按钮(保存草稿/发布找搭子)

**修改内容**：
1. 重写找搭子发布页(NoteEditor)：邀约标题+字数统计+已选路线卡片(时间轴)+搭子信息表单(6项grid)+搭子要求多选标签+AI写邀约+照片上传+内容标签+发布范围+底部双按钮(保存草稿/发布找搭子)

**涉及文件**：
- `frontend/src/components/NoteEditor.jsx`（M）
- `agent/query_log.md`（M）


---

## 2026-06-07 | 优化找搭子/编辑笔记页视觉：压缩图片卡片尺寸(200→140)、收紧间距padding/gap、缩小字号、紧凑化表单布局减少滚动

**修改内容**：
1. 优化找搭子/编辑笔记页视觉：压缩图片卡片尺寸(200→140)、收紧间距padding/gap、缩小字号、紧凑化表单布局减少滚动

**涉及文件**：
- `frontend/src/components/NoteEditor.jsx`（M）
- `agent/query_log.md`（M）


---

## 2026-06-07 | 重写方案详情页(PlanDetail)：新增Hero区+AI生成路线标签+标题描述+标签+四格指标(时长/人均/距离/满意度)+热门TOP3+Tab切换+时间轴带图片占位/分类标签/描述/地址+底部栏(人均+找搭子+一键执行)

**修改内容**：
1. 重写方案详情页(PlanDetail)：新增Hero区+AI生成路线标签+标题描述+标签+四格指标(时长/人均/距离/满意度)+热门TOP3+Tab切换+时间轴带图片占位/分类标签/描述/地址+底部栏(人均+找搭子+一键执行)

**涉及文件**：
- `frontend/src/components/PlanDetail.jsx`（M）
- `frontend/src/components/PlanCompare.jsx`（M）
- `agent/query_log.md`（M）


---

## 2026-06-07 | 重写方案对比页(PlanCompare)：新标题'为你准备了3套路线'+副标题+UGC验证标签+天气行+时间轴优化+评分/排队风险标签+适合场景行+底部其他方案缩略卡片+分页指示器

**修改内容**：
1. 重写方案对比页(PlanCompare)：新标题'为你准备了3套路线'+副标题+UGC验证标签+天气行+时间轴优化+评分/排队风险标签+适合场景行+底部其他方案缩略卡片+分页指示器

**涉及文件**：
- `frontend/src/components/PlanCompare.jsx`（M）
- `agent/query_log.md`（M）


---

## 2026-06-07 | 重写智能规划进度弹层：9步技术流程精简为5步用户语言(需求解析/地点筛选/路线编排/体验校验/生成方案)，新增emoji顶部装饰+进度条+副标题+每步带描述+底部小贴士

**修改内容**：
1. 重写智能规划进度弹层：9步技术流程精简为5步用户语言(需求解析/地点筛选/路线编排/体验校验/生成方案)，新增emoji顶部装饰+进度条+副标题+每步带描述+底部小贴士

**涉及文件**：
- `frontend/src/App.jsx`（M）
- `frontend/src/components/HomePage.jsx`（M）
- `agent/query_log.md`（M）


---

## 2026-06-07 | 重写智能规划页(HomePage)：新增Hero区+天坛装饰+多行输入框+字数统计+全宽生成路线按钮+快捷场景模板+最近规划列表(带状态标签)+底部3栏导航

**修改内容**：
1. 重写智能规划页(HomePage)：新增Hero区+天坛装饰+多行输入框+字数统计+全宽生成路线按钮+快捷场景模板+最近规划列表(带状态标签)+底部3栏导航

**涉及文件**：
- `frontend/src/components/HomePage.jsx`（M）
- `frontend/src/components/NotesHome.jsx`（M）


---

## 2026-06-07 | 新增消息列表页(MessageList)，首页右上角改为带红色角标的消息图标，点击进入消息列表，再点消息进入聊天对话

**修改内容**：
1. 新增消息列表页(MessageList)，首页右上角改为带红色角标的消息图标，点击进入消息列表，再点消息进入聊天对话

**涉及文件**：
- `frontend/src/App.jsx`（M）
- `frontend/src/components/MessageList.jsx`（M）
- `frontend/src/components/NotesHome.jsx`（M）


---

## 2026-06-07 | 首页右上角头像改为消息图标，点击进入智能对话聊天界面，聊天返回回到首页

**修改内容**：
1. 首页右上角头像改为消息图标，点击进入智能对话聊天界面，聊天返回回到首页

**涉及文件**：
- `frontend/index.html`（M）
- `frontend/src/App.jsx`（M）
- `frontend/src/components/MyTripsPage.jsx`（M）
- `frontend/src/components/NotificationPage.jsx`（M）
- `frontend/src/components/HomePage.jsx`（M）
- `frontend/src/components/NoteDetail.jsx`（M）
- `frontend/src/components/UserCenter.jsx`（M）
- `frontend/src/components/MyNotes.jsx`（M）


---

## 2026-06-07 | 重写NotesHome首页UI，对照设计图实现黄橙渐变Hero+天坛装饰+生成路线入口+快捷标签+Tab切换+热门卡片+双列瀑布流+底部5栏导航

**修改内容**：
1. 重写NotesHome首页UI，对照设计图实现黄橙渐变Hero+天坛装饰+生成路线入口+快捷标签+Tab切换+热门卡片+双列瀑布流+底部5栏导航

**涉及文件**：
- `main.py`（M）
- `tools/poster_generator.py`（M）
- `frontend/index.html`（M）
- `frontend/package-lock.json`（M）
- `frontend/src/App.jsx`（M）
- `frontend/src/theme.jsx`（M）
- `frontend/src/utils/planCardCanvas.js`（M）
- `frontend/src/components/MyTripsPage.jsx`（M）


---

## 2026-06-07 | 餐饮Excel表新增21家商户并补全缺失字段，POI总数从54增至75

**修改内容**：
1. 餐饮Excel表新增21家商户并补全缺失字段，POI总数从54增至75

**涉及文件**：
- `agent/query_log.md`（M）

**改动摘要**：
```diff
.gitignore                                         |   34 -
 CHANGELOG.md                                       |  127 -
 CLAUDE.md                                          |    0
 agent/mannual_agent_log.md                         |  196 -
 agent/planner.py                                   |  382 --
 agent/query_log.jsonl                              |   22 -
 agent/query_log.md                                 | 5012 --------------------
 agent/query_logger.py                              |  181 -
 api_test.txt                                       |   11 -
 api_test2.txt                                      |    9 -
 api_test3.txt                                      |    9 -
 api_test4.txt                                      |    9 -
```

---

## 2026-06-07 | 修复显式POI名称不被推荐系统识别的问题：新增explicit_poi_names意图字段，T2召回豁免、排序大幅加权、序列生成锁定、多样性去重保护

**修改内容**：
1. 修复显式POI名称不被推荐系统识别的问题：新增explicit_poi_names意图字段，T2召回豁免、排序大幅加权、序列生成锁定、多样性去重保护

**涉及文件**：
- `.claude/settings.local.json`（M）
- `agent/planner.py`（M）
- `agent/query_log.md`（M）
- `models/schemas.py`（M）
- `tools/t2_recommender.py`（M）

**改动摘要**：
```diff
.gitignore                                         |   34 -
 CHANGELOG.md                                       |  127 -
 CLAUDE.md                                          |    0
 agent/mannual_agent_log.md                         |  196 -
 agent/planner.py                                   |  382 --
 agent/query_log.jsonl                              |   22 -
 agent/query_log.md                                 | 5012 --------------------
 agent/query_logger.py                              |  181 -
 api_test.txt                                       |   11 -
 api_test2.txt                                      |    9 -
 api_test3.txt                                      |    9 -
 api_test4.txt                                      |    9 -
```

---

## 2026-06-07 | 替换前端笔记为4条零地点重叠的真实行程（亲子/情侣/朋友/独自），基于手动构造的DB数据

**修改内容**：
1. 替换前端笔记为4条零地点重叠的真实行程（亲子/情侣/朋友/独自），基于手动构造的DB数据

**涉及文件**：
- `.claude/settings.local.json`（M）
- `agent/query_log.md`（M）
- `frontend/src/App.jsx`（M）
- `frontend/src/noteConfig.js`（M）
- `frontend/src/components/NoteDetail.jsx`（M）
- `scripts/insert_manual_trips.py`（M）
- `scripts/seed_final.py`（M）
- `scripts/seed_fresh_trips.py`（M）

**改动摘要**：
```diff
.gitignore                                         |   34 -
 CHANGELOG.md                                       |  127 -
 CLAUDE.md                                          |    0
 agent/mannual_agent_log.md                         |  196 -
 agent/planner.py                                   |  382 --
 agent/query_log.jsonl                              |   22 -
 agent/query_log.md                                 | 5012 --------------------
 agent/query_logger.py                              |  181 -
 api_test.txt                                       |   11 -
 api_test2.txt                                      |    9 -
 api_test3.txt                                      |    9 -
 api_test4.txt                                      |    9 -
```

---

## 2026-06-07 | 替换首页笔记为4条基于真实行程生成的拟真内容，覆盖亲子/情侣/朋友/独自四个方向

**修改内容**：
1. 替换首页笔记为4条基于真实行程生成的拟真内容，覆盖亲子/情侣/朋友/独自四个方向

**涉及文件**：
- `frontend/src/noteConfig.js`（M）
- `scripts/__extract/trips_extract.json`（M）

**改动摘要**：
```diff
.gitignore                                         |   34 -
 CHANGELOG.md                                       |  127 -
 CLAUDE.md                                          |    0
 agent/mannual_agent_log.md                         |  196 -
 agent/planner.py                                   |  382 --
 agent/query_log.jsonl                              |   22 -
 agent/query_log.md                                 | 5012 --------------------
 agent/query_logger.py                              |  181 -
 api_test.txt                                       |   11 -
 api_test2.txt                                      |    9 -
 api_test3.txt                                      |    9 -
 api_test4.txt                                      |    9 -
```

---

## 2026-06-07 | seed_trips 脚本生成10条不同方向行程到数据库，覆盖家庭/情侣/朋友/独自

**修改内容**：
1. seed_trips 脚本生成10条不同方向行程到数据库，覆盖家庭/情侣/朋友/独自

**涉及文件**：
- `main.py`（M）
- `agent/query_log.md`（M）
- `scripts/seed_trips.py`（M）
- `scripts/seed_trips_extra.py`（M）

**改动摘要**：
```diff
.gitignore                                         |   34 -
 CHANGELOG.md                                       |  127 -
 CLAUDE.md                                          |    0
 agent/mannual_agent_log.md                         |  196 -
 agent/planner.py                                   |  382 --
 agent/query_log.jsonl                              |   22 -
 agent/query_log.md                                 | 5012 --------------------
 agent/query_logger.py                              |  181 -
 api_test.txt                                       |   11 -
 api_test2.txt                                      |    9 -
 api_test3.txt                                      |    9 -
 api_test4.txt                                      |    9 -
```

---

## 2026-06-07 | 后端行程数据 SQLite 持久化，服务重启不丢失

**修改内容**：
1. 后端行程数据 SQLite 持久化，服务重启不丢失

**涉及文件**：
- `main.py`（M）
- `.claude/settings.local.json`（M）
- `data/trip_store.py`（M）

**改动摘要**：
```diff
.gitignore                                         |   34 -
 CHANGELOG.md                                       |  127 -
 CLAUDE.md                                          |    0
 agent/mannual_agent_log.md                         |  196 -
 agent/planner.py                                   |  382 --
 agent/query_log.jsonl                              |   22 -
 agent/query_log.md                                 | 5012 --------------------
 agent/query_logger.py                              |  181 -
 api_test.txt                                       |   11 -
 api_test2.txt                                      |    9 -
 api_test3.txt                                      |    9 -
 api_test4.txt                                      |    9 -
```

---

## 2026-06-07 | 新增 changelog.py 脚本和 CLAUDE.md 工作流，实现功能级改动自动记录

**修改内容**：
1. 新增 `scripts/changelog.py`：基于文件系统 mtime 扫描改动文件，自动生成 CHANGELOG 条目
2. 重写 `CLAUDE.md`：写入变更日志自动记录规则，要求每次功能代码修改后立即调用脚本
3. 支持 `--desc` 传入描述、`--skip-scan` 跳过扫描
4. 过滤 `node_modules`、`__pycache__` 等目录，仅记录代码文件变动

**涉及文件**：
- `scripts/changelog.py`（新增）
- `CLAUDE.md`（重写）

---

## 2026-06-05 | 笔记内容配置说明

**笔记内容来源**：
- 前端静态数据：[noteConfig.js](frontend/src/noteConfig.js)
- 后端 API：暂无（预留 `/api/notes` 接口）

**修改方式**：
直接编辑 `frontend/src/noteConfig.js`，保存后刷新前端页面即可生效。

**主要字段说明**：

| 字段 | 说明 | 示例 |
|------|------|------|
| `title` | 笔记标题 | `'北京周末带娃去哪里'` |
| `author` | 作者名 | `'lili'` |
| `avatar` | 头像 emoji | `'👩🏻'` |
| `badge` | 标签 | `'亲子热榜'` |
| `planningPrompt` | 点击智能规划时填入的文字 | `'带老婆孩子周末出去玩'` |
| `galleryImages` | 4张图片 URL | `['https://...']` |
| `details` | 正文段落数组 | `['第一段', '第二段']` |

**注意事项**：
- 图片建议使用 Unsplash（免费）：`https://images.unsplash.com/photo-xxx?w=400&q=80`
- `id` 必须唯一，不能重复
- 修改后刷新页面即可看到更新，无需重启服务

---

## 2026-06-05 | 前后端启动脚本

**修改内容**：
1. 新增 `start.sh`：Mac/Linux 一键启动脚本
2. 新增 `start.bat`：Windows 启动脚本
3. 脚本自动检查 Python/Node 环境
4. 脚本自动安装缺失依赖
5. 脚本启动后端 + 前端
6. 脚本清理后台进程

**使用方式**：
```bash
# Mac/Linux
./start.sh

# Windows
start.bat
```

---

## 2026-06-05 | 用户头像上传 + 行程后端存储

**背景**：
1. 用户头像硬编码为 emoji，无法自定义
2. 行程数据仅存在前端 localStorage，刷新丢失
3. 需要支持用户本地上传头像和行程持久化

**修改内容**：
1. 后端 `main.py`：
   - 新增 `user_profile` 存储用户头像、昵称、等级
   - 新增 `saved_trips` 存储用户行程
   - 新增 `GET /api/user/profile` 获取用户信息
   - 新增 `POST /api/user/profile` 更新头像
   - 新增 `GET /api/trips` 获取所有行程
   - 新增 `POST /api/trips` 保存行程
   - 新增 `DELETE /api/trips/{trip_id}` 删除行程
2. 前端 `UserCenter.jsx`：
   - 点击头像弹出本地文件选择器
   - 支持任意图片格式上传
   - 上传到后端并存储到 localStorage
   - 右下角显示编辑小徽章
3. 前端 `MyTripsPage.jsx`：
   - 行程列表支持从后端加载
   - 新增删除行程功能
   - 删除时同时调用后端 API
4. 前端 `App.jsx`：
   - 启动时从后端加载行程数据
   - 保存行程时同步到后端

**实现效果**：
- 点击头像可选择本地图片作为头像
- 头像和行程数据存储在后端，刷新不丢失
- 行程列表支持删除操作
- 保留本地缓存作为后端不可用时的兜底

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

