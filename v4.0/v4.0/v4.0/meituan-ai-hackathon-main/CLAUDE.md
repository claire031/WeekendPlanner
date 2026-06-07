# Claude Code 工作流文档

## 1. 项目简介

本地场景短时活动规划与执行 Agent，前后端分离（FastAPI + React/Vite）。

## 2. 变更日志自动记录规则

每次完成一个**功能级别的代码修改**（编辑了 `.py`、`.jsx`、`.js`、`.vue`、`.ts`、`.css` 等文件）后，**必须立即**调用以下命令记录到 `CHANGELOG.md`：

```bash
python scripts/changelog.py add --desc "改动描述"
```

### 规则细节

- **触发时机**：改完代码、确认功能正确后立刻记录，不要等 commit，不要等用户提醒，不要等任务结束。
- **描述要求**：用一句话概括改动的业务/功能含义，例如：
  - ✅ "复刻模式 compare 页改为单方案展示"
  - ❌ "改了 App.jsx"（太笼统）
  - ❌ "fix"（无意义）
- **跳过场景**：如果只是格式调整、注释增删、无功能影响的配置微调，可跳过。
- **命令路径**：从项目根目录执行 `python scripts/changelog.py add --desc "..."`。
- **读取来源**：脚本自动读取本地 `git status --short` 和 `git diff --stat` 获取改动文件列表，零网络依赖。
- **输出位置**：`CHANGELOG.md` 顶部自动追加格式化条目。

### 脚本使用示例

```bash
# 正常记录
python scripts/changelog.py add --desc "新增 requestDirectPlan 实现笔记一键复刻"

# 非 git 环境（跳过 git 检测）
python scripts/changelog.py add --desc "修复 loading 覆盖层条件" --skip-git-check
```

## 3. 前后端启动

```bash
# Windows
start.bat

# Mac/Linux
./start.sh
```

后端默认端口 8000，前端开发服务器默认端口 5173（若占用会自动切换）。

## 4. 代码规范

- 前端 API 基地址：`const API_BASE = ''`（通过 Vite proxy 转发到 localhost:8000）
- 后端使用进程级内存存储 `saved_trips` 和 `chat_history`，服务重启数据丢失（待持久化）
- 复刻模式通过 `replicateMode` / `planSource` 状态区分，不破坏原有智能规划流程
