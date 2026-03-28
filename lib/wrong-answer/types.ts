/**
 * 错题冲刺班 - 类型定义
 * Wrong Answer Sprint Classroom - Type Definitions
 */

// 错题表 (wrong_answers)
export interface WrongAnswer {
  id: string;
  userId: string;

  // 图片存储
  imageUrl: string;              // 原试卷图片
  croppedQuestionImage?: string; // 裁剪后的错题图片
  croppedAnswerImage?: string;   // 裁剪后的学生答案图片

  // 题目信息
  subject: Subject;              // 学科
  topicTags: string[];           // 知识点标签数组
  difficulty?: 'easy' | 'medium' | 'hard';

  // 答案信息
  correctAnswerText?: string;    // 正确答案（AI识别或用户输入）
  studentAnswerText?: string;    // 学生答案
  isCorrect: boolean;            // AI判断是否正确
  confidenceScore: number;       // AI置信度 0-1

  // 时间节点
  examDate: Date;                // 考试/练习日期
  createdAt: Date;
  updatedAt: Date;

  // 元数据
  source?: string;               // 来源：期中/期末/月考/练习
  notes?: string;                // 用户备注
}

// 知识点表（作为标签数组内嵌在错题中，无需单独表）
export interface KnowledgePoint {
  id: string;
  name: string;
  subject: Subject;
  parentId?: string;             // 层级关系（可选）
  description?: string;
}

// 练习记录表 (practice_sessions)
export interface PracticeSession {
  id: string;
  userId: string;

  // 时间范围筛选条件
  dateRange: DateRange;
  startDate: Date;
  endDate: Date;

  // 知识点筛选（可选）
  knowledgePointIds?: string[];
  weakTopics?: string[];         // 薄弱知识点

  // 生成的练习
  generatedProblems: GeneratedProblem[];
  totalProblems: number;

  // 完成情况
  completedProblems: number;
  score?: number;                // 得分（如果有批改）
  completedAt?: Date;

  // PDF 导出
  pdfUrl?: string;
  createdAt: Date;
}

// 生成的题目
export interface GeneratedProblem {
  id: string;
  type: 'similar' | 'variation' | 'advanced';
  originalWrongAnswerId: string;
  content: string;
  answer?: string;
  explanation?: string;
  difficulty: 'easy' | 'medium' | 'hard';
  knowledgePoints: string[];
}

// 学科
export type Subject = 'math' | 'physics' | 'chemistry' | 'biology' | 'english' | 'chinese' | 'history' | 'geography' | 'politics';

// 时间范围
export interface DateRange {
  label: string;
  value: 'all' | 'week' | 'month' | 'semester' | 'custom';
}

// 上传状态
export interface UploadState {
  status: 'idle' | 'uploading' | 'processing' | 'completed' | 'error';
  progress: number;
  error?: string;
  wrongAnswerIds?: string[];
}

// OCR 结果
export interface OCRResult {
  questions: {
    id: string;
    questionNumber: number;
    questionText?: string;
    studentAnswer?: string;
    correctAnswer?: string;
    isCorrect: boolean;
    boundingBox: {
      x: number;
      y: number;
      width: number;
      height: number;
    };
    confidence: number;
  }[];
  subject?: Subject;
  examDate?: Date;
}

// 双视图类型
export type ViewMode = 'timeline' | 'knowledge';

// 时间筛选选项
export const TIME_FILTER_OPTIONS: DateRange[] = [
  { label: '全部', value: 'all' },
  { label: '近一周', value: 'week' },
  { label: '近一月', value: 'month' },
  { label: '本学期', value: 'semester' },
];

// Agent 处理步骤
export type AgentStep =
  | 'ocr_recognition'
  | 'grading_detection'
  | 'answer_comparison'
  | 'knowledge_classification'
  | 'practice_generation';

export interface AgentProgress {
  step: AgentStep;
  status: 'pending' | 'processing' | 'completed' | 'error';
  message: string;
  progress: number;
}
