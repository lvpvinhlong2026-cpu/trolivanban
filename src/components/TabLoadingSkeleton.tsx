import React from 'react';
import { Loader2 } from 'lucide-react';

interface TabLoadingSkeletonProps {
  title?: string;
}

export default function TabLoadingSkeleton({ title = 'Đang tải công cụ xử lý văn bản...' }: TabLoadingSkeletonProps) {
  return (
    <div className="w-full min-h-[500px] flex flex-col items-center justify-center p-8 bg-white/50 dark:bg-slate-900/40 rounded-3xl border border-slate-200/80 dark:border-slate-800 backdrop-blur-xs animate-fade-in">
      <div className="flex flex-col items-center gap-4 text-center max-w-sm">
        <div className="w-14 h-14 rounded-2xl bg-teal-50 dark:bg-teal-950/50 border border-teal-200 dark:border-teal-800 flex items-center justify-center shadow-sm">
          <Loader2 className="w-7 h-7 animate-spin text-teal-600 dark:text-teal-400" />
        </div>
        <div>
          <h3 className="text-sm font-bold text-slate-800 dark:text-slate-100">{title}</h3>
          <p className="text-xs text-slate-400 dark:text-slate-500 mt-1">
            Đang khởi tạo thuật toán bóc tách OCR, AI & bộ sinh biểu thức Toán...
          </p>
        </div>
        <div className="w-48 h-1.5 bg-slate-100 dark:bg-slate-800 rounded-full overflow-hidden">
          <div className="h-full bg-teal-600 rounded-full animate-pulse" style={{ width: '65%' }} />
        </div>
      </div>
    </div>
  );
}
