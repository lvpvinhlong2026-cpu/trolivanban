import React, { useState, useRef, useEffect } from 'react';
import { Crop, Eye, CheckCircle2, ClipboardPaste, Trash2 } from 'lucide-react';
import { cropCanvasRegion } from '../utils/pdfImageExtractor';

interface Props {
  files: File[];
  pageCanvases: HTMLCanvasElement[];
  onQuickCrop: (dataUrl: string, pageNumber: number) => void;
  pendingClipImage?: { id: string; label: string; dataUrl: string } | null;
}

interface DragState {
  pageIndex: number;
  startX: number;
  startY: number;
  currX: number;
  currY: number;
}

interface PastedOverlay {
  uid: string;
  dataUrl: string;
  xPct: number;
  yPct: number;
}

interface LeftContextMenu {
  x: number;
  y: number;
  pageIndex: number;
  xPct: number;
  yPct: number;
}

export default function SideBySidePageViewer({ files, pageCanvases, onQuickCrop, pendingClipImage }: Props) {
  const [cropMode, setCropMode] = useState(true);
  const [drag, setDrag] = useState<DragState | null>(null);
  const [pageUrls, setPageUrls] = useState<string[]>([]);
  const [lastCroppedPage, setLastCroppedPage] = useState<number | null>(null);
  const [pastedOverlays, setPastedOverlays] = useState<Record<number, PastedOverlay[]>>({});
  const [leftMenu, setLeftMenu] = useState<LeftContextMenu | null>(null);
  const imgRefs = useRef<(HTMLImageElement | null)[]>([]);

  useEffect(() => {
    const closeMenu = () => setLeftMenu(null);
    window.addEventListener('click', closeMenu);
    return () => window.removeEventListener('click', closeMenu);
  }, []);

  // Convert rendered page canvases to object/data URLs for crisp display
  useEffect(() => {
    if (pageCanvases.length === 0) {
      setPageUrls([]);
      return;
    }
    const urls = pageCanvases.map((c) => c.toDataURL('image/jpeg', 0.92));
    setPageUrls(urls);
  }, [pageCanvases]);

  const getRelativeCoords = (e: React.MouseEvent<HTMLDivElement>, pageIndex: number) => {
    const imgEl = imgRefs.current[pageIndex];
    if (!imgEl) return { x: 0, y: 0 };
    const rect = imgEl.getBoundingClientRect();
    const x = Math.max(0, Math.min(rect.width, e.clientX - rect.left));
    const y = Math.max(0, Math.min(rect.height, e.clientY - rect.top));
    return { x, y };
  };

  const handleMouseDown = (e: React.MouseEvent<HTMLDivElement>, pageIndex: number) => {
    if (!cropMode || e.button !== 0) return;
    e.preventDefault();
    const { x, y } = getRelativeCoords(e, pageIndex);
    setDrag({ pageIndex, startX: x, startY: y, currX: x, currY: y });
  };

  const handleMouseMove = (e: React.MouseEvent<HTMLDivElement>, pageIndex: number) => {
    if (!drag || drag.pageIndex !== pageIndex) return;
    const { x, y } = getRelativeCoords(e, pageIndex);
    setDrag((prev) => (prev ? { ...prev, currX: x, currY: y } : null));
  };

  const finishDrag = (pageIndex: number) => {
    if (!drag || drag.pageIndex !== pageIndex) {
      setDrag(null);
      return;
    }
    const imgEl = imgRefs.current[pageIndex];
    const canvas = pageCanvases[pageIndex];
    const left = Math.min(drag.startX, drag.currX);
    const top = Math.min(drag.startY, drag.currY);
    const width = Math.abs(drag.currX - drag.startX);
    const height = Math.abs(drag.currY - drag.startY);
    setDrag(null);

    if (!imgEl || !canvas || width < 12 || height < 12) return;

    const rect = imgEl.getBoundingClientRect();
    const scaleX = canvas.width / rect.width;
    const scaleY = canvas.height / rect.height;

    const sx = Math.max(0, Math.floor(left * scaleX));
    const sy = Math.max(0, Math.floor(top * scaleY));
    const sw = Math.min(canvas.width - sx, Math.ceil(width * scaleX));
    const sh = Math.min(canvas.height - sy, Math.ceil(height * scaleY));

    if (sw < 10 || sh < 10) return;

    const croppedDataUrl = cropCanvasRegion(canvas, sx, sy, sw, sh, false);
    if (croppedDataUrl) {
      onQuickCrop(croppedDataUrl, pageIndex + 1);
      setLastCroppedPage(pageIndex + 1);
      setTimeout(() => setLastCroppedPage(null), 1800);

      // Also copy cropped PNG to system clipboard so Ctrl+V works naturally
      try {
        if (navigator.clipboard && typeof navigator.clipboard.write === 'function' && typeof ClipboardItem !== 'undefined') {
          fetch(croppedDataUrl)
            .then((r) => r.blob())
            .then((blob) => navigator.clipboard.write([new ClipboardItem({ 'image/png': blob })]))
            .catch(() => {});
        }
      } catch {}
    }
  };

  const addOverlayAt = (pageIndex: number, xPct: number, yPct: number, dataUrl: string, registerToWord: boolean) => {
    const uid = `ov_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
    setPastedOverlays((prev) => ({
      ...prev,
      [pageIndex]: [...(prev[pageIndex] || []), { uid, dataUrl, xPct, yPct }],
    }));
    if (registerToWord) {
      onQuickCrop(dataUrl, pageIndex + 1);
    }
    setLeftMenu(null);
  };

  const handlePasteFromClipboardAt = async (pageIndex: number, xPct: number, yPct: number) => {
    try {
      if (navigator.clipboard && typeof navigator.clipboard.read === 'function') {
        const items = await navigator.clipboard.read();
        for (const item of items) {
          const imgType = item.types.find((t) => t.startsWith('image/'));
          if (imgType) {
            const blob = await item.getType(imgType);
            const reader = new FileReader();
            reader.onload = () => {
              if (typeof reader.result === 'string') {
                addOverlayAt(pageIndex, xPct, yPct, reader.result, true);
              }
            };
            reader.readAsDataURL(blob);
            return;
          }
        }
      }
    } catch {
      // Fallback below
    }
    if (pendingClipImage) {
      addOverlayAt(pageIndex, xPct, yPct, pendingClipImage.dataUrl, false);
    } else {
      alert('Clipboard không có hình ảnh. Hãy kéo chuột cắt hình hoặc copy ảnh (Win+Shift+S / Ctrl+C) trước khi dán.');
      setLeftMenu(null);
    }
  };

  const handleLeftContextMenu = (e: React.MouseEvent<HTMLDivElement>, pageIndex: number) => {
    e.preventDefault();
    const imgEl = imgRefs.current[pageIndex];
    if (!imgEl) return;
    const rect = imgEl.getBoundingClientRect();
    const xPct = Math.max(0, Math.min(95, ((e.clientX - rect.left) / rect.width) * 100));
    const yPct = Math.max(0, Math.min(95, ((e.clientY - rect.top) / rect.height) * 100));
    setLeftMenu({ x: e.clientX, y: e.clientY, pageIndex, xPct, yPct });
  };

  const hasCanvases = pageUrls.length > 0;

  return (
    <div className="flex flex-col h-[600px] bg-slate-100 dark:bg-slate-900/50">
      {/* Mini toolbar for Left Pane */}
      <div className="px-3 py-2 bg-slate-50 dark:bg-slate-800 border-b border-slate-200 dark:border-slate-700 flex items-center justify-between gap-2 shrink-0">
        <div className="flex items-center gap-1.5">
          {hasCanvases && (
            <>
              <button
                type="button"
                onClick={() => setCropMode(true)}
                className={`flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-bold transition cursor-pointer ${
                  cropMode
                    ? 'bg-teal-600 text-white shadow-xs'
                    : 'bg-white dark:bg-slate-700 text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-slate-600'
                }`}
                title="Kéo chuột trực tiếp trên trang bên trái để cắt hình/đồ thị"
              >
                <Crop size={13} />
                Kéo chuột cắt hình
              </button>
              <button
                type="button"
                onClick={() => setCropMode(false)}
                className={`flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-bold transition cursor-pointer ${
                  !cropMode
                    ? 'bg-slate-700 text-white shadow-xs'
                    : 'bg-white dark:bg-slate-700 text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-slate-600'
                }`}
                title="Xem file PDF gốc"
              >
                <Eye size={13} />
                Xem gốc
              </button>
            </>
          )}
        </div>

        <span className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
          {cropMode && hasCanvases
            ? 'Kéo chuột chọn vùng cần cắt → Chuột phải bên phải để Dán'
            : `${files.length} tệp gốc`}
        </span>
      </div>

      {/* Content Area */}
      <div className="flex-1 overflow-y-auto p-3 flex flex-col items-center gap-4">
        {hasCanvases && cropMode ? (
          pageUrls.map((url, idx) => {
            const isDraggingThis = drag && drag.pageIndex === idx;
            const boxLeft = isDraggingThis ? Math.min(drag.startX, drag.currX) : 0;
            const boxTop = isDraggingThis ? Math.min(drag.startY, drag.currY) : 0;
            const boxW = isDraggingThis ? Math.abs(drag.currX - drag.startX) : 0;
            const boxH = isDraggingThis ? Math.abs(drag.currY - drag.startY) : 0;

            return (
              <div key={idx} className="w-full max-w-xl flex flex-col items-center">
                <div className="w-full flex items-center justify-between text-[11px] font-semibold text-slate-500 dark:text-slate-400 mb-1 px-1">
                  <span>Trang {idx + 1} / {pageUrls.length}</span>
                  {lastCroppedPage === idx + 1 && (
                    <span className="flex items-center gap-1 text-teal-600 dark:text-teal-400 font-bold">
                      <CheckCircle2 size={12} /> Đã cắt! Chuột phải bên phải để dán
                    </span>
                  )}
                </div>
                <div
                  className="relative select-none border border-slate-300 dark:border-slate-600 shadow-sm rounded-lg overflow-hidden bg-white cursor-crosshair"
                  onMouseDown={(e) => handleMouseDown(e, idx)}
                  onMouseMove={(e) => handleMouseMove(e, idx)}
                  onMouseUp={() => finishDrag(idx)}
                  onContextMenu={(e) => handleLeftContextMenu(e, idx)}
                  onMouseLeave={() => {
                    if (isDraggingThis) finishDrag(idx);
                  }}
                >
                  <img
                    ref={(el) => {
                      imgRefs.current[idx] = el;
                    }}
                    src={url}
                    alt={`Trang ${idx + 1}`}
                    draggable={false}
                    className="w-full h-auto block pointer-events-none"
                  />
                  {(pastedOverlays[idx] || []).map((ov) => (
                    <div
                      key={ov.uid}
                      className="absolute group border border-teal-500 bg-white/95 rounded shadow-md p-0.5 max-w-[45%]"
                      style={{ left: `${ov.xPct}%`, top: `${ov.yPct}%` }}
                      onMouseDown={(e) => e.stopPropagation()}
                    >
                      <img src={ov.dataUrl} alt="Ảnh đã dán" className="max-h-36 w-auto object-contain block" />
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          setPastedOverlays((prev) => ({
                            ...prev,
                            [idx]: (prev[idx] || []).filter((item) => item.uid !== ov.uid),
                          }));
                        }}
                        className="absolute -top-2 -right-2 p-1 bg-red-500 text-white rounded-full opacity-0 group-hover:opacity-100 transition shadow-xs cursor-pointer"
                        title="Xóa ảnh dán này"
                      >
                        <Trash2 size={10} />
                      </button>
                    </div>
                  ))}
                  {isDraggingThis && boxW > 2 && boxH > 2 && (
                    <div
                      className="absolute border-2 border-teal-500 bg-teal-500/20 pointer-events-none"
                      style={{
                        left: `${boxLeft}px`,
                        top: `${boxTop}px`,
                        width: `${boxW}px`,
                        height: `${boxH}px`,
                      }}
                    />
                  )}
                </div>
              </div>
            );
          })
        ) : (
          files.map((file, idx) => {
            const url = URL.createObjectURL(file);
            if (file.type.startsWith('image/')) {
              return (
                <img
                  key={idx}
                  src={url}
                  alt={`Trang ${idx + 1}`}
                  className="w-full max-w-lg h-auto border border-slate-300 dark:border-slate-600 shadow-sm rounded-lg"
                />
              );
            } else if (file.type === 'application/pdf') {
              return (
                <iframe
                  key={idx}
                  src={`${url}#toolbar=0`}
                  className="w-full h-[520px] border border-slate-300 dark:border-slate-600 shadow-sm rounded-lg bg-white"
                  title={`PDF ${idx + 1}`}
                />
              );
            } else {
              return (
                <div
                  key={idx}
                  className="p-4 bg-white dark:bg-slate-800 text-slate-500 text-sm rounded-lg w-full text-center"
                >
                  Tệp gốc định dạng Word - Hãy sửa nội dung bên phải.
                </div>
              );
            }
          })
        )}
      </div>

      {/* Left Pane Right-Click Context Menu */}
      {leftMenu && (
        <div
          className="fixed z-50 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl shadow-xl py-1.5 min-w-[230px] text-xs"
          style={{
            left: Math.min(leftMenu.x, window.innerWidth - 250),
            top: Math.min(leftMenu.y, window.innerHeight - 120),
          }}
          onClick={(e) => e.stopPropagation()}
        >
          {pendingClipImage && (
            <button
              type="button"
              onClick={() => addOverlayAt(leftMenu.pageIndex, leftMenu.xPct, leftMenu.yPct, pendingClipImage.dataUrl, false)}
              className="w-full px-3.5 py-2 text-left hover:bg-teal-50 dark:hover:bg-teal-900/40 text-teal-700 dark:text-teal-300 font-bold flex items-center gap-2 cursor-pointer"
            >
              <ClipboardPaste size={14} />
              <span>Dán {pendingClipImage.id} vào vị trí này</span>
            </button>
          )}
          <button
            type="button"
            onClick={() => handlePasteFromClipboardAt(leftMenu.pageIndex, leftMenu.xPct, leftMenu.yPct)}
            className="w-full px-3.5 py-2 text-left hover:bg-slate-100 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 font-medium flex items-center gap-2 cursor-pointer"
          >
            <ClipboardPaste size={14} />
            <span>Dán ảnh từ Clipboard vào đây</span>
          </button>
        </div>
      )}
    </div>
  );
}
