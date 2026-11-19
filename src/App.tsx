/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 * TRỢ LÝ VĂN BẢN & SỐ HÓA - AI
 * Hệ sinh thái Giáo dục Số LVP (LVP EduEcosystem)
 * Tác giả: GV Lê Vĩnh Phúc (0944405124)
 */

import React, { useState, useEffect, useRef, Suspense, lazy } from 'react';
import {
  GraduationCap,
  PanelLeftClose,
  PanelLeftOpen,
  PanelLeft,
  Search,
  Layers,
  Settings,
  Moon,
  Sun,
  Download,
  Upload,
  ChevronDown,
  ChevronRight,
  Menu,
  X,
  Sidebar as SidebarIcon,
  LayoutTemplate,
  AlertCircle,
  Check,
  Sparkles,
  ExternalLink,
} from 'lucide-react';

import { AppData } from './types';
import { getStoredData, saveStoredData, exportBackup, importBackup } from './utils/dataStore';
import SettingsForm from './components/SettingsForm';
import TabLoadingSkeleton from './components/TabLoadingSkeleton';
import QuickSearchModal from './components/QuickSearchModal';
import SystemHubModal from './components/SystemHubModal';
import { TABS, CATEGORIES, TabId, CategoryId, TabConfig } from './navigationConfig';

// Code-splitting lazy modules for instant loading & optimal performance
const PdfConverter = lazy(() => import('./components/PdfConverter'));
const PdfSplitter = lazy(() => import('./components/PdfSplitter'));
const InfographicGenerator = lazy(() => import('./components/InfographicGenerator'));
const MindmapGenerator = lazy(() => import('./components/MindmapGenerator'));
const PromptAssistantView = lazy(() => import('./components/PromptAssistantView'));
const UserGuide = lazy(() => import('./components/UserGuide'));

export default function App() {
  const [appData, setAppData] = useState<AppData | null>(null);

  // Active tab state
  const [activeTab, setActiveTab] = useState<TabId>(() => {
    const saved = localStorage.getItem('lvp_vanban_active_tab') as TabId;
    return saved && TABS.some(t => t.id === saved) ? saved : 'pdf';
  });

  // Layout mode: 'sidebar' (default, clean & spacious) | 'top' (single clean header)
  const [navLayout, setNavLayout] = useState<'sidebar' | 'top'>(() => {
    const saved = localStorage.getItem('lvp_vanban_nav_layout');
    return saved === 'top' ? 'top' : 'sidebar';
  });

  // Sidebar collapsed state (icon-only mode)
  const [isSidebarCollapsed, setIsSidebarCollapsed] = useState<boolean>(() => {
    return localStorage.getItem('lvp_vanban_sidebar_collapsed') === 'true';
  });

  // Mobile sidebar drawer open/close
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState<boolean>(false);

  // Top Nav active dropdown category (for top layout mode)
  const [activeTopDropdown, setActiveTopDropdown] = useState<CategoryId | null>(null);
  const topDropdownRef = useRef<HTMLDivElement>(null);

  // Modals state
  const [isSearchOpen, setIsSearchOpen] = useState<boolean>(false);
  const [isHubOpen, setIsHubOpen] = useState<boolean>(false);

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

  // Keyboard shortcut Ctrl + K for quick search
  useEffect(() => {
    const handleGlobalKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setIsSearchOpen(prev => !prev);
      }
    };
    window.addEventListener('keydown', handleGlobalKeyDown);
    return () => window.removeEventListener('keydown', handleGlobalKeyDown);
  }, []);

  // Click outside to close top nav dropdown
  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (topDropdownRef.current && !topDropdownRef.current.contains(e.target as Node)) {
        setActiveTopDropdown(null);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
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

  const handleSelectTab = (tabId: TabId) => {
    setActiveTab(tabId);
    setVisitedTabs(prev => new Set(prev).add(tabId));
    localStorage.setItem('lvp_vanban_active_tab', tabId);
    setMobileSidebarOpen(false);
    setActiveTopDropdown(null);
  };

  const toggleSidebar = () => {
    setIsSidebarCollapsed(prev => {
      const next = !prev;
      localStorage.setItem('lvp_vanban_sidebar_collapsed', String(next));
      return next;
    });
  };

  const toggleNavLayout = () => {
    setNavLayout(prev => {
      const next = prev === 'sidebar' ? 'top' : 'sidebar';
      localStorage.setItem('lvp_vanban_nav_layout', next);
      return next;
    });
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
  };

  // Imports Data backup file
  const handleImportBackupFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files || !files[0]) return;

    const file = files[0];
    const reader = new FileReader();
    reader.onload = evt => {
      try {
        const content = evt.target?.result as string;
        const restored = importBackup(content);
        setAppData(restored);
        setImportSuccess(true);
        setImportError('');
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
  };

  if (!appData) {
    return (
      <div className="flex h-screen w-full items-center justify-center bg-[#f8fafc] dark:bg-slate-900">
        <div className="text-center space-y-3">
          <div className="w-10 h-10 border-4 border-teal-500 border-t-transparent rounded-full animate-spin mx-auto" />
          <p className="text-sm text-slate-500 dark:text-slate-400 font-medium">Đang khởi tạo Hệ thống Trợ lý Văn bản & Số hóa Tài liệu...</p>
        </div>
      </div>
    );
  }

  const isDark = appData.settings.theme === 'dark';
  const currentTabInfo = TABS.find(t => t.id === activeTab) || TABS[0];
  const CurrentTabIcon = currentTabInfo.icon;
  const currentCategoryInfo = CATEGORIES.find(c => c.id === currentTabInfo.category);

  // Nhóm các tab theo category (chỉ lấy các nhóm chức năng, bỏ 'all')
  const navCategories = CATEGORIES.filter(c => c.id !== 'all');

  return (
    <div
      className={`min-h-screen flex transition-colors duration-200 ${
        isDark ? 'dark bg-slate-950 text-slate-100' : 'bg-[#f8fafc] text-slate-800'
      }`}
    >
      {/* =====================================================================
          1. SLEEK COLLAPSIBLE SIDEBAR (When in Sidebar Mode)
          ===================================================================== */}
      {navLayout === 'sidebar' && (
        <>
          {/* Mobile Overlay Backdrop */}
          {mobileSidebarOpen && (
            <div
              onClick={() => setMobileSidebarOpen(false)}
              className="fixed inset-0 z-40 bg-slate-950/50 backdrop-blur-xs lg:hidden animate-fade-in"
            />
          )}

          <aside
            className={`fixed inset-y-0 left-0 z-40 lg:static flex flex-col bg-white dark:bg-slate-900 border-r border-slate-200 dark:border-slate-800 transition-all duration-300 ease-in-out shrink-0 select-none ${
              mobileSidebarOpen
                ? 'translate-x-0 w-64 shadow-2xl'
                : '-translate-x-full lg:translate-x-0 ' + (isSidebarCollapsed ? 'w-[68px]' : 'w-64')
            }`}
          >
            {/* Sidebar Top: Brand & Collapse Toggle */}
            <div className="h-14 flex items-center justify-between px-3.5 border-b border-slate-100 dark:border-slate-800/80 shrink-0">
              <div className="flex items-center gap-2.5 overflow-hidden">
                <div className="w-8 h-8 rounded-xl bg-gradient-to-br from-teal-500 to-emerald-600 text-white flex items-center justify-center shadow-xs shrink-0">
                  <GraduationCap size={18} />
                </div>
                {!isSidebarCollapsed && (
                  <div className="leading-tight overflow-hidden">
                    <h2 className="text-xs font-black tracking-tight text-slate-900 dark:text-white truncate" title="TRỢ LÝ VĂN BẢN & SỐ HÓA TÀI LIỆU">
                      TRỢ LÝ VĂN BẢN & SỐ HÓA TÀI LIỆU
                    </h2>
                    <span className="text-[10px] text-teal-600 dark:text-teal-400 font-bold uppercase tracking-wider block">
                      LVP Edu AI
                    </span>
                  </div>
                )}
              </div>

              {/* Desktop Collapse Button */}
              <button
                onClick={toggleSidebar}
                className="hidden lg:flex p-1.5 rounded-lg text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition cursor-pointer"
                title={isSidebarCollapsed ? 'Mở rộng thanh điều hướng' : 'Thu gọn thanh điều hướng'}
              >
                {isSidebarCollapsed ? <PanelLeftOpen size={16} /> : <PanelLeftClose size={16} />}
              </button>

              {/* Mobile Close Button */}
              <button
                onClick={() => setMobileSidebarOpen(false)}
                className="lg:hidden p-1.5 rounded-lg text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
              >
                <X size={18} />
              </button>
            </div>

            {/* Quick Search Button in Sidebar */}
            <div className="p-2.5 border-b border-slate-100 dark:border-slate-800/60">
              <button
                onClick={() => setIsSearchOpen(true)}
                className={`w-full flex items-center rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/80 dark:border-slate-700/60 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 hover:border-teal-300 dark:hover:border-teal-700 transition cursor-pointer ${
                  isSidebarCollapsed ? 'justify-center p-2' : 'justify-between px-3 py-1.5 text-xs'
                }`}
                title="Tìm kiếm nhanh công cụ (Ctrl + K)"
              >
                <div className="flex items-center gap-2">
                  <Search size={14} className="text-teal-600 dark:text-teal-400 shrink-0" />
                  {!isSidebarCollapsed && <span className="font-medium text-slate-500 dark:text-slate-400">Tìm công cụ...</span>}
                </div>
                {!isSidebarCollapsed && (
                  <kbd className="px-1.5 py-0.2 rounded bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 font-mono text-[9px] text-slate-400">
                    ⌘K
                  </kbd>
                )}
              </button>
            </div>

            {/* Sidebar Navigation Items Grouped by Pillars */}
            <div className="flex-1 overflow-y-auto px-2 py-3 space-y-4 scrollbar-thin">
              {navCategories.map(cat => {
                const tabsInCat = TABS.filter(t => t.category === cat.id);

                return (
                  <div key={cat.id} className="space-y-1">
                    {/* Category Header Label */}
                    {!isSidebarCollapsed ? (
                      <div className="px-2.5 py-1 text-[10px] font-extrabold uppercase tracking-wider text-slate-400 dark:text-slate-500 flex items-center justify-between">
                        <span>{cat.label}</span>
                        <span className="text-[9px] px-1.5 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-400">
                          {tabsInCat.length}
                        </span>
                      </div>
                    ) : (
                      <div className="w-full h-px bg-slate-200 dark:bg-slate-800 my-2" />
                    )}

                    {/* Tool Items */}
                    <div className="space-y-0.5">
                      {tabsInCat.map(tab => {
                        const Icon = tab.icon;
                        const isActive = activeTab === tab.id;

                        return (
                          <button
                            key={tab.id}
                            onClick={() => handleSelectTab(tab.id)}
                            className={`w-full group flex items-center rounded-xl font-medium transition-all cursor-pointer ${
                              isSidebarCollapsed
                                ? 'justify-center p-2'
                                : 'justify-between px-2.5 py-2 text-xs'
                            } ${
                              isActive
                                ? 'bg-teal-50 dark:bg-teal-950/60 text-teal-800 dark:text-teal-200 font-bold border border-teal-200/90 dark:border-teal-800/80 shadow-2xs'
                                : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100/80 dark:hover:bg-slate-800/70 border border-transparent'
                            }`}
                            title={isSidebarCollapsed ? `${tab.label} (${tab.badge})` : tab.sub}
                          >
                            <div className="flex items-center gap-2.5 min-w-0">
                              <span
                                className={`w-7 h-7 rounded-lg flex items-center justify-center shrink-0 transition-colors ${
                                  isActive
                                    ? 'bg-teal-600 text-white shadow-xs'
                                    : 'bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400 group-hover:text-teal-600 group-hover:bg-teal-50 dark:group-hover:bg-slate-700'
                                }`}
                              >
                                <Icon size={14} />
                              </span>

                              {!isSidebarCollapsed && (
                                <span className="truncate text-left font-semibold">
                                  {tab.shortLabel}
                                </span>
                              )}
                            </div>

                            {!isSidebarCollapsed && (
                              <span
                                className={`text-[9px] font-bold px-1.5 py-0.2 rounded shrink-0 ${
                                  isActive
                                    ? 'bg-teal-100 dark:bg-teal-900 text-teal-800 dark:text-teal-200'
                                    : 'bg-slate-100 dark:bg-slate-800 text-slate-400'
                                }`}
                              >
                                {tab.badge}
                              </span>
                            )}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Sidebar Footer: System info & shortcuts */}
            <div className="p-2 border-t border-slate-100 dark:border-slate-800/80 space-y-1 shrink-0">
              {/* Hub Modal Trigger */}
              <button
                onClick={() => setIsHubOpen(true)}
                className={`w-full flex items-center rounded-xl p-2 text-xs font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition cursor-pointer ${
                  isSidebarCollapsed ? 'justify-center' : 'gap-2 px-2.5'
                }`}
                title="Xem ma trận tổng quan 9 công cụ"
              >
                <Layers size={15} className="text-teal-600 dark:text-teal-400 shrink-0" />
                {!isSidebarCollapsed && <span>Ma trận tổng quan</span>}
              </button>

              {/* Author short signature */}
              {!isSidebarCollapsed && (
                <div className="px-2.5 pt-1 text-[10px] text-slate-400 dark:text-slate-500 truncate">
                  GV Lê Vĩnh Phúc • 0944405124
                </div>
              )}
            </div>
          </aside>
        </>
      )}

      {/* =====================================================================
          2. MAIN CONTENT AREA (Clean, Spacious & Clutter-Free)
          ===================================================================== */}
      <div className="flex-1 flex flex-col min-w-0 min-h-screen">
        {/* =====================================================================
            TOP BAR: Single, Clean, Elegant Line (Height: 52px)
            ===================================================================== */}
        <header className="h-13 bg-white dark:bg-slate-900 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between px-3 sm:px-5 shrink-0 z-20 shadow-2xs">
          {/* Left section: Drawer toggle + Active tool name */}
          <div className="flex items-center gap-2.5">
            {navLayout === 'sidebar' ? (
              <button
                onClick={() => setMobileSidebarOpen(true)}
                className="lg:hidden p-1.5 rounded-lg text-slate-600 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 transition"
                title="Mở menu công cụ"
              >
                <Menu size={18} />
              </button>
            ) : (
              /* Logo for Top Nav Mode */
              <div className="flex items-center gap-2 mr-2">
                <div className="w-8 h-8 rounded-xl bg-gradient-to-br from-teal-500 to-emerald-600 text-white flex items-center justify-center shadow-xs shrink-0">
                  <GraduationCap size={18} />
                </div>
                <span className="font-black text-xs sm:text-sm text-slate-900 dark:text-white hidden sm:inline">
                  TRỢ LÝ VĂN BẢN & SỐ HÓA TÀI LIỆU
                </span>
              </div>
            )}

            {/* Active Tab Badge Indicator */}
            <div className="flex items-center gap-2">
              <span className="w-6 h-6 rounded-lg bg-teal-50 dark:bg-teal-950/60 text-teal-600 dark:text-teal-400 flex items-center justify-center shrink-0">
                <CurrentTabIcon size={14} />
              </span>
              <h1 className="text-xs sm:text-sm font-bold text-slate-800 dark:text-slate-100 truncate">
                {currentTabInfo.label}
              </h1>
              <span className="hidden sm:inline-block text-[10px] font-extrabold uppercase px-1.5 py-0.2 rounded-md bg-teal-50 dark:bg-teal-950 text-teal-700 dark:text-teal-300 border border-teal-200 dark:border-teal-800">
                {currentTabInfo.badge}
              </span>
            </div>
          </div>

          {/* Center Section: ONLY for Top Nav Mode (Single clean dropdown row) */}
          {navLayout === 'top' && (
            <div ref={topDropdownRef} className="hidden md:flex items-center gap-1 relative">
              {navCategories.map(cat => {
                const tabsInCat = TABS.filter(t => t.category === cat.id);
                const isCatActive = cat.id === currentTabInfo.category;
                const isDropdownOpen = activeTopDropdown === cat.id;

                return (
                  <div key={cat.id} className="relative">
                    <button
                      onClick={() => setActiveTopDropdown(prev => (prev === cat.id ? null : cat.id))}
                      className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold transition cursor-pointer ${
                        isCatActive
                          ? 'bg-teal-50 dark:bg-teal-950/60 text-teal-700 dark:text-teal-300 font-bold border border-teal-200 dark:border-teal-800'
                          : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                      }`}
                    >
                      <span>{cat.shortLabel}</span>
                      <ChevronDown size={12} className={`transition-transform ${isDropdownOpen ? 'rotate-180' : ''}`} />
                    </button>

                    {/* Popover Dropdown */}
                    {isDropdownOpen && (
                      <div className="absolute top-full left-0 mt-1.5 w-60 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-xl p-1.5 z-50 animate-fade-in space-y-0.5">
                        <div className="px-2.5 py-1 text-[10px] font-bold text-slate-400 uppercase tracking-wider">
                          {cat.label}
                        </div>
                        {tabsInCat.map(t => {
                          const SubIcon = t.icon;
                          const isSubActive = activeTab === t.id;

                          return (
                            <button
                              key={t.id}
                              onClick={() => handleSelectTab(t.id)}
                              className={`w-full flex items-center justify-between px-2.5 py-2 rounded-xl text-xs font-semibold transition cursor-pointer ${
                                isSubActive
                                  ? 'bg-teal-600 text-white font-bold'
                                  : 'text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800'
                              }`}
                            >
                              <div className="flex items-center gap-2">
                                <SubIcon size={14} />
                                <span>{t.label}</span>
                              </div>
                              <span className={`text-[9px] font-bold px-1 rounded ${isSubActive ? 'bg-white/20 text-white' : 'text-slate-400'}`}>
                                {t.badge}
                              </span>
                            </button>
                          );
                        })}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}

          {/* Right Action Tools: Minimalist & Clean */}
          <div className="flex items-center gap-1.5 sm:gap-2">
            {/* Quick Search Button */}
            <button
              onClick={() => setIsSearchOpen(true)}
              className="p-1.5 sm:px-2.5 sm:py-1.5 rounded-xl text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition text-xs flex items-center gap-1.5"
              title="Tìm kiếm công cụ (Ctrl + K)"
            >
              <Search size={15} className="text-teal-600 dark:text-teal-400" />
              <span className="hidden xl:inline text-xs font-medium">Tìm kiếm</span>
            </button>

            {/* AI Model Indicator Pill */}
            <button
              onClick={() => setShowSettingsModal(true)}
              className={`flex items-center gap-1.5 px-2.5 py-1 rounded-xl text-[11px] font-bold border transition cursor-pointer ${
                apiKey.trim()
                  ? 'bg-slate-50 hover:bg-slate-100 dark:bg-slate-800 dark:hover:bg-slate-700 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200'
                  : 'bg-rose-50 text-rose-600 border-rose-200 dark:bg-rose-950/40 dark:text-rose-400 dark:border-rose-800 animate-pulse'
              }`}
              title="Cấu hình Gemini API"
            >
              <span className={`w-1.5 h-1.5 rounded-full ${apiKey.trim() ? 'bg-emerald-500' : 'bg-rose-500'}`} />
              <span className="font-mono">{preferredModel.replace('gemini-', '').replace('-preview', '')}</span>
            </button>

            {/* Backup / Export */}
            <div className="hidden sm:flex items-center gap-0.5 bg-slate-100/70 dark:bg-slate-800/70 p-0.5 rounded-xl border border-slate-200/60 dark:border-slate-700/60">
              <button
                onClick={triggerExportBackup}
                className="p-1 rounded-lg text-slate-600 hover:text-teal-600 dark:text-slate-300 dark:hover:text-teal-400 hover:bg-white dark:hover:bg-slate-700 transition"
                title="Sao lưu dữ liệu cấu hình"
              >
                <Download size={13} />
              </button>
              <label
                className="p-1 rounded-lg text-slate-600 hover:text-teal-600 dark:text-slate-300 dark:hover:text-teal-400 hover:bg-white dark:hover:bg-slate-700 transition cursor-pointer"
                title="Phục hồi dữ liệu"
              >
                <Upload size={13} />
                <input type="file" accept=".json" onChange={handleImportBackupFile} className="hidden" />
              </label>
            </div>

            {/* Layout Switcher (Sidebar ⇄ Top Nav) */}
            <button
              onClick={toggleNavLayout}
              className="p-1.5 rounded-xl text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition cursor-pointer hidden md:flex"
              title={navLayout === 'sidebar' ? 'Chuyển sang thanh điều hướng phía trên' : 'Chuyển sang thanh điều hướng bên trái'}
            >
              {navLayout === 'sidebar' ? <LayoutTemplate size={16} /> : <SidebarIcon size={16} />}
            </button>

            {/* Settings Modal Button */}
            <button
              onClick={() => setShowSettingsModal(true)}
              className="p-1.5 rounded-xl text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition cursor-pointer"
              title="Cài đặt hệ thống"
            >
              <Settings size={16} />
            </button>

            {/* Dark/Light Scheme Toggler */}
            <button
              onClick={handleToggleTheme}
              className="p-1.5 rounded-xl text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition cursor-pointer"
              title="Chuyển chế độ sáng/tối"
            >
              {isDark ? <Sun size={16} className="text-amber-400" /> : <Moon size={16} />}
            </button>
          </div>
        </header>

        {/* =====================================================================
            3. MAIN WORKSPACE: 100% UNCLUTTERED, MAXIMUM VIEWPORT SPACE
            ===================================================================== */}
        <main className="flex-1 overflow-y-auto px-3 sm:px-6 py-4">
          <div className="w-full max-w-[1700px] mx-auto">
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

              {/* 6. SƠ ĐỒ TƯ DUY BÀI HỌC (MARKMAP) */}
              {visitedTabs.has('mindmap') && (
                <div className={activeTab === 'mindmap' ? 'block animate-fade-in' : 'hidden'}>
                  <MindmapGenerator apiKey={apiKey} model={preferredModel} />
                </div>
              )}

              {/* 7. TẠO INFOGRAPHIC */}
              {visitedTabs.has('infographic') && (
                <div className={activeTab === 'infographic' ? 'block animate-fade-in' : 'hidden'}>
                  <InfographicGenerator apiKey={apiKey} model={preferredModel} />
                </div>
              )}

              {/* 6. HƯỚNG DẪN SỬ DỤNG */}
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

      {/* System Hub Overview Modal (Ma trận 9 công cụ) */}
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
                <Settings size={18} className="text-teal-600 dark:text-teal-400" />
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
              <div className="w-16 h-16 bg-teal-50 dark:bg-teal-950/50 text-teal-600 dark:text-teal-400 rounded-2xl flex items-center justify-center mx-auto shadow-inner border border-teal-100 dark:border-teal-900">
                <Sparkles size={32} className="animate-pulse" />
              </div>
              <h3 className="text-lg font-extrabold text-slate-800 dark:text-slate-100">
                Chào mừng bạn đến với Trợ Lý Văn Bản & Số Hóa Tài Liệu!
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 max-w-sm mx-auto leading-relaxed">
                Để sử dụng tính năng bóc tách OCR Word/PDF sang LaTeX, viết Prompt AI (Ảnh khái niệm & Video NotebookLM) và tạo Infographic, vui lòng cấu hình khóa API Gemini của bạn.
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
    </div>
  );
}
