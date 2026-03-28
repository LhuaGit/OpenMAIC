# 错题冲刺班 (Wrong Answer Sprint Classroom)

基于 OpenMAIC 打造的 AI 错题分析与专项练习生成平台。

## 功能特性

| 功能 | 说明 |
|------|------|
| 📷 **智能上传** | 拍摄/上传已作答试卷，AI 自动识别批改痕迹 |
| 🔍 **OCR 识别** | 识别手写答案、对号/错号，提取错题 |
| 🏷️ **知识点归纳** | 自动分析错题知识点，按学科分类 |
| 📊 **双视图列表** | 时间线视图 + 知识点聚合视图 |
| ⏰ **时间筛选** | 全部 / 近一周 / 近一月 / 本学期 |
| 🎯 **薄弱分析** | 自动识别薄弱知识点，统计错题频次 |
| 📝 **专项练习** | 基于薄弱点生成针对性练习题 |
| 📄 **PDF 导出** | 生成可打印的练习卷 |

## 技术架构

```
单 Agent + 多 Prompts
├── OCR Prompt (DeepSeek-VL)      - 识别试卷内容
├── Classification Prompt         - 知识点归纳
├── Comparison Prompt             - 答案对比判断
└── Generation Prompt             - 练习题生成

数据库 (Dexie.js)
├── wrong_answers                 - 错题表
│   └── 索引: [userId+examDate], *topicTags
└── practice_sessions             - 练习记录表

UI (双视图)
├── 时间线视图                    - 按考试日期排序
└── 知识点视图                    - 按知识点聚合去重
```

## 快速开始

### 1. 启动服务

```bash
# 方式一：使用启动脚本
./start-wrong-answer.sh

# 方式二：手动启动
pnpm install
pnpm dev
```

### 2. 访问应用

打开浏览器访问: `http://localhost:3000/wrong-answer`

### 3. 使用流程

1. **上传试卷** → 拍摄或选择已作答的试卷照片
2. **AI 识别** → 自动 OCR 识别错题和批改痕迹
3. **查看错题** → 在时间线或知识点视图中浏览
4. **生成练习** → 选择薄弱知识点，生成专项练习
5. **打印练习** → 导出 PDF，打印纸质练习卷

## 验证脚本

```bash
# 运行功能验证
./verify-wrong-answer.sh
```

验证内容包括：
- 核心文件完整性
- 依赖配置正确性
- 架构设计合规性（单 Agent/双表/双视图）
- 功能特性完整性

## 文件结构

```
lib/wrong-answer/
├── types.ts          # 类型定义（错题、练习、知识点）
├── db.ts             # Dexie.js 数据库层
└── agent.ts          # Agent 层（4 个 prompts）

components/wrong-answer/
├── UploadView.tsx           # 试卷上传组件
├── WrongAnswerList.tsx      # 双视图错题列表
└── PracticeGenerator.tsx    # 练习生成器

app/wrong-answer/
└── page.tsx          # 主页面入口
```

## API 集成说明

当前使用 `callLLM` 调用 AI 模型，需要配置以下环境变量：

```bash
# .env.local
DEEPSEEK_API_KEY=your_api_key_here
```

支持的模型：
- `deepseek-vl` - 用于 OCR 识别（视觉模型）
- `qwen3.5` / `gpt-4` - 用于文本分析

## 浏览器兼容性

- Chrome 90+
- Safari 14+
- Firefox 88+

需要支持 IndexedDB (Dexie.js 存储错题数据)

## 待办事项 (TODOS)

见项目根目录 `TODOS.md`：
- P0: 竞品分析、用户访谈
- P1: OCR 服务选型 POC
- P2: 多模型配置架构
- P3: 监控 Dashboard

## 许可证

AGPL-3.0
