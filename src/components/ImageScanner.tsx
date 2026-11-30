import React, { useState, useEffect, useRef, useCallback } from 'react';
import {
  ScanLine,
  Upload,
  Download,
  RotateCw,
  Trash2,
  ArrowUp,
  ArrowDown,
  Sparkles,
  FileText,
  Image as ImageIcon,
  Archive,
  RefreshCw,
  Maximize2,
  Columns2,
  Crop,
  Loader2,
  CheckCircle2,
  SlidersHorizontal,
  Plus,
} from 'lucide-react';
import {
  ScanFilterMode,
  ScanPageSize,
  QuadCorners,
  DEFAULT_CORNERS,
  processImageToScanDataUrl,
  buildScanPdfBlob,
  buildScanZipBlob,
  loadImageElement,
  renderRotatedCanvas,
  isFullFrameCorners,
  detectDocumentCorners,
} from '../utils/imageScanProcessor';

interface ScanPageItem {
  id: string;
  name: string;
  originalDataUrl: string;
  rotatedPreviewUrl: string;
  scannedPreviewUrl: string;
  mode: ScanFilterMode;
  brightness: number;
  contrast: number;
  saturation: number;
  rotation: 0 | 1 | 2 | 3;
  corners: QuadCorners;
  isProcessing: boolean;
}

const MODE_OPTIONS: { id: ScanFilterMode; label: string; desc: string }[] = [
  { id: 'magic_color', label: 'Scan Màu (Mặc định)', desc: 'Giữ màu mực/con dấu đỏ, khử ám màu & làm trắng nền' },
  { id: 'bw', label: 'Đen trắng (Tài liệu)', desc: 'Nền trắng tinh, chữ đen sắc nét' },
  { id: 'grayscale', label: 'Xám sạch', desc: 'Khử bóng nền, giữ nét bút chì/chữ mờ' },
  { id: 'original', label: 'Ảnh gốc', desc: 'Chỉ cắt thẳng/xoay, giữ nguyên màu' },
];

export default function ImageScanner() {
  const [pages, setPages] = useState<ScanPageItem[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [viewMode, setViewMode] = useState<'split' | 'scanned' | 'crop'>('split');
  const [pageSize, setPageSize] = useState<ScanPageSize>('a4');
  const [pdfFileName, setPdfFileName] = useState('Tai_lieu_scan');
  const [isExporting, setIsExporting] = useState(false);
  const [exportStatus, setExportStatus] = useState<string | null>(null);
  const [isDraggingFile, setIsDraggingFile] = useState(false);
  const [lockRectangle, setLockRectangle] = useState(true);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const cropBoxRef = useRef<HTMLDivElement>(null);
  const draggingCornerIdx = useRef<number | null>(null);
  const processTokenRef = useRef<Record<string, number>>({});

  const selectedPage = pages.find((p) => p.id === selectedId) || null;

  const triggerPreviewProcess = useCallback(
    async (page: ScanPageItem) => {
      const token = (processTokenRef.current[page.id] || 0) + 1;
      processTokenRef.current[page.id] = token;

      setPages((prev) =>
        prev.map((p) => (p.id === page.id ? { ...p, isProcessing: true } : p))
      );

      try {
        // Tạo ảnh gốc đã xoay để hiển thị khung kéo 4 góc
        const img = await loadImageElement(page.originalDataUrl);
        const rotCanvas = renderRotatedCanvas(img, page.rotation, 1200);
        const rotatedPreviewUrl = rotCanvas.toDataURL('image/jpeg', 0.88);

        const result = await processImageToScanDataUrl(
          page.originalDataUrl,
          {
            mode: page.mode,
            brightness: page.brightness,
            contrast: page.contrast,
            saturation: page.saturation,
            rotation: page.rotation,
            corners: page.corners,
            maxDimension: 1800,
          },
          'image/jpeg',
          0.93
        );

        if (processTokenRef.current[page.id] !== token) return;

        setPages((prev) =>
          prev.map((p) =>
            p.id === page.id
              ? {
                  ...p,
                  rotatedPreviewUrl,
                  scannedPreviewUrl: result.dataUrl,
                  isProcessing: false,
                }
              : p
          )
        );
      } catch (err) {
        console.error('Scan preview error:', err);
        if (processTokenRef.current[page.id] === token) {
          setPages((prev) =>
            prev.map((p) => (p.id === page.id ? { ...p, isProcessing: false } : p))
          );
        }
      }
    },
    []
  );

  const readFileAsDataUrl = (file: File): Promise<string> =>
    new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result));
      reader.onerror = () => reject(new Error('Lỗi đọc file ảnh'));
      reader.readAsDataURL(file);
    });

  const handleFilesSelected = useCallback(
    async (files: FileList | File[]) => {
      const imageFiles = Array.from(files).filter((f) =>
        f.type.startsWith('image/') || /\.(jpg|jpeg|png|webp|bmp)$/i.test(f.name)
      );
      if (imageFiles.length === 0) return;

      const newItems: ScanPageItem[] = [];
      for (const file of imageFiles) {
        const dataUrl = await readFileAsDataUrl(file);
        const autoCorners = await detectDocumentCorners(dataUrl, 0);
        const id = `${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
        newItems.push({
          id,
          name: file.name.replace(/\.[^.]+$/, ''),
          originalDataUrl: dataUrl,
          rotatedPreviewUrl: dataUrl,
          scannedPreviewUrl: '',
          mode: 'magic_color',
          brightness: 0,
          contrast: 10,
          saturation: 15,
          rotation: 0,
          corners: autoCorners,
          isProcessing: true,
        });
      }

      setPages((prev) => {
        const updated = [...prev, ...newItems];
        return updated;
      });
      setSelectedId((prev) => prev || newItems[0].id);

      // Xử lý preview cho các trang mới
      for (const item of newItems) {
        triggerPreviewProcess(item);
      }
    },
    [triggerPreviewProcess]
  );

  // Hỗ trợ dán ảnh trực tiếp bằng Ctrl+V
  useEffect(() => {
    const handlePaste = (e: ClipboardEvent) => {
      const items = e.clipboardData?.items;
      if (!items) return;
      const pastedFiles: File[] = [];
      for (let i = 0; i < items.length; i++) {
        if (items[i].type.startsWith('image/')) {
          const f = items[i].getAsFile();
          if (f) pastedFiles.push(f);
        }
      }
      if (pastedFiles.length > 0) {
        e.preventDefault();
        handleFilesSelected(pastedFiles);
      }
    };
    window.addEventListener('paste', handlePaste);
    return () => window.removeEventListener('paste', handlePaste);
  }, [handleFilesSelected]);

  const updateSelectedPage = (
    updater: (page: ScanPageItem) => ScanPageItem,
    reprocess = true
  ) => {
    if (!selectedId) return;
    let updatedItem: ScanPageItem | null = null;
    setPages((prev) =>
      prev.map((p) => {
        if (p.id !== selectedId) return p;
        updatedItem = updater(p);
        return updatedItem;
      })
    );
    if (reprocess && updatedItem) {
      triggerPreviewProcess(updatedItem);
    }
  };

  // Debounce nhỏ khi kéo thanh trượt hoặc kéo 4 góc để UI mượt
  const debounceTimerRef = useRef<number | null>(null);
  const updateSelectedDebounced = (updater: (page: ScanPageItem) => ScanPageItem) => {
    if (!selectedId) return;
    let updatedItem: ScanPageItem | null = null;
    setPages((prev) =>
      prev.map((p) => {
        if (p.id !== selectedId) return p;
        updatedItem = updater(p);
        return updatedItem;
      })
    );
    if (debounceTimerRef.current) window.clearTimeout(debounceTimerRef.current);
    debounceTimerRef.current = window.setTimeout(() => {
      if (updatedItem) triggerPreviewProcess(updatedItem);
    }, 120);
  };

  // Xử lý kéo 4 điểm góc trên ảnh gốc
  const handleCornerPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (draggingCornerIdx.current === null || !cropBoxRef.current || !selectedPage) return;
    const rect = cropBoxRef.current.getBoundingClientRect();
    const nx = Math.min(1, Math.max(0, (e.clientX - rect.left) / rect.width));
    const ny = Math.min(1, Math.max(0, (e.clientY - rect.top) / rect.height));
    const idx = draggingCornerIdx.current;

    updateSelectedDebounced((p) => {
      if (!lockRectangle) {
        const nextCorners = p.corners.map((pt, i) =>
          i === idx ? { x: nx, y: ny } : { ...pt }
        ) as QuadCorners;
        return { ...p, corners: nextCorners };
      }

      const c = p.corners.map((pt) => ({ ...pt })) as QuadCorners;
      const minGap = 0.05;
      if (idx === 0) {
        const cx = Math.min(nx, c[1].x - minGap);
        const cy = Math.min(ny, c[3].y - minGap);
        c[0] = { x: cx, y: cy };
        c[1].y = cy;
        c[3].x = cx;
      } else if (idx === 1) {
        const cx = Math.max(nx, c[0].x + minGap);
        const cy = Math.min(ny, c[2].y - minGap);
        c[1] = { x: cx, y: cy };
        c[0].y = cy;
        c[2].x = cx;
      } else if (idx === 2) {
        const cx = Math.max(nx, c[3].x + minGap);
        const cy = Math.max(ny, c[1].y + minGap);
        c[2] = { x: cx, y: cy };
        c[1].x = cx;
        c[3].y = cy;
      } else if (idx === 3) {
        const cx = Math.min(nx, c[2].x - minGap);
        const cy = Math.max(ny, c[0].y + minGap);
        c[3] = { x: cx, y: cy };
        c[0].x = cx;
        c[2].y = cy;
      }
      return { ...p, corners: c };
    });
  };

  const handleCornerPointerUp = () => {
    draggingCornerIdx.current = null;
  };

  const handleApplyToAll = () => {
    if (!selectedPage) return;
    const { mode, brightness, contrast, saturation } = selectedPage;
    const updatedList = pages.map((p) => ({
      ...p,
      mode,
      brightness,
      contrast,
      saturation,
      isProcessing: true,
    }));
    setPages(updatedList);
    updatedList.forEach((p) => triggerPreviewProcess(p));
    setExportStatus('Đã áp dụng bộ lọc cho tất cả trang!');
    setTimeout(() => setExportStatus(null), 2500);
  };

  const handleMovePage = (id: string, dir: -1 | 1) => {
    setPages((prev) => {
      const idx = prev.findIndex((p) => p.id === id);
      if (idx < 0) return prev;
      const target = idx + dir;
      if (target < 0 || target >= prev.length) return prev;
      const copy = [...prev];
      [copy[idx], copy[target]] = [copy[target], copy[idx]];
      return copy;
    });
  };

  const handleDeletePage = (id: string) => {
    setPages((prev) => {
      const next = prev.filter((p) => p.id !== id);
      if (selectedId === id) {
        setSelectedId(next[0]?.id || null);
      }
      return next;
    });
  };

  const triggerDownloadBlob = (blob: Blob, filename: string) => {
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const handleExportPdf = async () => {
    if (pages.length === 0) return;
    setIsExporting(true);
    setExportStatus('Đang xử lý độ phân giải cao & tạo file PDF...');
    try {
      const highResImages: { dataUrl: string; width: number; height: number }[] = [];
      for (let i = 0; i < pages.length; i++) {
        setExportStatus(`Đang scan trang ${i + 1}/${pages.length}...`);
        const p = pages[i];
        const res = await processImageToScanDataUrl(
          p.originalDataUrl,
          {
            mode: p.mode,
            brightness: p.brightness,
            contrast: p.contrast,
            saturation: p.saturation,
            rotation: p.rotation,
            corners: p.corners,
            maxDimension: 2600,
          },
          'image/jpeg',
          0.94
        );
        highResImages.push(res);
      }

      const pdfBlob = await buildScanPdfBlob(highResImages, pageSize);
      const safeName = (pdfFileName.trim() || 'Tai_lieu_scan').replace(/[\\/:*?"<>|]/g, '_');
      triggerDownloadBlob(pdfBlob, `${safeName}.pdf`);
      setExportStatus('Đã tải xuống file PDF Scan thành công!');
    } catch (err: any) {
      console.error(err);
      setExportStatus(`Lỗi xuất PDF: ${err?.message || 'Không xác định'}`);
    } finally {
      setIsExporting(false);
      setTimeout(() => setExportStatus(null), 3500);
    }
  };

  const handleExportSinglePng = async () => {
    if (!selectedPage) return;
    setIsExporting(true);
    setExportStatus('Đang xuất ảnh PNG sắc nét...');
    try {
      const res = await processImageToScanDataUrl(
        selectedPage.originalDataUrl,
        {
          mode: selectedPage.mode,
          brightness: selectedPage.brightness,
          contrast: selectedPage.contrast,
          saturation: selectedPage.saturation,
          rotation: selectedPage.rotation,
          corners: selectedPage.corners,
          maxDimension: 2400,
        },
        'image/png',
        1
      );
      const byteRes = await fetch(res.dataUrl);
      const blob = await byteRes.blob();
      triggerDownloadBlob(blob, `${selectedPage.name}_scan.png`);
      setExportStatus('Đã tải xuống ảnh PNG!');
    } catch (err: any) {
      setExportStatus(`Lỗi xuất ảnh: ${err?.message || 'Không xác định'}`);
    } finally {
      setIsExporting(false);
      setTimeout(() => setExportStatus(null), 3000);
    }
  };

  const handleExportZip = async () => {
    if (pages.length === 0) return;
    setIsExporting(true);
    setExportStatus('Đang đóng gói tất cả ảnh scan thành ZIP...');
    try {
      const list: { dataUrl: string; filename: string }[] = [];
      for (let i = 0; i < pages.length; i++) {
        setExportStatus(`Đang xử lý trang ${i + 1}/${pages.length}...`);
        const p = pages[i];
        const res = await processImageToScanDataUrl(
          p.originalDataUrl,
          {
            mode: p.mode,
            brightness: p.brightness,
            contrast: p.contrast,
            saturation: p.saturation,
            rotation: p.rotation,
            corners: p.corners,
            maxDimension: 2200,
          },
          'image/png',
          1
        );
        list.push({
          dataUrl: res.dataUrl,
          filename: `Trang_${String(i + 1).padStart(2, '0')}_${p.name}_scan.png`,
        });
      }
      const zipBlob = await buildScanZipBlob(list);
      const safeName = (pdfFileName.trim() || 'Tai_lieu_scan').replace(/[\\/:*?"<>|]/g, '_');
      triggerDownloadBlob(zipBlob, `${safeName}_images.zip`);
      setExportStatus('Đã tải xuống file ZIP thành công!');
    } catch (err: any) {
      setExportStatus(`Lỗi xuất ZIP: ${err?.message || 'Không xác định'}`);
    } finally {
      setIsExporting(false);
      setTimeout(() => setExportStatus(null), 3500);
    }
  };

  return (
    <div className="space-y-4">
      <input
        ref={fileInputRef}
        type="file"
        accept="image/*"
        multiple
        className="hidden"
        onChange={(e) => {
          if (e.target.files) handleFilesSelected(e.target.files);
          e.target.value = '';
        }}
      />

      {/* Header */}
      <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 p-4 flex flex-wrap items-center justify-between gap-3 shadow-xs">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-teal-50 dark:bg-teal-900/30 border border-teal-200 dark:border-teal-800 flex items-center justify-center text-teal-600 dark:text-teal-400">
            <ScanLine size={20} />
          </div>
          <div>
            <h2 className="text-base font-bold text-slate-900 dark:text-slate-100 flex items-center gap-2">
              Biến Ảnh Chụp Thành File Scan
              <span className="text-[11px] font-semibold px-2 py-0.5 rounded-full bg-emerald-50 dark:bg-emerald-900/30 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800">
                Offline 100%
              </span>
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Khử bóng, làm nền trắng sạch, nắn thẳng 4 góc giấy chụp nghiêng và xuất PDF nhiều trang hoặc ảnh PNG.
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg text-xs font-semibold bg-teal-600 hover:bg-teal-700 text-white transition-colors shadow-xs cursor-pointer"
          >
            <Upload size={15} />
            {pages.length === 0 ? 'Chọn ảnh chụp' : 'Thêm ảnh'}
          </button>
        </div>
      </div>

      {/* Empty State / Drop Zone */}
      {pages.length === 0 ? (
        <div
          onDragOver={(e) => {
            e.preventDefault();
            setIsDraggingFile(true);
          }}
          onDragLeave={() => setIsDraggingFile(false)}
          onDrop={(e) => {
            e.preventDefault();
            setIsDraggingFile(false);
            if (e.dataTransfer.files) handleFilesSelected(e.dataTransfer.files);
          }}
          onClick={() => fileInputRef.current?.click()}
          className={`border-2 border-dashed rounded-2xl p-12 text-center cursor-pointer transition-all ${
            isDraggingFile
              ? 'border-teal-500 bg-teal-50/70 dark:bg-teal-900/20'
              : 'border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 hover:border-teal-400 hover:bg-slate-50 dark:hover:bg-slate-800/60'
          }`}
        >
          <div className="w-16 h-16 mx-auto mb-4 rounded-2xl bg-teal-50 dark:bg-teal-900/30 flex items-center justify-center text-teal-600 dark:text-teal-400">
            <ScanLine size={32} />
          </div>
          <h3 className="text-base font-bold text-slate-800 dark:text-slate-100 mb-1">
            Kéo thả ảnh chụp tài liệu vào đây hoặc nhấn để chọn
          </h3>
          <p className="text-xs text-slate-500 dark:text-slate-400 max-w-md mx-auto">
            Hỗ trợ chọn nhiều ảnh cùng lúc (JPG, PNG, WEBP) hoặc nhấn <kbd className="px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 font-mono text-[11px]">Ctrl+V</kbd> để dán ảnh trực tiếp.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
          {/* Cột trái: Danh sách trang */}
          <div className="lg:col-span-3 bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 p-3 flex flex-col gap-3 max-h-[760px]">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold uppercase tracking-wide text-slate-500 dark:text-slate-400">
                Danh sách trang ({pages.length})
              </span>
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="inline-flex items-center gap-1 text-xs font-semibold text-teal-600 hover:text-teal-700 dark:text-teal-400 cursor-pointer"
              >
                <Plus size={14} /> Thêm
              </button>
            </div>

            <div className="flex-1 overflow-y-auto space-y-2 pr-1">
              {pages.map((p, idx) => {
                const isSelected = p.id === selectedId;
                return (
                  <div
                    key={p.id}
                    onClick={() => setSelectedId(p.id)}
                    className={`group rounded-lg border p-2 cursor-pointer transition-all ${
                      isSelected
                        ? 'border-teal-500 bg-teal-50/60 dark:bg-teal-900/20 ring-1 ring-teal-500/40'
                        : 'border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700'
                    }`}
                  >
                    <div className="flex gap-2.5 items-center">
                      <div className="w-12 h-16 rounded bg-slate-100 dark:bg-slate-800 overflow-hidden shrink-0 border border-slate-200 dark:border-slate-700 flex items-center justify-center">
                        {p.scannedPreviewUrl || p.rotatedPreviewUrl ? (
                          <img
                            src={p.scannedPreviewUrl || p.rotatedPreviewUrl}
                            alt={p.name}
                            className="w-full h-full object-cover"
                          />
                        ) : (
                          <Loader2 size={16} className="animate-spin text-teal-600" />
                        )}
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="text-xs font-bold text-slate-800 dark:text-slate-100 truncate">
                          Trang {idx + 1}
                        </div>
                        <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                          {p.name}
                        </div>
                        <div className="flex items-center gap-1 mt-1.5">
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              handleMovePage(p.id, -1);
                            }}
                            disabled={idx === 0}
                            className="p-1 rounded hover:bg-slate-200/70 dark:hover:bg-slate-700 disabled:opacity-30 cursor-pointer"
                            title="Đưa lên"
                          >
                            <ArrowUp size={12} />
                          </button>
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              handleMovePage(p.id, 1);
                            }}
                            disabled={idx === pages.length - 1}
                            className="p-1 rounded hover:bg-slate-200/70 dark:hover:bg-slate-700 disabled:opacity-30 cursor-pointer"
                            title="Đưa xuống"
                          >
                            <ArrowDown size={12} />
                          </button>
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              handleDeletePage(p.id);
                            }}
                            className="p-1 rounded hover:bg-rose-100 dark:hover:bg-rose-900/40 text-rose-600 ml-auto cursor-pointer"
                            title="Xóa trang"
                          >
                            <Trash2 size={12} />
                          </button>
                        </div>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Xuất file */}
            <div className="border-t border-slate-200 dark:border-slate-800 pt-3 space-y-2.5">
              <div>
                <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-1">
                  Tên file xuất
                </label>
                <input
                  type="text"
                  value={pdfFileName}
                  onChange={(e) => setPdfFileName(e.target.value)}
                  placeholder="Tai_lieu_scan"
                  className="w-full px-2.5 py-1.5 text-xs rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-800 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-teal-500"
                />
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-1">
                  Khổ giấy PDF
                </label>
                <select
                  value={pageSize}
                  onChange={(e) => setPageSize(e.target.value as ScanPageSize)}
                  className="w-full px-2.5 py-1.5 text-xs rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-800 dark:text-slate-100"
                >
                  <option value="a4">Chuẩn A4 (Tự xoay ngang/dọc)</option>
                  <option value="letter">Chuẩn Letter</option>
                  <option value="fit">Vừa khít kích thước ảnh</option>
                </select>
              </div>

              <button
                type="button"
                disabled={isExporting}
                onClick={handleExportPdf}
                className="w-full inline-flex items-center justify-center gap-2 px-3 py-2.5 rounded-lg text-xs font-bold bg-teal-600 hover:bg-teal-700 disabled:opacity-60 text-white transition-colors shadow-xs cursor-pointer"
              >
                {isExporting ? <Loader2 size={15} className="animate-spin" /> : <FileText size={15} />}
                Tải File Scan PDF ({pages.length} trang)
              </button>

              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  disabled={isExporting || !selectedPage}
                  onClick={handleExportSinglePng}
                  className="inline-flex items-center justify-center gap-1.5 px-2.5 py-2 rounded-lg text-[11px] font-semibold border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 cursor-pointer"
                >
                  <ImageIcon size={13} /> Ảnh PNG
                </button>
                <button
                  type="button"
                  disabled={isExporting}
                  onClick={handleExportZip}
                  className="inline-flex items-center justify-center gap-1.5 px-2.5 py-2 rounded-lg text-[11px] font-semibold border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 cursor-pointer"
                >
                  <Archive size={13} /> Tất cả (.ZIP)
                </button>
              </div>

              {exportStatus && (
                <div className="flex items-center gap-1.5 text-[11px] text-teal-700 dark:text-teal-300 bg-teal-50 dark:bg-teal-900/30 px-2.5 py-1.5 rounded-lg border border-teal-200 dark:border-teal-800">
                  <CheckCircle2 size={13} className="shrink-0" />
                  <span>{exportStatus}</span>
                </div>
              )}
            </div>
          </div>

          {/* Cột phải: Bảng điều khiển lọc & Xem trước */}
          <div className="lg:col-span-9 space-y-4">
            {selectedPage && (
              <>
                {/* Thanh công cụ chế độ lọc & tinh chỉnh */}
                <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 p-3.5 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-1.5">
                      {MODE_OPTIONS.map((m) => (
                        <button
                          key={m.id}
                          type="button"
                          onClick={() => updateSelectedPage((p) => ({ ...p, mode: m.id }))}
                          title={m.desc}
                          className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
                            selectedPage.mode === m.id
                              ? 'bg-teal-600 text-white shadow-xs'
                              : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700'
                          }`}
                        >
                          {m.label}
                        </button>
                      ))}
                    </div>

                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => {
                          const nextLock = !lockRectangle;
                          setLockRectangle(nextLock);
                          if (nextLock && selectedPage) {
                            const xs = selectedPage.corners.map((pt) => pt.x);
                            const ys = selectedPage.corners.map((pt) => pt.y);
                            const x1 = Math.min(...xs);
                            const x2 = Math.max(...xs);
                            const y1 = Math.min(...ys);
                            const y2 = Math.max(...ys);
                            updateSelectedPage((p) => ({
                              ...p,
                              corners: [
                                { x: x1, y: y1 },
                                { x: x2, y: y1 },
                                { x: x2, y: y2 },
                                { x: x1, y: y2 },
                              ],
                            }));
                          }
                        }}
                        className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium border cursor-pointer ${
                          lockRectangle
                            ? 'border-teal-500 bg-teal-50 dark:bg-teal-900/30 text-teal-700 dark:text-teal-300'
                            : 'border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200'
                        }`}
                        title="Giữ khung cắt luôn là hình chữ nhật vuông vắn"
                      >
                        {lockRectangle ? 'Khung chữ nhật' : '4 góc tự do'}
                      </button>

                      <button
                        type="button"
                        onClick={async () => {
                          if (!selectedPage) return;
                          const detected = await detectDocumentCorners(
                            selectedPage.originalDataUrl,
                            selectedPage.rotation
                          );
                          updateSelectedPage((p) => ({ ...p, corners: detected }));
                        }}
                        className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200 cursor-pointer"
                        title="Tự động nhận diện 4 góc trang giấy"
                      >
                        <Crop size={14} /> Tự cắt viền
                      </button>

                      <button
                        type="button"
                        onClick={() =>
                          updateSelectedPage((p) => ({
                            ...p,
                            rotation: (((p.rotation + 1) % 4) as 0 | 1 | 2 | 3),
                          }))
                        }
                        className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200 cursor-pointer"
                        title="Xoay ảnh 90°"
                      >
                        <RotateCw size={14} /> Xoay 90°
                      </button>

                      {!isFullFrameCorners(selectedPage.corners) && (
                        <button
                          type="button"
                          onClick={() =>
                            updateSelectedPage((p) => ({
                              ...p,
                              corners: DEFAULT_CORNERS.map((pt) => ({ ...pt })) as QuadCorners,
                            }))
                          }
                          className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200 cursor-pointer"
                        >
                          <RefreshCw size={13} /> Đặt lại 4 góc
                        </button>
                      )}

                      {pages.length > 1 && (
                        <button
                          type="button"
                          onClick={handleApplyToAll}
                          className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-semibold bg-indigo-50 dark:bg-indigo-900/30 text-indigo-700 dark:text-indigo-300 border border-indigo-200 dark:border-indigo-800 hover:bg-indigo-100 cursor-pointer"
                        >
                          <Sparkles size={13} /> Áp dụng tất cả
                        </button>
                      )}
                    </div>
                  </div>

                  {/* Thanh trượt & Chế độ xem */}
                  <div className="flex flex-wrap items-center gap-4 pt-2 border-t border-slate-100 dark:border-slate-800">
                    <div className="flex items-center gap-2 flex-1 min-w-[200px]">
                      <SlidersHorizontal size={14} className="text-slate-400 shrink-0" />
                      <span className="text-xs font-medium text-slate-600 dark:text-slate-300 whitespace-nowrap">
                        Lọc nền / Sáng ({selectedPage.brightness > 0 ? `+${selectedPage.brightness}` : selectedPage.brightness})
                      </span>
                      <input
                        type="range"
                        min={-40}
                        max={40}
                        value={selectedPage.brightness}
                        onChange={(e) => {
                          const val = Number(e.target.value);
                          updateSelectedDebounced((p) => ({ ...p, brightness: val }));
                        }}
                        className="w-full accent-teal-600 cursor-pointer"
                      />
                    </div>

                    <div className="flex items-center gap-2 flex-1 min-w-[180px]">
                      <span className="text-xs font-medium text-slate-600 dark:text-slate-300 whitespace-nowrap">
                        Tương phản ({selectedPage.contrast > 0 ? `+${selectedPage.contrast}` : selectedPage.contrast})
                      </span>
                      <input
                        type="range"
                        min={-30}
                        max={50}
                        value={selectedPage.contrast}
                        onChange={(e) => {
                          const val = Number(e.target.value);
                          updateSelectedDebounced((p) => ({ ...p, contrast: val }));
                        }}
                        className="w-full accent-teal-600 cursor-pointer"
                      />
                    </div>

                    {selectedPage.mode === 'magic_color' && (
                      <div className="flex items-center gap-2 flex-1 min-w-[180px]">
                        <span className="text-xs font-medium text-slate-600 dark:text-slate-300 whitespace-nowrap">
                          Độ rực màu ({selectedPage.saturation > 0 ? `+${selectedPage.saturation}` : selectedPage.saturation})
                        </span>
                        <input
                          type="range"
                          min={-30}
                          max={50}
                          value={selectedPage.saturation}
                          onChange={(e) => {
                            const val = Number(e.target.value);
                            updateSelectedDebounced((p) => ({ ...p, saturation: val }));
                          }}
                          className="w-full accent-teal-600 cursor-pointer"
                        />
                      </div>
                    )}

                    <div className="flex items-center bg-slate-100 dark:bg-slate-800 rounded-lg p-0.5 text-xs">
                      <button
                        type="button"
                        onClick={() => setViewMode('split')}
                        className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-md font-medium cursor-pointer ${
                          viewMode === 'split'
                            ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-xs'
                            : 'text-slate-600 dark:text-slate-400'
                        }`}
                      >
                        <Columns2 size={13} /> Song song
                      </button>
                      <button
                        type="button"
                        onClick={() => setViewMode('crop')}
                        className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-md font-medium cursor-pointer ${
                          viewMode === 'crop'
                            ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-xs'
                            : 'text-slate-600 dark:text-slate-400'
                        }`}
                      >
                        <Crop size={13} /> Cắt 4 góc
                      </button>
                      <button
                        type="button"
                        onClick={() => setViewMode('scanned')}
                        className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-md font-medium cursor-pointer ${
                          viewMode === 'scanned'
                            ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-xs'
                            : 'text-slate-600 dark:text-slate-400'
                        }`}
                      >
                        <Maximize2 size={13} /> Kết quả Scan
                      </button>
                    </div>
                  </div>
                </div>

                {/* Khu vực hiển thị ảnh */}
                <div
                  className={`grid gap-4 ${
                    viewMode === 'split' ? 'grid-cols-1 md:grid-cols-2' : 'grid-cols-1'
                  }`}
                >
                  {(viewMode === 'split' || viewMode === 'crop') && (
                    <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 p-3 flex flex-col">
                      <div className="flex items-center justify-between mb-2">
                        <span className="text-xs font-bold text-slate-700 dark:text-slate-200">
                          Ảnh gốc (Kéo 4 chấm tròn để căn thẳng trang giấy)
                        </span>
                      </div>
                      <div className="flex-1 flex items-center justify-center bg-slate-100 dark:bg-slate-950 rounded-lg p-3 overflow-hidden min-h-[380px]">
                        <div
                          ref={cropBoxRef}
                          onPointerMove={handleCornerPointerMove}
                          onPointerUp={handleCornerPointerUp}
                          onPointerLeave={handleCornerPointerUp}
                          className="relative inline-block select-none touch-none max-w-full"
                        >
                          <img
                            src={selectedPage.rotatedPreviewUrl}
                            alt="Ảnh gốc"
                            draggable={false}
                            className="max-h-[540px] w-auto block rounded pointer-events-none"
                          />
                          {/* SVG khung tứ giác */}
                          <svg
                            viewBox="0 0 100 100"
                            preserveAspectRatio="none"
                            className="absolute inset-0 w-full h-full pointer-events-none"
                          >
                            <polygon
                              points={selectedPage.corners
                                .map((pt) => `${pt.x * 100},${pt.y * 100}`)
                                .join(' ')}
                              fill="rgba(20, 184, 166, 0.12)"
                              stroke="#0d9488"
                              strokeWidth="0.7"
                              vectorEffect="non-scaling-stroke"
                            />
                          </svg>
                          {/* 4 nút kéo góc */}
                          {selectedPage.corners.map((pt, idx) => (
                            <div
                              key={idx}
                              onPointerDown={(e) => {
                                e.preventDefault();
                                (e.currentTarget as HTMLElement).releasePointerCapture?.(e.pointerId);
                                draggingCornerIdx.current = idx;
                              }}
                              style={{
                                left: `${pt.x * 100}%`,
                                top: `${pt.y * 100}%`,
                              }}
                              className="absolute -translate-x-1/2 -translate-y-1/2 w-5 h-5 rounded-full bg-teal-500 border-2 border-white shadow-md cursor-grab active:cursor-grabbing hover:scale-125 transition-transform"
                              title="Kéo để căn góc giấy"
                            />
                          ))}
                        </div>
                      </div>
                    </div>
                  )}

                  {(viewMode === 'split' || viewMode === 'scanned') && (
                    <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 p-3 flex flex-col">
                      <div className="flex items-center justify-between mb-2">
                        <span className="text-xs font-bold text-slate-700 dark:text-slate-200 flex items-center gap-2">
                          Kết quả sau khi Scan
                          {selectedPage.isProcessing && (
                            <span className="inline-flex items-center gap-1 text-[11px] font-normal text-teal-600">
                              <Loader2 size={12} className="animate-spin" /> Đang xử lý...
                            </span>
                          )}
                        </span>
                        <button
                          type="button"
                          onClick={handleExportSinglePng}
                          className="inline-flex items-center gap-1 text-xs font-semibold text-teal-600 hover:text-teal-700 cursor-pointer"
                        >
                          <Download size={13} /> Lưu ảnh này
                        </button>
                      </div>
                      <div className="flex-1 flex items-center justify-center bg-slate-100 dark:bg-slate-950 rounded-lg p-3 overflow-hidden min-h-[380px]">
                        {selectedPage.scannedPreviewUrl ? (
                          <img
                            src={selectedPage.scannedPreviewUrl}
                            alt="Ảnh Scan"
                            className="max-h-[540px] w-auto block rounded shadow-md bg-white"
                          />
                        ) : (
                          <div className="flex flex-col items-center gap-2 text-slate-400">
                            <Loader2 size={24} className="animate-spin text-teal-600" />
                            <span className="text-xs">Đang tạo bản xem trước Scan...</span>
                          </div>
                        )}
                      </div>
                    </div>
                  )}
                </div>
              </>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
