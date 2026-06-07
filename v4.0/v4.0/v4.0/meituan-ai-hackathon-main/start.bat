@echo off
REM 美团 AI Hackathon 前后端启动脚本 (Windows)

setlocal

echo ========================================
echo    美团 AI Hackathon 启动中...
echo ========================================

REM 检查 Python
where python >nul 2>&1
if %ERRORLEVEL% neq 0 (
    echo ❌ 未找到 python，请先安装 Python 3.8+
    exit /b 1
)

REM 检查 Node
where node >nul 2>&1
if %ERRORLEVEL% neq 0 (
    echo ❌ 未找到 node，请先安装 Node.js
    exit /b 1
)

echo.
echo 📦 检查依赖...

REM 后端依赖
if exist requirements.txt (
    echo  检查后端 Python 依赖...
    pip install -q -r requirements.txt 2>nul || echo  跳过
)

REM 前端依赖
if exist frontend\package.json (
    if not exist frontend\node_modules (
        echo  安装前端依赖...
        cd frontend && call npm install && cd ..
    )
)

echo.
echo 🚀 启动服务...
echo.

REM 启动后端
echo 📡 后端服务启动中 (http://localhost:8000)...
start "Meituan Backend" /min cmd /c "cd /d %~dp0 && python main.py"

REM 等待后端启动
timeout /t 3 /nobreak >nul

REM 启动前端
if exist frontend\package.json (
    echo 🎨 前端服务启动中 (http://localhost:5173)...
    cd frontend && start "Meituan Frontend" /min cmd /c "npm run dev"
    cd ..
)

echo.
echo ========================================
echo    ✅ 服务已启动!
echo    前端: http://localhost:5173
echo    后端: http://localhost:8000
echo    API 文档: http://localhost:8000/docs
echo ========================================
echo.
echo 按任意键退出此窗口（服务继续在后台运行）
pause >nul
