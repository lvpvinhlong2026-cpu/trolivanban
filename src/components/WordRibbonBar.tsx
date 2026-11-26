import React from 'react';
import {
  Files,
  Sparkles,
  Palette,
  HelpCircle,
  FileText,
  Scissors,
  Video,
  ImageIcon,
  Megaphone,
  Brain,
  BarChart3,
  ChevronDown,
  ChevronUp,
  Search,
  Settings,
  Sun,
  Moon,
  GraduationCap,
  Download,
  Upload,
  Layers,
  Box,
  Play,
} from 'lucide-react';
import { TabId } from '../navigationConfig';

export type MainRibbonCategory = 'docs' | 'prompt' | 'visual' | 'space_3d' | 'help';

interface WordRibbonBarProps {
  activeTab: TabId;
  onSelectTab: (tab: TabId) => void;
  isRibbonCollapsed: boolean;
  onToggleRibbon: () => void;
  isDark: boolean;
  onToggleTheme: () => void;
  onOpenSettings: () => void;
  onOpenSearch: () => void;
  onOpenHub: () => void;
  onExportBackup: () => void;
  onImportBackup: (e: React.ChangeEvent<HTMLInputElement>) => void;
  apiKey: string;
  preferredModel: string;
}

export const WordRibbonBar: React.FC<WordRibbonBarProps> = ({
  activeTab,
  onSelectTab,
  isRibbonCollapsed,
  onToggleRibbon,
  isDark,
  onToggleTheme,
  onOpenSettings,
  onOpenSearch,
  onOpenHub,
  onExportBackup,
  onImportBackup,
  apiKey,
  preferredModel,
}) => {
  const getCategoryFromTab = (tab: TabId): MainRibbonCategory => {
    switch (tab) {
      case 'pdf':
      case 'pdfsplit':
        return 'docs';
      case 'prompt_concept':
      case 'prompt_notebook':
      case 'prompt_poster':
      case 'prompt_math':
        return 'prompt';
      case 'mindmap':
      case 'infographic':
        return 'visual';
      case 'space_3d':
      case 'simulation':
        return 'space_3d';
      case 'guide':
      default:
        return 'help';
    }
  };

  const [activeCategory, setActiveCategory] = React.useState<MainRibbonCategory>(() =>
    getCategoryFromTab(activeTab)
  );

  React.useEffect(() => {
    setActiveCategory(getCategoryFromTab(activeTab));
  }, [activeTab]);

  const RIBBON_TABS: { id: MainRibbonCategory; label: string; icon: React.ReactNode }[] = [
    { id: 'docs', label: 'Văn Bản & PDF', icon: <Files size={15} /> },
    { id: 'prompt', label: 'Prompt AI', icon: <Sparkles size={15} /> },
    { id: 'visual', label: 'Đồ Họa & Trực Quan', icon: <Palette size={15} /> },
    { id: 'space_3d', label: 'Không gian 3D & Oxyz', icon: <Box size={15} /> },
    { id: 'help', label: 'Trợ Giúp', icon: <HelpCircle size={15} /> },
  ];

  const handleCategoryClick = (cat: MainRibbonCategory) => {
    setActiveCategory(cat);
    if (isRibbonCollapsed) {
      onToggleRibbon();
    }
    // Auto-select first tab of category if current tab not in it
    if (cat === 'docs' && activeTab !== 'pdf' && activeTab !== 'pdfsplit') {
      onSelectTab('pdf');
    } else if (cat === 'prompt' && !['prompt_concept', 'prompt_notebook', 'prompt_poster', 'prompt_math'].includes(activeTab)) {
      onSelectTab('prompt_concept');
    } else if (cat === 'visual' && activeTab !== 'mindmap' && activeTab !== 'infographic') {
      onSelectTab('mindmap');
    } else if (cat === 'space_3d' && activeTab !== 'space_3d' && activeTab !== 'simulation') {
      onSelectTab('space_3d');
    } else if (cat === 'help' && activeTab !== 'guide') {
      onSelectTab('guide');
    }
  };

  return (
    <header className="bg-white dark:bg-slate-900 border-b border-[#E1DFDD] dark:border-slate-800 shrink-0 select-none shadow-xs z-30 transition-all">
      {/* 1. TOP QUICK ACCESS & TITLE BAR (OFFICE 365 FLUENT LIGHT THEME) */}
      <div className="h-10 px-3 sm:px-4 flex items-center justify-between border-b border-[#E1DFDD] dark:border-slate-800 bg-[#F3F2F1] dark:bg-slate-900 text-xs text-[#242424] dark:text-slate-100">
        {/* Logo & Brand */}
        <div className="flex items-center gap-2.5">
          <div className="w-6 h-6 rounded-[4px] bg-[#0F6CBD] text-white flex items-center justify-center shadow-xs">
            <GraduationCap size={15} />
          </div>
          <span className="font-bold tracking-tight text-[#242424] dark:text-slate-100 text-xs uppercase flex items-center gap-2">
            TRỢ LÝ VĂN BẢN & SỐ HÓA
          </span>
        </div>

        {/* Quick Access Tools: Tìm kiếm, Sao lưu, Cấu hình AI, Đổi giao diện, Thu gọn Ribbon */}
        <div className="flex items-center gap-1.5 sm:gap-2">
          {/* Quick Search */}
          <button
            onClick={onOpenSearch}
            className="flex items-center gap-1.5 px-2.5 py-1 rounded-[4px] text-[11px] font-semibold text-[#242424] dark:text-slate-200 bg-white dark:bg-slate-800 border border-[#E1DFDD] dark:border-slate-700 hover:bg-[#EDEBE9] dark:hover:bg-slate-700 transition cursor-pointer"
            title="Tìm kiếm công cụ (Ctrl + K)"
          >
            <Search size={13} className="text-[#0F6CBD]" />
            <span className="hidden sm:inline">Tìm kiếm</span>
            <kbd className="hidden md:inline-block text-[9px] font-mono px-1 rounded bg-[#F3F2F1] dark:bg-slate-900 border border-[#E1DFDD] dark:border-slate-700 text-[#605E5C]">
              Ctrl K
            </kbd>
          </button>

          {/* Ma trận tổng quan */}
          <button
            onClick={onOpenHub}
            className="hidden md:flex items-center gap-1 px-2 py-1 rounded-[4px] text-[11px] font-semibold text-[#242424] dark:text-slate-200 bg-white dark:bg-slate-800 border border-[#E1DFDD] dark:border-slate-700 hover:bg-[#EDEBE9] dark:hover:bg-slate-700 transition cursor-pointer"
            title="Ma trận tổng quan công cụ"
          >
            <Layers size={13} className="text-[#0F6CBD]" />
            <span>Tổng quan</span>
          </button>

          {/* Sao lưu & Phục hồi */}
          <div className="hidden sm:flex items-center gap-0.5 bg-white dark:bg-slate-800 p-0.5 rounded-[4px] border border-[#E1DFDD] dark:border-slate-700">
            <button
              onClick={onExportBackup}
              className="p-1 rounded-[3px] text-[#605E5C] hover:text-[#0F6CBD] hover:bg-[#EDEBE9] dark:hover:bg-slate-700 transition cursor-pointer"
              title="Sao lưu dữ liệu cấu hình"
            >
              <Download size={13} />
            </button>
            <label
              className="p-1 rounded-[3px] text-[#605E5C] hover:text-[#0F6CBD] hover:bg-[#EDEBE9] dark:hover:bg-slate-700 transition cursor-pointer"
              title="Phục hồi dữ liệu cấu hình"
            >
              <Upload size={13} />
              <input type="file" accept=".json" onChange={onImportBackup} className="hidden" />
            </label>
          </div>

          {/* Cấu hình AI Gemini */}
          <button
            onClick={onOpenSettings}
            className={`flex items-center gap-1.5 px-2.5 py-1 rounded-[4px] text-[11px] font-semibold transition border cursor-pointer ${
              !apiKey.trim()
                ? 'bg-rose-50 text-rose-700 border-rose-300 dark:bg-rose-950/70 dark:text-rose-300 animate-pulse'
                : 'text-[#242424] dark:text-slate-200 bg-white dark:bg-slate-800 border-[#E1DFDD] dark:border-slate-700 hover:bg-[#EDEBE9] dark:hover:bg-slate-700'
            }`}
            title="Cấu hình Gemini AI API Key & Model"
          >
            <Sparkles size={13} className="text-amber-500" />
            <span className="hidden sm:inline">AI:</span>
            <span className="font-mono text-[10px] text-[#0F6CBD] dark:text-teal-300">
              {preferredModel.replace('gemini-', '').replace('-preview', '')}
            </span>
          </button>

          {/* Đổi giao diện Sáng / Tối */}
          <button
            onClick={onToggleTheme}
            className="p-1 rounded-[4px] text-[#605E5C] hover:text-[#201F1E] dark:text-slate-400 dark:hover:text-slate-200 bg-white dark:bg-slate-800 border border-[#E1DFDD] dark:border-slate-700 hover:bg-[#EDEBE9] dark:hover:bg-slate-700 transition cursor-pointer"
            title="Chuyển chế độ Sáng / Tối"
          >
            {isDark ? <Sun size={15} className="text-amber-400" /> : <Moon size={15} />}
          </button>

          {/* Thu gọn / Mở rộng thanh Ribbon */}
          <button
            onClick={onToggleRibbon}
            className="w-[28px] h-[28px] flex items-center justify-center rounded-[4px] text-[#605E5C] hover:text-[#201F1E] dark:text-slate-400 dark:hover:text-slate-200 hover:bg-[#EDEBE9] dark:hover:bg-slate-700 transition cursor-pointer"
            title={isRibbonCollapsed ? "Mở rộng thanh Ribbon (Ctrl + F1)" : "Thu gọn thanh Ribbon (Ctrl + F1)"}
          >
            {isRibbonCollapsed ? <ChevronDown size={15} /> : <ChevronUp size={15} />}
          </button>
        </div>
      </div>

      {/* 2. RIBBON TABS (Office 365 Light Theme) */}
      <div
        role="tablist"
        aria-label="Thanh thẻ công cụ Ribbon"
        className="flex items-center px-2 sm:px-4 border-b border-[#E1DFDD] dark:border-slate-800 bg-[#F3F2F1] dark:bg-slate-900 overflow-x-auto scrollbar-none h-[36px]"
      >
        {/* NÚT TỆP BACKSTAGE CHUẨN OFFICE 365 */}
        <button
          role="tab"
          aria-selected={false}
          onClick={() => onSelectTab('guide')}
          className="px-3.5 py-1 my-0.5 mr-1.5 rounded-[4px] text-xs font-bold tracking-wide uppercase transition bg-[#0F6CBD] hover:bg-[#115EA3] text-white shadow-xs cursor-pointer shrink-0"
        >
          Tệp
        </button>

        {RIBBON_TABS.map(tab => {
          const isActive = activeCategory === tab.id;
          return (
            <button
              key={tab.id}
              role="tab"
              aria-selected={isActive}
              onClick={() => handleCategoryClick(tab.id)}
              className={`flex items-center gap-1.5 px-3.5 py-1.5 h-[36px] text-xs transition cursor-pointer whitespace-nowrap ${
                isActive
                  ? 'font-bold text-[#242424] dark:text-white bg-white dark:bg-slate-900 border-b-[3px] border-[#0F6CBD] dark:border-sky-400 -mb-[1px]'
                  : 'font-semibold text-[#424242] dark:text-slate-400 hover:text-[#201F1E] dark:hover:text-slate-200 hover:bg-[#EDEBE9] dark:hover:bg-slate-800/60 border-b-[3px] border-transparent'
              }`}
            >
              <span>{tab.icon}</span>
              <span>{tab.label}</span>
            </button>
          );
        })}
      </div>

      {/* 3. RIBBON COMMAND PANEL (Command Groups & Group Labels) */}
      {!isRibbonCollapsed && (
        <div className="px-2 sm:px-4 py-1.5 bg-white dark:bg-slate-900 border-b border-[#E1DFDD] dark:border-slate-800 overflow-x-auto flex items-stretch gap-2 min-h-[96px] shadow-[0_2px_4px_rgba(0,0,0,0.04)] animate-in fade-in slide-in-from-top-1 duration-150">
          
          {/* TAB 1: VĂN BẢN & PDF */}
          {activeCategory === 'docs' && (
            <>
              {/* Nhóm 1: Bóc tách & OCR */}
              <div className="flex flex-col justify-between px-2 shrink-0 border-r border-[#E1DFDD] dark:border-slate-800">
                <div className="flex items-center gap-1.5 flex-1">
                  <button
                    onClick={() => onSelectTab('pdf')}
                    className={`flex flex-col items-center justify-center p-1.5 rounded-[4px] text-center transition min-w-[80px] h-[64px] cursor-pointer ${
                      activeTab === 'pdf'
                        ? 'bg-[#EFF6FC] dark:bg-slate-800 text-[#0F6CBD] dark:text-sky-300 shadow-2xs border border-[#0F6CBD] dark:border-sky-500 font-bold'
                        : 'text-[#242424] dark:text-slate-300 hover:bg-[#EDEBE9] dark:hover:bg-slate-800/60 font-semibold border border-transparent'
                    }`}
                    title="Bóc tách PDF/Word sang mã nguồn LaTeX & OCR công thức"
                  >
                    <FileText size={22} className={activeTab === 'pdf' ? 'text-[#0F6CBD]' : 'text-teal-600'} />
                    <span className="text-[11px] leading-tight text-center mt-1">OCR PDF/Word</span>
                    <span className="text-[9px] text-[#605E5C] font-normal">Sang LaTeX</span>
                  </button>

                  <button
                    onClick={() => onSelectTab('pdfsplit')}
                    className={`flex flex-col items-center justify-center p-1.5 rounded-[4px] text-center transition min-w-[80px] h-[64px] cursor-pointer ${
                      activeTab === 'pdfsplit'
                        ? 'bg-[#EFF6FC] dark:bg-slate-800 text-[#0F6CBD] dark:text-sky-300 shadow-2xs border border-[#0F6CBD] dark:border-sky-500 font-bold'
                        : 'text-[#242424] dark:text-slate-300 hover:bg-[#EDEBE9] dark:hover:bg-slate-800/60 font-semibold border border-transparent'
                    }`}
                    title="Tách, xóa, ghép và xoay trang PDF hoàn toàn Offline"
                  >
                    <Scissors size={22} className={activeTab === 'pdfsplit' ? 'text-[#0F6CBD]' : 'text-indigo-600'} />
                    <span className="text-[11px] leading-tight text-center mt-1">Tách & Ghép PDF</span>
                    <span className="text-[9px] text-[#605E5C] font-normal">Offline 100%</span>
                  </button>
                </div>
                <div className="text-[11px] font-normal text-[#605E5C] dark:text-slate-400 text-center pb-0.5 mt-auto select-none">
                  Xử Lý Tài Liệu PDF
                </div>
              </div>
            </>
          )}

          {/* TAB 2: PROMPT AI */}
          {activeCategory === 'prompt' && (
            <>
              {/* Nhóm 1: Prompt Ảnh & Video */}
              <div className="flex flex-col justify-between px-2 shrink-0 border-r border-[#E1DFDD] dark:border-slate-800">
                <div className="flex items-center gap-1.5 flex-1">
                  <button
                    onClick={() => onSelectTab('prompt_concept')}
                    className={`flex flex-col items-center justify-center p-1.5 rounded-[4px] text-center transition min-w-[82px] h-[64px] cursor-pointer ${
                      activeTab === 'prompt_concept'
                        ? 'bg-[#EFF6FC] dark:bg-slate-800 text-[#0F6CBD] dark:text-sky-300 shadow-2xs border border-[#0F6CBD] dark:border-sky-500 font-bold'
                        : 'text-[#242424] dark:text-slate-300 hover:bg-[#EDEBE9] dark:hover:bg-slate-800/60 font-semibold border border-transparent'
                    }`}
                    title="Viết prompt tạo ảnh khái niệm sư phạm minh họa bài dạy"
                  >
                    <ImageIcon size={22} className={activeTab === 'prompt_concept' ? 'text-[#0F6CBD]' : 'text-purple-600'} />
                    <span className="text-[11px] leading-tight text-center mt-1">Ảnh Khái Niệm</span>
                    <span className="text-[9px] text-[#605E5C] font-normal">Minh họa SGK</span>
                  </button>

                  <button
                    onClick={() => onSelectTab('prompt_notebook')}
                    className={`flex flex-col items-center justify-center p-1.5 rounded-[4px] text-center transition min-w-[82px] h-[64px] cursor-pointer ${
                      activeTab === 'prompt_notebook'
                        ? 'bg-[#EFF6FC] dark:bg-slate-800 text-[#0F6CBD] dark:text-sky-300 shadow-2xs border border-[#0F6CBD] dark:border-sky-500 font-bold'
                        : 'text-[#242424] dark:text-slate-300 hover:bg-[#EDEBE9] dark:hover:bg-slate-800/60 font-semibold border border-transparent'
                    }`}
                    title="Viết prompt video kịch bản NotebookLM bài giảng"
                  >
                    <Video size={22} className={activeTab === 'prompt_notebook' ? 'text-[#0F6CBD]' : 'text-blue-600'} />
                    <span className="text-[11px] leading-tight text-center mt-1">NotebookLM</span>
                    <span className="text-[9px] text-[#605E5C] font-normal">Video bài giảng</span>
                  </button>
                </div>
                <div className="text-[11px] font-normal text-[#605E5C] dark:text-slate-400 text-center pb-0.5 mt-auto select-none">
                  Prompt Truyền Thông & Video
                </div>
              </div>

              {/* Nhóm 2: Prompt Poster & Toán */}
              <div className="flex flex-col justify-between px-2 shrink-0 border-r border-[#E1DFDD] dark:border-slate-800">
                <div className="flex items-center gap-1.5 flex-1">
                  <button
                    onClick={() => onSelectTab('prompt_poster')}
                    className={`flex flex-col items-center justify-center p-1.5 rounded-[4px] text-center transition min-w-[82px] h-[64px] cursor-pointer ${
                      activeTab === 'prompt_poster'
                        ? 'bg-[#EFF6FC] dark:bg-slate-800 text-[#0F6CBD] dark:text-sky-300 shadow-2xs border border-[#0F6CBD] dark:border-sky-500 font-bold'
                        : 'text-[#242424] dark:text-slate-300 hover:bg-[#EDEBE9] dark:hover:bg-slate-800/60 font-semibold border border-transparent'
                    }`}
                    title="Viết prompt thiết kế poster thông báo hoạt động trường lớp"
                  >
                    <Megaphone size={22} className={activeTab === 'prompt_poster' ? 'text-[#0F6CBD]' : 'text-amber-600'} />
                    <span className="text-[11px] leading-tight text-center mt-1">Poster Thông Báo</span>
                    <span className="text-[9px] text-[#605E5C] font-normal">Sự kiện & Hội thi</span>
                  </button>

                  <button
                    onClick={() => onSelectTab('prompt_math')}
                    className={`flex flex-col items-center justify-center p-1.5 rounded-[4px] text-center transition min-w-[82px] h-[64px] cursor-pointer ${
                      activeTab === 'prompt_math'
                        ? 'bg-[#EFF6FC] dark:bg-slate-800 text-[#0F6CBD] dark:text-sky-300 shadow-2xs border border-[#0F6CBD] dark:border-sky-500 font-bold'
                        : 'text-[#242424] dark:text-slate-300 hover:bg-[#EDEBE9] dark:hover:bg-slate-800/60 font-semibold border border-transparent'
                    }`}
                    title="Viết prompt ảnh thực tế bài toán ứng dụng THPT"
                  >
                    <Brain size={22} className={activeTab === 'prompt_math' ? 'text-[#0F6CBD]' : 'text-emerald-600'} />
                    <span className="text-[11px] leading-tight text-center mt-1">Toán Thực Tế</span>
                    <span className="text-[9px] text-[#605E5C] font-normal">Bài toán ứng dụng</span>
                  </button>
                </div>
                <div className="text-[11px] font-normal text-[#605E5C] dark:text-slate-400 text-center pb-0.5 mt-auto select-none">
                  Prompt Sư Phạm & Toán Học
                </div>
              </div>
            </>
          )}

          {/* TAB 3: ĐỒ HỌA & TRỰC QUAN */}
          {activeCategory === 'visual' && (
            <>
              {/* Nhóm 1: Sơ đồ tư duy & Infographic */}
              <div className="flex flex-col justify-between px-2 shrink-0 border-r border-[#E1DFDD] dark:border-slate-800">
                <div className="flex items-center gap-1.5 flex-1">
                  <button
                    onClick={() => onSelectTab('mindmap')}
                    className={`flex flex-col items-center justify-center p-1.5 rounded-[4px] text-center transition min-w-[84px] h-[64px] cursor-pointer ${
                      activeTab === 'mindmap'
                        ? 'bg-[#EFF6FC] dark:bg-slate-800 text-[#0F6CBD] dark:text-sky-300 shadow-2xs border border-[#0F6CBD] dark:border-sky-500 font-bold'
                        : 'text-[#242424] dark:text-slate-300 hover:bg-[#EDEBE9] dark:hover:bg-slate-800/60 font-semibold border border-transparent'
                    }`}
                    title="Sinh sơ đồ tư duy Markmap tương tác SVG/HTML"
                  >
                    <Palette size={22} className={activeTab === 'mindmap' ? 'text-[#0F6CBD]' : 'text-pink-600'} />
                    <span className="text-[11px] leading-tight text-center mt-1">Sơ Đồ Tư Duy</span>
                    <span className="text-[9px] text-[#605E5C] font-normal">Markmap SVG</span>
                  </button>

                  <button
                    onClick={() => onSelectTab('infographic')}
                    className={`flex flex-col items-center justify-center p-1.5 rounded-[4px] text-center transition min-w-[84px] h-[64px] cursor-pointer ${
                      activeTab === 'infographic'
                        ? 'bg-[#EFF6FC] dark:bg-slate-800 text-[#0F6CBD] dark:text-sky-300 shadow-2xs border border-[#0F6CBD] dark:border-sky-500 font-bold'
                        : 'text-[#242424] dark:text-slate-300 hover:bg-[#EDEBE9] dark:hover:bg-slate-800/60 font-semibold border border-transparent'
                    }`}
                    title="Tạo infographic tóm tắt bài giảng trực quan"
                  >
                    <BarChart3 size={22} className={activeTab === 'infographic' ? 'text-[#0F6CBD]' : 'text-amber-600'} />
                    <span className="text-[11px] leading-tight text-center mt-1">Infographic</span>
                    <span className="text-[9px] text-[#605E5C] font-normal">Tóm tắt bài học</span>
                  </button>
                </div>
                <div className="text-[11px] font-normal text-[#605E5C] dark:text-slate-400 text-center pb-0.5 mt-auto select-none">
                  Trực Quan Hóa Bài Giảng
                </div>
              </div>
            </>
          )}

          {/* TAB 4: KHÔNG GIAN 3D & MÔ PHỎNG AI */}
          {activeCategory === 'space_3d' && (
            <>
              <div className="flex flex-col justify-between px-2 shrink-0 border-r border-[#E1DFDD] dark:border-slate-800">
                <div className="flex items-center gap-1.5 flex-1">
                  <button
                    onClick={() => onSelectTab('space_3d')}
                    className={`flex flex-col items-center justify-center p-1.5 rounded-[4px] text-center transition min-w-[90px] h-[64px] cursor-pointer ${
                      activeTab === 'space_3d'
                        ? 'bg-[#EFF6FC] dark:bg-slate-800 text-[#0F6CBD] dark:text-sky-300 shadow-2xs border border-[#0F6CBD] dark:border-sky-500 font-bold'
                        : 'text-[#242424] dark:text-slate-300 hover:bg-[#EDEBE9] dark:hover:bg-slate-800/60 font-semibold border border-transparent'
                    }`}
                    title="GeoGebra 3D AI & Khối tròn xoay"
                  >
                    <Box size={22} className={activeTab === 'space_3d' ? 'text-[#0F6CBD]' : 'text-teal-600'} />
                    <span className="text-[11px] leading-tight text-center mt-1">GeoGebra 3D AI</span>
                    <span className="text-[9px] text-[#605E5C] font-normal">Dựng hình Oxyz</span>
                  </button>

                  <button
                    onClick={() => onSelectTab('simulation')}
                    className={`flex flex-col items-center justify-center p-1.5 rounded-[4px] text-center transition min-w-[90px] h-[64px] cursor-pointer ${
                      activeTab === 'simulation'
                        ? 'bg-[#EFF6FC] dark:bg-slate-800 text-[#0F6CBD] dark:text-sky-300 shadow-2xs border border-[#0F6CBD] dark:border-sky-500 font-bold'
                        : 'text-[#242424] dark:text-slate-300 hover:bg-[#EDEBE9] dark:hover:bg-slate-800/60 font-semibold border border-transparent'
                    }`}
                    title="Tạo mô phỏng động tương tác HTML5 / p5.js bằng AI"
                  >
                    <Play size={22} className={activeTab === 'simulation' ? 'text-[#0F6CBD]' : 'text-amber-600'} />
                    <span className="text-[11px] leading-tight text-center mt-1">Mô Phỏng Động</span>
                    <span className="text-[9px] text-[#605E5C] font-normal">HTML5 / p5.js AI</span>
                  </button>
                </div>
                <div className="text-[11px] font-normal text-[#605E5C] dark:text-slate-400 text-center pb-0.5 mt-auto select-none">
                  Không Gian 3D & Mô Phỏng AI
                </div>
              </div>
            </>
          )}

          {/* TAB 5: TRỢ GIÚP */}
          {activeCategory === 'help' && (
            <>
              <div className="flex flex-col justify-between px-2 shrink-0 border-r border-[#E1DFDD] dark:border-slate-800">
                <div className="flex items-center gap-1.5 flex-1">
                  <button
                    onClick={() => onSelectTab('guide')}
                    className={`flex flex-col items-center justify-center p-1.5 rounded-[4px] text-center transition min-w-[84px] h-[64px] cursor-pointer ${
                      activeTab === 'guide'
                        ? 'bg-[#EFF6FC] dark:bg-slate-800 text-[#0F6CBD] dark:text-sky-300 shadow-2xs border border-[#0F6CBD] dark:border-sky-500 font-bold'
                        : 'text-[#242424] dark:text-slate-300 hover:bg-[#EDEBE9] dark:hover:bg-slate-800/60 font-semibold border border-transparent'
                    }`}
                    title="Hướng dẫn sử dụng chi tiết & phím tắt"
                  >
                    <HelpCircle size={22} className={activeTab === 'guide' ? 'text-[#0F6CBD]' : 'text-teal-600'} />
                    <span className="text-[11px] leading-tight text-center mt-1">Hướng Dẫn</span>
                    <span className="text-[9px] text-[#605E5C] font-normal">Tài liệu & Phím tắt</span>
                  </button>
                </div>
                <div className="text-[11px] font-normal text-[#605E5C] dark:text-slate-400 text-center pb-0.5 mt-auto select-none">
                  Trợ Giúp & Hướng Dẫn
                </div>
              </div>
            </>
          )}

        </div>
      )}
    </header>
  );
};
