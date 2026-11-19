import React from 'react';
import { FileText, TrendingUp, BookOpen, Clock, PlusCircle } from 'lucide-react';
import { AppData } from '../types';

interface DashboardProps {
  appData: AppData;
  onNavigate: (tab: any) => void;
}

export default function Dashboard({ appData, onNavigate }: DashboardProps) {
  // Compute some quick stats from appData
  const totalSheets = appData.exams?.length || 2;
  const totalQuestions = appData.questions?.length || 7;
  const totalSubjects = appData.subjects?.length || 2;
  const recentItems = 2; // Mock for 'Tuần này'

  return (
    <div className="animate-fade-in text-slate-800 dark:text-slate-100">
      <div className="mb-8">
        <h2 className="text-2xl font-bold mb-1">Tổng quan</h2>
        <p className="text-slate-500 text-sm">Quản lý phiếu học tập và theo dõi tiến độ</p>
      </div>

      {/* Stats Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-5 mb-10">
        
        {/* Card 1 */}
        <div className="bg-white dark:bg-slate-800 p-6 rounded-2xl shadow-sm border border-slate-100 dark:border-slate-700/50 flex flex-col justify-between">
          <div className="w-12 h-12 rounded-xl bg-teal-500 text-white flex items-center justify-center shadow-md shadow-teal-500/20 mb-4">
            <FileText size={22} />
          </div>
          <div>
            <h3 className="text-3xl font-extrabold mb-1">{totalSheets}</h3>
            <p className="text-slate-500 text-sm font-medium">Tổng phiếu</p>
          </div>
        </div>

        {/* Card 2 */}
        <div className="bg-white dark:bg-slate-800 p-6 rounded-2xl shadow-sm border border-slate-100 dark:border-slate-700/50 flex flex-col justify-between">
          <div className="w-12 h-12 rounded-xl bg-emerald-500 text-white flex items-center justify-center shadow-md shadow-emerald-500/20 mb-4">
            <TrendingUp size={22} />
          </div>
          <div>
            <h3 className="text-3xl font-extrabold mb-1">{totalQuestions}</h3>
            <p className="text-slate-500 text-sm font-medium">Tổng câu hỏi</p>
          </div>
        </div>

        {/* Card 3 */}
        <div className="bg-white dark:bg-slate-800 p-6 rounded-2xl shadow-sm border border-slate-100 dark:border-slate-700/50 flex flex-col justify-between">
          <div className="w-12 h-12 rounded-xl bg-sky-500 text-white flex items-center justify-center shadow-md shadow-sky-500/20 mb-4">
            <BookOpen size={22} />
          </div>
          <div>
            <h3 className="text-3xl font-extrabold mb-1">{totalSubjects}</h3>
            <p className="text-slate-500 text-sm font-medium">Môn học</p>
          </div>
        </div>

        {/* Card 4 */}
        <div className="bg-white dark:bg-slate-800 p-6 rounded-2xl shadow-sm border border-slate-100 dark:border-slate-700/50 flex flex-col justify-between">
          <div className="w-12 h-12 rounded-xl bg-amber-500 text-white flex items-center justify-center shadow-md shadow-amber-500/20 mb-4">
            <Clock size={22} />
          </div>
          <div>
            <h3 className="text-3xl font-extrabold mb-1">{recentItems}</h3>
            <p className="text-slate-500 text-sm font-medium">Tuần này</p>
          </div>
        </div>

      </div>

      {/* Quick Tools Panel */}
      <div className="mb-10">
        <h3 className="text-xl font-bold mb-4">Công cụ thông minh</h3>
        <div className="flex gap-3 flex-wrap">
          {[
            { id: 'textcorrection', label: 'VietCorrect' },
            { id: 'pdf', label: 'Word' },
            { id: 'similar', label: 'Đề tương tự' },
            { id: 'standardize', label: 'Chuẩn hóa đề' },
            { id: 'matrix', label: 'Ma trận' },
            { id: 'lessonplan', label: 'Giáo án' }
          ].map(tool => (
            <button 
              key={tool.id}
              onClick={() => onNavigate(tool.id)}
              className="px-5 py-2.5 bg-slate-100 dark:bg-slate-800 rounded-xl text-[15px] font-semibold text-slate-700 dark:text-slate-300 hover:bg-teal-50 hover:text-teal-600 dark:hover:bg-teal-900/30 dark:hover:text-teal-400 transition-colors whitespace-nowrap"
            >
              {tool.label}
            </button>
          ))}
        </div>
      </div>

      {/* Subjects Section */}
      <div className="flex items-center justify-between mb-6">
        <h3 className="text-xl font-bold">Môn học</h3>
        <button 
          onClick={() => onNavigate('create')}
          className="bg-teal-500 hover:bg-teal-600 text-white px-4 py-2 rounded-xl text-sm font-semibold flex items-center gap-2 transition-all shadow-md shadow-teal-500/20"
        >
          <PlusCircle size={16} />
          Tạo phiếu mới
        </button>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
        {/* Placeholder for subjects, matching the partial view in the image */}
        {['Toán học', 'Vật lý', 'Hóa học'].map((sub, idx) => (
          <div key={idx} className="bg-white dark:bg-slate-800 p-5 rounded-2xl shadow-sm border border-slate-100 dark:border-slate-700/50 flex items-center gap-4 hover:shadow-md transition-all cursor-pointer">
             <div className="w-10 h-10 rounded-full bg-slate-100 dark:bg-slate-700 flex items-center justify-center">
               <BookOpen size={18} className="text-slate-500" />
             </div>
             <span className="font-semibold">{sub}</span>
          </div>
        ))}
      </div>
    </div>
  );
}
