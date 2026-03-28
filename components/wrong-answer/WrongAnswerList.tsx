/**
 * 错题冲刺班 - 双视图错题列表
 * Wrong Answer List - Dual View (Timeline + Knowledge)
 */

'use client';

import { useState, useEffect, useMemo } from 'react';
import {
  Calendar,
  BookOpen,
  Filter,
  ChevronRight,
  Clock,
  Tag,
  MoreHorizontal,
  Trash2,
  FileText,
  BarChart3,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Badge } from '@/components/ui/badge';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { ScrollArea } from '@/components/ui/scroll-area';
import { WrongAnswer, ViewMode, DateRange, TIME_FILTER_OPTIONS, Subject } from '@/lib/wrong-answer/types';
import {
  getWrongAnswersByUser,
  getUserKnowledgePoints,
  deleteWrongAnswer,
  getWrongAnswersByKnowledgePoint,
} from '@/lib/wrong-answer/db';
import { format, subDays, subMonths, startOfMonth, endOfMonth } from 'date-fns';
import { zhCN } from 'date-fns/locale';
import { createLogger } from '@/lib/logger';

const log = createLogger('WrongAnswerList');

const SUBJECT_LABELS: Record<Subject, string> = {
  math: '数学',
  physics: '物理',
  chemistry: '化学',
  biology: '生物',
  english: '英语',
  chinese: '语文',
  history: '历史',
  geography: '地理',
  politics: '政治',
};

const DIFFICULTY_COLORS = {
  easy: 'bg-green-100 text-green-800',
  medium: 'bg-yellow-100 text-yellow-800',
  hard: 'bg-red-100 text-red-800',
};

const DIFFICULTY_LABELS = {
  easy: '简单',
  medium: '中等',
  hard: '困难',
};

interface WrongAnswerListProps {
  userId: string;
  onSelect?: (wrongAnswer: WrongAnswer) => void;
  onGeneratePractice?: (knowledgePoints?: string[]) => void;
  selectedIds?: string[];
  onSelectionChange?: (ids: string[]) => void;
}

export function WrongAnswerList({
  userId,
  onSelect,
  onGeneratePractice,
  selectedIds = [],
  onSelectionChange,
}: WrongAnswerListProps) {
  const [viewMode, setViewMode] = useState<ViewMode>('timeline');
  const [timeFilter, setTimeFilter] = useState<DateRange>(TIME_FILTER_OPTIONS[0]);
  const [wrongAnswers, setWrongAnswers] = useState<WrongAnswer[]>([]);
  const [knowledgePoints, setKnowledgePoints] = useState<{ name: string; count: number; lastDate: Date }[]>([]);
  const [selectedKP, setSelectedKP] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  // 加载数据
  useEffect(() => {
    loadData();
  }, [userId, timeFilter, selectedKP]);

  const loadData = async () => {
    setLoading(true);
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
        default:
          startDate = undefined;
      }

      // 加载错题
      let answers: WrongAnswer[];
      if (selectedKP) {
        answers = await getWrongAnswersByKnowledgePoint(userId, selectedKP);
      } else {
        answers = await getWrongAnswersByUser(
          userId,
          startDate ? { start: startDate, end: now } : undefined
        );
      }
      setWrongAnswers(answers);

      // 加载知识点统计（仅在知识点视图或首次加载时）
      if (viewMode === 'knowledge' || knowledgePoints.length === 0) {
        const kps = await getUserKnowledgePoints(userId);
        setKnowledgePoints(kps);
      }
    } catch (error) {
      log.error('加载数据失败:', error);
    } finally {
      setLoading(false);
    }
  };

  // 按日期分组（时间线视图）
  const groupedByDate = useMemo(() => {
    const groups: Record<string, WrongAnswer[]> = {};
    wrongAnswers.forEach((wa) => {
      const dateKey = format(new Date(wa.examDate), 'yyyy-MM-dd');
      if (!groups[dateKey]) {
        groups[dateKey] = [];
      }
      groups[dateKey].push(wa);
    });
    return Object.entries(groups).sort((a, b) => b[0].localeCompare(a[0]));
  }, [wrongAnswers]);

  // 按知识点分组（知识点视图）
  const groupedByKnowledge = useMemo(() => {
    const groups: Record<string, WrongAnswer[]> = {};
    wrongAnswers.forEach((wa) => {
      wa.topicTags.forEach((tag) => {
        if (!groups[tag]) {
          groups[tag] = [];
        }
        groups[tag].push(wa);
      });
    });
    return Object.entries(groups).sort((a, b) => b[1].length - a[1].length);
  }, [wrongAnswers]);

  // 删除错题
  const handleDelete = async (id: string) => {
    try {
      await deleteWrongAnswer(id);
      setWrongAnswers((prev) => prev.filter((wa) => wa.id !== id));
    } catch (error) {
      log.error('删除失败:', error);
    }
  };

  // 切换选择
  const toggleSelection = (id: string) => {
    const newSelection = selectedIds.includes(id)
      ? selectedIds.filter((i) => i !== id)
      : [...selectedIds, id];
    onSelectionChange?.(newSelection);
  };

  // 渲染错题卡片
  const renderWrongAnswerCard = (wa: WrongAnswer) => (
    <Card
      key={wa.id}
      className={`mb-3 cursor-pointer transition-all hover:shadow-md ${
        selectedIds.includes(wa.id) ? 'ring-2 ring-primary' : ''
      }`}
      onClick={() => onSelect?.(wa)}
    >
      <CardContent className="p-4">
        <div className="flex items-start gap-4">
          {/* 缩略图 */}
          {wa.croppedQuestionImage ? (
            <img
              src={wa.croppedQuestionImage}
              alt="错题"
              className="w-20 h-20 object-cover rounded-lg bg-gray-100"
            />
          ) : (
            <div className="w-20 h-20 bg-gray-100 rounded-lg flex items-center justify-center">
              <FileText className="w-8 h-8 text-gray-400" />
            </div>
          )}

          {/* 内容 */}
          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-2 mb-1">
              <Badge variant="secondary" className="text-xs">
                {SUBJECT_LABELS[wa.subject] || wa.subject}
              </Badge>
              {wa.difficulty && (
                <span className={`text-xs px-2 py-0.5 rounded ${DIFFICULTY_COLORS[wa.difficulty]}`}>
                  {DIFFICULTY_LABELS[wa.difficulty]}
                </span>
              )}
              <span className="text-xs text-muted-foreground ml-auto">
                {format(new Date(wa.examDate), 'MM-dd', { locale: zhCN })}
              </span>
            </div>

            <p className="text-sm line-clamp-2 mb-2">
              {wa.correctAnswerText || '题目内容未识别'}
            </p>

            <div className="flex items-center gap-1 flex-wrap">
              {wa.topicTags.slice(0, 3).map((tag) => (
                <Badge key={tag} variant="outline" className="text-xs">
                  {tag}
                </Badge>
              ))}
            </div>
          </div>

          {/* 操作 */}
          <div className="flex items-center gap-2">
            <input
              type="checkbox"
              checked={selectedIds.includes(wa.id)}
              onChange={(e) => {
                e.stopPropagation();
                toggleSelection(wa.id);
              }}
              className="w-4 h-4 rounded border-gray-300"
            />
            <DropdownMenu>
              <DropdownMenuTrigger asChild onClick={(e) => e.stopPropagation()}>
                <Button variant="ghost" size="icon" className="h-8 w-8">
                  <MoreHorizontal className="w-4 h-4" />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end">
                <DropdownMenuItem onClick={() => onSelect?.(wa)}>
                  查看详情
                </DropdownMenuItem>
                <DropdownMenuItem
                  className="text-red-600"
                  onClick={() => handleDelete(wa.id)}
                >
                  <Trash2 className="w-4 h-4 mr-2" />
                  删除
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        </div>
      </CardContent>
    </Card>
  );

  // 空状态
  if (!loading && wrongAnswers.length === 0) {
    return (
      <Card className="w-full">
        <CardContent className="pt-12 pb-12 text-center">
          <div className="w-16 h-16 bg-gray-100 rounded-full flex items-center justify-center mx-auto mb-4">
            <BookOpen className="w-8 h-8 text-gray-400" />
          </div>
          <h3 className="text-lg font-medium mb-2">暂无错题</h3>
          <p className="text-muted-foreground text-sm mb-4">
            {timeFilter.value !== 'all'
              ? '该时间范围内没有错题，试试其他时间范围'
              : '还没有记录任何错题，上传试卷开始收集'}
          </p>
          {timeFilter.value !== 'all' && (
            <Button variant="outline" onClick={() => setTimeFilter(TIME_FILTER_OPTIONS[0])}>
              查看全部
            </Button>
          )}
        </CardContent>
      </Card>
    );
  }

  return (
    <div className="space-y-4">
      {/* 顶部工具栏 */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <Tabs value={viewMode} onValueChange={(v) => setViewMode(v as ViewMode)}>
            <TabsList>
              <TabsTrigger value="timeline" className="flex items-center gap-1">
                <Calendar className="w-4 h-4" />
                时间线
              </TabsTrigger>
              <TabsTrigger value="knowledge" className="flex items-center gap-1">
                <BookOpen className="w-4 h-4" />
                知识点
              </TabsTrigger>
            </TabsList>
          </Tabs>

          {/* 时间筛选 */}
          <div className="flex items-center gap-1 ml-4">
            <Filter className="w-4 h-4 text-muted-foreground" />
            {TIME_FILTER_OPTIONS.map((option) => (
              <Button
                key={option.value}
                variant={timeFilter.value === option.value ? 'secondary' : 'ghost'}
                size="sm"
                onClick={() => setTimeFilter(option)}
              >
                {option.label}
              </Button>
            ))}
          </div>
        </div>

        {/* 生成练习按钮 */}
        <Button
          onClick={() => onGeneratePractice?.(selectedKP ? [selectedKP] : undefined)}
          disabled={selectedIds.length === 0 && !selectedKP}
        >
          <BarChart3 className="w-4 h-4 mr-2" />
          生成专项练习
          {selectedIds.length > 0 && ` (${selectedIds.length})`}
        </Button>
      </div>

      {/* 选中的知识点标签 */}
      {selectedKP && (
        <div className="flex items-center gap-2">
          <span className="text-sm text-muted-foreground">当前筛选:</span>
          <Badge variant="secondary" className="flex items-center gap-1">
            {selectedKP}
            <button onClick={() => setSelectedKP(null)} className="ml-1">
              ×
            </button>
          </Badge>
        </div>
      )}

      {/* 主内容区 */}
      <div className="grid grid-cols-12 gap-4">
        {/* 左侧：知识点导航（仅在知识点视图显示） */}
        {viewMode === 'knowledge' && (
          <div className="col-span-3">
            <Card>
              <CardHeader className="py-3">
                <CardTitle className="text-sm font-medium flex items-center gap-2">
                  <Tag className="w-4 h-4" />
                  知识点分布
                </CardTitle>
              </CardHeader>
              <CardContent className="pt-0">
                <ScrollArea className="h-[calc(100vh-300px)]">
                  <div className="space-y-1">
                    {knowledgePoints.map((kp) => (
                      <button
                        key={kp.name}
                        onClick={() => setSelectedKP(selectedKP === kp.name ? null : kp.name)}
                        className={`w-full flex items-center justify-between p-2 rounded-lg text-sm transition-colors ${
                          selectedKP === kp.name
                            ? 'bg-primary text-primary-foreground'
                            : 'hover:bg-gray-100'
                        }`}
                      >
                        <span className="truncate">{kp.name}</span>
                        <Badge
                          variant={selectedKP === kp.name ? 'secondary' : 'outline'}
                          className="ml-2 text-xs"
                        >
                          {kp.count}
                        </Badge>
                      </button>
                    ))}
                  </div>
                </ScrollArea>
              </CardContent>
            </Card>
          </div>
        )}

        {/* 右侧：错题列表 */}
        <div className={viewMode === 'knowledge' ? 'col-span-9' : 'col-span-12'}>
          <ScrollArea className="h-[calc(100vh-250px)]">
            {viewMode === 'timeline' ? (
              // 时间线视图
              <div className="space-y-6">
                {groupedByDate.map(([date, answers]) => (
                  <div key={date}>
                    <div className="flex items-center gap-2 mb-3">
                      <Clock className="w-4 h-4 text-muted-foreground" />
                      <span className="text-sm font-medium">
                        {format(new Date(date), 'yyyy年MM月dd日', { locale: zhCN })}
                      </span>
                      <Badge variant="secondary" className="text-xs">
                        {answers.length} 题
                      </Badge>
                    </div>
                    {answers.map(renderWrongAnswerCard)}
                  </div>
                ))}
              </div>
            ) : (
              // 知识点视图
              <div className="space-y-6">
                {selectedKP ? (
                  // 选中知识点时只显示该知识点的错题
                  <div>
                    <div className="flex items-center gap-2 mb-3">
                      <Tag className="w-4 h-4 text-muted-foreground" />
                      <span className="text-sm font-medium">{selectedKP}</span>
                      <Badge variant="secondary" className="text-xs">
                        {wrongAnswers.length} 题
                      </Badge>
                    </div>
                    {wrongAnswers.map(renderWrongAnswerCard)}
                  </div>
                ) : (
                  // 未选中时按知识点分组
                  groupedByKnowledge.map(([kp, answers]) => (
                    <div key={kp}>
                      <div className="flex items-center gap-2 mb-3">
                        <Tag className="w-4 h-4 text-muted-foreground" />
                        <span className="text-sm font-medium">{kp}</span>
                        <Badge variant="secondary" className="text-xs">
                          {answers.length} 题
                        </Badge>
                        <Button
                          variant="ghost"
                          size="sm"
                          className="ml-auto h-6 text-xs"
                          onClick={() => setSelectedKP(kp)}
                        >
                          查看全部
                          <ChevronRight className="w-3 h-3 ml-1" />
                        </Button>
                      </div>
                      {answers.slice(0, 3).map(renderWrongAnswerCard)}
                      {answers.length > 3 && (
                        <Button
                          variant="ghost"
                          size="sm"
                          className="w-full text-muted-foreground"
                          onClick={() => setSelectedKP(kp)}
                        >
                          还有 {answers.length - 3} 道错题
                        </Button>
                      )}
                    </div>
                  ))
                )}
              </div>
            )}
          </ScrollArea>
        </div>
      </div>
    </div>
  );
}
