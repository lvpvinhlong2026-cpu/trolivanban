/**
 * @license
 * RibbonCommandPanel.tsx
 * Tầng 2: Thanh công cụ Ribbon Command Panel (96px, nền #FFFFFF, viền #E1DFDD)
 * Đồng bộ kiến trúc Command Groups chuẩn Office 365 như TRỢ LÍ ĐỒ HỌA
 */

import React from 'react';
import {
  FileText,
  Scissors,
  ImageIcon,
  Video,
  Megaphone,
  Compass,
  Brain,
  BarChart3,
  Film,
  Box,
  Play,
  HelpCircle,
  Search,
  Layers,
  Download,
  Upload,
  Crop,
  Settings,
  RotateCcw,
  Eye,
  Code,
  Copy,
  Maximize2,
  ExternalLink,
  Sparkles,
  Tag,
  FileCheck,
  Palette,
  BookOpen,
  Volume2,
} from 'lucide-react';
import { TabId } from '../../navigationConfig';
import { RibbonCategoryId } from './RibbonTabStrip';

export interface RibbonCommandPanelProps {
  activeCategory: RibbonCategoryId;
  activeTab: TabId;
  onSelectTab: (tab: TabId) => void;
  onOpenSearch: () => void;
  onOpenHub: () => void;
  onExportBackup: () => void;
  onImportBackup: (e: React.ChangeEvent<HTMLInputElement>) => void;
  // Synced states from active tool components
  pdfParsingMode: string;
  pdfHasResult: boolean;
  pdfSplitMode: 'range' | 'custom' | 'single';
  mindmapViewMode: 'preview' | 'code';
  infographicPalette: 'teal' | 'indigo' | 'amber' | 'purple';
  space3dSubTab: 'ai3d' | 'revolution';
  simulationViewMode: 'preview' | 'code';
  onRibbonAction: (action: { type: string; [key: string]: any }) => void;
}

function SystemActionsGroup({
  onOpenSearch,
  onOpenHub,
  onExportBackup,
  onImportBackup,
  primaryExportLabel,
  onPrimaryExport,
}: {
  onOpenSearch: () => void;
  onOpenHub: () => void;
  onExportBackup: () => void;
  onImportBackup: (e: React.ChangeEvent<HTMLInputElement>) => void;
  primaryExportLabel?: string;
  onPrimaryExport?: () => void;
}) {
  return (
    <div className="flex flex-col justify-between px-2 min-w-[180px] ml-auto shrink-0 select-none">
      <div className="flex items-center gap-1.5 flex-1">
        {primaryExportLabel && onPrimaryExport ? (
          <button
            type="button"
            onClick={onPrimaryExport}
            className="h-[64px] px-3.5 flex flex-col items-center justify-center rounded-[4px] bg-[#0F6CBD] hover:bg-[#115EA3] active:bg-[#0C5494] text-white font-semibold transition cursor-pointer shadow-xs"
            title={primaryExportLabel}
          >
            <Download size={18} className="mb-1" />
            <span className="text-[11px] font-bold leading-tight">{primaryExportLabel}</span>
            <span className="text-[9px] opacity-90 font-normal">Chuẩn .docx</span>
          </button>
        ) : (
          <button
            type="button"
            onClick={onOpenHub}
            className="h-[64px] px-3.5 flex flex-col items-center justify-center rounded-[4px] bg-[#0F6CBD] hover:bg-[#115EA3] active:bg-[#0C5494] text-white font-semibold transition cursor-pointer shadow-xs"
            title="Mở ma trận tổng quan toàn bộ công cụ"
          >
            <Layers size={18} className="mb-1" />
            <span className="text-[11px] font-bold leading-tight">Tổng quan</span>
            <span className="text-[9px] opacity-90 font-normal">Ma trận công cụ</span>
          </button>
        )}

        <div className="flex flex-col gap-1 justify-center">
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={onOpenSearch}
              className="h-[26px] px-2 flex items-center gap-1 rounded-[3px] border border-[#E1DFDD] dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-[#EDEBE9] dark:hover:bg-slate-700 text-[#242424] dark:text-slate-200 text-xs transition cursor-pointer"
              title="Tìm nhanh công cụ (Ctrl + K)"
            >
              <Search size={12} className="text-[#0F6CBD]" />
              <span>Tìm nhanh</span>
            </button>
            {primaryExportLabel && (
              <button
                type="button"
                onClick={onOpenHub}
                className="h-[26px] px-2 flex items-center gap-1 rounded-[3px] border border-[#E1DFDD] dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-[#EDEBE9] dark:hover:bg-slate-700 text-[#242424] dark:text-slate-200 text-xs transition cursor-pointer"
                title="Ma trận tổng quan công cụ"
              >
                <Layers size={12} className="text-[#0F6CBD]" />
                <span>Tổng quan</span>
              </button>
            )}
          </div>
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={onExportBackup}
              className="h-[26px] px-2 flex items-center gap-1 rounded-[3px] border border-[#E1DFDD] dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-[#EDEBE9] dark:hover:bg-slate-700 text-[#242424] dark:text-slate-200 text-xs transition cursor-pointer"
              title="Sao lưu cấu hình (.json)"
            >
              <Download size={12} className="text-teal-600" />
              <span>Sao lưu</span>
            </button>
            <label
              className="h-[26px] px-2 flex items-center gap-1 rounded-[3px] border border-[#E1DFDD] dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-[#EDEBE9] dark:hover:bg-slate-700 text-[#242424] dark:text-slate-200 text-xs transition cursor-pointer"
              title="Phục hồi cấu hình (.json)"
            >
              <Upload size={12} className="text-indigo-600" />
              <span>Phục hồi</span>
              <input type="file" accept=".json" onChange={onImportBackup} className="hidden" />
            </label>
          </div>
        </div>
      </div>
      <div className="text-[11px] font-normal text-[#605E5C] dark:text-slate-400 text-center pb-0.5 mt-auto">
        Hệ thống & Dữ liệu
      </div>
    </div>
  );
}

export default function RibbonCommandPanel({
  activeCategory,
  activeTab,
  onSelectTab,
  onOpenSearch,
  onOpenHub,
  onExportBackup,
  onImportBackup,
  pdfParsingMode,
  pdfHasResult,
  pdfSplitMode,
  mindmapViewMode,
  infographicPalette,
  space3dSubTab,
  simulationViewMode,
  onRibbonAction,
}: RibbonCommandPanelProps) {
  const largeBtnClass = (isActive: boolean) =>
    `h-[64px] px-2.5 flex flex-col items-center justify-center rounded-[4px] border transition cursor-pointer text-center shrink-0 ${
      isActive
        ? 'bg-[#EFF6FC] dark:bg-slate-800 text-[#0F6CBD] dark:text-sky-300 border-[#0F6CBD] dark:border-sky-500 font-bold'
        : 'border-transparent hover:bg-[#EDEBE9] dark:hover:bg-slate-800/60 text-[#242424] dark:text-slate-200'
    }`;

  const smallBtnClass = (isActive = false) =>
    `h-[26px] px-2 flex items-center gap-1 rounded-[3px] border text-xs transition cursor-pointer whitespace-nowrap ${
      isActive
        ? 'bg-[#EFF6FC] dark:bg-slate-800 text-[#0F6CBD] dark:text-sky-300 border-[#0F6CBD] dark:border-sky-500 font-bold'
        : 'border-[#E1DFDD] dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-[#EDEBE9] dark:hover:bg-slate-700 text-[#242424] dark:text-slate-200 font-medium'
    }`;

  return (
    <div
      id={`ribbon-panel-${activeCategory}`}
      role="tabpanel"
      aria-labelledby={`ribbon-tab-${activeCategory}`}
      className="h-[96px] bg-white dark:bg-slate-900 border-b border-[#E1DFDD] dark:border-slate-800 shadow-[0_2px_4px_rgba(0,0,0,0.04)] px-3 flex items-center overflow-x-auto scrollbar-thin select-none"
    >
      {/* =========================================================================
          TAB 1: VĂN BẢN & PDF
          ========================================================================= */}
      {activeCategory === 'docs' && (
        <div className="flex items-stretch gap-2 shrink-0 h-[84px] w-full">
          {/* Nhóm 1 – Công cụ chính */}
          <div className="flex flex-col justify-between px-2 border-r border-[#E1DFDD] dark:border-slate-800">
            <div className="flex items-center gap-1.5 flex-1">
              <button
                type="button"
                onClick={() => onSelectTab('pdf')}
                className={largeBtnClass(activeTab === 'pdf')}
                title="Bóc tách PDF/Word/Ảnh sang mã nguồn LaTeX & xuất Word"
              >
                <FileText size={20} className={`mb-1 ${activeTab === 'pdf' ? 'text-[#0F6CBD]' : 'text-teal-600'}`} />
                <span className="text-[11px] leading-tight">OCR PDF/Word</span>
                <span className="text-[9px] text-[#605E5C] dark:text-slate-400 font-normal">Sang LaTeX</span>
              </button>

              <button
                type="button"
                onClick={() => onSelectTab('pdfsplit')}
                className={largeBtnClass(activeTab === 'pdfsplit')}
                title="Tách, cắt và trích xuất trang PDF hoàn toàn Offline"
              >
                <Scissors size={20} className={`mb-1 ${activeTab === 'pdfsplit' ? 'text-[#0F6CBD]' : 'text-indigo-600'}`} />
                <span className="text-[11px] leading-tight">Tách & Ghép PDF</span>
                <span className="text-[9px] text-[#605E5C] dark:text-slate-400 font-normal">Offline 100%</span>
              </button>
            </div>
            <div className="text-[11px] font-normal text-[#605E5C] dark:text-slate-400 text-center pb-0.5 mt-auto">
              Công cụ tài liệu
            </div>
          </div>

          {/* Nhóm 2 – Ngữ cảnh OCR PDF/Word */}
          {activeTab === 'pdf' && (
            <>
              <div className="flex flex-col justify-between px-2 border-r border-[#E1DFDD] dark:border-slate-800">
                <div className="flex items-center gap-1.5 flex-1">
                  <button
                    type="button"
                    onClick={() => onRibbonAction({ type: 'pdf_set_mode', mode: 'normal' })}
                    className={largeBtnClass(pdfParsingMode === 'normal')}
                    title="Bóc tách đầy đủ văn bản, công thức LaTeX và lời giải"
                  >
                    <Sparkles size={18} className="mb-1 text-teal-600" />
                    <span className="text-[11px] leading-tight">Chuẩn LaTeX</span>
                    <span className="text-[9px] text-[#605E5C] dark:text-slate-400 font-normal">Đầy đủ nội dung</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => onRibbonAction({ type: 'pdf_set_mode', mode: 'tag_questions' })}
                    className={largeBtnClass(pdfParsingMode === 'tag_questions')}
                    title="Tự động gắn thẻ mức độ nhận thức [B], [H], [VD] cho câu hỏi"
                  >
                    <Tag size={18} className="mb-1 text-[#0F6CBD]" />
                    <span className="text-[11px] leading-tight">Gắn thẻ mức độ</span>
                    <span className="text-[9px] text-[#605E5C] dark:text-slate-400 font-normal">[B] • [H] • [VD]</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => onRibbonAction({ type: 'pdf_set_mode', mode: 'exam_only' })}
                    className={largeBtnClass(pdfParsingMode === 'exam_only')}
                    title="Chỉ bóc tách câu hỏi trắc nghiệm và 4 đáp án, bỏ lời giải"
                  >
                    <FileCheck size={18} className="mb-1 text-amber-600" />
                    <span className="text-[11px] leading-tight">Chỉ đề thi</span>
                    <span className="text-[9px] text-[#605E5C] dark:text-slate-400 font-normal">Không tự giải</span>
                  </button>
                </div>
                <div className="text-[11px] font-normal text-[#605E5C] dark:text-slate-400 text-center pb-0.5 mt-auto">
                  Chế độ bóc tách AI
                </div>
              </div>

              <div className="flex flex-col justify-between px-2 border-r border-[#E1DFDD] dark:border-slate-800">
                <div className="flex items-center gap-1.5 flex-1">
                  <button
                    type="button"
                    onClick={() => onRibbonAction({ type: 'pdf_open_crop' })}
                    className={largeBtnClass(false)}
                    title="Khoanh vùng cắt hình vẽ, đồ thị trực tiếp từ tài liệu PDF"
                  >
                    <Crop size={18} className="mb-1 text-teal-600" />
                    <span className="text-[11px] leading-tight">Cắt ảnh PDF</span>
                    <span className="text-[9px] text-[#605E5C] dark:text-slate-400 font-normal">Snip Tool</span>
                  </button>

                  <div className="flex flex-col gap-1 justify-center">
                    <button
                      type="button"
                      onClick={() => onRibbonAction({ type: 'pdf_open_word_settings' })}
                      className={smallBtnClass(false)}
                      title="Cấu hình font, cỡ chữ, căn lề và bố cục đáp án .docx"
                    >
                      <Settings size={12} className="text-[#0F6CBD]" />
                      <span>Định dạng Word</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => onRibbonAction({ type: 'pdf_reset' })}
                      className={smallBtnClass(false)}
                      title="Xóa toàn bộ file và bắt đầu phiên mới"
                    >
                      <RotateCcw size={12} className="text-rose-600" />
                      <span>Xóa làm lại</span>
                    </button>
                  </div>
                </div>
                <div className="text-[11px] font-normal text-[#605E5C] dark:text-slate-400 text-center pb-0.5 mt-auto">
                  Tiện ích xử lý
                </div>
              </div>
            </>
          )}

          {/* Nhóm 2 – Ngữ cảnh Tách PDF */}
          {activeTab === 'pdfsplit' && (
            <div className="flex flex-col justify-between px-2 border-r border-[#E1DFDD] dark:border-slate-800">
              <div className="flex items-center gap-1.5 flex-1">
                <button
                  type="button"
                  onClick={() => onRibbonAction({ type: 'pdfsplit_set_mode', mode: 'range' })}
                  className={largeBtnClass(pdfSplitMode === 'range')}
                  title="Tách theo khoảng từ trang đầu đến trang cuối"
                >
                  <Scissors size={18} className="mb-1 text-teal-600" />
                  <span className="text-[11px] leading-tight">Theo khoảng</span>
                  <span className="text-[9px] text-[#605E5C] dark:text-slate-400 font-normal">Từ trang → trang</span>
                </button>

                <button
                  type="button"
                  onClick={() => onRibbonAction({ type: 'pdfsplit_set_mode', mode: 'custom' })}
                  className={largeBtnClass(pdfSplitMode === 'custom')}
                  title="Chọn các trang rời rạc (ví dụ: 1, 3-5, 8)"
                >
                  <FileText size={18} className="mb-1 text-[#0F6CBD]" />
                  <span className="text-[11px] leading-tight">Trang tùy chọn</span>
                  <span className="text-[9px] text-[#605E5C] dark:text-slate-400 font-normal">VD: 1, 3-5, 8</span>
                </button>

                <button
                  type="button"
                  onClick={() => onRibbonAction({ type: 'pdfsplit_set_mode', mode: 'single' })}
                  className={largeBtnClass(pdfSplitMode === 'single')}
                  title="Xuất mỗi trang thành 1 file PDF riêng"
                >
                  <Layers size={18} className="mb-1 text-indigo-600" />
                  <span className="text-[11px] leading-tight">Tách lẻ từng trang</span>
                  <span className="text-[9px] text-[#605E5C] dark:text-slate-400 font-normal">Mỗi trang 1 file</span>
                </button>

                <div className="flex flex-col gap-1 justify-center pl-1">
                  <button
                    type="button"
                    onClick={() => onRibbonAction({ type: 'pdfsplit_toggle_preview' })}
                    className={smallBtnClass(false)}
                    title="Bật/Tắt khung xem file PDF gốc"
                  >
                    <Eye size={12} className="text-[#0F6CBD]" />
                    <span>Xem file gốc</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => onRibbonAction({ type: 'pdfsplit_reset' })}
                    className={smallBtnClass(false)}
                    title="Xóa file hiện tại để chọn file mới"
                  >
                    <RotateCcw size={12} className="text-rose-600" />
                    <span>Xóa làm lại</span>
                  </button>
                </div>
              </div>
              <div className="text-[11px] font-normal text-[#605E5C] dark:text-slate-400 text-center pb-0.5 mt-auto">
                Chế độ tách PDF
              </div>
            </div>
          )}

          <SystemActionsGroup
            onOpenSearch={onOpenSearch}
            onOpenHub={onOpenHub}
            onExportBackup={onExportBackup}
            onImportBackup={onImportBackup}
            primaryExportLabel={activeTab === 'pdf' && pdfHasResult ? 'Xuất file Word' : undefined}
            onPrimaryExport={activeTab === 'pdf' && pdfHasResult ? () => onRibbonAction({ type: 'pdf_download_word' }) : undefined}
          />
        </div>
      )}

      {/* =========================================================================
          TAB 2: PROMPT AI
          ========================================================================= */}
      {activeCategory === 'prompt' && (
        <div className="flex items-stretch gap-2 shrink-0 h-[84px] min-w-full w-max">
          {/* Nhóm 1 – Chế độ Prompt AI */}
          <div className="flex flex-col justify-between px-2 border-r border-[#E1DFDD] dark:border-slate-800 shrink-0">
            <div className="flex items-center gap-1.5 flex-1 shrink-0">
              <button
                type="button"
                onClick={() => onSelectTab('prompt_concept')}
                className={largeBtnClass(activeTab === 'prompt_concept')}
                title="Viết prompt tạo ảnh khái niệm sư phạm minh họa bài dạy"
              >
                <ImageIcon size={20} className={`mb-1 ${activeTab === 'prompt_concept' ? 'text-[#0F6CBD]' : 'text-purple-600'}`} />
                <span className="text-[11px] leading-tight">Ảnh Khái Niệm</span>
                <span className="text-[9px] text-[#605E5C] dark:text-slate-400 font-normal">Ẩn dụ & SGK</span>
              </button>

              <button
                type="button"
                onClick={() => onSelectTab('prompt_notebook')}
                className={largeBtnClass(activeTab === 'prompt_notebook')}
                title="Viết prompt video kịch bản NotebookLM bài giảng"
              >
                <Video size={20} className={`mb-1 ${activeTab === 'prompt_notebook' ? 'text-[#0F6CBD]' : 'text-indigo-600'}`} />
                <span className="text-[11px] leading-tight">Video NotebookLM</span>
                <span className="text-[9px] text-[#605E5C] dark:text-slate-400 font-normal">Lý thuyết 100%</span>
              </button>

              <button
                type="button"
                onClick={() => onSelectTab('prompt_poster')}
                className={largeBtnClass(activeTab === 'prompt_poster')}
                title="Viết prompt thiết kế poster thông báo hoạt động trường lớp"
              >
                <Megaphone size={20} className={`mb-1 ${activeTab === 'prompt_poster' ? 'text-[#0F6CBD]' : 'text-amber-600'}`} />
                <span className="text-[11px] leading-tight">Poster Thông Báo</span>
                <span className="text-[9px] text-[#605E5C] dark:text-slate-400 font-normal">Sự kiện & Hội thi</span>
              </button>

              <button
                type="button"
                onClick={() => onSelectTab('prompt_math')}
                className={largeBtnClass(activeTab === 'prompt_math')}
                title="Viết prompt ảnh thực tế bài toán ứng dụng THPT"
              >
                <Compass size={20} className={`mb-1 ${activeTab === 'prompt_math' ? 'text-[#0F6CBD]' : 'text-emerald-600'}`} />
                <span className="text-[11px] leading-tight">Ảnh Toán Thực Tế</span>
                <span className="text-[9px] text-[#605E5C] dark:text-slate-400 font-normal">Minh họa đề bài</span>
              </button>

              <button
                type="button"
                onClick={() => onSelectTab('prompt_video')}
                className={largeBtnClass(activeTab === 'prompt_video')}
                title="Viết prompt tạo video AI (Veo, Sora, Kling, Runway) từ nội dung cung cấp"
              >
                <Film size={20} className={`mb-1 ${activeTab === 'prompt_video' ? 'text-[#0F6CBD]' : 'text-rose-600'}`} />
                <span className="text-[11px] leading-tight">Prompt Video AI</span>
                <span className="text-[9px] text-[#605E5C] dark:text-slate-400 font-normal">Veo, Sora, Kling</span>
              </button>
            </div>
            <div className="text-[11px] font-normal text-[#605E5C] dark:text-slate-400 text-center pb-0.5 mt-auto">
              Chế độ biên soạn Prompt
            </div>
          </div>

          {/* Nhóm 2 – Mở nhanh nền tảng AI */}
          <div className="flex flex-col justify-between px-2 border-r border-[#E1DFDD] dark:border-slate-800 shrink-0">
            <div className="flex items-center gap-1.5 flex-1 shrink-0">
              <div className="flex flex-col gap-1 justify-center">
                <div className="flex items-center gap-1">
                  <a
                    href="https://gemini.google.com/"
                    target="_blank"
                    rel="noopener noreferrer"
                    className={smallBtnClass(false)}
                    title="Mở Google Gemini để dán prompt"
                  >
                    <ExternalLink size={12} className="text-teal-600" />
                    <span>Google Gemini</span>
                  </a>
                  <a
                    href="https://chatgpt.com/"
                    target="_blank"
                    rel="noopener noreferrer"
                    className={smallBtnClass(false)}
                    title="Mở ChatGPT để dán prompt"
                  >
                    <ExternalLink size={12} className="text-emerald-600" />
                    <span>ChatGPT</span>
                  </a>
                </div>
                <div className="flex items-center gap-1">
                  <a
                    href="https://notebooklm.google.com/"
                    target="_blank"
                    rel="noopener noreferrer"
                    className={smallBtnClass(false)}
                    title="Mở Google NotebookLM"
                  >
                    <ExternalLink size={12} className="text-indigo-600" />
                    <span>NotebookLM</span>
                  </a>
                  <a
                    href="https://www.canva.com/"
                    target="_blank"
                    rel="noopener noreferrer"
                    className={smallBtnClass(false)}
                    title="Mở Canva thiết kế poster"
                  >
                    <ExternalLink size={12} className="text-purple-600" />
                    <span>Canva AI</span>
                  </a>
                  <a
                    href="https://flow.google.com/"
                    target="_blank"
                    rel="noopener noreferrer"
                    className={smallBtnClass(false)}
                    title="Mở Google Flow (Veo) để tạo video AI"
                  >
                    <ExternalLink size={12} className="text-rose-600" />
                    <span>Google Flow</span>
                  </a>
                </div>
              </div>
            </div>
            <div className="text-[11px] font-normal text-[#605E5C] dark:text-slate-400 text-center pb-0.5 mt-auto">
              Mở nhanh nền tảng AI
            </div>
          </div>

          <SystemActionsGroup
            onOpenSearch={onOpenSearch}
            onOpenHub={onOpenHub}
            onExportBackup={onExportBackup}
            onImportBackup={onImportBackup}
          />
        </div>
      )}

      {/* =========================================================================
          TAB 3: ĐỒ HỌA & TRỰC QUAN
          ========================================================================= */}
      {activeCategory === 'visual' && (
        <div className="flex items-stretch gap-2 shrink-0 h-[84px] min-w-full w-max">
          {/* Nhóm 1 – Công cụ trực quan & Video */}
          <div className="flex flex-col justify-between px-2 border-r border-[#E1DFDD] dark:border-slate-800 shrink-0">
            <div className="flex items-center gap-1.5 flex-1 shrink-0">
              <button
                type="button"
                onClick={() => onSelectTab('mindmap')}
                className={largeBtnClass(activeTab === 'mindmap')}
                title="Sinh sơ đồ tư duy Markmap tương tác SVG/HTML"
              >
                <Brain size={20} className={`mb-1 ${activeTab === 'mindmap' ? 'text-[#0F6CBD]' : 'text-pink-600'}`} />
                <span className="text-[11px] leading-tight">Sơ Đồ Tư Duy</span>
                <span className="text-[9px] text-[#605E5C] dark:text-slate-400 font-normal">Markmap SVG</span>
              </button>

              <button
                type="button"
                onClick={() => onSelectTab('infographic')}
                className={largeBtnClass(activeTab === 'infographic')}
                title="Tạo infographic tóm tắt bài giảng trực quan"
              >
                <BarChart3 size={20} className={`mb-1 ${activeTab === 'infographic' ? 'text-[#0F6CBD]' : 'text-amber-600'}`} />
                <span className="text-[11px] leading-tight">Infographic</span>
                <span className="text-[9px] text-[#605E5C] dark:text-slate-400 font-normal">Tóm tắt bài học</span>
              </button>

              <button
                type="button"
                onClick={() => onSelectTab('video_merge')}
                className={largeBtnClass(activeTab === 'video_merge')}
                title="Nối 2 hoặc nhiều video trực tiếp trên trình duyệt (Offline)"
              >
                <Film size={20} className={`mb-1 ${activeTab === 'video_merge' ? 'text-[#0F6CBD]' : 'text-teal-600'}`} />
                <span className="text-[11px] leading-tight">Nối Video</span>
                <span className="text-[9px] text-[#605E5C] dark:text-slate-400 font-normal">Ghép 2+ video</span>
              </button>

              <button
                type="button"
                onClick={() => onSelectTab('tts')}
                className={largeBtnClass(activeTab === 'tts')}
                title="Chuyển văn bản tiếng Việt thành giọng nói"
              >
                <Volume2 size={20} className={`mb-1 ${activeTab === 'tts' ? 'text-[#0F6CBD]' : 'text-indigo-600'}`} />
                <span className="text-[11px] leading-tight">Giọng nói TTS</span>
                <span className="text-[9px] text-[#605E5C] dark:text-slate-400 font-normal">Đọc Tiếng Việt</span>
              </button>
            </div>
            <div className="text-[11px] font-normal text-[#605E5C] dark:text-slate-400 text-center pb-0.5 mt-auto">
              Đồ họa & Video
            </div>
          </div>

          {/* Nhóm 2 – Ngữ cảnh Markmap */}
          {activeTab === 'mindmap' && (
            <div className="flex flex-col justify-between px-2 border-r border-[#E1DFDD] dark:border-slate-800">
              <div className="flex items-center gap-1.5 flex-1">
                <button
                  type="button"
                  onClick={() => onRibbonAction({ type: 'mindmap_view', mode: 'preview' })}
                  className={largeBtnClass(mindmapViewMode === 'preview')}
                  title="Xem sơ đồ tư duy tương tác"
                >
                  <Eye size={18} className="mb-1 text-teal-600" />
                  <span className="text-[11px] leading-tight">Xem sơ đồ</span>
                  <span className="text-[9px] text-[#605E5C] dark:text-slate-400 font-normal">Tương tác SVG</span>
                </button>

                <button
                  type="button"
                  onClick={() => onRibbonAction({ type: 'mindmap_view', mode: 'code' })}
                  className={largeBtnClass(mindmapViewMode === 'code')}
                  title="Xem & chỉnh sửa mã nguồn Markdown"
                >
                  <Code size={18} className="mb-1 text-[#0F6CBD]" />
                  <span className="text-[11px] leading-tight">Mã Markdown</span>
                  <span className="text-[9px] text-[#605E5C] dark:text-slate-400 font-normal">Chỉnh sửa nhánh</span>
                </button>

                <div className="flex flex-col gap-1 justify-center pl-1">
                  <button
                    type="button"
                    onClick={() => onRibbonAction({ type: 'mindmap_copy' })}
                    className={smallBtnClass(false)}
                    title="Sao chép mã Markdown sơ đồ"
                  >
                    <Copy size={12} className="text-[#0F6CBD]" />
                    <span>Sao chép mã</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => onRibbonAction({ type: 'mindmap_download' })}
                    className={smallBtnClass(false)}
                    title="Tải file HTML sơ đồ tương tác"
                  >
                    <Download size={12} className="text-teal-600" />
                    <span>Tải HTML</span>
                  </button>
                </div>
              </div>
              <div className="text-[11px] font-normal text-[#605E5C] dark:text-slate-400 text-center pb-0.5 mt-auto">
                Hiển thị & Xuất bản
              </div>
            </div>
          )}

          {/* Nhóm 2 – Ngữ cảnh Infographic */}
          {activeTab === 'infographic' && (
            <div className="flex flex-col justify-between px-2 border-r border-[#E1DFDD] dark:border-slate-800">
              <div className="flex items-center gap-2 flex-1">
                <div className="flex flex-col gap-1 justify-center">
                  <div className="flex items-center gap-1">
                    {[
                      { id: 'teal', label: 'Ngọc Lam', dot: 'bg-teal-600' },
                      { id: 'indigo', label: 'Đại Dương', dot: 'bg-indigo-600' },
                    ].map((p) => (
                      <button
                        key={p.id}
                        type="button"
                        onClick={() => onRibbonAction({ type: 'infographic_palette', palette: p.id })}
                        className={smallBtnClass(infographicPalette === p.id)}
                      >
                        <span className={`w-2.5 h-2.5 rounded-full ${p.dot} shrink-0`} />
                        <span>{p.label}</span>
                      </button>
                    ))}
                  </div>
                  <div className="flex items-center gap-1">
                    {[
                      { id: 'amber', label: 'Năng Động', dot: 'bg-amber-500' },
                      { id: 'purple', label: 'Thạch Anh', dot: 'bg-purple-600' },
                    ].map((p) => (
                      <button
                        key={p.id}
                        type="button"
                        onClick={() => onRibbonAction({ type: 'infographic_palette', palette: p.id })}
                        className={smallBtnClass(infographicPalette === p.id)}
                      >
                        <span className={`w-2.5 h-2.5 rounded-full ${p.dot} shrink-0`} />
                        <span>{p.label}</span>
                      </button>
                    ))}
                  </div>
                </div>

                <div className="flex flex-col gap-1 justify-center pl-1 border-l border-[#E1DFDD] dark:border-slate-800">
                  <button
                    type="button"
                    onClick={() => onRibbonAction({ type: 'infographic_copy_image' })}
                    className={smallBtnClass(false)}
                    title="Sao chép ảnh Infographic vào bộ nhớ tạm"
                  >
                    <Copy size={12} className="text-[#0F6CBD]" />
                    <span>Chép ảnh HD</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => onRibbonAction({ type: 'infographic_download_html' })}
                    className={smallBtnClass(false)}
                    title="Tải xuống bản HTML Infographic độc lập"
                  >
                    <Download size={12} className="text-teal-600" />
                    <span>Tải HTML</span>
                  </button>
                </div>
              </div>
              <div className="text-[11px] font-normal text-[#605E5C] dark:text-slate-400 text-center pb-0.5 mt-auto">
                Bảng màu & Xuất bản
              </div>
            </div>
          )}

          <SystemActionsGroup
            onOpenSearch={onOpenSearch}
            onOpenHub={onOpenHub}
            onExportBackup={onExportBackup}
            onImportBackup={onImportBackup}
          />
        </div>
      )}

      {/* =========================================================================
          TAB 4: KHÔNG GIAN 3D & OXYZ
          ========================================================================= */}
      {activeCategory === 'space_3d' && (
        <div className="flex items-stretch gap-2 shrink-0 h-[84px] w-full">
          {/* Nhóm 1 – Công cụ 3D & Mô phỏng */}
          <div className="flex flex-col justify-between px-2 border-r border-[#E1DFDD] dark:border-slate-800">
            <div className="flex items-center gap-1.5 flex-1">
              <button
                type="button"
                onClick={() => onSelectTab('space_3d')}
                className={largeBtnClass(activeTab === 'space_3d')}
                title="GeoGebra 3D AI & Khối tròn xoay"
              >
                <Box size={20} className={`mb-1 ${activeTab === 'space_3d' ? 'text-[#0F6CBD]' : 'text-teal-600'}`} />
                <span className="text-[11px] leading-tight">GeoGebra 3D AI</span>
                <span className="text-[9px] text-[#605E5C] dark:text-slate-400 font-normal">Dựng hình Oxyz</span>
              </button>

              <button
                type="button"
                onClick={() => onSelectTab('simulation')}
                className={largeBtnClass(activeTab === 'simulation')}
                title="Tạo mô phỏng động tương tác HTML5 / p5.js bằng AI"
              >
                <Play size={20} className={`mb-1 ${activeTab === 'simulation' ? 'text-[#0F6CBD]' : 'text-amber-600'}`} />
                <span className="text-[11px] leading-tight">Mô Phỏng Động</span>
                <span className="text-[9px] text-[#605E5C] dark:text-slate-400 font-normal">HTML5 / p5.js AI</span>
              </button>
            </div>
            <div className="text-[11px] font-normal text-[#605E5C] dark:text-slate-400 text-center pb-0.5 mt-auto">
              Không gian 3D & Mô phỏng
            </div>
          </div>

          {/* Nhóm 2 – Ngữ cảnh GeoGebra 3D */}
          {activeTab === 'space_3d' && (
            <div className="flex flex-col justify-between px-2 border-r border-[#E1DFDD] dark:border-slate-800">
              <div className="flex items-center gap-1.5 flex-1">
                <button
                  type="button"
                  onClick={() => onRibbonAction({ type: 'space3d_mode', mode: 'ai3d' })}
                  className={largeBtnClass(space3dSubTab === 'ai3d')}
                  title="Sinh lệnh GeoGebra 3D từ đề bài hoặc ảnh"
                >
                  <Sparkles size={18} className="mb-1 text-teal-600" />
                  <span className="text-[11px] leading-tight">Dựng hình AI</span>
                  <span className="text-[9px] text-[#605E5C] dark:text-slate-400 font-normal">Từ đề bài / Ảnh</span>
                </button>

                <button
                  type="button"
                  onClick={() => onRibbonAction({ type: 'space3d_mode', mode: 'revolution' })}
                  className={largeBtnClass(space3dSubTab === 'revolution')}
                  title="Dựng khối tròn xoay quay quanh trục Ox"
                >
                  <RotateCcw size={18} className="mb-1 text-[#0F6CBD]" />
                  <span className="text-[11px] leading-tight">Khối tròn xoay</span>
                  <span className="text-[9px] text-[#605E5C] dark:text-slate-400 font-normal">Quay quanh Ox</span>
                </button>
              </div>
              <div className="text-[11px] font-normal text-[#605E5C] dark:text-slate-400 text-center pb-0.5 mt-auto">
                Chế độ dựng hình 3D
              </div>
            </div>
          )}

          {/* Nhóm 2 – Ngữ cảnh Mô phỏng */}
          {activeTab === 'simulation' && (
            <div className="flex flex-col justify-between px-2 border-r border-[#E1DFDD] dark:border-slate-800">
              <div className="flex items-center gap-1.5 flex-1">
                <button
                  type="button"
                  onClick={() => onRibbonAction({ type: 'sim_view', mode: 'preview' })}
                  className={largeBtnClass(simulationViewMode === 'preview')}
                  title="Chạy trực tiếp mô phỏng p5.js"
                >
                  <Eye size={18} className="mb-1 text-teal-600" />
                  <span className="text-[11px] leading-tight">Xem mô phỏng</span>
                  <span className="text-[9px] text-[#605E5C] dark:text-slate-400 font-normal">Canvas tương tác</span>
                </button>

                <button
                  type="button"
                  onClick={() => onRibbonAction({ type: 'sim_view', mode: 'code' })}
                  className={largeBtnClass(simulationViewMode === 'code')}
                  title="Xem & chỉnh sửa mã nguồn p5.js"
                >
                  <Code size={18} className="mb-1 text-[#0F6CBD]" />
                  <span className="text-[11px] leading-tight">Mã p5.js</span>
                  <span className="text-[9px] text-[#605E5C] dark:text-slate-400 font-normal">Xem mã nguồn</span>
                </button>

                <div className="flex flex-col gap-1 justify-center pl-1">
                  <button
                    type="button"
                    onClick={() => onRibbonAction({ type: 'sim_fullscreen' })}
                    className={smallBtnClass(false)}
                    title="Mở mô phỏng ở cửa sổ toàn màn hình"
                  >
                    <Maximize2 size={12} className="text-[#0F6CBD]" />
                    <span>Toàn màn hình</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => onRibbonAction({ type: 'sim_download' })}
                    className={smallBtnClass(false)}
                    title="Tải file HTML mô phỏng độc lập"
                  >
                    <Download size={12} className="text-teal-600" />
                    <span>Tải HTML</span>
                  </button>
                </div>
              </div>
              <div className="text-[11px] font-normal text-[#605E5C] dark:text-slate-400 text-center pb-0.5 mt-auto">
                Điều khiển & Xuất bản
              </div>
            </div>
          )}

          <SystemActionsGroup
            onOpenSearch={onOpenSearch}
            onOpenHub={onOpenHub}
            onExportBackup={onExportBackup}
            onImportBackup={onImportBackup}
          />
        </div>
      )}

      {/* =========================================================================
          TAB 5: HƯỚNG DẪN
          ========================================================================= */}
      {activeCategory === 'help' && (
        <div className="flex items-stretch gap-2 shrink-0 h-[84px] w-full">
          <div className="flex flex-col justify-between px-2 border-r border-[#E1DFDD] dark:border-slate-800">
            <div className="flex items-center gap-1.5 flex-1">
              <button
                type="button"
                onClick={() => onSelectTab('guide')}
                className={largeBtnClass(activeTab === 'guide')}
                title="Hướng dẫn sử dụng chi tiết & phím tắt"
              >
                <HelpCircle size={20} className="mb-1 text-[#0F6CBD]" />
                <span className="text-[11px] leading-tight">Hướng dẫn</span>
                <span className="text-[9px] text-[#605E5C] dark:text-slate-400 font-normal">Tài liệu chi tiết</span>
              </button>

              <button
                type="button"
                onClick={() => onRibbonAction({ type: 'guide_section', section: 'intro' })}
                className={largeBtnClass(false)}
                title="Giới thiệu hệ thống & Khởi tạo API Key"
              >
                <BookOpen size={18} className="mb-1 text-teal-600" />
                <span className="text-[11px] leading-tight">Khởi tạo AI</span>
                <span className="text-[9px] text-[#605E5C] dark:text-slate-400 font-normal">API Key Gemini</span>
              </button>
            </div>
            <div className="text-[11px] font-normal text-[#605E5C] dark:text-slate-400 text-center pb-0.5 mt-auto">
              Trợ giúp & Tài liệu
            </div>
          </div>

          <SystemActionsGroup
            onOpenSearch={onOpenSearch}
            onOpenHub={onOpenHub}
            onExportBackup={onExportBackup}
            onImportBackup={onImportBackup}
          />
        </div>
      )}
    </div>
  );
}
