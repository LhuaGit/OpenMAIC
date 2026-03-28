/**
 * 错题冲刺班 - 专项练习生成器
 * Practice Generator
 */

'use client';

import { useState, useEffect } from 'react';
import {
  Calendar,
  BookOpen,
  FileText,
  Loader2,
  Download,
  CheckCircle2,
  AlertCircle,
  ChevronRight,
  BarChart3,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Progress } from '@/components/ui/progress';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Checkbox } from '@/components/ui/checkbox';
import { Label } from '@/components/ui/label';
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group';
import { WrongAnswer, PracticeSession, GeneratedProblem, DateRange, TIME_FILTER_OPTIONS, Subject } from '@/lib/wrong-answer/types';
import {
  getWrongAnswersByUser,
  getUserKnowledgePoints,
  createPracticeSession,
} from '@/lib/wrong-answer/db';
import { createWrongAnswerAgent, analyzeWeakPoints } from '@/lib/wrong-answer/agent';
import { format, subDays, subMonths } from 'date-fns';
import { zhCN } from 'date-fns/locale';
import { createLogger } from '@/lib/logger';

const log = createLogger('PracticeGenerator');

interface PracticeGeneratorProps {
  userId: string;
  selectedWrongAnswerIds?: string[];
  defaultKnowledgePoints?: string[];
  onComplete?: (sessionId: string) => void;
  onCancel?: () => void;
}

export function PracticeGenerator({
  userId,
  selectedWrongAnswerIds = [],
  defaultKnowledgePoints = [],
  onComplete,
  onCancel,
}: PracticeGeneratorProps) {
  const [step, setStep] = useState<'config' | 'generating' | 'preview' | 'complete'>('config');
  const [timeFilter, setTimeFilter] = useState<DateRange>(TIME_FILTER_OPTIONS[2]); // 默认近一月
  const [selectedKPs, setSelectedKPs] = useState<string[]>(defaultKnowledgePoints);
  const [availableKPs, setAvailableKPs] = useState<{ name: string; count: number }[]>([]);
  const [weakKPs, setWeakKPs] = useState<string[]>([]);
  const [problemCount, setProblemCount] = useState<number>(10);
  const [difficulty, setDifficulty] = useState<'mixed' | 'easy' | 'medium' | 'hard'>('mixed');
  const [generatedProblems, setGeneratedProblems] = useState<GeneratedProblem[]>([]);
  const [sessionId, setSessionId] = useState<string>('');
  const [progress, setProgress] = useState(0);
  const [error, setError] = useState<string>('');
  const [subject, setSubject] = useState<Subject>('math');

  // 加载可用知识点
  useEffect(() => {
    loadKnowledgePoints();
  }, [userId, timeFilter]);

  const loadKnowledgePoints = async () => {
    try {
      // 计算时间范围
      const now = new Date();
      let startDate: Date | undefined;

      switch (timeFilter.value) {
        case 'week':
          startDate = subDays(now, 7);
          break;
        case 'month':
          startDate = subMonths(now, 1);
          break;
        case 'semester':
          startDate = subMonths(now, 4);
          break;
      }

      // 获取该时间范围内的错题
      const wrongAnswers = await getWrongAnswersByUser(
        userId,
        startDate ? { start: startDate, end: now } : undefined
      );

      // 分析薄弱知识点
      const weak = analyzeWeakPoints(wrongAnswers);
      setWeakKPs(weak);

      // 获取所有知识点统计
      const kps = await getUserKnowledgePoints(userId);
      setAvailableKPs(kps.filter((kp) => weak.includes(kp.name)));

      // 自动选中薄弱知识点
      if (selectedKPs.length === 0 && weak.length > 0) {
        setSelectedKPs(weak.slice(0, 3));
      }
    } catch (error) {
      log.error('加载知识点失败:', error);
    }
  };

  // 生成练习
  const handleGenerate = async () => {
    setStep('generating');
    setProgress(10);

    try {
      const agent = createWrongAnswerAgent({}, (p) => {
        setProgress(10 + p.progress * 0.7);
      });

      // 生成题目
      const problems = await agent.generatePractice(
        selectedKPs.length > 0 ? selectedKPs : weakKPs,
        subject,
        problemCount
      );

      setProgress(80);

      // 创建练习记录
      const now = new Date();
      let startDate = now;

      switch (timeFilter.value) {
        case 'week':
          startDate = subDays(now, 7);
          break;
        case 'month':
          startDate = subMonths(now, 1);
          break;
        case 'semester':
          startDate = subMonths(now, 4);
          break;
        default:
          startDate = new Date(0); // 全部
      }

      const sid = await createPracticeSession({
        userId,
        dateRange: timeFilter,
        startDate,
        endDate: now,
        knowledgePointIds: selectedKPs,
        weakTopics: weakKPs,
        generatedProblems: problems,
        totalProblems: problems.length,
        completedProblems: 0,
      });

      setSessionId(sid);
      setGeneratedProblems(problems);
      setProgress(100);
      setStep('preview');
    } catch (error) {
      log.error('生成失败:', error);
      setError(error instanceof Error ? error.message : '生成失败');
      setStep('config');
    }
  };

  // 导出 PDF
  const handleExportPDF = async () => {
    setStep('generating');
    setProgress(50);

    try {
      // 使用 pptxgenjs 生成 PDF
      const PptxGenJS = (await import('pptxgenjs')).default;
      const pptx = new PptxGenJS();

      // 设置布局为 A4 纵向
      pptx.defineLayout({ name: 'A4', width: 8.27, height: 11.69 });
      pptx.layout = 'A4';

      // 添加标题页
      const titleSlide = pptx.addSlide();
      titleSlide.addText('错题专项练习', {
        x: 1,
        y: 3,
        w: 6.27,
        h: 1,
        fontSize: 36,
        bold: true,
        align: 'center',
      });
      titleSlide.addText(`生成时间: ${format(new Date(), 'yyyy年MM月dd日', { locale: zhCN })}`, {
        x: 1,
        y: 4.5,
        w: 6.27,
        h: 0.5,
        fontSize: 14,
        align: 'center',
        color: '666666',
      });
      titleSlide.addText(`知识点: ${selectedKPs.join(', ')}`, {
        x: 1,
        y: 5.2,
        w: 6.27,
        h: 0.5,
        fontSize: 12,
        align: 'center',
        color: '888888',
      });

      // 添加题目页
      generatedProblems.forEach((problem, index) => {
        const slide = pptx.addSlide();

        // 题号
        slide.addText(`第 ${index + 1} 题`, {
          x: 0.5,
          y: 0.5,
          w: 7.27,
          h: 0.5,
          fontSize: 16,
          bold: true,
          color: '333333',
        });

        // 题目内容
        slide.addText(problem.content, {
          x: 0.5,
          y: 1.2,
          w: 7.27,
          h: 3,
          fontSize: 14,
          color: '333333',
          wrap: true,
        });

        // 答题区域
        slide.addShape('rect', {
          x: 0.5,
          y: 5,
          w: 7.27,
          h: 4,
          fill: 'F5F5F5',
          line: { color: 'CCCCCC', width: 1 },
        });
        slide.addText('答题区域', {
          x: 0.5,
          y: 5,
          w: 7.27,
          h: 0.5,
          fontSize: 12,
          color: '999999',
          align: 'center',
        });
      });

      // 添加答案页
      const answerSlide = pptx.addSlide();
      answerSlide.addText('参考答案', {
        x: 0.5,
        y: 0.5,
        w: 7.27,
        h: 0.8,
        fontSize: 24,
        bold: true,
      });

      let yPos = 1.5;
      generatedProblems.forEach((problem, index) => {
        if (yPos > 10) {
          // 新一页
          const newSlide = pptx.addSlide();
          yPos = 0.5;
        }

        newSlide?.addText(`${index + 1}. ${problem.answer}`, {
          x: 0.5,
          y: yPos,
          w: 7.27,
          h: 0.8,
          fontSize: 12,
          wrap: true,
        });

        yPos += 1;
      });

      // 下载
      await pptx.writeFile({ fileName: `错题专项练习_${format(new Date(), 'yyyyMMdd')}.pptx` });

      setStep('complete');
      onComplete?.(sessionId);
    } catch (error) {
      log.error('导出失败:', error);
      setError('PDF导出失败');
      setStep('preview');
    }
  };

  // 配置界面
  if (step === 'config') {
    return (
      <Card className="w-full max-w-2xl mx-auto">
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <BarChart3 className="w-5 h-5" />
            生成专项练习
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-6">
          {error && (
            <Alert variant="destructive">
              <AlertCircle className="w-4 h-4" />
              <AlertDescription>{error}</AlertDescription>
            </Alert>
          )}

          {/* 时间范围 */}
          <div className="space-y-2">
            <Label className="flex items-center gap-2">
              <Calendar className="w-4 h-4" />
              时间范围
            </Label>
            <RadioGroup
              value={timeFilter.value}
              onValueChange={(v) => {
                const option = TIME_FILTER_OPTIONS.find((o) => o.value === v);
                if (option) setTimeFilter(option);
              }}
              className="flex flex-wrap gap-2"
            >
              {TIME_FILTER_OPTIONS.map((option) => (
                <div key={option.value} className="flex items-center space-x-2">
                  <RadioGroupItem value={option.value} id={option.value} />
                  <Label htmlFor={option.value} className="cursor-pointer">
                    {option.label}
                  </Label>
                </div>
              ))}
            </RadioGroup>
          </div>

          {/* 薄弱知识点 */}
          <div className="space-y-2">
            <Label className="flex items-center gap-2">
              <BookOpen className="w-4 h-4" />
              薄弱知识点（自动识别）
            </Label>
            {availableKPs.length === 0 ? (
              <p className="text-sm text-muted-foreground">
                暂无薄弱知识点记录，请先上传试卷
              </p>
            ) : (
              <div className="flex flex-wrap gap-2">
                {availableKPs.map((kp) => (
                  <div key={kp.name} className="flex items-center space-x-2">
                    <Checkbox
                      id={`kp-${kp.name}`}
                      checked={selectedKPs.includes(kp.name)}
                      onCheckedChange={(checked) => {
                        setSelectedKPs((prev) =>
                          checked
                            ? [...prev, kp.name]
                            : prev.filter((p) => p !== kp.name)
                        );
                      }}
                    />
                    <Label htmlFor={`kp-${kp.name}`} className="cursor-pointer flex items-center gap-1">
                      {kp.name}
                      <Badge variant="secondary" className="text-xs">
                        {kp.count}
                      </Badge>
                    </Label>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* 题目数量 */}
          <div className="space-y-2">
            <Label>题目数量</Label>
            <RadioGroup
              value={String(problemCount)}
              onValueChange={(v) => setProblemCount(Number(v))}
              className="flex gap-4"
            >
              {[5, 10, 15, 20].map((num) => (
                <div key={num} className="flex items-center space-x-2">
                  <RadioGroupItem value={String(num)} id={`count-${num}`} />
                  <Label htmlFor={`count-${num}`} className="cursor-pointer">
                    {num} 题
                  </Label>
                </div>
              ))}
            </RadioGroup>
          </div>

          {/* 难度 */}
          <div className="space-y-2">
            <Label>难度设置</Label>
            <RadioGroup
              value={difficulty}
              onValueChange={(v) => setDifficulty(v as typeof difficulty)}
              className="flex gap-4"
            >
              <div className="flex items-center space-x-2">
                <RadioGroupItem value="mixed" id="diff-mixed" />
                <Label htmlFor="diff-mixed">混合</Label>
              </div>
              <div className="flex items-center space-x-2">
                <RadioGroupItem value="easy" id="diff-easy" />
                <Label htmlFor="diff-easy">简单</Label>
              </div>
              <div className="flex items-center space-x-2">
                <RadioGroupItem value="medium" id="diff-medium" />
                <Label htmlFor="diff-medium">中等</Label>
              </div>
              <div className="flex items-center space-x-2">
                <RadioGroupItem value="hard" id="diff-hard" />
                <Label htmlFor="diff-hard">困难</Label>
              </div>
            </RadioGroup>
          </div>

          {/* 操作按钮 */}
          <div className="flex gap-2 pt-4">
            <Button variant="outline" onClick={onCancel} className="flex-1">
              取消
            </Button>
            <Button
              onClick={handleGenerate}
              disabled={selectedKPs.length === 0}
              className="flex-1"
            >
              生成练习
            </Button>
          </div>
        </CardContent>
      </Card>
    );
  }

  // 生成中
  if (step === 'generating') {
    return (
      <Card className="w-full max-w-md mx-auto">
        <CardContent className="pt-12 pb-12 text-center">
          <Loader2 className="w-16 h-16 animate-spin text-primary mx-auto mb-4" />
          <h3 className="text-lg font-semibold mb-2">
            {progress < 80 ? '正在生成专项练习...' : '正在保存...'}
          </h3>
          <Progress value={progress} className="w-full max-w-xs mx-auto" />
          <p className="text-sm text-muted-foreground mt-4">
            基于知识点: {selectedKPs.join(', ')}
          </p>
        </CardContent>
      </Card>
    );
  }

  // 预览
  if (step === 'preview') {
    return (
      <Card className="w-full max-w-4xl mx-auto">
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <FileText className="w-5 h-5" />
            练习预览
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="bg-gray-50 p-4 rounded-lg">
            <div className="grid grid-cols-4 gap-4 text-center">
              <div>
                <p className="text-2xl font-bold">{generatedProblems.length}</p>
                <p className="text-sm text-muted-foreground">题目数量</p>
              </div>
              <div>
                <p className="text-2xl font-bold">{selectedKPs.length}</p>
                <p className="text-sm text-muted-foreground">知识点</p>
              </div>
              <div>
                <p className="text-2xl font-bold">{timeFilter.label}</p>
                <p className="text-sm text-muted-foreground">时间范围</p>
              </div>
              <div>
                <p className="text-2xl font-bold">~{generatedProblems.length * 5}</p>
                <p className="text-sm text-muted-foreground">预计用时(分钟)</p>
              </div>
            </div>
          </div>

          <div className="space-y-2 max-h-96 overflow-y-auto">
            {generatedProblems.map((problem, index) => (
              <div key={problem.id} className="border rounded-lg p-4">
                <div className="flex items-start gap-2">
                  <Badge variant="outline">{index + 1}</Badge>
                  <div className="flex-1">
                    <p className="text-sm">{problem.content}</p>
                    <div className="flex gap-2 mt-2">
                      {problem.knowledgePoints.map((kp) => (
                        <Badge key={kp} variant="secondary" className="text-xs">
                          {kp}
                        </Badge>
                      ))}
                      <Badge variant="outline" className="text-xs">
                        {problem.difficulty === 'easy' && '简单'}
                        {problem.difficulty === 'medium' && '中等'}
                        {problem.difficulty === 'hard' && '困难'}
                      </Badge>
                    </div>
                  </div>
                </div>
              </div>
            ))}
          </div>

          <div className="flex gap-2 pt-4">
            <Button variant="outline" onClick={() => setStep('config')} className="flex-1">
              重新配置
            </Button>
            <Button onClick={handleExportPDF} className="flex-1">
              <Download className="w-4 h-4 mr-2" />
              导出 PDF
            </Button>
          </div>
        </CardContent>
      </Card>
    );
  }

  // 完成
  return (
    <Card className="w-full max-w-md mx-auto">
      <CardContent className="pt-12 pb-12 text-center">
        <CheckCircle2 className="w-16 h-16 text-green-500 mx-auto mb-4" />
        <h3 className="text-lg font-semibold mb-2">练习已生成！</h3>
        <p className="text-muted-foreground mb-4">
          {generatedProblems.length} 道练习题已导出
        </p>
        <Button onClick={() => onComplete?.(sessionId)}>完成</Button>
      </CardContent>
    </Card>
  );
}
