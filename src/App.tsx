/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 * TRỢ LÝ VĂN BẢN & SỐ HÓA - AI
 * Hệ sinh thái Giáo dục Số LVP (LVP EduEcosystem)
 * Đồng bộ giao diện Microsoft Word Ribbon UI 2 tầng chuẩn Office 365 như TRỢ LÍ ĐỒ HỌA
 * Tác giả: GV Lê Vĩnh Phúc (0944405124)
 */

import React, { useState, useEffect, Suspense, lazy } from 'react';
import {
  FileText,
  Search,
  Layers,
  Settings,
  Moon,
  Sun,
  AlertCircle,
  Check,
  Sparkles,
  Maximize2,
  Minimize2,
} from 'lucide-react';

import { AppData } from './types';
import { getStoredData, saveStoredData, exportBackup, importBackup } from './utils/dataStore';
import SettingsForm from './components/SettingsForm';
import TabLoadingSkeleton from './components/TabLoadingSkeleton';
import QuickSearchModal from './components/QuickSearchModal';
import SystemHubModal from './components/SystemHubModal';
import RibbonTabStrip, { RibbonCategoryId } from './components/WordRibbon/RibbonTabStrip';
import RibbonCommandPanel from './components/WordRibbon/RibbonCommandPanel';
import { TABS, TabId } from './navigationConfig';

// Code-splitting lazy modules for instant loading & optimal performance
const WordFormatterTool = lazy(() => import('./components/WordFormatterTool'));
const PdfConverter = lazy(() => import('./components/PdfConverter'));
const PdfSplitter = lazy(() => import('./components/PdfSplitter'));
const ImageScanner = lazy(() => import('./components/ImageScanner'));
const InfographicGenerator = lazy(() => import('./components/InfographicGenerator'));
const MindmapGenerator = lazy(() => import('./components/MindmapGenerator'));
const ProbabilityTreeEditor = lazy(() => import('./components/ProbabilityTreeEditor'));
const AnalysisTreeEditor = lazy(() => import('./components/AnalysisTreeEditor'));
const PromptAssistantView = lazy(() => import('./components/PromptAssistantView'));
const VideoMergerTool = lazy(() => import('./components/VideoMergerTool'));
const TextToSpeechTool = lazy(() => import('./components/TextToSpeechTool'));
const UserGuide = lazy(() => import('./components/UserGuide'));

function getCategoryFromTab(tab: TabId): RibbonCategoryId {
  switch (tab) {
    case 'word_formatter':
    case 'pdf':
    case 'pdfsplit':
    case 'image_scan':
      return 'docs';
    case 'prompt_concept':
    case 'prompt_notebook':
    case 'prompt_poster':
    case 'prompt_math':
    case 'prompt_video':
      return 'prompt';
    case 'mindmap':
    case 'prob_tree':
    case 'analysis_tree':
    case 'infographic':
    case 'video_merge':
    case 'tts':
      return 'visual';
    case 'guide':
    default:
      return 'help';
  }
}

export default function App() {
  const [appData, setAppData] = useState<AppData | null>(null);

  // Active tab state
  const [activeTab, setActiveTab] = useState<TabId>(() => {
    if (typeof window !== 'undefined' && window.location.pathname.includes('word-addin')) {
      return 'word_formatter';
    }
    const saved = localStorage.getItem('lvp_vanban_active_tab') as TabId;
    return saved && TABS.some((t) => t.id === saved) ? saved : 'pdf';
  });

  const [activeCategory, setActiveCategory] = useState<RibbonCategoryId>(() =>
    getCategoryFromTab(activeTab)
  );

  // Ribbon Collapsed state (Ctrl + F1 / Alt + B)
  const [isRibbonCollapsed, setIsRibbonCollapsed] = useState<boolean>(() => {
    return localStorage.getItem('lvp_vanban_ribbon_collapsed') === 'true';
  });

  // Fullscreen state
  const [isFullscreen, setIsFullscreen] = useState<boolean>(false);

  // Synced states from tool views to RibbonCommandPanel
  const [pdfParsingMode, setPdfParsingMode] = useState<string>('normal');
  const [pdfHasResult, setPdfHasResult] = useState<boolean>(false);
  const [pdfSplitMode, setPdfSplitMode] = useState<'range' | 'custom' | 'single'>('range');
  const [mindmapViewMode, setMindmapViewMode] = useState<'preview' | 'code'>('preview');
  const [infographicPalette, setInfographicPalette] = useState<'teal' | 'indigo' | 'amber' | 'purple'>('teal');
  const [space3dSubTab, setSpace3dSubTab] = useState<'ai3d' | 'revolution'>('ai3d');
  const [simulationViewMode, setSimulationViewMode] = useState<'preview' | 'code'>('preview');

  // Modals & toast state
  const [isSearchOpen, setIsSearchOpen] = useState<boolean>(false);
  const [isHubOpen, setIsHubOpen] = useState<boolean>(false);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  // Track visited tabs to preserve mounted component state when switching
  const [visitedTabs, setVisitedTabs] = useState<Set<TabId>>(() => new Set([activeTab]));

  // Backup and Restore states
  const [importError, setImportError] = useState<string>('');
  const [importSuccess, setImportSuccess] = useState<boolean>(false);

  // API Key & Model Settings states
  const [apiKey, setApiKey] = useState<string>(() => localStorage.getItem('gemini_api_key') || '');
  const [preferredModel, setPreferredModel] = useState<string>(() => {
    const saved = localStorage.getItem('gemini_preferred_model');
    const validModels = ['gemini-2.0-flash', 'gemini-1.5-flash', 'gemini-1.5-pro', 'gemini-2.5-flash'];
    if (saved && validModels.includes(saved)) {
      return saved;
    }
    localStorage.setItem('gemini_preferred_model', 'gemini-2.0-flash');
    return 'gemini-2.0-flash';
  });
  const [showSettingsModal, setShowSettingsModal] = useState<boolean>(false);
  const [showKeyRequiredModal, setShowKeyRequiredModal] = useState<boolean>(false);

  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(null), 4000);
  };

  const toggleFullscreen = () => {
    if (!document.fullscreenElement) {
      document.documentElement.requestFullscreen().then(() => setIsFullscreen(true)).catch(() => {});
    } else {
      document.exitFullscreen().then(() => setIsFullscreen(false)).catch(() => {});
    }
  };

  useEffect(() => {
    const handleFsChange = () => setIsFullscreen(!!document.fullscreenElement);
    document.addEventListener('fullscreenchange', handleFsChange);
    return () => document.removeEventListener('fullscreenchange', handleFsChange);
  }, []);

  // Keyboard shortcuts: Ctrl + F1 / Alt + B (Ribbon collapse), Ctrl + K (Quick Search)
  useEffect(() => {
    const handleGlobalKeyDown = (e: KeyboardEvent) => {
      if (((e.ctrlKey || e.metaKey) && e.key === 'F1') || (e.altKey && e.key.toLowerCase() === 'b')) {
        e.preventDefault();
        setIsRibbonCollapsed((prev) => {
          const next = !prev;
          localStorage.setItem('lvp_vanban_ribbon_collapsed', String(next));
          return next;
        });
      } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setIsSearchOpen((prev) => !prev);
      }
    };
    window.addEventListener('keydown', handleGlobalKeyDown);
    return () => window.removeEventListener('keydown', handleGlobalKeyDown);
  }, []);

  // Listen to state changes reported by child tool components
  useEffect(() => {
    const handleToolState = (e: Event) => {
      const detail = (e as CustomEvent).detail;
      if (!detail) return;
      if (detail.pdfParsingMode !== undefined) setPdfParsingMode(detail.pdfParsingMode);
      if (detail.pdfHasResult !== undefined) setPdfHasResult(detail.pdfHasResult);
      if (detail.pdfSplitMode !== undefined) setPdfSplitMode(detail.pdfSplitMode);
      if (detail.mindmapViewMode !== undefined) setMindmapViewMode(detail.mindmapViewMode);
      if (detail.infographicPalette !== undefined) setInfographicPalette(detail.infographicPalette);
      if (detail.space3dSubTab !== undefined) setSpace3dSubTab(detail.space3dSubTab);
      if (detail.simulationViewMode !== undefined) setSimulationViewMode(detail.simulationViewMode);
    };
    window.addEventListener('lvp_vanban_state_change', handleToolState);
    return () => window.removeEventListener('lvp_vanban_state_change', handleToolState);
  }, []);

  // Check key on load
  useEffect(() => {
    const key = localStorage.getItem('gemini_api_key');
    if (!key || !key.trim()) {
      setShowKeyRequiredModal(true);
    }
  }, []);

  // Load state on mount
  useEffect(() => {
    const data = getStoredData();
    setAppData(data);

    if (data.settings.theme === 'dark') {
      document.documentElement.classList.add('dark');
    } else {
      document.documentElement.classList.remove('dark');
    }
  }, []);

  useEffect(() => {
    setActiveCategory(getCategoryFromTab(activeTab));
  }, [activeTab]);

  const handleSelectTab = (tabId: TabId) => {
    setActiveTab(tabId);
    setVisitedTabs((prev) => new Set(prev).add(tabId));
    localStorage.setItem('lvp_vanban_active_tab', tabId);
  };

  const handleSelectCategory = (cat: RibbonCategoryId) => {
    setActiveCategory(cat);
    if (cat === 'docs' && activeTab !== 'word_formatter' && activeTab !== 'pdf' && activeTab !== 'pdfsplit' && activeTab !== 'image_scan') {
      handleSelectTab('pdf');
    } else if (cat === 'prompt' && !['prompt_concept', 'prompt_notebook', 'prompt_poster', 'prompt_math', 'prompt_video'].includes(activeTab)) {
      handleSelectTab('prompt_concept');
    } else if (cat === 'visual' && activeTab !== 'mindmap' && activeTab !== 'infographic' && activeTab !== 'video_merge') {
      handleSelectTab('mindmap');
    } else if (cat === 'help' && activeTab !== 'guide') {
      handleSelectTab('guide');
    }
  };

  const handleRibbonAction = (action: { type: string; [key: string]: any }) => {
    window.dispatchEvent(new CustomEvent('lvp_vanban_ribbon_action', { detail: action }));
    if (action.type === 'pdf_set_mode') setPdfParsingMode(action.mode);
    else if (action.type === 'pdfsplit_set_mode') setPdfSplitMode(action.mode);
    else if (action.type === 'mindmap_view') setMindmapViewMode(action.mode);
    else if (action.type === 'infographic_palette') setInfographicPalette(action.palette);
    else if (action.type === 'space3d_mode') setSpace3dSubTab(action.mode);
    else if (action.type === 'sim_view') setSimulationViewMode(action.mode);
  };

  const updateAppDataState = (updated: AppData) => {
    setAppData(updated);
    saveStoredData(updated);
  };

  // Dark Scheme toggler
  const handleToggleTheme = () => {
    if (!appData) return;
    const isDark = appData.settings.theme === 'dark';
    const nextTheme = isDark ? 'light' : 'dark';

    if (nextTheme === 'dark') {
      document.documentElement.classList.add('dark');
    } else {
      document.documentElement.classList.remove('dark');
    }

    updateAppDataState({
      ...appData,
      settings: {
        ...appData.settings,
        theme: nextTheme,
      },
    });
  };

  // Exports Data backup file
  const triggerExportBackup = () => {
    if (!appData) return;
    const jsonStr = exportBackup(appData);
    const blob = new Blob([jsonStr], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `backup_tro_li_van_ban_${Date.now()}.json`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    showToast('Đã xuất tệp sao lưu cấu hình (.json) thành công.');
  };

  // Imports Data backup file
  const handleImportBackupFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files || !files[0]) return;

    const file = files[0];
    const reader = new FileReader();
    reader.onload = (evt) => {
      try {
        const content = evt.target?.result as string;
        const restored = importBackup(content);
        setAppData(restored);
        setImportSuccess(true);
        setImportError('');
        showToast('Khôi phục dữ liệu hồ sơ thành công!');
        setTimeout(() => setImportSuccess(false), 2500);
      } catch (err: any) {
        setImportError(err.message);
        setImportSuccess(false);
      }
    };
    reader.readAsText(file);
  };

  const handleSaveSettings = (key: string, model: string) => {
    localStorage.setItem('gemini_api_key', key);
    localStorage.setItem('gemini_preferred_model', model);
    setApiKey(key);
    setPreferredModel(model);
    setShowSettingsModal(false);
    setShowKeyRequiredModal(false);
    showToast('Đã lưu cấu hình Gemini AI thành công!');
  };

  if (!appData) {
    return (
      <div className="flex h-screen w-full items-center justify-center bg-[#f8fafc] dark:bg-slate-900">
        <div className="text-center space-y-3">
          <div className="w-10 h-10 border-4 border-[#0F6CBD] border-t-transparent rounded-full animate-spin mx-auto" />
          <p className="text-sm text-slate-500 dark:text-slate-400 font-medium">
            Đang khởi tạo Hệ thống Trợ lý Văn bản &amp; Số hóa Tài liệu...
          </p>
        </div>
      </div>
    );
  }

  const isDark = appData.settings.theme === 'dark';

  return (
    <div
      className={`min-h-screen flex flex-col font-sans transition-colors duration-200 ${
        isDark ? 'dark bg-slate-950 text-slate-100' : 'bg-[#E8E8E8] text-[#242424]'
      }`}
    >
      {/* =====================================================================
          1. THANH HEADER TRÊN CÙNG (38PX - THANH LỊCH & TINH GỌN CHUẨN FLUENT)
          ===================================================================== */}
      <header className="h-[38px] min-h-[38px] px-3 sm:px-4 bg-[#F3F2F1] dark:bg-slate-900 border-b border-[#E1DFDD] dark:border-slate-800 flex items-center justify-between select-none z-30">
        {/* Bên trái: Tên ứng dụng thanh lịch & Thông tin tác giả */}
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="w-5 h-5 rounded-[3px] bg-[#0F6CBD] text-white flex items-center justify-center font-bold text-xs shadow-xs shrink-0">
            <FileText size={13} />
          </div>
          <div className="flex flex-col min-w-0 justify-center">
            <div className="flex items-center gap-1.5">
              <h1 className="text-xs sm:text-sm font-bold tracking-tight text-[#242424] dark:text-white uppercase truncate leading-none">
                TRỢ LÝ VĂN BẢN &amp; SỐ HÓA
              </h1>
            </div>
            <span className="text-[10px] text-[#605E5C] dark:text-slate-400 font-semibold uppercase truncate leading-tight mt-0.5">
              GV: LÊ VĨNH PHÚC
            </span>
          </div>
        </div>

        {/* Bên phải: Các nút dạng Pill bo tròn thanh lịch */}
        <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
          {/* Tìm kiếm nhanh (Ctrl + K) */}
          <button
            type="button"
            onClick={() => setIsSearchOpen(true)}
            className="h-[26px] px-2.5 rounded-full text-xs font-medium bg-white hover:bg-slate-50 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 border border-[#E1DFDD] dark:border-slate-700 shadow-2xs flex items-center gap-1 cursor-pointer"
            title="Tìm kiếm công cụ (Ctrl + K)"
          >
            <Search size={13} className="text-[#0F6CBD]" />
            <span className="hidden md:inline">Tìm kiếm</span>
          </button>

          {/* Tổng quan công cụ */}
          <button
            type="button"
            onClick={() => setIsHubOpen(true)}
            className="hidden sm:flex h-[26px] px-2.5 rounded-full text-xs font-medium bg-white hover:bg-slate-50 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 border border-[#E1DFDD] dark:border-slate-700 shadow-2xs items-center gap-1 cursor-pointer"
            title="Ma trận tổng quan công cụ"
          >
            <Layers size={13} className="text-[#0F6CBD]" />
            <span className="hidden md:inline">Tổng quan</span>
          </button>

          {/* Cài đặt AI */}
          <button
            type="button"
            onClick={() => setShowSettingsModal(true)}
            className={`h-[26px] px-2.5 rounded-full text-xs font-medium border shadow-2xs flex items-center gap-1 cursor-pointer transition ${
              !apiKey.trim()
                ? 'bg-rose-50 text-rose-700 border-rose-300 dark:bg-rose-950/70 dark:text-rose-300 animate-pulse'
                : 'bg-white hover:bg-slate-50 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 border-[#E1DFDD] dark:border-slate-700'
            }`}
            title="Cấu hình Gemini AI API Key & Model"
          >
            <Settings size={13} className={!apiKey.trim() ? 'text-rose-600' : 'text-[#0F6CBD]'} />
            <span className="hidden md:inline">
              Cài đặt AI ({preferredModel.replace('gemini-', '').replace('-preview', '')})
            </span>
          </button>

          {/* Toàn màn hình */}
          <button
            type="button"
            onClick={toggleFullscreen}
            className="h-[26px] w-[26px] rounded-full border border-[#E1DFDD] dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-[#EDEBE9] dark:hover:bg-slate-700 text-[#605E5C] dark:text-slate-300 flex items-center justify-center transition cursor-pointer"
            title={isFullscreen ? 'Thoát toàn màn hình' : 'Toàn màn hình'}
          >
            {isFullscreen ? <Minimize2 size={13} /> : <Maximize2 size={13} />}
          </button>

          {/* Sáng / Tối */}
          <button
            type="button"
            onClick={handleToggleTheme}
            className="h-[26px] w-[26px] rounded-full border border-[#E1DFDD] dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-[#EDEBE9] dark:hover:bg-slate-700 text-[#605E5C] dark:text-slate-300 flex items-center justify-center transition cursor-pointer"
            title="Chuyển chế độ Sáng / Tối"
          >
            {isDark ? <Sun size={13} className="text-amber-400" /> : <Moon size={13} />}
          </button>
        </div>
      </header>

      {/* =====================================================================
          2. THANH RIBBON 2 TẦNG CỐ ĐỊNH Ở TRÊN CÙNG (TOP 2-TIER RIBBON)
          ===================================================================== */}
      <div className="sticky top-0 z-20 shadow-xs">
        {/* TẦNG 1: RIBBON TAB BAR (36PX, NỀN #F3F2F1, GẠCH CHÂN XANH #0F6CBD DÀY 3PX) */}
        <RibbonTabStrip
          activeCategory={activeCategory}
          onSelectCategory={handleSelectCategory}
          isRibbonCollapsed={isRibbonCollapsed}
          onToggleRibbonCollapse={() =>
            setIsRibbonCollapsed((prev) => {
              const next = !prev;
              localStorage.setItem('lvp_vanban_ribbon_collapsed', String(next));
              return next;
            })
          }
        />

        {/* TẦNG 2: RIBBON COMMAND PANEL (96PX, NỀN TRẮNG #FFFFFF, VIỀN #E1DFDD) */}
        {!isRibbonCollapsed && (
          <RibbonCommandPanel
            activeCategory={activeCategory}
            activeTab={activeTab}
            onSelectTab={handleSelectTab}
            onOpenSearch={() => setIsSearchOpen(true)}
            onOpenHub={() => setIsHubOpen(true)}
            onExportBackup={triggerExportBackup}
            onImportBackup={handleImportBackupFile}
            pdfParsingMode={pdfParsingMode}
            pdfHasResult={pdfHasResult}
            pdfSplitMode={pdfSplitMode}
            mindmapViewMode={mindmapViewMode}
            infographicPalette={infographicPalette}
            space3dSubTab={space3dSubTab}
            simulationViewMode={simulationViewMode}
            onRibbonAction={handleRibbonAction}
          />
        )}
      </div>

      {/* =====================================================================
          3. VÙNG LÀM VIỆC CHÍNH (DOCUMENT WORKSPACE)
          Nền xám nhạt #E8E8E8, khung trang giấy trắng A4 ở chính giữa đổ bóng nhẹ
          ===================================================================== */}
      <div className="flex-1 flex overflow-hidden w-full bg-[#E8E8E8] dark:bg-slate-950">
        <main className="flex-1 w-full overflow-y-auto p-3 sm:p-5 custom-scrollbar">
          <div className="max-w-[1550px] mx-auto bg-white dark:bg-slate-900 border border-[#E1DFDD] dark:border-slate-800 rounded-[4px] shadow-[0_4px_24px_rgba(0,0,0,0.10),0_1px_3px_rgba(0,0,0,0.06)] p-3 sm:p-5 min-h-[calc(100vh-175px)]">
            {importError && (
              <div className="flex items-center gap-2 text-xs text-rose-600 dark:text-rose-400 p-3 bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900 rounded-2xl mb-4">
                <AlertCircle size={15} />
                <span>{importError}</span>
              </div>
            )}
            {importSuccess && (
              <div className="flex items-center gap-2 text-xs text-emerald-600 dark:text-emerald-400 p-3 bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-900 rounded-2xl mb-4">
                <Check size={15} />
                <span>Khôi phục dữ liệu hồ sơ thành công!</span>
              </div>
            )}

            <Suspense fallback={<TabLoadingSkeleton />}>
              {/* 0. HỌC MẪU & CÂN CHỈNH WORD AI */}
              {visitedTabs.has('word_formatter') && (
                <div className={activeTab === 'word_formatter' ? 'block animate-fade-in' : 'hidden'}>
                  <WordFormatterTool apiKey={apiKey} model={preferredModel} />
                </div>
              )}

              {/* 1. BÓC TÁCH WORD/PDF SANG LATEX (OCR AI) */}
              {visitedTabs.has('pdf') && (
                <div className={activeTab === 'pdf' ? 'block animate-fade-in' : 'hidden'}>
                  <PdfConverter apiKey={apiKey} model={preferredModel} />
                </div>
              )}

              {/* 2. TÁCH & GHÉP TRANG PDF (OFFLINE) */}
              {visitedTabs.has('pdfsplit') && (
                <div className={activeTab === 'pdfsplit' ? 'block animate-fade-in' : 'hidden'}>
                  <PdfSplitter />
                </div>
              )}

              {/* 2b. BIẾN ẢNH CHỤP THÀNH FILE SCAN (OFFLINE) */}
              {visitedTabs.has('image_scan') && (
                <div className={activeTab === 'image_scan' ? 'block animate-fade-in' : 'hidden'}>
                  <ImageScanner />
                </div>
              )}

              {/* 3. TRỢ LÝ VIẾT PROMPT AI - ẢNH KHÁI NIỆM */}
              {visitedTabs.has('prompt_concept') && (
                <div className={activeTab === 'prompt_concept' ? 'block animate-fade-in' : 'hidden'}>
                  <PromptAssistantView apiKey={apiKey} model={preferredModel} initialMode="concept" />
                </div>
              )}

              {/* 4. TRỢ LÝ VIẾT PROMPT AI - VIDEO NOTEBOOKLM */}
              {visitedTabs.has('prompt_notebook') && (
                <div className={activeTab === 'prompt_notebook' ? 'block animate-fade-in' : 'hidden'}>
                  <PromptAssistantView apiKey={apiKey} model={preferredModel} initialMode="notebook" />
                </div>
              )}

              {/* 5. TRỢ LÝ VIẾT PROMPT AI - POSTER THÔNG BÁO */}
              {visitedTabs.has('prompt_poster') && (
                <div className={activeTab === 'prompt_poster' ? 'block animate-fade-in' : 'hidden'}>
                  <PromptAssistantView apiKey={apiKey} model={preferredModel} initialMode="poster" />
                </div>
              )}

              {/* 5b. TRỢ LÝ VIẾT PROMPT AI - MINH HỌA TOÁN THỰC TẾ */}
              {visitedTabs.has('prompt_math') && (
                <div className={activeTab === 'prompt_math' ? 'block animate-fade-in' : 'hidden'}>
                  <PromptAssistantView apiKey={apiKey} model={preferredModel} initialMode="math_realworld" />
                </div>
              )}

              {/* 5D. PROMPT TẠO VIDEO AI TỪ NỘI DUNG */}
              {visitedTabs.has('prompt_video') && (
                <div className={activeTab === 'prompt_video' ? 'block animate-fade-in' : 'hidden'}>
                  <PromptAssistantView apiKey={apiKey} model={preferredModel} initialMode="video" />
                </div>
              )}

              {/* 6. SƠ ĐỒ TƯ DUY BÀI HỌC (MARKMAP) */}
              {visitedTabs.has('mindmap') && (
                <div className={activeTab === 'mindmap' ? 'block animate-fade-in' : 'hidden'}>
                  <MindmapGenerator apiKey={apiKey} model={preferredModel} />
                </div>
              )}

              {/* 6B. SƠ ĐỒ HÌNH CÂY XÁC SUẤT */}
              {visitedTabs.has('prob_tree') && (
                <div className={activeTab === 'prob_tree' ? 'block animate-fade-in' : 'hidden'}>
                  <ProbabilityTreeEditor />
                </div>
              )}

              {/* 6C. SƠ ĐỒ PHÂN TÍCH ĐI XUỐNG */}
              {visitedTabs.has('analysis_tree') && (
                <div className={activeTab === 'analysis_tree' ? 'block animate-fade-in' : 'hidden'}>
                  <AnalysisTreeEditor />
                </div>
              )}

              {/* 7. TẠO INFOGRAPHIC */}
              {visitedTabs.has('infographic') && (
                <div className={activeTab === 'infographic' ? 'block animate-fade-in' : 'hidden'}>
                  <InfographicGenerator apiKey={apiKey} model={preferredModel} />
                </div>
              )}

              {/* 7B. NỐI VIDEO OFFLINE */}
              {visitedTabs.has('video_merge') && (
                <div className={activeTab === 'video_merge' ? 'block animate-fade-in' : 'hidden'}>
                  <VideoMergerTool />
                </div>
              )}

              {/* 7C. CHUYỂN VĂN BẢN THÀNH GIỌNG NÓI (TTS) */}
              {visitedTabs.has('tts') && (
                <div className={activeTab === 'tts' ? 'block animate-fade-in' : 'hidden'}>
                  <TextToSpeechTool apiKey={apiKey} />
                </div>
              )}

              {/* 10. HƯỚNG DẪN SỬ DỤNG */}
              {visitedTabs.has('guide') && (
                <div className={activeTab === 'guide' ? 'block animate-fade-in h-full' : 'hidden'}>
                  <UserGuide />
                </div>
              )}
            </Suspense>
          </div>
        </main>
      </div>

      {/* =====================================================================
          4. MODALS (SEARCH, SYSTEM HUB, SETTINGS & KEY)
          ===================================================================== */}
      {/* Quick Search Modal (Ctrl + K) */}
      <QuickSearchModal
        isOpen={isSearchOpen}
        onClose={() => setIsSearchOpen(false)}
        onSelectTab={handleSelectTab}
      />

      {/* System Hub Overview Modal */}
      <SystemHubModal
        isOpen={isHubOpen}
        onClose={() => setIsHubOpen(false)}
        onSelectTab={handleSelectTab}
        activeTab={activeTab}
      />

      {/* Settings Modal */}
      {showSettingsModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm animate-fade-in">
          <div className="bg-white dark:bg-slate-800 rounded-3xl shadow-2xl border border-slate-100 dark:border-slate-700 max-w-md w-full p-6 space-y-5">
            <div className="flex items-center justify-between pb-2 border-b border-slate-100 dark:border-slate-700">
              <h3 className="text-base font-bold text-slate-800 dark:text-slate-100 flex items-center gap-2">
                <Settings size={18} className="text-[#0F6CBD] dark:text-sky-400" />
                Cấu hình API Key &amp; Model AI
              </h3>
              <button
                onClick={() => setShowSettingsModal(false)}
                className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-300 text-sm font-semibold cursor-pointer"
              >
                ✕
              </button>
            </div>

            <SettingsForm
              initialKey={apiKey}
              initialModel={preferredModel}
              onSave={handleSaveSettings}
              onClose={() => setShowSettingsModal(false)}
              allowClose={true}
            />
          </div>
        </div>
      )}

      {/* First-time API Key Required Modal */}
      {showKeyRequiredModal && !showSettingsModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-md animate-fade-in">
          <div className="bg-white dark:bg-slate-800 rounded-3xl shadow-2xl border border-slate-100 dark:border-slate-700 max-w-md w-full p-6 space-y-5">
            <div className="text-center space-y-2">
              <div className="w-16 h-16 bg-sky-50 dark:bg-sky-950/50 text-[#0F6CBD] dark:text-sky-400 rounded-2xl flex items-center justify-center mx-auto shadow-inner border border-sky-100 dark:border-sky-900">
                <Sparkles size={32} className="animate-pulse" />
              </div>
              <h3 className="text-lg font-extrabold text-slate-800 dark:text-slate-100">
                Chào mừng đến với Trợ Lý Văn Bản &amp; Số Hóa Tài Liệu!
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 max-w-sm mx-auto leading-relaxed">
                Để sử dụng tính năng bóc tách OCR Word/PDF sang LaTeX, viết Prompt AI và tạo Infographic, vui lòng cấu hình khóa API Gemini của bạn.
              </p>
            </div>

            <SettingsForm
              initialKey={apiKey}
              initialModel={preferredModel}
              onSave={handleSaveSettings}
              onClose={() => {}}
              allowClose={false}
            />
          </div>
        </div>
      )}

      {/* Toast thông báo chuẩn Fluent */}
      {toastMessage && (
        <div
          role="alert"
          aria-live="polite"
          className="fixed bottom-8 right-6 z-50 bg-[#0F6CBD] text-white px-4 py-2.5 rounded-[6px] shadow-2xl flex items-center gap-2.5 text-xs font-semibold animate-in fade-in slide-in-from-bottom-2 duration-150 border border-blue-400"
        >
          <Check size={16} className="text-white shrink-0" />
          <span>{toastMessage}</span>
        </div>
      )}
    </div>
  );
}
