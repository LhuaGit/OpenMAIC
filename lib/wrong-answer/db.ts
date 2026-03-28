/**
 * 错题冲刺班 - 数据库层 (Dexie.js)
 * Wrong Answer Sprint Classroom - Database Layer
 */

import Dexie, { Table } from 'dexie';
import { WrongAnswer, PracticeSession, KnowledgePoint } from './types';

// 浏览器环境检测
const isBrowser = typeof window !== 'undefined';

class WrongAnswerDatabase extends Dexie {
  // 定义表
  wrongAnswers!: Table<WrongAnswer, string>;
  practiceSessions!: Table<PracticeSession, string>;
  knowledgePoints!: Table<KnowledgePoint, string>;

  constructor() {
    super('WrongAnswerSprintDB');

    // 定义数据库架构
    this.version(1).stores({
      // 错题表：复合索引 [userId+examDate] 用于时间范围查询
      wrongAnswers: 'id, userId, subject, examDate, createdAt, [userId+examDate], [userId+subject], *topicTags',

      // 练习记录表
      practiceSessions: 'id, userId, startDate, endDate, createdAt, [userId+createdAt]',

      // 知识点表（预置知识点库）
      knowledgePoints: 'id, name, subject, parentId',
    });
  }
}

// 单例模式
let dbInstance: WrongAnswerDatabase | null = null;

export function getDB(): WrongAnswerDatabase {
  if (!isBrowser) {
    throw new Error('Database can only be accessed in browser environment');
  }
  if (!dbInstance) {
    dbInstance = new WrongAnswerDatabase();
  }
  return dbInstance;
}

// ===== 错题表操作 =====

/**
 * 添加错题
 */
export async function addWrongAnswer(wrongAnswer: Omit<WrongAnswer, 'id' | 'createdAt' | 'updatedAt'>): Promise<string> {
  const db = getDB();
  const now = new Date();
  const id = `wa_${now.getTime()}_${Math.random().toString(36).substr(2, 9)}`;

  await db.wrongAnswers.add({
    ...wrongAnswer,
    id,
    createdAt: now,
    updatedAt: now,
  });

  return id;
}

/**
 * 批量添加错题
 */
export async function addWrongAnswers(wrongAnswers: Omit<WrongAnswer, 'id' | 'createdAt' | 'updatedAt'>[]): Promise<string[]> {
  const db = getDB();
  const now = new Date();
  const ids: string[] = [];

  const items = wrongAnswers.map((wa) => {
    const id = `wa_${now.getTime()}_${Math.random().toString(36).substr(2, 9)}`;
    ids.push(id);
    return {
      ...wa,
      id,
      createdAt: now,
      updatedAt: now,
    };
  });

  await db.wrongAnswers.bulkAdd(items);
  return ids;
}

/**
 * 根据ID获取错题
 */
export async function getWrongAnswer(id: string): Promise<WrongAnswer | undefined> {
  const db = getDB();
  return db.wrongAnswers.get(id);
}

/**
 * 获取用户的所有错题（带时间范围筛选）
 */
export async function getWrongAnswersByUser(
  userId: string,
  dateRange?: { start: Date; end: Date },
  subject?: string
): Promise<WrongAnswer[]> {
  const db = getDB();

  let collection = db.wrongAnswers.where('userId').equals(userId);

  if (dateRange) {
    collection = collection.and((wa) => wa.examDate >= dateRange.start && wa.examDate <= dateRange.end);
  }

  if (subject) {
    collection = collection.and((wa) => wa.subject === subject);
  }

  return collection.sortBy('examDate');
}

/**
 * 按知识点聚合查询错题
 */
export async function getWrongAnswersByKnowledgePoint(
  userId: string,
  knowledgePoint: string
): Promise<WrongAnswer[]> {
  const db = getDB();
  return db.wrongAnswers
    .where('userId')
    .equals(userId)
    .and((wa) => wa.topicTags.includes(knowledgePoint))
    .sortBy('examDate');
}

/**
 * 获取用户所有知识点（去重）
 */
export async function getUserKnowledgePoints(userId: string): Promise<{ name: string; count: number; lastDate: Date }[]> {
  const db = getDB();
  const wrongAnswers = await db.wrongAnswers.where('userId').equals(userId).toArray();

  // 聚合统计
  const kpMap = new Map<string, { count: number; lastDate: Date }>();

  wrongAnswers.forEach((wa) => {
    wa.topicTags.forEach((tag) => {
      const existing = kpMap.get(tag);
      if (existing) {
        existing.count++;
        if (wa.examDate > existing.lastDate) {
          existing.lastDate = wa.examDate;
        }
      } else {
        kpMap.set(tag, { count: 1, lastDate: wa.examDate });
      }
    });
  });

  return Array.from(kpMap.entries())
    .map(([name, data]) => ({ name, ...data }))
    .sort((a, b) => b.count - a.count);
}

/**
 * 更新错题
 */
export async function updateWrongAnswer(id: string, updates: Partial<WrongAnswer>): Promise<void> {
  const db = getDB();
  await db.wrongAnswers.update(id, {
    ...updates,
    updatedAt: new Date(),
  });
}

/**
 * 删除错题
 */
export async function deleteWrongAnswer(id: string): Promise<void> {
  const db = getDB();
  await db.wrongAnswers.delete(id);
}

// ===== 练习记录表操作 =====

/**
 * 创建练习记录
 */
export async function createPracticeSession(
  session: Omit<PracticeSession, 'id' | 'createdAt'>
): Promise<string> {
  const db = getDB();
  const now = new Date();
  const id = `ps_${now.getTime()}_${Math.random().toString(36).substr(2, 9)}`;

  await db.practiceSessions.add({
    ...session,
    id,
    createdAt: now,
  });

  return id;
}

/**
 * 获取练习记录
 */
export async function getPracticeSession(id: string): Promise<PracticeSession | undefined> {
  const db = getDB();
  return db.practiceSessions.get(id);
}

/**
 * 获取用户的练习历史
 */
export async function getPracticeSessionsByUser(userId: string): Promise<PracticeSession[]> {
  const db = getDB();
  return db.practiceSessions
    .where('userId')
    .equals(userId)
    .reverse()
    .sortBy('createdAt');
}

/**
 * 更新练习完成情况
 */
export async function updatePracticeSession(
  id: string,
  updates: Partial<PracticeSession>
): Promise<void> {
  const db = getDB();
  await db.practiceSessions.update(id, updates);
}

/**
 * 删除练习记录
 */
export async function deletePracticeSession(id: string): Promise<void> {
  const db = getDB();
  await db.practiceSessions.delete(id);
}

// ===== 知识点表操作 =====

/**
 * 初始化知识点库
 */
export async function initKnowledgePoints(): Promise<void> {
  const db = getDB();
  const count = await db.knowledgePoints.count();

  if (count === 0) {
    // 预置数学知识点（示例）
    const mathKPs: KnowledgePoint[] = [
      { id: 'math_func', name: '函数', subject: 'math' },
      { id: 'math_geo', name: '几何', subject: 'math' },
      { id: 'math_alg', name: '代数', subject: 'math' },
      { id: 'math_calc', name: '微积分', subject: 'math' },
      { id: 'math_prob', name: '概率统计', subject: 'math' },
    ];

    await db.knowledgePoints.bulkAdd(mathKPs);
  }
}

/**
 * 添加知识点
 */
export async function addKnowledgePoint(kp: KnowledgePoint): Promise<void> {
  const db = getDB();
  await db.knowledgePoints.add(kp);
}

/**
 * 获取学科知识点
 */
export async function getKnowledgePointsBySubject(subject: string): Promise<KnowledgePoint[]> {
  const db = getDB();
  return db.knowledgePoints.where('subject').equals(subject).toArray();
}

// ===== 统计功能 =====

/**
 * 获取用户错题统计
 */
export async function getUserStats(userId: string): Promise<{
  totalWrongAnswers: number;
  totalPracticeSessions: number;
  weakKnowledgePoints: string[];
  monthlyTrend: { month: string; count: number }[];
}> {
  const db = getDB();

  const [wrongAnswers, practiceSessions] = await Promise.all([
    db.wrongAnswers.where('userId').equals(userId).toArray(),
    db.practiceSessions.where('userId').equals(userId).toArray(),
  ]);

  // 薄弱知识点（错题数 > 3）
  const kpCounts = new Map<string, number>();
  wrongAnswers.forEach((wa) => {
    wa.topicTags.forEach((tag) => {
      kpCounts.set(tag, (kpCounts.get(tag) || 0) + 1);
    });
  });
  const weakKnowledgePoints = Array.from(kpCounts.entries())
    .filter(([, count]) => count > 3)
    .map(([name]) => name);

  // 月度趋势
  const monthlyMap = new Map<string, number>();
  wrongAnswers.forEach((wa) => {
    const month = wa.examDate.toISOString().slice(0, 7); // YYYY-MM
    monthlyMap.set(month, (monthlyMap.get(month) || 0) + 1);
  });
  const monthlyTrend = Array.from(monthlyMap.entries())
    .map(([month, count]) => ({ month, count }))
    .sort((a, b) => a.month.localeCompare(b.month));

  return {
    totalWrongAnswers: wrongAnswers.length,
    totalPracticeSessions: practiceSessions.length,
    weakKnowledgePoints,
    monthlyTrend,
  };
}

/**
 * 获取时间范围内的错题数量
 */
export async function getWrongAnswerCountByTimeRange(
  userId: string,
  startDate: Date,
  endDate: Date
): Promise<number> {
  const db = getDB();
  return db.wrongAnswers
    .where('[userId+examDate]')
    .between([userId, startDate], [userId, endDate])
    .count();
}

// 导出数据库实例（用于高级查询）
export { WrongAnswerDatabase };
