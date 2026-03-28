/**
 * 错题冲刺班 - 试卷上传组件
 * Wrong Answer Sprint - Upload View
 */

'use client';

import { useState, useCallback } from 'react';
import { Upload, X, FileImage, Loader2, CheckCircle2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Progress } from '@/components/ui/progress';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { UploadState, AgentProgress } from '@/lib/wrong-answer/types';
import { createWrongAnswerAgent } from '@/lib/wrong-answer/agent';
import { addWrongAnswer, addWrongAnswers } from '@/lib/wrong-answer/db';
import { createLogger } from '@/lib/logger';

const log = createLogger('UploadView');

interface UploadViewProps {
  userId: string;
  onUploadComplete?: (wrongAnswerIds: string[]) => void;
  onCancel?: () => void;
}

export function UploadView({ userId, onUploadComplete, onCancel }: UploadViewProps) {
  const [selectedFiles, setSelectedFiles] = useState<File[]>([]);
  const [uploadState, setUploadState] = useState<UploadState>({
    status: 'idle',
    progress: 0,
  });
  const [agentProgress, setAgentProgress] = useState<AgentProgress | null>(null);
  const [previewUrls, setPreviewUrls] = useState<string[]>([]);

  // 处理文件选择
  const handleFileSelect = useCallback((e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    const imageFiles = files.filter((f) => f.type.startsWith('image/'));

    if (imageFiles.length > 0) {
      setSelectedFiles((prev) => [...prev, ...imageFiles]);

      // 生成预览
      imageFiles.forEach((file) => {
        const reader = new FileReader();
        reader.onload = () => {
          setPreviewUrls((prev) => [...prev, reader.result as string]);
        };
        reader.readAsDataURL(file);
      });
    }
  }, []);

  // 移除文件
  const removeFile = useCallback((index: number) => {
    setSelectedFiles((prev) => prev.filter((_, i) => i !== index));
    setPreviewUrls((prev) => prev.filter((_, i) => i !== index));
  }, []);

  // 将文件转为 base64
  const fileToBase64 = (file: File): Promise<string> => {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => {
        const base64 = (reader.result as string).split(',')[1];
        resolve(base64);
      };
      reader.onerror = reject;
      reader.readAsDataURL(file);
    });
  };

  // 开始处理
  const handleProcess = async () => {
    if (selectedFiles.length === 0) return;

    setUploadState({ status: 'processing', progress: 0 });
    const allWrongAnswerIds: string[] = [];

    try {
      const agent = createWrongAnswerAgent({}, setAgentProgress);

      for (let i = 0; i < selectedFiles.length; i++) {
        const file = selectedFiles[i];
        const fileProgress = Math.round((i / selectedFiles.length) * 100);
        setUploadState({ status: 'processing', progress: fileProgress });

        // 转为 base64
        const base64 = await fileToBase64(file);

        // OCR 处理
        const { wrongAnswers } = await agent.processImage(base64, userId, {
          examDate: new Date(),
          source: '上传试卷',
        });

        if (wrongAnswers.length > 0) {
          // 批量保存错题
          const ids = await addWrongAnswers(
            wrongAnswers.map((wa) => ({
              ...wa,
              userId,
              imageUrl: previewUrls[i], // 使用预览图作为临时存储
            })) as any
          );
          allWrongAnswerIds.push(...ids);
        }
      }

      setUploadState({
        status: 'completed',
        progress: 100,
        wrongAnswerIds: allWrongAnswerIds,
      });

      onUploadComplete?.(allWrongAnswerIds);
    } catch (error) {
      log.error('处理失败:', error);
      setUploadState({
        status: 'error',
        progress: 0,
        error: error instanceof Error ? error.message : '处理失败',
      });
    }
  };

  // 重置
  const handleReset = () => {
    setSelectedFiles([]);
    setPreviewUrls([]);
    setUploadState({ status: 'idle', progress: 0 });
    setAgentProgress(null);
  };

  // 渲染状态
  if (uploadState.status === 'completed') {
    return (
      <Card className="w-full max-w-md mx-auto">
        <CardContent className="pt-6 text-center">
          <CheckCircle2 className="w-16 h-16 text-green-500 mx-auto mb-4" />
          <h3 className="text-lg font-semibold mb-2">处理完成！</h3>
          <p className="text-muted-foreground mb-4">
            成功识别 {uploadState.wrongAnswerIds?.length || 0} 道错题
          </p>
          <div className="flex gap-2 justify-center">
            <Button variant="outline" onClick={handleReset}>
              继续上传
            </Button>
            <Button onClick={() => onUploadComplete?.(uploadState.wrongAnswerIds || [])}>
              查看错题
            </Button>
          </div>
        </CardContent>
      </Card>
    );
  }

  if (uploadState.status === 'error') {
    return (
      <Card className="w-full max-w-md mx-auto">
        <CardContent className="pt-6">
          <Alert variant="destructive" className="mb-4">
            <AlertDescription>{uploadState.error}</AlertDescription>
          </Alert>
          <Button onClick={handleReset} className="w-full">
            重试
          </Button>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card className="w-full max-w-2xl mx-auto">
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Upload className="w-5 h-5" />
          上传已作答的试卷
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        {/* 上传区域 */}
        {selectedFiles.length === 0 ? (
          <div className="border-2 border-dashed border-gray-300 rounded-lg p-8 text-center hover:border-primary transition-colors">
            <input
              type="file"
              accept="image/*"
              multiple
              onChange={handleFileSelect}
              className="hidden"
              id="exam-upload"
            />
            <label htmlFor="exam-upload" className="cursor-pointer block">
              <FileImage className="w-12 h-12 text-gray-400 mx-auto mb-4" />
              <p className="text-lg font-medium mb-2">点击或拖拽上传试卷照片</p>
              <p className="text-sm text-muted-foreground">
                支持 JPG、PNG 格式，建议单张不超过 10MB
              </p>
            </label>
          </div>
        ) : (
          <div className="space-y-4">
            {/* 预览列表 */}
            <div className="grid grid-cols-3 gap-4">
              {previewUrls.map((url, index) => (
                <div key={index} className="relative group">
                  <img
                    src={url}
                    alt={`试卷 ${index + 1}`}
                    className="w-full h-24 object-cover rounded-lg"
                  />
                  <button
                    onClick={() => removeFile(index)}
                    className="absolute -top-2 -right-2 w-6 h-6 bg-red-500 text-white rounded-full flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
              ))}
              {/* 添加更多 */}
              <label
                htmlFor="exam-upload-more"
                className="flex items-center justify-center h-24 border-2 border-dashed border-gray-300 rounded-lg cursor-pointer hover:border-primary transition-colors"
              >
                <Upload className="w-6 h-6 text-gray-400" />
                <input
                  type="file"
                  id="exam-upload-more"
                  accept="image/*"
                  multiple
                  onChange={handleFileSelect}
                  className="hidden"
                />
              </label>
            </div>

            {/* 进度显示 */}
            {uploadState.status === 'processing' && (
              <div className="space-y-2">
                <Progress value={uploadState.progress} className="h-2" />
                {agentProgress && (
                  <div className="flex items-center gap-2 text-sm text-muted-foreground">
                    <Loader2 className="w-4 h-4 animate-spin" />
                    <span>{agentProgress.message}</span>
                  </div>
                )}
              </div>
            )}

            {/* 操作按钮 */}
            <div className="flex gap-2">
              <Button variant="outline" onClick={handleReset} className="flex-1">
                清空
              </Button>
              <Button
                onClick={handleProcess}
                disabled={uploadState.status === 'processing'}
                className="flex-1"
              >
                {uploadState.status === 'processing' ? (
                  <>
                    <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                    处理中...
                  </>
                ) : (
                  '开始识别'
                )}
              </Button>
            </div>
          </div>
        )}

        {/* 提示 */}
        <div className="text-xs text-muted-foreground bg-gray-50 p-3 rounded-lg">
          <p className="font-medium mb-1">拍摄建议：</p>
          <ul className="list-disc list-inside space-y-1">
            <li>确保试卷平整，光线充足</li>
            <li>批改痕迹（对号/错号）清晰可见</li>
            <li>尽量垂直拍摄，避免倾斜</li>
          </ul>
        </div>
      </CardContent>
    </Card>
  );
}
