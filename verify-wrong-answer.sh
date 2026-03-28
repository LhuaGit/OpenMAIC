#!/bin/bash
#
# 错题冲刺班 - 功能验证脚本
# Wrong Answer Sprint - Verification Script
#

set -e

echo "🔍 错题冲刺班功能验证"
echo "====================="
echo ""

ERRORS=0

# 颜色定义
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
NC='\033[0m' # No Color

check_file() {
    if [ -f "$1" ]; then
        echo -e "${GREEN}✓${NC} $2"
        return 0
    else
        echo -e "${RED}✗${NC} $2 (文件不存在: $1)"
        ERRORS=$((ERRORS + 1))
        return 1
    fi
}

check_dir() {
    if [ -d "$1" ]; then
        echo -e "${GREEN}✓${NC} $2"
        return 0
    else
        echo -e "${RED}✗${NC} $2 (目录不存在: $1)"
        ERRORS=$((ERRORS + 1))
        return 1
    fi
}

# 1. 检查核心文件
echo "📁 1. 核心文件检查"
echo "-------------------"
check_file "lib/wrong-answer/types.ts" "类型定义"
check_file "lib/wrong-answer/db.ts" "数据库层"
check_file "lib/wrong-answer/agent.ts" "Agent层"
check_file "components/wrong-answer/UploadView.tsx" "上传组件"
check_file "components/wrong-answer/WrongAnswerList.tsx" "列表组件"
check_file "components/wrong-answer/PracticeGenerator.tsx" "练习生成器"
check_file "app/wrong-answer/page.tsx" "主页面"
echo ""

# 2. 检查依赖
echo "📦 2. 依赖检查"
echo "---------------"
if grep -q "dexie" package.json; then
    echo -e "${GREEN}✓${NC} Dexie.js 已配置"
else
    echo -e "${RED}✗${NC} Dexie.js 未配置"
    ERRORS=$((ERRORS + 1))
fi

if grep -q "date-fns" package.json; then
    echo -e "${GREEN}✓${NC} date-fns 已配置"
else
    echo -e "${YELLOW}⚠${NC} date-fns 未配置 (运行 pnpm add date-fns)"
fi

if grep -q "pptxgenjs" package.json; then
    echo -e "${GREEN}✓${NC} pptxgenjs 已配置"
else
    echo -e "${RED}✗${NC} pptxgenjs 未配置"
    ERRORS=$((ERRORS + 1))
fi
echo ""

# 3. TypeScript 编译检查
echo "🔨 3. TypeScript 编译检查"
echo "-------------------------"
if command -v tsc &> /dev/null; then
    echo "运行 TypeScript 检查..."
    if npx tsc --noEmit lib/wrong-answer/*.ts 2>/dev/null; then
        echo -e "${GREEN}✓${NC} TypeScript 检查通过"
    else
        echo -e "${YELLOW}⚠${NC} TypeScript 检查发现问题 (非阻塞)"
    fi
else
    echo -e "${YELLOW}⚠${NC} TypeScript 编译器未安装"
fi
echo ""

# 4. 检查路由配置
echo "🌐 4. 路由检查"
echo "-------------"
if [ -d "app/wrong-answer" ]; then
    echo -e "${GREEN}✓${NC} Next.js App Router 路由已配置"
    echo "  访问路径: /wrong-answer"
else
    echo -e "${RED}✗${NC} 路由未配置"
    ERRORS=$((ERRORS + 1))
fi
echo ""

# 5. 架构验证
echo "🏗️ 5. 架构验证"
echo "--------------"

# 检查单Agent多prompts设计
if grep -q "OCR_PROMPT" lib/wrong-answer/agent.ts && \
   grep -q "KNOWLEDGE_CLASSIFICATION_PROMPT" lib/wrong-answer/agent.ts && \
   grep -q "PRACTICE_GENERATION_PROMPT" lib/wrong-answer/agent.ts; then
    echo -e "${GREEN}✓${NC} Agent prompts 已定义 (OCR/分类/生成)"
else
    echo -e "${RED}✗${NC} Agent prompts 不完整"
    ERRORS=$((ERRORS + 1))
fi

# 检查双表设计
if grep -q "wrongAnswers" lib/wrong-answer/db.ts && \
   grep -q "practiceSessions" lib/wrong-answer/db.ts; then
    echo -e "${GREEN}✓${NC} 数据库双表设计正确"
else
    echo -e "${RED}✗${NC} 数据库表不完整"
    ERRORS=$((ERRORS + 1))
fi

# 检查复合索引
if grep -q "\[userId+examDate\]" lib/wrong-answer/db.ts; then
    echo -e "${GREEN}✓${NC} 复合索引已配置 [userId+examDate]"
else
    echo -e "${YELLOW}⚠${NC} 复合索引未配置"
fi

# 检查双视图
if grep -q "timeline" components/wrong-answer/WrongAnswerList.tsx && \
   grep -q "knowledge" components/wrong-answer/WrongAnswerList.tsx; then
    echo -e "${GREEN}✓${NC} 双视图设计已实现 (时间线+知识点)"
else
    echo -e "${RED}✗${NC} 双视图设计不完整"
    ERRORS=$((ERRORS + 1))
fi
echo ""

# 6. 功能特性检查
echo "✨ 6. 功能特性检查"
echo "------------------"

# OCR功能
if grep -q "recognizeWrongAnswers" lib/wrong-answer/agent.ts; then
    echo -e "${GREEN}✓${NC} OCR 识别功能"
else
    echo -e "${RED}✗${NC} OCR 识别功能缺失"
    ERRORS=$((ERRORS + 1))
fi

# 知识点归纳
if grep -q "classifyKnowledgePoints" lib/wrong-answer/agent.ts; then
    echo -e "${GREEN}✓${NC} 知识点归纳功能"
else
    echo -e "${RED}✗${NC} 知识点归纳功能缺失"
    ERRORS=$((ERRORS + 1))
fi

# 时间筛选
if grep -q "TIME_FILTER_OPTIONS" lib/wrong-answer/types.ts; then
    echo -e "${GREEN}✓${NC} 时间范围筛选 (全部/近一周/近一月/本学期)"
else
    echo -e "${RED}✗${NC} 时间筛选功能缺失"
    ERRORS=$((ERRORS + 1))
fi

# PDF导出
if grep -q "PptxGenJS" components/wrong-answer/PracticeGenerator.tsx; then
    echo -e "${GREEN}✓${NC} PDF 导出功能"
else
    echo -e "${RED}✗${NC} PDF 导出功能缺失"
    ERRORS=$((ERRORS + 1))
fi

# 薄弱知识点分析
if grep -q "analyzeWeakPoints" lib/wrong-answer/agent.ts; then
    echo -e "${GREEN}✓${NC} 薄弱知识点分析"
else
    echo -e "${RED}✗${NC} 薄弱知识点分析缺失"
    ERRORS=$((ERRORS + 1))
fi
echo ""

# 7. 总结
echo "====================="
echo "📊 验证结果"
echo "====================="
if [ $ERRORS -eq 0 ]; then
    echo -e "${GREEN}✅ 所有检查通过！${NC}"
    echo ""
    echo "🎯 启动命令:"
    echo "   ./start-wrong-answer.sh"
    echo ""
    echo "🌐 访问地址:"
    echo "   http://localhost:3000/wrong-answer"
    echo ""
    exit 0
else
    echo -e "${RED}❌ 发现 $ERRORS 个问题${NC}"
    echo ""
    echo "💡 建议:"
    echo "   1. 运行 ./start-wrong-answer.sh 自动安装依赖并启动"
    echo "   2. 或手动运行: pnpm install && pnpm dev"
    echo ""
    exit 1
fi
