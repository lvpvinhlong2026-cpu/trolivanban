import React from 'react';
import { X, Sparkles, ArrowRight, Files, Palette, HelpCircle, Layers, CheckCircle } from 'lucide-react';
import { TABS, CATEGORIES, TabId } from '../navigationConfig';

interface SystemHubModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSelectTab: (tabId: TabId) => void;
  activeTab: TabId;
}

export default function SystemHubModal({ isOpen, onClose, onSelectTab, activeTab }: SystemHubModalProps) {
  if (!isOpen) return null;

  const docsTabs = TABS.filter(t => t.category === 'docs');
  const promptTabs = TABS.filter(t => t.category === 'prompt');
  const visualTabs = TABS.filter(t => t.category === 'visual');

  const pillars = [
    {
      id: 'docs',
      title: 'Văn Bản & Số Hóa PDF',
      sub: 'Bóc tách công thức MathType/OMML sang LaTeX chuẩn & Tách ghép trang PDF offline',
      icon: Files,
      tabs: docsTabs,
      badgeColor: 'bg-teal-50 text-teal-700 dark:bg-teal-950 dark:text-teal-300 border-teal-200 dark:border-teal-800',
      activeRing: 'ring-teal-500',
      cardHover: 'hover:border-teal-400 dark:hover:border-teal-600',
      iconBg: 'bg-teal-500 text-white',
    },
    {
      id: 'prompt',
      title: 'Trợ Lý Viết Prompt AI',
      sub: 'Tạo prompt ảnh khái niệm, video NotebookLM, poster sự kiện & minh họa bài toán thực tế',
      icon: Sparkles,
      tabs: promptTabs,
      badgeColor: 'bg-indigo-50 text-indigo-700 dark:bg-indigo-950 dark:text-indigo-300 border-indigo-200 dark:border-indigo-800',
      activeRing: 'ring-indigo-500',
      cardHover: 'hover:border-indigo-400 dark:hover:border-indigo-600',
      iconBg: 'bg-indigo-600 text-white',
    },
    {
      id: 'visual',
      title: 'Đồ Họa & Trực Quan',
      sub: 'Trích xuất Sơ đồ tư duy Markmap phân cấp & Thiết kế Infographic kiến thức trực quan',
      icon: Palette,
      tabs: visualTabs,
      badgeColor: 'bg-amber-50 text-amber-700 dark:bg-amber-950 dark:text-amber-300 border-amber-200 dark:border-amber-800',
      activeRing: 'ring-amber-500',
      cardHover: 'hover:border-amber-400 dark:hover:border-amber-600',
      iconBg: 'bg-amber-500 text-white',
    },
  ];

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/70 backdrop-blur-md animate-fade-in">
      <div 
        className="w-full max-w-5xl bg-white dark:bg-slate-900 rounded-3xl shadow-2xl border border-slate-200 dark:border-slate-800 overflow-hidden flex flex-col max-h-[90vh] transition-all"
        onClick={e => e.stopPropagation()}
      >
        {/* Header Modal */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/40">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-gradient-to-br from-teal-500 to-indigo-600 text-white flex items-center justify-center shadow-md">
              <Layers size={22} />
            </div>
            <div>
              <h2 className="text-base sm:text-lg font-black text-slate-900 dark:text-white flex items-center gap-2">
                Tổng Quan Trợ Lý Văn Bản & Số Hóa Tài Liệu
                <span className="text-[10px] font-extrabold uppercase px-2 py-0.5 rounded-full bg-teal-100 dark:bg-teal-950 text-teal-800 dark:text-teal-300 border border-teal-200 dark:border-teal-800">
                  {TABS.length} Công cụ
                </span>
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Giao diện tinh gọn, tập trung xử lý văn bản, bóc tách LaTeX và hỗ trợ viết Prompt AI chất lượng cao
              </p>
            </div>
          </div>

          <button
            onClick={onClose}
            className="w-8 h-8 rounded-xl flex items-center justify-center text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 hover:bg-slate-200 dark:hover:bg-slate-800 transition cursor-pointer"
          >
            <X size={18} />
          </button>
        </div>

        {/* 3 Pillars Grid */}
        <div className="flex-1 overflow-y-auto p-6 space-y-6 scrollbar-thin">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
            {pillars.map(pillar => {
              const PillarIcon = pillar.icon;

              return (
                <div
                  key={pillar.id}
                  className="flex flex-col bg-slate-50/60 dark:bg-slate-800/40 border border-slate-200/80 dark:border-slate-700/60 rounded-3xl p-4.5 transition-all"
                >
                  {/* Pillar Header */}
                  <div className="flex items-start gap-3 mb-4">
                    <div className={`w-10 h-10 rounded-2xl ${pillar.iconBg} flex items-center justify-center shrink-0 shadow-sm`}>
                      <PillarIcon size={20} />
                    </div>
                    <div>
                      <h3 className="text-sm font-black text-slate-900 dark:text-white">
                        {pillar.title}
                      </h3>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400 line-clamp-2 mt-0.5">
                        {pillar.sub}
                      </p>
                    </div>
                  </div>

                  {/* Pillar Tools */}
                  <div className="space-y-2.5 flex-1">
                    {pillar.tabs.map(tab => {
                      const Icon = tab.icon;
                      const isActive = activeTab === tab.id;

                      return (
                        <div
                          key={tab.id}
                          onClick={() => {
                            onSelectTab(tab.id);
                            onClose();
                          }}
                          className={`group p-3 rounded-2xl cursor-pointer transition-all border ${
                            isActive
                              ? 'bg-white dark:bg-slate-800 border-teal-500 shadow-sm ring-2 ring-teal-500/20'
                              : `bg-white dark:bg-slate-800/90 border-slate-200/80 dark:border-slate-700/70 ${pillar.cardHover} hover:shadow-xs`
                          }`}
                        >
                          <div className="flex items-center justify-between mb-1.5">
                            <div className="flex items-center gap-2">
                              <span
                                className={`w-7 h-7 rounded-lg flex items-center justify-center transition-colors ${
                                  isActive
                                    ? 'bg-teal-600 text-white'
                                    : 'bg-slate-100 dark:bg-slate-700 text-slate-600 dark:text-slate-300 group-hover:bg-teal-500 group-hover:text-white'
                                }`}
                              >
                                <Icon size={15} />
                              </span>
                              <span className="font-bold text-xs text-slate-800 dark:text-slate-100 group-hover:text-teal-600 dark:group-hover:text-teal-400">
                                {tab.label}
                              </span>
                            </div>
                            <span className="text-[9px] font-extrabold px-1.5 py-0.5 rounded-full bg-slate-100 dark:bg-slate-700 text-slate-600 dark:text-slate-300">
                              {tab.badge}
                            </span>
                          </div>

                          <p className="text-[11px] text-slate-500 dark:text-slate-400 pl-9 leading-relaxed">
                            {tab.sub}
                          </p>

                          {isActive && (
                            <div className="mt-2 pl-9 flex items-center gap-1 text-[10px] font-bold text-teal-600 dark:text-teal-400">
                              <CheckCircle size={12} />
                              <span>Đang làm việc tại đây</span>
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </div>

          {/* Help Banner at Bottom */}
          <div className="bg-gradient-to-r from-sky-50 to-indigo-50 dark:from-slate-800 dark:to-slate-800/60 border border-sky-100 dark:border-slate-700 p-4 rounded-3xl flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="w-9 h-9 rounded-xl bg-sky-600 text-white flex items-center justify-center shrink-0">
                <HelpCircle size={20} />
              </div>
              <div>
                <h4 className="text-xs sm:text-sm font-bold text-slate-800 dark:text-slate-100">
                  Cần tài liệu hướng dẫn chi tiết hoặc xem các phím tắt hệ thống?
                </h4>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Xem Hướng dẫn sử dụng để khai thác tối đa sức mạnh của AI trong công tác giảng dạy
                </p>
              </div>
            </div>

            <button
              onClick={() => {
                onSelectTab('guide');
                onClose();
              }}
              className="px-4 py-2 rounded-xl text-xs font-bold bg-sky-600 hover:bg-sky-700 text-white transition flex items-center gap-1.5 shadow-xs cursor-pointer shrink-0 ml-4"
            >
              <span>Xem hướng dẫn</span>
              <ArrowRight size={14} />
            </button>
          </div>
        </div>

        {/* Footer */}
        <div className="px-6 py-3 bg-slate-50 dark:bg-slate-800/50 border-t border-slate-200 dark:border-slate-800 flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
          <span>Tác giả: GV Lê Vĩnh Phúc (0944405124) • Trường THPT Lê Hoàng Chiếu, Vĩnh Long</span>
          <span className="font-semibold text-teal-600 dark:text-teal-400">Nhấn ESC để đóng</span>
        </div>
      </div>
    </div>
  );
}
