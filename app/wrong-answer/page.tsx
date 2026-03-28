/**
 * 错题冲刺班 - 主页面
 * Wrong Answer Sprint Classroom - Main Page
 */

'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { Upload, BookOpen, BarChart3, Settings, ChevronLeft } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Badge } from '@/components/ui/badge';
import { UploadView } from '@/components/wrong-answer/UploadView';
import { WrongAnswerList } from '@/components/wrong-answer/WrongAnswerList';
import { PracticeGenerator } from '@/components/wrong-answer/PracticeGenerator';
import { WrongAnswer, ViewMode } from '@/lib/wrong-answer/types';
import { getUserStats } from '@/lib/wrong-answer/db';
import { createLogger } from '@/lib/logger';

const log = createLogger('WrongAnswerPage');

// 模拟用户 ID（实际应从认证系统获取）
const CURRENT_USER_ID = 'user_001';

export default function WrongAnswerSprintPage() {
  const router = useRouter();
  const [activeTab, setActiveTab] = useState<'upload' | 'list' | 'practice'>('list');
  const [stats, setStats] = useState({
    totalWrongAnswers: 0,
    totalPracticeSessions: 0,
    weakKnowledgePoints: [] as string[],
  });
  const [selectedWrongAnswerIds, setSelectedWrongAnswerIds] = useState<string[]>([]);
  const [selectedWrongAnswer, setSelectedWrongAnswer] = useState<WrongAnswer | null>(null);
  const [showPracticeGenerator, setShowPracticeGenerator] = useState(false);

  // 加载统计数据
  useEffect(() => {
    loadStats();
  }, []);

  const loadStats = async () => {
    try {
      const userStats = await getUserStats(CURRENT_USER_ID);
      setStats({
        totalWrongAnswers: userStats.totalWrongAnswers,
        totalPracticeSessions: userStats.totalPracticeSessions,
        weakKnowledgePoints: userStats.weakKnowledgePoints,
      });
    } catch (error) {
      log.error('加载统计失败:', error);
    }
  };

  // 上传完成回调
  const handleUploadComplete = (wrongAnswerIds: string[]) => {
    loadStats();
    setActiveTab('list');
  };

  // 生成练习
  const handleGeneratePractice = (knowledgePoints?: string[]) => {
    setShowPracticeGenerator(true);
  };

  // 练习生成完成
  const handlePracticeComplete = (sessionId: string) => {
    setShowPracticeGenerator(false);
    loadStats();
  };

  return (
    <div className="min-h-screen bg-gray-50">
      {/* 顶部导航 */}
      <header className="bg-white border-b sticky top-0 z-10">
        <div className="max-w-6xl mx-auto px-4 py-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-4">
              <Button
                variant="ghost"
                size="icon"
                onClick={() => router.push('/')}
              >
                <ChevronLeft className="w-5 h-5" />
              </Button>
              <div>
                <h1 className="text-xl font-bold">错题冲刺班</h1>
                <p className="text-sm text-muted-foreground">
                  上传试卷，智能分析错题，生成专项练习
                </p>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <Button variant="ghost" size="icon">
                <Settings className="w-5 h-5" />
              </Button>
            </div>
          </div>
        </div>
      </header>

      {/* 统计卡片 */}
      <div className="max-w-6xl mx-auto px-4 py-6">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-6">
          <Card>
            <CardContent className="pt-6">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm text-muted-foreground">累计错题</p>
                  <p className="text-3xl font-bold">{stats.totalWrongAnswers}</p>
                </div>
                <div className="w-12 h-12 bg-blue-100 rounded-full flex items-center justify-center">
                  <BookOpen className="w-6 h-6 text-blue-600" />
                </div>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardContent className="pt-6">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm text-muted-foreground">薄弱知识点</p>
                  <p className="text-3xl font-bold">{stats.weakKnowledgePoints.length}</p>
                </div>
                <div className="w-12 h-12 bg-yellow-100 rounded-full flex items-center justify-center">
                  <BarChart3 className="w-6 h-6 text-yellow-600" />
                </div>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardContent className="pt-6">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm text-muted-foreground">生成练习</p>
                  <p className="text-3xl font-bold">{stats.totalPracticeSessions}</p>
                </div>
                <div className="w-12 h-12 bg-green-100 rounded-full flex items-center justify-center">
                  <Upload className="w-6 h-6 text-green-600" />
                </div>
              </div>
            </CardContent>
          </Card>
        </div>

        {/* 主内容区 */}
        {showPracticeGenerator ? (
          <PracticeGenerator
            userId={CURRENT_USER_ID}
            selectedWrongAnswerIds={selectedWrongAnswerIds}
            onComplete={handlePracticeComplete}
            onCancel={() => setShowPracticeGenerator(false)}
          />
        ) : (
          <Tabs value={activeTab} onValueChange={(v) => setActiveTab(v as typeof activeTab)}>
            <TabsList className="mb-6">
              <TabsTrigger value="upload" className="flex items-center gap-2">
                <Upload className="w-4 h-4" />
                上传试卷
              </TabsTrigger>
              <TabsTrigger value="list" className="flex items-center gap-2">
                <BookOpen className="w-4 h-4" />
                我的错题
                {stats.totalWrongAnswers > 0 && (
                  <Badge variant="secondary" className="ml-1">
                    {stats.totalWrongAnswers}
                  </Badge>
                )}
              </TabsTrigger>
              <TabsTrigger value="practice" className="flex items-center gap-2">
                <BarChart3 className="w-4 h-4" />
                专项练习
              </TabsTrigger>
            </TabsList>

            <TabsContent value="upload" className="mt-0">
              <UploadView
                userId={CURRENT_USER_ID}
                onUploadComplete={handleUploadComplete}
              />
            </TabsContent>

            <TabsContent value="list" className="mt-0">
              <WrongAnswerList
                userId={CURRENT_USER_ID}
                onSelect={(wa) => setSelectedWrongAnswer(wa)}
                onGeneratePractice={handleGeneratePractice}
                selectedIds={selectedWrongAnswerIds}
                onSelectionChange={setSelectedWrongAnswerIds}
              />
            </TabsContent>

            <TabsContent value="practice" className="mt-0">
              <Card>
                <CardHeader>
                  <CardTitle>专项练习</CardTitle>
                </CardHeader>
                <CardContent>
                  {stats.totalPracticeSessions === 0 ? (
                    <div className="text-center py-12">
                      <BarChart3 className="w-16 h-16 text-gray-300 mx-auto mb-4" />
                      <h3 className="text-lg font-medium mb-2">还没有生成过练习</h3>
                      <p className="text-muted-foreground mb-4">
                        先上传试卷收集错题，然后生成针对薄弱知识点的专项练习
                      </p>
                      <Button onClick={() => setActiveTab('upload')}>
                        去上传试卷
                      </Button>
                    </div>
                  ) : (
                    <div className="space-y-4">
                      <p className="text-muted-foreground">
                        你已生成 {stats.totalPracticeSessions} 次专项练习
                      </p>
                      <Button onClick={() => setShowPracticeGenerator(true)}>
                        生成新练习
                      </Button>
                    </div>
                  )}
                </CardContent>
              </Card>
            </TabsContent>
          </Tabs>
        )}
      </div>
    </div>
  );
}
