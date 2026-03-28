/**
 * 错题冲刺班 - Agent 层 (单 Agent 多 Prompts)
 * Wrong Answer Sprint Classroom - Agent Layer
 */

import { callLLM } from '@/lib/ai/llm';
import { OCRResult, WrongAnswer, Subject, GeneratedProblem, AgentProgress, AgentStep } from './types';
import { createLogger } from '@/lib/logger';

const log = createLogger('WrongAnswerAgent');

// Agent 配置
interface AgentConfig {
  model?: string;
  temperature?: number;
  maxTokens?: number;
}

// 默认配置
const DEFAULT_CONFIG: AgentConfig = {
  model: 'deepseek-vl', // 视觉模型用于 OCR
  temperature: 0.2,
  maxTokens: 4096,
};

// ===== Prompt 定义 =====

/**
 * Prompt 1: OCR 识别 + 批改痕迹检测
 */
const OCR_PROMPT = `你是一位专业的教育OCR识别专家。请仔细分析这张已作答的试卷图片。

任务：
1. 识别试卷中的所有题目和学生答案
2. 检测批改痕迹（✓对号、✗错号、半对、扣分等）
3. 判断每道题的对错

输出格式（JSON）：
{
  "questions": [
    {
      "questionNumber": 1,
      "questionText": "题目内容（可选）",
      "studentAnswer": "学生答案",
      "correctAnswer": "正确答案（如可见）",
      "isCorrect": false,
      "confidence": 0.95,
      "gradingMark": "错号",
      "boundingBox": {"x": 100, "y": 200, "width": 300, "height": 150}
    }
  ],
  "subject": "math",
  "examDate": "2024-03-28"
}

注意：
- 只输出错题（isCorrect: false）
- confidence 表示你对判断的置信度（0-1）
- subject 推断学科：math/physics/chemistry/biology/english/chinese/history/geography/politics
- boundingBox 是题目在图片中的位置（像素坐标）`;

/**
 * Prompt 2: 答案对比（当 OCR 无法确定正确答案时使用）
 */
const ANSWER_COMPARISON_PROMPT = `你是一位严谨的判卷老师。请对比学生答案和正确答案，判断是否正确。

输入：
- 题目: {question}
- 学生答案: {studentAnswer}
- 正确答案: {correctAnswer}

输出格式（JSON）：
{
  "isCorrect": false,
  "confidence": 0.9,
  "errorType": "计算错误|概念错误|理解错误|粗心|其他",
  "analysis": "错因分析",
  "suggestedExplanation": "应该如何讲解这道题"
}`;

/**
 * Prompt 3: 知识点归纳
 */
const KNOWLEDGE_CLASSIFICATION_PROMPT = `你是一位资深教育专家。请分析这道错题，归纳知识点。

输入：
- 学科: {subject}
- 题目: {question}
- 学生答案: {studentAnswer}
- 错因: {errorType}

输出格式（JSON）：
{
  "knowledgePoints": ["函数单调性", "导数应用"],
  "primaryKP": "函数单调性",
  "difficulty": "medium",
  "learningStage": "高中必修一",
  "relatedKPs": ["导数", "极值"],
  "commonMistakes": ["常见错误1", "常见错误2"],
  "studyAdvice": "针对性学习建议"
}`;

/**
 * Prompt 4: 专项训练生成
 */
const PRACTICE_GENERATION_PROMPT = `你是一位出题专家。请根据错题知识点，生成3道相似练习题。

输入：
- 学科: {subject}
- 知识点: {knowledgePoints}
- 难度: {difficulty}
- 错误类型: {errorType}

要求：
1. 题目难度与原题相近或略高
2. 考查相同知识点但角度不同
3. 提供详细解答

输出格式（JSON）：
{
  "problems": [
    {
      "type": "similar",
      "content": "题目内容",
      "answer": "答案",
      "explanation": "详细解答",
      "difficulty": "medium",
      "knowledgePoints": ["知识点1", "知识点2"],
      "estimatedTime": 5
    }
  ]
}`;

// ===== Agent 主类 =====

export class WrongAnswerAgent {
  private config: AgentConfig;
  private onProgress?: (progress: AgentProgress) => void;

  constructor(config: AgentConfig = {}, onProgress?: (progress: AgentProgress) => void) {
    this.config = { ...DEFAULT_CONFIG, ...config };
    this.onProgress = onProgress;
  }

  private updateProgress(step: AgentStep, status: AgentProgress['status'], message: string, progress: number) {
    const agentProgress: AgentProgress = { step, status, message, progress };
    log.info(`[${step}] ${message} (${progress}%)`);
    this.onProgress?.(agentProgress);
  }

  /**
   * 步骤 1: OCR 识别
   * 分析试卷图片，识别错题
   */
  async recognizeWrongAnswers(
    imageBase64: string,
    filename?: string
  ): Promise<OCRResult> {
    this.updateProgress('ocr_recognition', 'processing', '正在识别试卷内容...', 10);

    try {
      // 调用多模态 LLM 进行 OCR
      const response = await callLLM({
        model: this.config.model || 'deepseek-vl',
        messages: [
          {
            role: 'user',
            content: [
              { type: 'text', text: OCR_PROMPT },
              {
                type: 'image_url',
                image_url: { url: `data:image/jpeg;base64,${imageBase64}` },
              },
            ],
          },
        ],
        temperature: this.config.temperature,
        maxTokens: this.config.maxTokens,
      });

      this.updateProgress('ocr_recognition', 'processing', '解析识别结果...', 50);

      // 解析 JSON 响应
      const content = response.choices[0]?.message?.content || '';
      const jsonMatch = content.match(/\{[\s\S]*\}/);

      if (!jsonMatch) {
        throw new Error('OCR 返回格式无效');
      }

      const ocrResult: OCRResult = JSON.parse(jsonMatch[0]);

      // 过滤掉正确的题目，只保留错题
      ocrResult.questions = ocrResult.questions.filter((q) => !q.isCorrect);

      this.updateProgress('ocr_recognition', 'completed', `识别完成，发现 ${ocrResult.questions.length} 道错题`, 100);

      return ocrResult;
    } catch (error) {
      this.updateProgress('ocr_recognition', 'error', `OCR 失败: ${error}`, 0);
      throw error;
    }
  }

  /**
   * 步骤 2: 知识点归纳
   * 为每道错题分析知识点
   */
  async classifyKnowledgePoints(
    wrongAnswers: Partial<WrongAnswer>[]
  ): Promise<Partial<WrongAnswer>[]> {
    this.updateProgress('knowledge_classification', 'processing', '正在分析知识点...', 10);

    const results: Partial<WrongAnswer>[] = [];

    for (let i = 0; i < wrongAnswers.length; i++) {
      const wa = wrongAnswers[i];
      const progress = Math.round((i / wrongAnswers.length) * 100);
      this.updateProgress('knowledge_classification', 'processing', `分析第 ${i + 1}/${wrongAnswers.length} 题...`, progress);

      try {
        const prompt = KNOWLEDGE_CLASSIFICATION_PROMPT
          .replace('{subject}', wa.subject || 'unknown')
          .replace('{question}', wa.correctAnswerText || '未知')
          .replace('{studentAnswer}', wa.studentAnswerText || '未知')
          .replace('{errorType}', '概念错误');

        const response = await callLLM({
          model: 'qwen3.5', // 使用文本模型分析
          messages: [{ role: 'user', content: prompt }],
          temperature: 0.3,
          maxTokens: 2048,
        });

        const content = response.choices[0]?.message?.content || '';
        const jsonMatch = content.match(/\{[\s\S]*\}/);

        if (jsonMatch) {
          const classification = JSON.parse(jsonMatch[0]);
          results.push({
            ...wa,
            topicTags: classification.knowledgePoints || ['未分类'],
            difficulty: classification.difficulty,
          });
        } else {
          results.push({
            ...wa,
            topicTags: ['未分类'],
          });
        }
      } catch (error) {
        log.warn(`知识点分析失败: ${error}`);
        results.push({
          ...wa,
          topicTags: ['未分类'],
        });
      }
    }

    this.updateProgress('knowledge_classification', 'completed', '知识点分析完成', 100);
    return results;
  }

  /**
   * 步骤 3: 生成专项练习
   * 基于薄弱知识点生成练习题
   */
  async generatePractice(
    weakKnowledgePoints: string[],
    subject: Subject,
    count: number = 3
  ): Promise<GeneratedProblem[]> {
    this.updateProgress('practice_generation', 'processing', '正在生成专项练习...', 10);

    const problems: GeneratedProblem[] = [];

    for (const kp of weakKnowledgePoints.slice(0, 3)) {
      try {
        const prompt = PRACTICE_GENERATION_PROMPT
          .replace('{subject}', subject)
          .replace('{knowledgePoints}', kp)
          .replace('{difficulty}', 'medium')
          .replace('{errorType}', '概念错误');

        const response = await callLLM({
          model: 'qwen3.5',
          messages: [{ role: 'user', content: prompt }],
          temperature: 0.7,
          maxTokens: 4096,
        });

        const content = response.choices[0]?.message?.content || '';
        const jsonMatch = content.match(/\{[\s\S]*\}/);

        if (jsonMatch) {
          const result = JSON.parse(jsonMatch[0]);
          if (result.problems) {
            problems.push(...result.problems.map((p: GeneratedProblem, idx: number) => ({
              ...p,
              id: `gen_${Date.now()}_${idx}`,
              originalWrongAnswerId: 'generated',
            })));
          }
        }
      } catch (error) {
        log.warn(`生成练习题失败 (${kp}): ${error}`);
      }
    }

    this.updateProgress('practice_generation', 'completed', `生成 ${problems.length} 道练习题`, 100);
    return problems.slice(0, count);
  }

  /**
   * 完整流程：从图片到错题数据
   */
  async processImage(
    imageBase64: string,
    userId: string,
    options?: {
      examDate?: Date;
      source?: string;
    }
  ): Promise<{ wrongAnswers: Partial<WrongAnswer>[]; ocrResult: OCRResult }> {
    // 步骤 1: OCR 识别
    const ocrResult = await this.recognizeWrongAnswers(imageBase64);

    if (ocrResult.questions.length === 0) {
      return { wrongAnswers: [], ocrResult };
    }

    // 转换为 WrongAnswer 格式
    const partialWrongAnswers: Partial<WrongAnswer>[] = ocrResult.questions.map((q) => ({
      userId,
      imageUrl: '', // 稍后设置
      subject: (ocrResult.subject || 'math') as Subject,
      correctAnswerText: q.correctAnswer,
      studentAnswerText: q.studentAnswer,
      isCorrect: q.isCorrect,
      confidenceScore: q.confidence,
      examDate: options?.examDate || ocrResult.examDate || new Date(),
      source: options?.source || '练习',
      topicTags: [], // 稍后填充
    }));

    // 步骤 2: 知识点归纳
    const classifiedWrongAnswers = await this.classifyKnowledgePoints(partialWrongAnswers);

    return {
      wrongAnswers: classifiedWrongAnswers,
      ocrResult,
    };
  }
}

// ===== 便捷函数 =====

/**
 * 创建 Agent 实例
 */
export function createWrongAnswerAgent(
  config?: AgentConfig,
  onProgress?: (progress: AgentProgress) => void
): WrongAnswerAgent {
  return new WrongAnswerAgent(config, onProgress);
}

/**
 * 分析薄弱知识点
 */
export function analyzeWeakPoints(wrongAnswers: WrongAnswer[]): string[] {
  const kpCounts = new Map<string, { count: number; lastDate: Date }>();

  wrongAnswers.forEach((wa) => {
    wa.topicTags.forEach((tag) => {
      const existing = kpCounts.get(tag);
      if (existing) {
        existing.count++;
        if (wa.examDate > existing.lastDate) {
          existing.lastDate = wa.examDate;
        }
      } else {
        kpCounts.set(tag, { count: 1, lastDate: wa.examDate });
      }
    });
  });

  // 错题数 >= 2 或最近一周内的错题
  const oneWeekAgo = new Date();
  oneWeekAgo.setDate(oneWeekAgo.getDate() - 7);

  return Array.from(kpCounts.entries())
    .filter(([_, data]) => data.count >= 2 || data.lastDate >= oneWeekAgo)
    .sort((a, b) => b[1].count - a[1].count)
    .slice(0, 5)
    .map(([name]) => name);
}

/**
 * 生成学习建议
 */
export function generateStudyAdvice(wrongAnswers: WrongAnswer[]): string {
  const weakPoints = analyzeWeakPoints(wrongAnswers);

  if (weakPoints.length === 0) {
    return '继续保持，错题记录较少，建议定期复习已学知识点。';
  }

  return `根据错题分析，你在以下知识点需要加强：${weakPoints.join('、')}。建议针对性练习这些知识点的题目，并复习相关概念。`;
}
