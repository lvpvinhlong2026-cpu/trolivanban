/**
 * @license
 * RibbonTabStrip.tsx
 * Tầng 1: Thanh Tab Ribbon trên cùng (36px, nền #F3F2F1)
 * Đồng bộ giao diện Microsoft Word Office 365 Fluent Design như TRỢ LÍ ĐỒ HỌA
 */

import React from 'react';
import { ChevronUp, ChevronDown } from 'lucide-react';

export type RibbonCategoryId = 'docs' | 'prompt' | 'visual' | 'space_3d' | 'help';

export interface RibbonTabStripProps {
  activeCategory: RibbonCategoryId;
  onSelectCategory: (cat: RibbonCategoryId) => void;
  isRibbonCollapsed: boolean;
  onToggleRibbonCollapse: () => void;
}

const RIBBON_TABS: { id: RibbonCategoryId; label: string }[] = [
  { id: 'docs', label: 'Văn Bản & PDF' },
  { id: 'prompt', label: 'Prompt AI' },
  { id: 'visual', label: 'Đồ Họa & Trực Quan' },
  { id: 'space_3d', label: 'Không Gian 3D & Oxyz' },
  { id: 'help', label: 'Hướng Dẫn' },
];

export default function RibbonTabStrip({
  activeCategory,
  onSelectCategory,
  isRibbonCollapsed,
  onToggleRibbonCollapse,
}: RibbonTabStripProps) {
  return (
    <div
      role="tablist"
      aria-label="Thanh thẻ công cụ Ribbon"
      className="flex items-center justify-between px-2 bg-[#F3F2F1] dark:bg-slate-950 border-b border-[#E1DFDD] dark:border-slate-800 h-[36px] min-h-[36px] select-none"
    >
      {/* Khối Tabs bên trái */}
      <div className="flex items-center gap-0.5 h-full overflow-x-auto scrollbar-none">
        {RIBBON_TABS.map((tab) => {
          const isActive = activeCategory === tab.id;
          return (
            <button
              key={tab.id}
              role="tab"
              id={`ribbon-tab-${tab.id}`}
              type="button"
              aria-selected={isActive}
              aria-controls={`ribbon-panel-${tab.id}`}
              tabIndex={isActive ? 0 : -1}
              onClick={() => {
                onSelectCategory(tab.id);
                if (isRibbonCollapsed) onToggleRibbonCollapse();
              }}
              className={`h-[36px] px-3.5 text-xs transition-all cursor-pointer whitespace-nowrap flex items-center justify-center shrink-0 ${
                isActive
                  ? 'font-bold text-[#242424] dark:text-white bg-white dark:bg-slate-900 border-b-[3px] border-[#0F6CBD] dark:border-sky-400 -mb-[1px]'
                  : 'font-normal text-[#424242] dark:text-slate-400 hover:bg-[#EDEBE9] dark:hover:bg-slate-800 hover:text-[#242424] dark:hover:text-slate-200 border-b-[3px] border-transparent'
              }`}
            >
              <span>{tab.label}</span>
            </button>
          );
        })}
      </div>

      {/* Nút thu gọn / mở rộng Ribbon (Ctrl + F1) */}
      <div className="flex items-center shrink-0 ml-2">
        <button
          type="button"
          onClick={onToggleRibbonCollapse}
          className="p-1 rounded-[4px] text-[#605E5C] hover:text-[#242424] hover:bg-[#EDEBE9] dark:text-slate-400 dark:hover:bg-slate-800 transition cursor-pointer"
          title={isRibbonCollapsed ? 'Mở rộng dải Ribbon (Ctrl + F1)' : 'Thu gọn dải Ribbon (Ctrl + F1)'}
        >
          {isRibbonCollapsed ? <ChevronDown size={14} /> : <ChevronUp size={14} />}
        </button>
      </div>
    </div>
  );
}
