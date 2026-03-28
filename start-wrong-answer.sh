#!/bin/bash
#
# 错题冲刺班 - 启动脚本
# Wrong Answer Sprint Classroom - Startup Script
#

set -e

echo "🚀 错题冲刺班启动脚本"
echo "====================="

# 检查 Node.js 版本
NODE_VERSION=$(node --version | cut -d'v' -f2 | cut -d'.' -f1)
if [ "$NODE_VERSION" -lt 20 ]; then
    echo "❌ 需要 Node.js 20+，当前版本: $(node --version)"
    exit 1
fi
echo "✅ Node.js 版本: $(node --version)"

# 检查 pnpm
if ! command -v pnpm &> /dev/null; then
    echo "❌ 未找到 pnpm，正在安装..."
    npm install -g pnpm
fi
echo "✅ pnpm 版本: $(pnpm --version)"

# 安装依赖（如果 node_modules 不存在）
if [ ! -d "node_modules" ]; then
    echo "📦 安装依赖..."
    pnpm install
else
    echo "✅ 依赖已安装"
fi

# 构建 workspace 包
echo "🔨 构建 workspace 包..."
cd packages/mathml2omml && npm run build 2>/dev/null || true
cd ../pptxgenjs && npm run build 2>/dev/null || true
cd ../..

# 启动开发服务器
echo ""
echo "🎯 启动错题冲刺班服务..."
echo "访问地址: http://localhost:3000/wrong-answer"
echo ""

pnpm dev
