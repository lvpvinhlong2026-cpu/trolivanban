import React, { useState, useRef, useEffect, useImperativeHandle, forwardRef } from 'react';
import MathJaxRenderer from './MathJaxRenderer';
import { Eye, Edit3, ClipboardPaste, X } from 'lucide-react';

export interface PendingClipImage {
  id: string;
  label: string;
  dataUrl: string;
}

export interface MarkdownEditorHandle {
  pastePendingAtSelection: () => void;
}

interface Props {
  text: string;
  setText: (t: string) => void;
  placeholder?: string;
  height?: string;
  imageMap?: Record<string, string>;
  onOpenCrop?: (targetId: string) => void;
  pendingClipImage?: PendingClipImage | null;
  onClearPendingClip?: () => void;
  onRegisterClipboardImage?: (dataUrl: string) => { id: string; label: string };
}

interface ContextMenuState {
  x: number;
  y: number;
  insertIndex: number | null;
  targetLabel?: string;
}

function stripMarkdownAndLatexForMatch(s: string): string {
  return s
    .replace(/\$\$[\s\S]*?\$\$/g, ' ')
    .replace(/\$[^$\n]*?\$/g, ' ')
    .replace(/!\[[^\]]*\]\([^)]*\)/g, ' ')
    .replace(/[*_`#>]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .toLowerCase();
}

function findInsertIndexForPreviewClick(
  target: HTMLElement,
  container: HTMLElement,
  sourceText: string
): { index: number; label?: string } {
  const mathRoot = (container.querySelector('.block-math-container') as HTMLElement) || container;
  let blockEl: HTMLElement | null = target;
  while (blockEl && blockEl.parentElement && blockEl.parentElement !== mathRoot && blockEl !== mathRoot) {
    blockEl = blockEl.parentElement;
  }
  if (blockEl === mathRoot) blockEl = null;

  // Walk backwards through siblings to find the nearest "Câu X" / "Bài X" block
  let qNumMatch: RegExpMatchArray | null = null;
  let probe: Element | null = blockEl;
  while (probe) {
    const txt = (probe.textContent || '').replace(/\s+/g, ' ').trim();
    const m = txt.match(/^(Câu\s+\d+|Bài\s+\d+)\b/i);
    if (m) {
      qNumMatch = m;
      break;
    }
    probe = probe.previousElementSibling;
  }

  let rangeStart = 0;
  let rangeEnd = sourceText.length;
  let qLabel = '';

  if (qNumMatch) {
    qLabel = qNumMatch[1];
    const qRegex = new RegExp(`(^|\\n)\\s*(?:\\*\\*|#+\\s*)?${qLabel.replace(/\s+/g, '\\s+')}\\b`, 'i');
    const m = sourceText.match(qRegex);
    if (m && m.index !== undefined) {
      rangeStart = m.index + (m[1] ? m[1].length : 0);
      const rest = sourceText.slice(rangeStart + qLabel.length);
      const nextQ = rest.match(/\n\s*(?:\*\*|#+\s*)?(?:Câu|Bài)\s+\d+\b/i);
      rangeEnd = nextQ && nextQ.index !== undefined ? rangeStart + qLabel.length + nextQ.index : sourceText.length;
    }
  }

  const scopedText = sourceText.slice(rangeStart, rangeEnd);
  const clickedText = (blockEl?.textContent || '').replace(/\s+/g, ' ').trim();

  if (clickedText) {
    // 1. Match option prefix (A., B., C., D., Lời giải:)
    const optMatch = clickedText.match(/^([A-D]\.|Lời giải:)/i);
    if (optMatch) {
      const optRegex = new RegExp(`(^|\\n)\\s*(?:\\*\\*)?${optMatch[1].replace('.', '\\.')}`, 'i');
      const om = scopedText.match(optRegex);
      if (om && om.index !== undefined) {
        const absPos = rangeStart + om.index + om[0].length;
        const lineEnd = sourceText.indexOf('\n', absPos);
        return {
          index: lineEnd >= 0 ? lineEnd : rangeEnd,
          label: qLabel ? `${qLabel} (${optMatch[1]})` : optMatch[1],
        };
      }
    }

    // 2. Fuzzy line matching inside scopedText (ignores $...$ and markdown bold/italic)
    const clickedNorm = stripMarkdownAndLatexForMatch(clickedText);
    const clickedWords = clickedNorm.split(' ').filter((w) => w.length >= 2);
    if (clickedWords.length > 0) {
      const lines = scopedText.split('\n');
      let offset = 0;
      let bestScore = 0;
      let bestLineEnd = -1;

      for (const ln of lines) {
        const lineEndAbs = rangeStart + offset + ln.length;
        offset += ln.length + 1;
        const lnNorm = stripMarkdownAndLatexForMatch(ln);
        if (!lnNorm) continue;

        let hits = 0;
        for (const w of clickedWords) {
          if (lnNorm.includes(w)) hits++;
        }
        const score = hits / clickedWords.length;
        if (hits >= 2 && score > bestScore) {
          bestScore = score;
          bestLineEnd = lineEndAbs;
        }
      }

      if (bestLineEnd >= 0) {
        return {
          index: bestLineEnd,
          label: qLabel ? `trong ${qLabel}` : 'vị trí vừa bấm',
        };
      }
    }
  }

  if (qLabel) {
    return { index: rangeEnd, label: `cuối ${qLabel}` };
  }

  return { index: sourceText.length, label: 'cuối bài' };
}

const MarkdownEditor = forwardRef<MarkdownEditorHandle, Props>(function MarkdownEditor({
  text,
  setText,
  placeholder = "Đang chờ kết quả...",
  height = "h-[400px]",
  imageMap,
  onOpenCrop,
  pendingClipImage,
  onClearPendingClip,
  onRegisterClipboardImage,
}: Props, ref) {
  const [isPreview, setIsPreview] = useState(true);
  const [contextMenu, setContextMenu] = useState<ContextMenuState | null>(null);
  const [selectedPreviewPos, setSelectedPreviewPos] = useState<{ index: number; label: string } | null>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const previewRef = useRef<HTMLDivElement>(null);
  const cursorPosRef = useRef<number>(text.length);

  useEffect(() => {
    const closeMenu = () => setContextMenu(null);
    window.addEventListener('click', closeMenu);
    return () => window.removeEventListener('click', closeMenu);
  }, []);

  // Global Ctrl+V listener so pasting works in Xem trước mode without needing textarea focus
  useEffect(() => {
    const onWindowPaste = (e: ClipboardEvent) => {
      const activeTag = (document.activeElement?.tagName || '').toLowerCase();
      if (activeTag === 'input' || (activeTag === 'textarea' && document.activeElement !== textareaRef.current)) {
        return;
      }
      const activeIdx = isPreview
        ? (selectedPreviewPos?.index ?? text.length)
        : (textareaRef.current?.selectionStart ?? cursorPosRef.current);

      if (pendingClipImage) {
        e.preventDefault();
        const tag = `![${pendingClipImage.label}](${pendingClipImage.id})`;
        const pos = activeIdx >= 0 && activeIdx <= text.length ? activeIdx : text.length;
        const before = text.slice(0, pos).replace(/\s+$/, '');
        const after = text.slice(pos).replace(/^\s+/, '');
        const nextText = before
          ? (after ? `${before}\n\n${tag}\n\n${after}` : `${before}\n\n${tag}\n`)
          : (after ? `${tag}\n\n${after}` : tag);
        setText(nextText);
        setContextMenu(null);
        onClearPendingClip?.();
        return;
      }

      const items = e.clipboardData?.items;
      if (items && onRegisterClipboardImage) {
        for (let i = 0; i < items.length; i++) {
          if (items[i].type.startsWith('image/')) {
            const file = items[i].getAsFile();
            if (file) {
              e.preventDefault();
              const reader = new FileReader();
              reader.onload = () => {
                if (typeof reader.result === 'string') {
                  const reg = onRegisterClipboardImage(reader.result);
                  const tag = `![${reg.label}](${reg.id})`;
                  const pos = activeIdx >= 0 && activeIdx <= text.length ? activeIdx : text.length;
                  const before = text.slice(0, pos).replace(/\s+$/, '');
                  const after = text.slice(pos).replace(/^\s+/, '');
                  const nextText = before
                    ? (after ? `${before}\n\n${tag}\n\n${after}` : `${before}\n\n${tag}\n`)
                    : (after ? `${tag}\n\n${after}` : tag);
                  setText(nextText);
                }
              };
              reader.readAsDataURL(file);
              return;
            }
          }
        }
      }
    };
    window.addEventListener('paste', onWindowPaste);
    return () => window.removeEventListener('paste', onWindowPaste);
  }, [isPreview, selectedPreviewPos, text, pendingClipImage, onClearPendingClip, onRegisterClipboardImage, setText]);

  const insertTagAt = (id: string, label: string, insertIndex: number | null) => {
    const tag = `![${label}](${id})`;
    const pos = insertIndex !== null && insertIndex >= 0 && insertIndex <= text.length
      ? insertIndex
      : text.length;

    const before = text.slice(0, pos).replace(/\s+$/, '');
    const after = text.slice(pos).replace(/^\s+/, '');
    const nextText = before
      ? (after ? `${before}\n\n${tag}\n\n${after}` : `${before}\n\n${tag}\n`)
      : (after ? `${tag}\n\n${after}` : tag);

    setText(nextText);
    setContextMenu(null);
    onClearPendingClip?.();
  };

  const insertImageAt = (insertIndex: number | null) => {
    if (!pendingClipImage) return;
    insertTagAt(pendingClipImage.id, pendingClipImage.label, insertIndex);
  };

  useImperativeHandle(ref, () => ({
    pastePendingAtSelection: () => {
      const activeIdx = isPreview
        ? (selectedPreviewPos?.index ?? text.length)
        : (textareaRef.current?.selectionStart ?? cursorPosRef.current);
      insertImageAt(activeIdx);
    },
  }));

  const pasteFromSystemClipboardAt = async (insertIndex: number | null) => {
    try {
      if (navigator.clipboard && typeof navigator.clipboard.read === 'function') {
        const items = await navigator.clipboard.read();
        for (const item of items) {
          const imgType = item.types.find((t) => t.startsWith('image/'));
          if (imgType && onRegisterClipboardImage) {
            const blob = await item.getType(imgType);
            const dataUrl = await new Promise<string>((resolve) => {
              const reader = new FileReader();
              reader.onload = () => resolve(typeof reader.result === 'string' ? reader.result : '');
              reader.readAsDataURL(blob);
            });
            if (dataUrl) {
              const reg = onRegisterClipboardImage(dataUrl);
              insertTagAt(reg.id, reg.label, insertIndex);
              return;
            }
          }
        }
        const textType = items.find((it) => it.types.includes('text/plain'));
        if (textType) {
          const blob = await textType.getType('text/plain');
          const clipText = await blob.text();
          if (clipText) {
            const pos = insertIndex !== null && insertIndex >= 0 && insertIndex <= text.length ? insertIndex : text.length;
            setText(text.slice(0, pos) + clipText + text.slice(pos));
            setContextMenu(null);
            return;
          }
        }
      }
    } catch {
      // Fallback
    }
    setContextMenu(null);
  };

  const handleContainerPaste = (e: React.ClipboardEvent<HTMLDivElement>) => {
    const activeIdx = isPreview
      ? (selectedPreviewPos?.index ?? text.length)
      : (textareaRef.current?.selectionStart ?? cursorPosRef.current);

    if (pendingClipImage) {
      e.preventDefault();
      insertImageAt(activeIdx);
      return;
    }

    const items = e.clipboardData?.items;
    if (items && onRegisterClipboardImage) {
      for (let i = 0; i < items.length; i++) {
        if (items[i].type.startsWith('image/')) {
          const file = items[i].getAsFile();
          if (file) {
            e.preventDefault();
            const reader = new FileReader();
            reader.onload = () => {
              if (typeof reader.result === 'string') {
                const reg = onRegisterClipboardImage(reader.result);
                insertTagAt(reg.id, reg.label, activeIdx);
              }
            };
            reader.readAsDataURL(file);
            return;
          }
        }
      }
    }
  };

  const handleTextareaContextMenu = (e: React.MouseEvent<HTMLTextAreaElement>) => {
    e.preventDefault();
    const ta = textareaRef.current;
    const pos = ta ? (ta.selectionStart ?? cursorPosRef.current) : text.length;
    setContextMenu({
      x: e.clientX,
      y: e.clientY,
      insertIndex: pos,
      targetLabel: 'vị trí con trỏ',
    });
  };

  const handlePreviewClick = (e: React.MouseEvent<HTMLDivElement>) => {
    if (!previewRef.current) return;
    const targetEl = e.target as HTMLElement;

    // 1-click paste or replace when pendingClipImage is active
    if (pendingClipImage) {
      // If user clicked directly on an existing <img>, replace that image tag in text
      const imgEl = targetEl.closest('img');
      if (imgEl) {
        const alt = imgEl.getAttribute('alt') || '';
        const newTag = `![${pendingClipImage.label}](${pendingClipImage.id})`;
        if (alt) {
          const escapedAlt = alt.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
          const imgRegex = new RegExp(`!\\[${escapedAlt}\\]\\([^)]+\\)`);
          if (imgRegex.test(text)) {
            setText(text.replace(imgRegex, newTag));
            onClearPendingClip?.();
            return;
          }
        }
      }

      const { index } = findInsertIndexForPreviewClick(targetEl, previewRef.current, text);
      insertImageAt(index);
      return;
    }

    const { index, label } = findInsertIndexForPreviewClick(
      targetEl,
      previewRef.current,
      text
    );
    setSelectedPreviewPos({ index, label: label || 'vị trí vừa bấm' });
  };

  const handlePreviewContextMenu = (e: React.MouseEvent<HTMLDivElement>) => {
    if (!previewRef.current) return;
    e.preventDefault();
    const { index, label } = findInsertIndexForPreviewClick(
      e.target as HTMLElement,
      previewRef.current,
      text
    );
    setSelectedPreviewPos({ index, label: label || 'vị trí vừa bấm' });
    setContextMenu({
      x: e.clientX,
      y: e.clientY,
      insertIndex: index,
      targetLabel: label || 'vị trí vừa bấm',
    });
  };

  return (
    <div
      className="flex flex-col w-full h-full relative outline-none"
      tabIndex={0}
    >
      <div className="flex items-center gap-2 px-4 py-2 bg-slate-100 dark:bg-slate-800/80 border-b border-slate-200 dark:border-slate-700">
        <button
          onClick={() => setIsPreview(false)}
          className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${
            !isPreview
              ? 'bg-white dark:bg-slate-700 shadow-sm text-blue-600 dark:text-blue-400'
              : 'text-slate-500 hover:bg-slate-200 dark:hover:bg-slate-700'
          }`}
        >
          <Edit3 size={14} /> Soạn thảo
        </button>
        <button
          onClick={() => setIsPreview(true)}
          className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${
            isPreview
              ? 'bg-white dark:bg-slate-700 shadow-sm text-green-600 dark:text-green-400'
              : 'text-slate-500 hover:bg-slate-200 dark:hover:bg-slate-700'
          }`}
        >
          <Eye size={14} /> Xem trước (Chuẩn Toán Học)
        </button>
        {isPreview && selectedPreviewPos && (
          <span className="ml-auto text-[11px] font-medium text-teal-700 dark:text-teal-300 bg-teal-50 dark:bg-teal-950/60 border border-teal-200 dark:border-teal-800 px-2 py-0.5 rounded-md truncate max-w-[220px]">
            Vị trí chọn: {selectedPreviewPos.label}
          </span>
        )}
      </div>

      {/* Pending clipped image quick-paste bar */}
      {pendingClipImage && (
        <div className="px-3 py-2 bg-teal-50 dark:bg-teal-950/60 border-b border-teal-200 dark:border-teal-800 flex items-center justify-between gap-2 text-xs">
          <div className="flex items-center gap-2 min-w-0">
            <img
              src={pendingClipImage.dataUrl}
              alt={pendingClipImage.label}
              className="w-9 h-9 object-contain bg-white rounded border border-teal-300 shrink-0"
            />
            <div className="min-w-0">
              <div className="font-bold text-teal-800 dark:text-teal-200 truncate">
                Đã cắt {pendingClipImage.id} — Bấm trực tiếp vào câu/hình bên dưới để DÁN NGAY (hoặc Ctrl+V)
              </div>
            </div>
          </div>
          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={() =>
                insertImageAt(
                  isPreview ? (selectedPreviewPos?.index ?? text.length) : cursorPosRef.current
                )
              }
              className="flex items-center gap-1 px-2.5 py-1 bg-teal-600 hover:bg-teal-700 text-white font-bold rounded-lg transition cursor-pointer"
            >
              <ClipboardPaste size={12} />
              {isPreview
                ? selectedPreviewPos
                  ? `Dán vào ${selectedPreviewPos.label}`
                  : 'Dán cuối bài'
                : 'Dán tại con trỏ'}
            </button>
            <button
              type="button"
              onClick={() => onClearPendingClip?.()}
              className="p-1 text-slate-500 hover:text-red-600 rounded cursor-pointer"
              title="Hủy dán ảnh này"
            >
              <X size={14} />
            </button>
          </div>
        </div>
      )}

      <div className={`w-full ${height} overflow-y-auto bg-white dark:bg-slate-800`}>
        {isPreview ? (
          <div
            ref={previewRef}
            onClick={handlePreviewClick}
            onContextMenu={handlePreviewContextMenu}
            className={`p-5 min-h-full ${
              pendingClipImage
                ? 'cursor-pointer [&_.block-math-container>p]:rounded-lg [&_.block-math-container>p]:transition [&_.block-math-container>p:hover]:bg-teal-50/80 dark:[&_.block-math-container>p:hover]:bg-teal-950/40 [&_.block-math-container>p:hover]:ring-2 [&_.block-math-container>p:hover]:ring-teal-500 [&_img:hover]:ring-2 [&_img:hover]:ring-teal-500'
                : ''
            }`}
          >
            <MathJaxRenderer
              content={text}
              inline={false}
              imageMap={imageMap}
              onOpenCrop={onOpenCrop}
            />
          </div>
        ) : (
          <textarea
            ref={textareaRef}
            value={text}
            onChange={(e) => setText(e.target.value)}
            onClick={(e) => {
              cursorPosRef.current = e.currentTarget.selectionStart ?? text.length;
            }}
            onKeyUp={(e) => {
              cursorPosRef.current = e.currentTarget.selectionStart ?? text.length;
            }}
            onSelect={(e) => {
              cursorPosRef.current = e.currentTarget.selectionStart ?? text.length;
            }}
            onContextMenu={handleTextareaContextMenu}
            className="w-full h-full p-5 bg-transparent text-slate-700 dark:text-slate-300 outline-none resize-none font-mono text-sm leading-relaxed"
            spellCheck={false}
            placeholder={placeholder}
          />
        )}
      </div>

      {/* Custom Mouse Right-Click Context Menu for pasting cropped/clipboard image */}
      {contextMenu && (
        <div
          className="fixed z-50 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl shadow-xl py-1.5 min-w-[230px] text-xs"
          style={{
            left: Math.min(contextMenu.x, window.innerWidth - 250),
            top: Math.min(contextMenu.y, window.innerHeight - 140),
          }}
          onClick={(e) => e.stopPropagation()}
        >
          {pendingClipImage ? (
            <>
              <button
                type="button"
                onClick={() => insertImageAt(contextMenu.insertIndex)}
                className="w-full px-3.5 py-2 text-left hover:bg-teal-50 dark:hover:bg-teal-900/40 text-teal-700 dark:text-teal-300 font-bold flex items-center gap-2 cursor-pointer"
              >
                <ClipboardPaste size={14} />
                <span>Dán {pendingClipImage.id} vào {contextMenu.targetLabel}</span>
              </button>
              <button
                type="button"
                onClick={() => insertImageAt(text.length)}
                className="w-full px-3.5 py-2 text-left hover:bg-slate-100 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 font-medium flex items-center gap-2 cursor-pointer"
              >
                <ClipboardPaste size={14} />
                <span>Dán vào cuối bài</span>
              </button>
              <div className="my-1 border-t border-slate-100 dark:border-slate-700" />
              <button
                type="button"
                onClick={() => {
                  setContextMenu(null);
                  onClearPendingClip?.();
                }}
                className="w-full px-3.5 py-1.5 text-left hover:bg-red-50 dark:hover:bg-red-900/20 text-red-600 dark:text-red-400 font-medium flex items-center gap-2 cursor-pointer"
              >
                <X size={13} />
                <span>Hủy chọn ảnh</span>
              </button>
            </>
          ) : (
            <button
              type="button"
              onClick={() => pasteFromSystemClipboardAt(contextMenu.insertIndex)}
              className="w-full px-3.5 py-2 text-left hover:bg-teal-50 dark:hover:bg-teal-900/40 text-teal-700 dark:text-teal-300 font-bold flex items-center gap-2 cursor-pointer"
            >
              <ClipboardPaste size={14} />
              <span>Dán ảnh / chữ từ Clipboard vào {contextMenu.targetLabel}</span>
            </button>
          )}
        </div>
      )}
    </div>
  );
});

export default MarkdownEditor;
