#!/bin/bash
# 美团 AI Hackathon 前后端启动脚本

set -e

SCRIPT_DIR="$(cd "$(dirname "$0")" && pwd)"
BACKEND_DIR="$SCRIPT_DIR"
FRONTEND_DIR="$SCRIPT_DIR/frontend"

echo "========================================"
echo "   美团 AI Hackathon 启动中..."
echo "========================================"

# 检查 Python 环境
if ! command -v python3 &> /dev/null; then
    echo "❌ 未找到 python3，请先安装 Python 3.8+"
    exit 1
fi

# 检查 Node 环境
if ! command -v node &> /dev/null; then
    echo "❌ 未找到 node，请先安装 Node.js"
    exit 1
fi

echo ""
echo "📦 检查依赖..."

# 后端依赖
if [ -f "$BACKEND_DIR/requirements.txt" ]; then
    echo "  检查后端 Python 依赖..."
    pip install -q -r "$BACKEND_DIR/requirements.txt" 2>/dev/null || true
fi

# 前端依赖
if [ -d "$FRONTEND_DIR" ] && [ -f "$FRONTEND_DIR/package.json" ]; then
    if [ ! -d "$FRONTEND_DIR/node_modules" ]; then
        echo "  安装前端依赖..."
        cd "$FRONTEND_DIR" && npm install
    fi
fi

echo ""
echo "🚀 启动服务..."
echo ""

# 启动后端 (后台运行)
echo "📡 后端服务启动中 (http://localhost:8000)..."
cd "$BACKEND_DIR"
python3 main.py &
BACKEND_PID=$!

# 等待后端启动
sleep 3

# 启动前端
if [ -d "$FRONTEND_DIR" ]; then
    echo "🎨 前端服务启动中 (http://localhost:5173)..."
    cd "$FRONTEND_DIR" && npm run dev &
    FRONTEND_PID=$!
fi

echo ""
echo "========================================"
echo "   ✅ 服务已启动!"
echo "   前端: http://localhost:5173"
echo "   后端: http://localhost:8000"
echo "   API 文档: http://localhost:8000/docs"
echo "========================================"
echo ""
echo "按 Ctrl+C 停止所有服务"
echo ""

# 等待信号
trap "echo ''; echo '🛑 停止服务...'; kill $BACKEND_PID 2>/dev/null; kill $FRONTEND_PID 2>/dev/null; exit 0" SIGINT SIGTERM

wait