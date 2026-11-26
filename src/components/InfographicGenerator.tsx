import React, { useState, useRef } from 'react';
import {
  Upload,
  FileText,
  Sparkles,
  Download,
  Copy,
  Check,
  ExternalLink,
  AlertCircle,
  Loader2,
  X,
  CheckCircle2,
  Maximize2,
  Palette,
  Edit3,
  Layers,
  BookOpen,
  HelpCircle,
  Lightbulb,
  CheckCircle,
  AlertTriangle,
  ArrowRight,
  Printer,
  RotateCcw
} from 'lucide-react';
import { toPng, toBlob } from 'html-to-image';
import MathJaxRenderer from './MathJaxRenderer';

interface Props {
  apiKey: string;
  model: string;
}

export interface InfographicData {
  title: string;
  subtitle: string;
  gradeSubject?: string;
  badge?: string;
  coreTakeaway: string;
  concepts: {
    term: string;
    definition: string;
    badge?: string;
  }[];
  formulas: {
    name: string;
    latex: string;
    note?: string;
    condition?: string;
  }[];
  steps: {
    step: number;
    title: string;
    desc: string;
  }[];
  example?: {
    problem: string;
    solution: string;
  };
  tips: string[];
  pitfalls: string[];
}

export type ThemePalette = 'teal' | 'indigo' | 'amber' | 'purple';

export default function InfographicGenerator({ apiKey, model }: Props) {
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [fileBase64, setFileBase64] = useState<string>('');
  const [extraNotes, setExtraNotes] = useState<string>('');
  const [palette, setPalette] = useState<ThemePalette>('teal');
  const [viewMode, setViewMode] = useState<'visual' | 'edit'>('visual');

  const [isProcessing, setIsProcessing] = useState<boolean>(false);
  const [statusMessage, setStatusMessage] = useState<string>('');
  const [error, setError] = useState<string>('');
  const [copied, setCopied] = useState<boolean>(false);
  const [copiedImage, setCopiedImage] = useState<boolean>(false);
  const [isModalOpen, setIsModalOpen] = useState<boolean>(false);
  const [isExportingImage, setIsExportingImage] = useState<boolean>(false);

  // Dữ liệu Infographic đã tạo
  const [infographicData, setInfographicData] = useState<InfographicData | null>(null);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const infographicRef = useRef<HTMLDivElement>(null);
  const modalInfographicRef = useRef<HTMLDivElement>(null);

  // Xử lý nạp file
  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      const file = e.target.files[0];
      await processSelectedFile(file);
    }
  };

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
  };

  const handleDrop = async (e: React.DragEvent) => {
    e.preventDefault();
    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
      const file = e.dataTransfer.files[0];
      await processSelectedFile(file);
    }
  };

  const processSelectedFile = async (file: File) => {
    const validExtensions = ['.pdf', '.docx', '.png', '.jpg', '.jpeg'];
    const lowerName = file.name.toLowerCase();
    const isValid = validExtensions.some(ext => lowerName.endsWith(ext));

    if (!isValid) {
      setError('Vui lòng chọn file PDF, Word (.docx) hoặc Ảnh (PNG/JPG).');
      return;
    }

    try {
      setError('');
      setSelectedFile(file);

      const reader = new FileReader();
      reader.onload = () => {
        const result = reader.result?.toString().split(',')[1] || '';
        setFileBase64(result);
      };
      reader.readAsDataURL(file);
    } catch (err: any) {
      setError('Không thể đọc file: ' + err.message);
    }
  };

  const handleRemoveFile = () => {
    setSelectedFile(null);
    setFileBase64('');
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  // Xóa làm lại toàn bộ
  const handleReset = () => {
    setSelectedFile(null);
    setFileBase64('');
    setExtraNotes('');
    setPalette('teal');
    setViewMode('visual');
    setInfographicData(null);
    setError('');
    setStatusMessage('');
    setCopied(false);
    setCopiedImage(false);
    setIsModalOpen(false);
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  // Kích hoạt AI tạo Infographic từ File PDF
  const handleGenerateInfographic = async () => {
    if (!selectedFile && !extraNotes.trim()) {
      setError('Vui lòng tải lên file PDF bài học (hoặc nhập nội dung bài học).');
      return;
    }

    setIsProcessing(true);
    setError('');
    setStatusMessage('Đang chuẩn bị dữ liệu bài học...');

    try {
      const systemPrompt = `Bạn là một Chuyên gia Thiết kế Thông tin Giáo dục (Educational Infographic Designer) và Giảng viên Sư phạm xuất sắc.
Nhiệm vụ: Hãy phân tích TOÀN BỘ tài liệu bài học đính kèm (file PDF hoặc văn bản) và trích xuất cô đọng thành CẤU TRÚC INFOGRAPHIC TRỰC QUAN BÀI HỌC.

[QUY TẮC CỐT LÕI - TUYỆT ĐỐI KHÔNG SÁNG TÁC]:
1. CHỈ SỬ DỤNG 100% KIẾN THỨC CÓ TRONG TÀI LIỆU ĐƯỢC CUNG CẤP.
2. Infographic đòi hỏi tính SÚC TÍCH, TRỰC QUAN, CÔ ĐỌNG: không viết đoạn văn dài lê thê, hãy biến thành các gạch đầu dòng, công thức, quy trình từng bước.
3. CÔNG THỨC TOÁN: Mọi công thức Toán bắt buộc bọc trong dấu '$...$' (inline) hoặc '$$...$$' (khối) chuẩn KaTeX/LaTeX.

[ĐỊNH DẠNG ĐẦU RA BẮT BUỘC]:
Trả về DUY NHẤT một chuỗi JSON hợp lệ (không kèm theo lời chào hay giải thích nào khác ngoài khối \`\`\`json ... \`\`\`), theo đúng cấu trúc sau:
{
  "title": "Tên bài học chính xác lấy từ tài liệu",
  "subtitle": "Chủ đề / Khối kiến thức / Khái quát bài học",
  "gradeSubject": "Toán học (hoặc phân môn trong tài liệu)",
  "badge": "INFOGRAPHIC TỔNG HỢP KIẾN THỨC",
  "coreTakeaway": "1-2 câu tóm tắt tư tưởng cốt lõi nhất của bài học mà học sinh bắt buộc phải ghi nhớ",
  "concepts": [
    {
      "term": "Tên khái niệm / định nghĩa 1",
      "definition": "Định nghĩa súc tích, dễ nhớ từ tài liệu",
      "badge": "Trọng tâm"
    },
    {
      "term": "Tên khái niệm / định nghĩa 2",
      "definition": "Định nghĩa súc tích từ tài liệu",
      "badge": "Cốt lõi"
    }
  ],
  "formulas": [
    {
      "name": "Tên công thức / định lý 1",
      "latex": "$...$",
      "note": "Ý nghĩa các đại lượng / cách nhớ nhanh",
      "condition": "Điều kiện áp dụng (nếu có)"
    }
  ],
  "steps": [
    {
      "step": 1,
      "title": "Tên bước 1",
      "desc": "Mô tả hành động của bước 1"
    },
    {
      "step": 2,
      "title": "Tên bước 2",
      "desc": "Mô tả hành động của bước 2"
    }
  ],
  "example": {
    "problem": "Một bài toán hoặc ví dụ tiêu biểu từ tài liệu",
    "solution": "Các bước giải ngắn gọn, rõ ràng"
  },
  "tips": [
    "Mẹo giải nhanh hoặc kinh nghiệm thực chiến 1",
    "Mẹo giải nhanh 2"
  ],
  "pitfalls": [
    "Sai lầm học sinh hay mắc phải 1 (kèm cách tránh)",
    "Bẫy đề thi hoặc điều kiện hay bị quên 2"
  ]
}`;

      let rawResponse = '';

      // Danh sách các model để tự động chuyển đổi nếu một model bị quá tải (503 / High demand)
      const candidateModels = Array.from(new Set([
        model || 'gemini-2.5-flash',
        'gemini-2.5-flash',
        'gemini-2.0-flash',
        'gemini-1.5-flash',
        'gemini-3-flash-preview',
        'gemini-3-pro-preview'
      ])).filter(Boolean);

      // Trường hợp 1: Có file đính kèm (PDF / Word / Ảnh)
      if (selectedFile && fileBase64) {
        setStatusMessage('AI đang phân tích file PDF và thiết kế infographic...');

        if (apiKey && apiKey.trim()) {
          const mimeType = selectedFile.type || (selectedFile.name.toLowerCase().endsWith('.pdf') ? 'application/pdf' : 'image/jpeg');
          let lastErr: any = null;

          for (let i = 0; i < candidateModels.length; i++) {
            const currentModel = candidateModels[i];
            try {
              if (i > 0) {
                setStatusMessage(`Mô hình trước đó đang quá tải, hệ thống đang tự động chuyển sang ${currentModel}...`);
              }

              const url = `https://generativelanguage.googleapis.com/v1beta/models/${currentModel}:generateContent?key=${apiKey.trim()}`;

              const response = await fetch(url, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                  contents: [{
                    parts: [
                      { text: systemPrompt + (extraNotes.trim() ? `\n\nYêu cầu bổ sung của giáo viên:\n${extraNotes}` : '') },
                      { inlineData: { mimeType, data: fileBase64 } }
                    ]
                  }],
                  generationConfig: { temperature: 0.2 }
                })
              });

              if (!response.ok) {
                const errJson = await response.json().catch(() => ({}));
                const errMsg = errJson.error?.message || `Lỗi API: HTTP ${response.status}`;
                throw new Error(errMsg);
              }

              const data = await response.json();
              rawResponse = data.candidates?.[0]?.content?.parts?.[0]?.text || '';
              if (rawResponse) {
                lastErr = null;
                break;
              }
            } catch (err: any) {
              console.warn(`Lỗi khi gọi model ${currentModel}:`, err.message || err);
              lastErr = err;
              if (i < candidateModels.length - 1) {
                await new Promise(r => setTimeout(r, 600));
                continue;
              }
            }
          }

          if (!rawResponse && lastErr) {
            throw new Error(
              lastErr.message?.includes('high demand') || lastErr.message?.includes('503')
                ? 'Máy chủ AI Google đang tạm thời quá tải tại thời điểm này. Bạn vui lòng bấm nút "Tạo Infographic" thử lại sau vài giây hoặc chọn "Gemini 2.5 Flash" ở phần Cấu hình.'
                : lastErr.message || 'Lỗi khi kết nối đến AI.'
            );
          }

        } else {
          // Gọi qua proxy server /api/convert-pdf
          const mimeType = selectedFile.type || (selectedFile.name.toLowerCase().endsWith('.pdf') ? 'application/pdf' : 'image/jpeg');
          const res = await fetch('/api/convert-pdf', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              files: [{ base64: fileBase64, mimeType }],
              parsingMode: 'infographic',
              customPrompt: systemPrompt + (extraNotes.trim() ? `\n\nYêu cầu bổ sung:\n${extraNotes}` : ''),
              model: model || 'gemini-2.5-flash',
              apiKey: apiKey
            })
          });

          if (!res.ok) {
            const errData = await res.json().catch(() => ({}));
            throw new Error(errData.error || `Lỗi máy chủ: HTTP ${res.status}`);
          }

          const data = await res.json();
          rawResponse = data.text || '';
        }

      } else {
        // Trường hợp 2: Không có file, chỉ có ghi chú văn bản
        setStatusMessage('AI đang phân tích nội dung văn bản và thiết kế infographic...');
        let lastErr: any = null;

        for (let i = 0; i < candidateModels.length; i++) {
          const currentModel = candidateModels[i];
          try {
            if (i > 0) {
              setStatusMessage(`Mô hình trước đó đang quá tải, hệ thống đang tự động chuyển sang ${currentModel}...`);
            }
            const res = await fetch('/api/gemini', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({
                prompt: systemPrompt + `\n\n[NỘI DUNG TÀI LIỆU CUNG CẤP]:\n${extraNotes}`,
                model: currentModel,
                apiKey: apiKey
              })
            });

            if (!res.ok) {
              const errData = await res.json().catch(() => ({}));
              throw new Error(errData.error || `Lỗi máy chủ: HTTP ${res.status}`);
            }

            const data = await res.json();
            rawResponse = data.text || '';
            if (rawResponse) {
              lastErr = null;
              break;
            }
          } catch (err: any) {
            lastErr = err;
            if (i < candidateModels.length - 1) {
              await new Promise(r => setTimeout(r, 600));
              continue;
            }
          }
        }

        if (!rawResponse && lastErr) {
          throw new Error(lastErr.message || 'Lỗi khi kết nối đến AI.');
        }
      }

      // Xử lý bóc tách khối JSON từ phản hồi của AI
      let cleanedJson = rawResponse.trim();
      const jsonMatch = cleanedJson.match(/```(?:json)?\s*([\s\S]*?)\s*```/i);
      if (jsonMatch) {
        cleanedJson = jsonMatch[1].trim();
      }

      const parsed: InfographicData = JSON.parse(cleanedJson);
      setInfographicData(parsed);

    } catch (err: any) {
      console.error('Error generating infographic:', err);
      setError(err.message || 'Đã có lỗi xảy ra khi tạo Infographic.');
    } finally {
      setIsProcessing(false);
    }
  };

  // Lấy phần tử DOM chứa infographic an toàn
  const getInfographicElement = (targetRef?: React.RefObject<HTMLDivElement | null>): HTMLElement | null => {
    return targetRef?.current
      || (modalInfographicRef.current && isModalOpen ? modalInfographicRef.current : null)
      || infographicRef.current
      || (document.getElementById('modal-infographic-container') as HTMLElement | null)
      || (document.getElementById('printable-infographic-container') as HTMLElement | null);
  };

  // Helper chuyển đổi node DOM sang dataURL an toàn với fallback skipFonts
  const renderToPngDataUrl = async (el: HTMLElement): Promise<string> => {
    try {
      return await toPng(el, {
        quality: 0.98,
        pixelRatio: 2,
        backgroundColor: '#ffffff',
        cacheBust: true,
      });
    } catch (firstErr) {
      console.warn('Lần render 1 gặp lỗi font, tự động thử lại với skipFonts:', firstErr);
      return await toPng(el, {
        quality: 0.98,
        pixelRatio: 2,
        backgroundColor: '#ffffff',
        skipFonts: true,
      });
    }
  };

  // Xuất ảnh PNG độ nét cao (2x DPI)
  const handleExportPng = async (targetRef?: React.RefObject<HTMLDivElement | null>) => {
    const el = getInfographicElement(targetRef);
    if (!el || !infographicData) {
      setError('Không tìm thấy khung nội dung Infographic để xuất ảnh.');
      return;
    }

    try {
      setIsExportingImage(true);
      setError('');
      const imgData = await renderToPngDataUrl(el);

      const link = document.createElement('a');
      const safeName = (infographicData.title || 'infographic_bai_hoc').replace(/[\\/:*?"<>|\s]+/g, '_');
      link.download = `${safeName}_infographic.png`;
      link.href = imgData;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
    } catch (err: any) {
      console.error('Export PNG error:', err);
      setError('Lỗi khi xuất ảnh PNG: ' + (err.message || 'Không thể tạo ảnh'));
    } finally {
      setIsExportingImage(false);
    }
  };

  // Sao chép trực tiếp ảnh PNG vào Clipboard (để dán nhanh Ctrl+V vào Word, PowerPoint, Zalo)
  const handleCopyImageToClipboard = async (targetRef?: React.RefObject<HTMLDivElement | null>) => {
    const el = getInfographicElement(targetRef);
    if (!el || !infographicData) return;

    try {
      setIsExportingImage(true);
      setError('');

      let blob: Blob | null = null;
      try {
        blob = await toBlob(el, {
          quality: 0.95,
          pixelRatio: 2,
          backgroundColor: '#ffffff',
          cacheBust: true,
        });
      } catch (firstErr) {
        console.warn('toBlob gặp lỗi font, thử lại với skipFonts:', firstErr);
        blob = await toBlob(el, {
          quality: 0.95,
          pixelRatio: 2,
          backgroundColor: '#ffffff',
          skipFonts: true,
        });
      }

      if (!blob) throw new Error('Không thể tạo file ảnh từ giao diện.');

      if (navigator.clipboard && window.ClipboardItem) {
        await navigator.clipboard.write([
          new ClipboardItem({ 'image/png': blob })
        ]);
        setCopiedImage(true);
        setTimeout(() => setCopiedImage(false), 2500);
      } else {
        const url = URL.createObjectURL(blob);
        const link = document.createElement('a');
        const safeName = (infographicData.title || 'infographic_bai_hoc').replace(/[\\/:*?"<>|\s]+/g, '_');
        link.download = `${safeName}_infographic.png`;
        link.href = url;
        link.click();
        URL.revokeObjectURL(url);
      }
    } catch (err: any) {
      console.error('Copy image error:', err);
      setError('Lỗi khi chép ảnh vào bộ nhớ tạm: ' + (err.message || 'Trình duyệt chưa hỗ trợ quyền clipboard'));
    } finally {
      setIsExportingImage(false);
    }
  };

  // In trực tiếp hoặc Lưu dưới dạng PDF qua trình duyệt
  const handlePrint = () => {
    if (!infographicData) return;
    const printWindow = window.open('', '_blank');
    if (!printWindow) {
      window.print();
      return;
    }
    const htmlContent = generateStandaloneHtml(infographicData, palette);
    printWindow.document.write(htmlContent);
    printWindow.document.close();
    printWindow.focus();
    setTimeout(() => {
      printWindow.print();
    }, 400);
  };

  // Tải file HTML độc lập chứa đầy đủ KaTeX và style
  const handleDownloadHtml = () => {
    if (!infographicData) return;
    const safeName = (infographicData.title || 'infographic_bai_hoc').replace(/[\\/:*?"<>|\s]+/g, '_');
    const htmlContent = generateStandaloneHtml(infographicData, palette);
    const blob = new Blob([htmlContent], { type: 'text/html;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `${safeName}_infographic.html`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  // Sao chép văn bản tóm tắt
  const handleCopySummary = () => {
    if (!infographicData) return;
    const text = `# ${infographicData.title}\n${infographicData.subtitle}\n\n## Thông điệp cốt lõi:\n${infographicData.coreTakeaway}\n\n## Khái niệm chính:\n${infographicData.concepts.map(c => `- ${c.term}: ${c.definition}`).join('\n')}\n\n## Công thức:\n${infographicData.formulas.map(f => `- ${f.name}: ${f.latex} (${f.note || ''})`).join('\n')}\n\n## Các bước thực hiện:\n${infographicData.steps.map(s => `${s.step}. ${s.title}: ${s.desc}`).join('\n')}`;
    navigator.clipboard.writeText(text);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  // Lấy màu sắc chủ đạo theo palette
  const getThemeClasses = () => {
    switch (palette) {
      case 'indigo':
        return {
          bannerBg: 'bg-gradient-to-r from-indigo-700 via-indigo-600 to-blue-600',
          badgeBg: 'bg-indigo-100 text-indigo-800 dark:bg-indigo-900/60 dark:text-indigo-200',
          accentBorder: 'border-indigo-500',
          accentText: 'text-indigo-600 dark:text-indigo-400',
          cardHeader: 'bg-indigo-50/70 dark:bg-indigo-950/40 border-indigo-200 dark:border-indigo-800/60',
          formulaBox: 'bg-indigo-900/5 dark:bg-indigo-950/40 border-indigo-200 dark:border-indigo-800 text-indigo-900 dark:text-indigo-200',
          stepBadge: 'bg-indigo-600 text-white',
          takeawayBg: 'bg-indigo-50 dark:bg-indigo-950/60 border-indigo-200 text-indigo-900 dark:text-indigo-100'
        };
      case 'amber':
        return {
          bannerBg: 'bg-gradient-to-r from-amber-600 via-orange-600 to-rose-600',
          badgeBg: 'bg-amber-100 text-amber-900 dark:bg-amber-900/60 dark:text-amber-200',
          accentBorder: 'border-amber-500',
          accentText: 'text-amber-600 dark:text-amber-400',
          cardHeader: 'bg-amber-50/70 dark:bg-amber-950/40 border-amber-200 dark:border-amber-800/60',
          formulaBox: 'bg-amber-900/5 dark:bg-amber-950/40 border-amber-200 dark:border-amber-800 text-amber-950 dark:text-amber-100',
          stepBadge: 'bg-amber-600 text-white',
          takeawayBg: 'bg-amber-50 dark:bg-amber-950/60 border-amber-200 text-amber-900 dark:text-amber-100'
        };
      case 'purple':
        return {
          bannerBg: 'bg-gradient-to-r from-purple-700 via-violet-600 to-fuchsia-600',
          badgeBg: 'bg-purple-100 text-purple-800 dark:bg-purple-900/60 dark:text-purple-200',
          accentBorder: 'border-purple-500',
          accentText: 'text-purple-600 dark:text-purple-400',
          cardHeader: 'bg-purple-50/70 dark:bg-purple-950/40 border-purple-200 dark:border-purple-800/60',
          formulaBox: 'bg-purple-900/5 dark:bg-purple-950/40 border-purple-200 dark:border-purple-800 text-purple-900 dark:text-purple-200',
          stepBadge: 'bg-purple-600 text-white',
          takeawayBg: 'bg-purple-50 dark:bg-purple-950/60 border-purple-200 text-purple-900 dark:text-purple-100'
        };
      case 'teal':
      default:
        return {
          bannerBg: 'bg-gradient-to-r from-teal-700 via-teal-600 to-emerald-600',
          badgeBg: 'bg-teal-100 text-teal-800 dark:bg-teal-900/60 dark:text-teal-200',
          accentBorder: 'border-teal-500',
          accentText: 'text-teal-600 dark:text-teal-400',
          cardHeader: 'bg-teal-50/70 dark:bg-teal-950/40 border-teal-200 dark:border-teal-800/60',
          formulaBox: 'bg-teal-900/5 dark:bg-teal-950/40 border-teal-200 dark:border-teal-800 text-teal-900 dark:text-teal-200',
          stepBadge: 'bg-teal-600 text-white',
          takeawayBg: 'bg-teal-50 dark:bg-teal-950/60 border-teal-200 text-teal-900 dark:text-teal-100'
        };
    }
  };

  const theme = getThemeClasses();

  // Render thẻ Infographic
  const renderInfographicView = (targetRef?: React.RefObject<HTMLDivElement | null>) => {
    if (!infographicData) return null;

    const isModal = targetRef === modalInfographicRef;
    const containerId = isModal ? 'modal-infographic-container' : 'printable-infographic-container';

    return (
      <div
        ref={targetRef}
        id={containerId}
        className="bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-100 rounded-3xl overflow-hidden border border-slate-200 dark:border-slate-800 shadow-md font-sans"
      >
        {/* 1. HEADER BANNER */}
        <div className={`${theme.bannerBg} text-white p-6 sm:p-8 space-y-3 relative overflow-hidden`}>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/20 backdrop-blur-sm text-xs font-bold uppercase tracking-wider">
              <span>📊</span>
              <span>{infographicData.badge || 'Infographic Bài Học'}</span>
            </span>
            <span className="text-xs font-semibold bg-black/20 px-3 py-1 rounded-full">
              {infographicData.gradeSubject || 'Tài liệu Giáo dục'}
            </span>
          </div>

          <div className="space-y-1.5">
            <h1 className="text-2xl sm:text-3xl lg:text-4xl font-extrabold tracking-tight">
              {infographicData.title}
            </h1>
            <p className="text-sm sm:text-base text-white/90 font-medium">
              {infographicData.subtitle}
            </p>
          </div>

          {/* Core Takeaway Box */}
          {infographicData.coreTakeaway && (
            <div className="mt-4 p-4 rounded-2xl bg-white/15 backdrop-blur-sm border border-white/25 flex items-start gap-3">
              <Lightbulb size={22} className="text-yellow-300 shrink-0 mt-0.5" />
              <div className="space-y-0.5">
                <span className="text-xs font-bold uppercase tracking-wider text-yellow-200 block">
                  Thông điệp cốt lõi bài học:
                </span>
                <p className="text-xs sm:text-sm font-semibold leading-relaxed">
                  {infographicData.coreTakeaway}
                </p>
              </div>
            </div>
          )}
        </div>

        {/* 2. BODY CONTENT */}
        <div className="p-6 sm:p-8 space-y-8 bg-slate-50/50 dark:bg-slate-900/50">

          {/* KHỐI 1: KHÁI NIỆM & ĐỊNH NGHĨA TRỌNG TÂM */}
          {infographicData.concepts && infographicData.concepts.length > 0 && (
            <div className="space-y-3.5">
              <div className="flex items-center gap-2 border-b border-slate-200 dark:border-slate-800 pb-2">
                <div className={`p-1.5 rounded-lg ${theme.badgeBg}`}>
                  <BookOpen size={18} />
                </div>
                <h3 className="text-base sm:text-lg font-bold text-slate-800 dark:text-slate-100 uppercase tracking-wide">
                  I. Khái Niệm & Định Nghĩa Cốt Lõi
                </h3>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {infographicData.concepts.map((c, idx) => (
                  <div
                    key={idx}
                    className="p-4 rounded-2xl bg-white dark:bg-slate-800 border border-slate-200/80 dark:border-slate-700/80 shadow-2xs space-y-2 hover:border-teal-400 transition"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <h4 className="text-sm font-bold text-slate-800 dark:text-slate-100 flex items-center gap-2">
                        <span className={`w-2 h-2 rounded-full ${theme.stepBadge}`}></span>
                        {c.term}
                      </h4>
                      {c.badge && (
                        <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${theme.badgeBg}`}>
                          {c.badge}
                        </span>
                      )}
                    </div>
                    <div className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 leading-relaxed pl-4 border-l-2 border-slate-200 dark:border-slate-700">
                      <MathJaxRenderer content={c.definition} inline={false} />
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* KHỐI 2: CÔNG THỨC & ĐỊNH LÝ THEN CHỐT */}
          {infographicData.formulas && infographicData.formulas.length > 0 && (
            <div className="space-y-3.5">
              <div className="flex items-center gap-2 border-b border-slate-200 dark:border-slate-800 pb-2">
                <div className={`p-1.5 rounded-lg ${theme.badgeBg}`}>
                  <Sparkles size={18} />
                </div>
                <h3 className="text-base sm:text-lg font-bold text-slate-800 dark:text-slate-100 uppercase tracking-wide">
                  II. Công Thức & Định Lý Then Chốt
                </h3>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {infographicData.formulas.map((f, idx) => (
                  <div
                    key={idx}
                    className="p-4 rounded-2xl bg-white dark:bg-slate-800 border border-slate-200/80 dark:border-slate-700/80 shadow-2xs space-y-3 flex flex-col justify-between"
                  >
                    <div className="space-y-2">
                      <h4 className="text-xs sm:text-sm font-extrabold text-slate-700 dark:text-slate-200">
                        {idx + 1}. {f.name}
                      </h4>

                      {/* Hộp công thức nổi bật */}
                      <div className={`p-3.5 rounded-xl border font-bold text-center overflow-x-auto text-sm sm:text-base ${theme.formulaBox}`}>
                        <MathJaxRenderer content={f.latex} inline={false} />
                      </div>
                    </div>

                    <div className="space-y-1 text-[11px] sm:text-xs text-slate-500 dark:text-slate-400 pt-1 border-t border-slate-100 dark:border-slate-700/60">
                      {f.note && (
                        <p className="flex items-start gap-1">
                          <span className="font-bold text-slate-700 dark:text-slate-300">Ý nghĩa:</span>
                          <span>{f.note}</span>
                        </p>
                      )}
                      {f.condition && (
                        <p className="flex items-start gap-1 text-amber-600 dark:text-amber-400">
                          <span className="font-bold">ĐK áp dụng:</span>
                          <span>{f.condition}</span>
                        </p>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* KHỐI 3: QUY TRÌNH & CÁC BƯỚC THỰC HIỆN */}
          {infographicData.steps && infographicData.steps.length > 0 && (
            <div className="space-y-3.5">
              <div className="flex items-center gap-2 border-b border-slate-200 dark:border-slate-800 pb-2">
                <div className={`p-1.5 rounded-lg ${theme.badgeBg}`}>
                  <Layers size={18} />
                </div>
                <h3 className="text-base sm:text-lg font-bold text-slate-800 dark:text-slate-100 uppercase tracking-wide">
                  III. Quy Trình & Các Bước Giải Chuẩn
                </h3>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
                {infographicData.steps.map((s, idx) => (
                  <div
                    key={idx}
                    className="p-4 rounded-2xl bg-white dark:bg-slate-800 border border-slate-200/80 dark:border-slate-700/80 shadow-2xs space-y-2 relative overflow-hidden"
                  >
                    <div className="flex items-center gap-2.5">
                      <div className={`w-7 h-7 rounded-full ${theme.stepBadge} flex items-center justify-center font-extrabold text-xs shrink-0 shadow-xs`}>
                        {s.step || idx + 1}
                      </div>
                      <h4 className="text-xs sm:text-sm font-bold text-slate-800 dark:text-slate-100">
                        {s.title}
                      </h4>
                    </div>
                    <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed pl-9">
                      {s.desc}
                    </p>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* KHỐI 4: VÍ DỤ MINH HỌA */}
          {infographicData.example && infographicData.example.problem && (
            <div className="space-y-3.5">
              <div className="flex items-center gap-2 border-b border-slate-200 dark:border-slate-800 pb-2">
                <div className={`p-1.5 rounded-lg ${theme.badgeBg}`}>
                  <HelpCircle size={18} />
                </div>
                <h3 className="text-base sm:text-lg font-bold text-slate-800 dark:text-slate-100 uppercase tracking-wide">
                  IV. Ví Dụ Minh Họa Điển Hình
                </h3>
              </div>

              <div className="p-4 sm:p-5 rounded-2xl bg-white dark:bg-slate-800 border border-slate-200/80 dark:border-slate-700/80 shadow-2xs space-y-3">
                <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-900/60 border border-slate-200/60 dark:border-slate-700/60">
                  <span className="text-[11px] font-bold uppercase tracking-wider text-teal-600 dark:text-teal-400 block mb-1">
                    Đề bài ví dụ:
                  </span>
                  <div className="text-xs sm:text-sm font-semibold text-slate-800 dark:text-slate-100">
                    <MathJaxRenderer content={infographicData.example.problem} inline={false} />
                  </div>
                </div>

                <div className="space-y-1">
                  <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500 block">
                    Lời giải / Hướng dẫn giải:
                  </span>
                  <div className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 leading-relaxed pl-3 border-l-2 border-emerald-500">
                    <MathJaxRenderer content={infographicData.example.solution} inline={false} />
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* KHỐI 5: MẸO & SAI LẦM THƯỜNG GẶP */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {/* Tips */}
            {infographicData.tips && infographicData.tips.length > 0 && (
              <div className="p-4 sm:p-5 rounded-2xl bg-emerald-50/50 dark:bg-emerald-950/20 border border-emerald-200/80 dark:border-emerald-800/60 space-y-3">
                <div className="flex items-center gap-2 text-emerald-700 dark:text-emerald-300 font-bold text-xs sm:text-sm uppercase tracking-wide">
                  <CheckCircle size={18} className="text-emerald-600 shrink-0" />
                  <span>Kinh Nghiệm & Mẹo Giải Nhanh</span>
                </div>
                <ul className="space-y-2 text-xs sm:text-sm text-slate-700 dark:text-slate-300">
                  {infographicData.tips.map((t, idx) => (
                    <li key={idx} className="flex items-start gap-2">
                      <span className="text-emerald-600 font-bold">✓</span>
                      <span>{t}</span>
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {/* Pitfalls */}
            {infographicData.pitfalls && infographicData.pitfalls.length > 0 && (
              <div className="p-4 sm:p-5 rounded-2xl bg-rose-50/50 dark:bg-rose-950/20 border border-rose-200/80 dark:border-rose-800/60 space-y-3">
                <div className="flex items-center gap-2 text-rose-700 dark:text-rose-300 font-bold text-xs sm:text-sm uppercase tracking-wide">
                  <AlertTriangle size={18} className="text-rose-600 shrink-0" />
                  <span>Cần Tránh & Sai Lầm Thường Gặp</span>
                </div>
                <ul className="space-y-2 text-xs sm:text-sm text-slate-700 dark:text-slate-300">
                  {infographicData.pitfalls.map((p, idx) => (
                    <li key={idx} className="flex items-start gap-2">
                      <span className="text-rose-600 font-bold">✗</span>
                      <span>{p}</span>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>

          {/* FOOTER */}
          <div className="pt-4 border-t border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between text-[11px] text-slate-400">
            <span>Hệ Thống Trợ Lý Giáo Viên AI • Thiết kế trực quan cho bài học</span>
            <span>Khuyên dùng: In khổ A4 hoặc chiếu slide bài giảng</span>
          </div>

        </div>
      </div>
    );
  };

  // Đồng bộ hai chiều với thanh Ribbon Word
  React.useEffect(() => {
    window.dispatchEvent(
      new CustomEvent('lvp_vanban_state_change', {
        detail: { infographicPalette: palette },
      })
    );
  }, [palette]);

  React.useEffect(() => {
    const onRibbonAction = (e: Event) => {
      const action = (e as CustomEvent).detail;
      if (!action) return;
      if (action.type === 'infographic_palette' && action.palette) {
        setPalette(action.palette);
      } else if (action.type === 'infographic_copy_image') {
        handleCopyImageToClipboard(infographicRef);
      } else if (action.type === 'infographic_download_html') {
        handleDownloadHtml();
      }
    };
    window.addEventListener('lvp_vanban_ribbon_action', onRibbonAction);
    return () => window.removeEventListener('lvp_vanban_ribbon_action', onRibbonAction);
  });

  return (
    <div className="flex flex-col w-full space-y-5 animate-fade-in">

      {/* HEADER GỌN GÀNG CHUẨN OFFICE WORKSPACE */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3 border-b border-slate-200 dark:border-slate-800">
        <div>
          <h2 className="text-base sm:text-lg font-bold text-slate-800 dark:text-slate-100 flex items-center gap-2">
            <Palette size={19} className="text-[#0F6CBD] dark:text-sky-400" />
            <span>Tạo Infographic Trực Quan Từ Bài Học</span>
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Trích xuất định nghĩa, công thức, quy trình giải và sai lầm thường gặp thành bản Infographic HD sẵn sàng in ấn
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">

        {/* CỘT TRÁI: TẢI FILE PDF & TÙY CHỌN (4/12) */}
        <div className="lg:col-span-4 bg-white dark:bg-slate-800 rounded-3xl p-6 border border-slate-200 dark:border-slate-700 shadow-sm space-y-5">

          {/* Vùng chọn file PDF */}
          <div className="space-y-1.5">
            <label className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 block">
              1. Tải file PDF bài học lên:
            </label>

            <input
              type="file"
              ref={fileInputRef}
              onChange={handleFileChange}
              accept=".pdf,.docx,.png,.jpg,.jpeg"
              className="hidden"
            />

            {!selectedFile ? (
              <div
                onDragOver={handleDragOver}
                onDrop={handleDrop}
                onClick={() => fileInputRef.current?.click()}
                className="border-2 border-dashed border-teal-300 dark:border-teal-700/60 hover:border-teal-500 dark:hover:border-teal-500 rounded-2xl p-6 text-center cursor-pointer bg-teal-50/20 dark:bg-teal-950/20 hover:bg-teal-50/50 transition flex flex-col items-center justify-center gap-2.5 group"
              >
                <div className="w-12 h-12 rounded-2xl bg-teal-100 dark:bg-teal-900/50 text-teal-600 dark:text-teal-300 flex items-center justify-center group-hover:scale-105 transition shadow-sm">
                  <Upload size={24} />
                </div>
                <div>
                  <p className="text-xs sm:text-sm font-bold text-slate-700 dark:text-slate-200">
                    Kéo thả file PDF vào đây hoặc <span className="text-teal-600 dark:text-teal-400 underline">bấm để chọn</span>
                  </p>
                  <p className="text-[11px] text-slate-400 mt-0.5">
                    Hỗ trợ file PDF bài giảng, SGK, tài liệu tóm tắt kiến thức
                  </p>
                </div>
              </div>
            ) : (
              <div className="bg-teal-50/80 dark:bg-teal-950/40 border border-teal-200 dark:border-teal-800 rounded-2xl p-3.5 flex items-center justify-between">
                <div className="flex items-center gap-2.5 overflow-hidden">
                  <div className="w-9 h-9 rounded-xl bg-teal-600 text-white flex items-center justify-center shrink-0">
                    <FileText size={18} />
                  </div>
                  <div className="overflow-hidden">
                    <p className="text-xs sm:text-sm font-bold text-slate-800 dark:text-slate-100 truncate">
                      {selectedFile.name}
                    </p>
                    <p className="text-[11px] text-teal-600 dark:text-teal-400 font-semibold">
                      {(selectedFile.size / 1024 / 1024).toFixed(2)} MB • Sẵn sàng
                    </p>
                  </div>
                </div>
                <button
                  onClick={handleRemoveFile}
                  className="p-1.5 text-slate-400 hover:text-red-500 rounded-lg transition"
                  title="Gỡ file"
                >
                  <X size={18} />
                </button>
              </div>
            )}
          </div>

          {/* Chọn bảng màu sắc */}
          <div className="space-y-2">
            <label className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 flex items-center gap-1.5">
              <Palette size={14} className="text-teal-600" />
              <span>2. Chọn Phong Cách Màu Sắc:</span>
            </label>

            <div className="grid grid-cols-2 gap-2 text-xs font-bold">
              <button
                type="button"
                onClick={() => setPalette('teal')}
                className={`p-2.5 rounded-xl border flex items-center gap-2 transition text-left ${
                  palette === 'teal'
                    ? 'border-teal-500 bg-teal-50/80 text-teal-800 dark:bg-teal-950/60 dark:text-teal-200 ring-2 ring-teal-300'
                    : 'border-slate-200 dark:border-slate-700 hover:bg-slate-50'
                }`}
              >
                <span className="w-3.5 h-3.5 rounded-full bg-teal-600 shrink-0"></span>
                <span>Ngọc Lam (Dịu Mắt)</span>
              </button>

              <button
                type="button"
                onClick={() => setPalette('indigo')}
                className={`p-2.5 rounded-xl border flex items-center gap-2 transition text-left ${
                  palette === 'indigo'
                    ? 'border-indigo-500 bg-indigo-50/80 text-indigo-800 dark:bg-indigo-950/60 dark:text-indigo-200 ring-2 ring-indigo-300'
                    : 'border-slate-200 dark:border-slate-700 hover:bg-slate-50'
                }`}
              >
                <span className="w-3.5 h-3.5 rounded-full bg-indigo-600 shrink-0"></span>
                <span>Đại Dương (Công Nghệ)</span>
              </button>

              <button
                type="button"
                onClick={() => setPalette('amber')}
                className={`p-2.5 rounded-xl border flex items-center gap-2 transition text-left ${
                  palette === 'amber'
                    ? 'border-amber-500 bg-amber-50/80 text-amber-900 dark:bg-amber-950/60 dark:text-amber-200 ring-2 ring-amber-300'
                    : 'border-slate-200 dark:border-slate-700 hover:bg-slate-50'
                }`}
              >
                <span className="w-3.5 h-3.5 rounded-full bg-amber-500 shrink-0"></span>
                <span>Năng Động (Nổi Bật)</span>
              </button>

              <button
                type="button"
                onClick={() => setPalette('purple')}
                className={`p-2.5 rounded-xl border flex items-center gap-2 transition text-left ${
                  palette === 'purple'
                    ? 'border-purple-500 bg-purple-50/80 text-purple-800 dark:bg-purple-950/60 dark:text-purple-200 ring-2 ring-purple-300'
                    : 'border-slate-200 dark:border-slate-700 hover:bg-slate-50'
                }`}
              >
                <span className="w-3.5 h-3.5 rounded-full bg-purple-600 shrink-0"></span>
                <span>Thạch Anh (Sáng Tạo)</span>
              </button>
            </div>
          </div>

          {/* Ghi chú hoặc văn bản bổ sung */}
          <div className="space-y-1.5">
            <label className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 block">
              3. Ghi chú yêu cầu thêm (Tùy chọn):
            </label>
            <textarea
              value={extraNotes}
              onChange={(e) => setExtraNotes(e.target.value)}
              placeholder="Ví dụ: Nhấn mạnh phần định lý sin và côsin; Tập trung vào công thức tính diện tích tam giác; Hoặc dán văn bản nội dung bài học nếu không có file..."
              rows={3}
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-xs focus:outline-none focus:ring-2 focus:ring-teal-500 text-slate-800 dark:text-slate-100 resize-none"
            />
          </div>

          {error && (
            <div className="p-3 bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900 rounded-xl text-xs text-red-600 dark:text-red-400 flex items-start gap-2">
              <AlertCircle size={16} className="shrink-0 mt-0.5" />
              <span className="leading-relaxed">{error}</span>
            </div>
          )}

          {/* NÚT TẠO INFOGRAPHIC */}
          <div className="flex items-center gap-2.5">
            <button
              onClick={handleGenerateInfographic}
              disabled={isProcessing}
              className="flex-1 py-3.5 bg-teal-600 hover:bg-teal-700 active:scale-[0.99] text-white font-extrabold rounded-2xl shadow-md transition-all flex items-center justify-center gap-2 text-sm disabled:opacity-50"
            >
              {isProcessing ? (
                <>
                  <Loader2 size={18} className="animate-spin" />
                  <span>{statusMessage || 'Đang thiết kế Infographic...'}</span>
                </>
              ) : (
                <>
                  <Sparkles size={18} />
                  <span>Tạo Infographic Bằng AI</span>
                </>
              )}
            </button>

            <button
              type="button"
              onClick={handleReset}
              className="flex items-center justify-center gap-1.5 px-4 py-3.5 bg-slate-100 hover:bg-slate-200 text-slate-700 dark:bg-slate-800 dark:hover:bg-slate-700 dark:text-slate-300 font-bold rounded-2xl border border-slate-200 dark:border-slate-700 transition cursor-pointer active:scale-95 shrink-0 shadow-xs"
              title="Xóa làm lại - Bắt đầu lại từ đầu"
            >
              <RotateCcw size={16} />
              <span className="hidden sm:inline text-xs">Xóa làm lại</span>
            </button>
          </div>

          <p className="text-[11px] text-slate-400 text-center leading-relaxed">
            💡 <strong>Cam kết:</strong> Bám sát 100% nội dung bài học từ file tải lên, tự động tối ưu bố cục và công thức toán cho trình chiếu hoặc in ấn.
          </p>

        </div>

        {/* CỘT PHẢI: XEM TRƯỚC & XUẤT FILE INFOGRAPHIC (8/12) */}
        <div className="lg:col-span-8 space-y-4">

          {/* Thanh tác vụ kết quả */}
          <div className="bg-white dark:bg-slate-800 rounded-2xl p-4 border border-slate-200 dark:border-slate-700 flex flex-wrap items-center justify-between gap-3 shadow-sm">
            <div className="flex items-center gap-2">
              <span className="text-sm font-bold text-slate-800 dark:text-slate-100 flex items-center gap-1.5">
                <span>🎨</span>
                <span>Bản Infographic Trực Quan</span>
              </span>
              {infographicData && (
                <span className="text-[11px] bg-emerald-100 text-emerald-800 dark:bg-emerald-900/60 dark:text-emerald-200 px-2 py-0.5 rounded-full font-bold">
                  Sẵn sàng
                </span>
              )}
            </div>

            {infographicData && (
              <div className="flex flex-wrap items-center gap-2">
                {/* Nút tải ảnh PNG (HD) */}
                <button
                  type="button"
                  onClick={() => handleExportPng(infographicRef)}
                  disabled={isExportingImage}
                  className="px-3.5 py-1.5 bg-teal-600 hover:bg-teal-700 active:scale-95 text-white rounded-xl text-xs font-bold transition flex items-center gap-1.5 shadow-sm disabled:opacity-50 cursor-pointer"
                  title="Xuất bản ảnh chất lượng cao 2x DPI để chèn vào Word/PowerPoint hoặc in ấn"
                >
                  {isExportingImage ? (
                    <Loader2 size={14} className="animate-spin" />
                  ) : (
                    <Download size={14} />
                  )}
                  <span>{isExportingImage ? 'Đang xuất ảnh...' : 'Tải Ảnh PNG (HD)'}</span>
                </button>

                {/* Nút Chép ảnh trực tiếp (Dán ngay Ctrl+V vào Word/PPT/Zalo) */}
                <button
                  type="button"
                  onClick={() => handleCopyImageToClipboard(infographicRef)}
                  disabled={isExportingImage}
                  className="px-3 py-1.5 bg-emerald-50 hover:bg-emerald-100 dark:bg-emerald-950/40 dark:hover:bg-emerald-900/50 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800 rounded-xl text-xs font-bold transition flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                  title="Sao chép ảnh vào bộ nhớ tạm (dán ngay Ctrl+V vào Word, PowerPoint, Zalo...)"
                >
                  {copiedImage ? (
                    <>
                      <Check size={14} className="text-emerald-600" />
                      <span>Đã chép ảnh!</span>
                    </>
                  ) : (
                    <>
                      <Copy size={14} />
                      <span>Chép ảnh (Ctrl+V)</span>
                    </>
                  )}
                </button>

                {/* Nút In / Lưu PDF */}
                <button
                  type="button"
                  onClick={handlePrint}
                  className="px-3 py-1.5 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-700 rounded-xl text-xs font-bold transition flex items-center gap-1.5 cursor-pointer"
                  title="In trực tiếp hoặc Lưu dưới dạng file PDF chất lượng cao"
                >
                  <Printer size={14} className="text-indigo-600" />
                  <span>In / PDF</span>
                </button>

                {/* Nút tải file HTML độc lập */}
                <button
                  type="button"
                  onClick={handleDownloadHtml}
                  className="px-3 py-1.5 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-700 rounded-xl text-xs font-bold transition flex items-center gap-1.5 cursor-pointer"
                  title="Tải file HTML xem offline trên trình duyệt"
                >
                  <ExternalLink size={14} className="text-teal-600" />
                  <span>Tải HTML</span>
                </button>

                {/* Nút sao chép văn bản */}
                <button
                  type="button"
                  onClick={handleCopySummary}
                  className="p-2 text-slate-500 hover:text-teal-600 border border-slate-200 dark:border-slate-700 rounded-xl hover:bg-slate-50 transition cursor-pointer"
                  title="Sao chép nội dung tóm tắt văn bản"
                >
                  {copied ? <Check size={16} className="text-emerald-600" /> : <Copy size={16} />}
                </button>

                {/* Phóng to */}
                <button
                  type="button"
                  onClick={() => setIsModalOpen(true)}
                  className="p-2 text-slate-500 hover:text-teal-600 border border-slate-200 dark:border-slate-700 rounded-xl hover:bg-slate-50 transition cursor-pointer"
                  title="Xem toàn màn hình"
                >
                  <Maximize2 size={16} />
                </button>

                {/* Xóa làm lại */}
                <button
                  type="button"
                  onClick={handleReset}
                  className="px-3 py-1.5 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-700 rounded-xl text-xs font-bold transition flex items-center gap-1.5 cursor-pointer shadow-2xs"
                  title="Xóa làm lại - Bắt đầu lại từ đầu"
                >
                  <RotateCcw size={14} />
                  <span>Làm lại</span>
                </button>
              </div>
            )}
          </div>

          {/* Khung hiển thị Infographic */}
          {infographicData ? (
            <div className="space-y-4">
              {renderInfographicView(infographicRef)}
            </div>
          ) : (
            <div className="bg-white dark:bg-slate-800 rounded-3xl p-12 border border-slate-200 dark:border-slate-700 text-center space-y-4 flex flex-col items-center justify-center min-h-[460px]">
              <div className="w-16 h-16 rounded-3xl bg-teal-50 dark:bg-teal-950/60 text-teal-600 dark:text-teal-400 flex items-center justify-center shadow-inner">
                <span className="text-3xl">📊</span>
              </div>
              <div className="space-y-1.5 max-w-md">
                <h3 className="text-base font-extrabold text-slate-800 dark:text-slate-100">
                  Chưa có Infographic nào được tạo
                </h3>
                <p className="text-xs sm:text-sm text-slate-400 leading-relaxed">
                  Hãy tải file PDF bài học ở cột bên trái và bấm <strong>"Tạo Infographic Bằng AI"</strong> để xem cấu trúc bài giảng được trực quan hóa tuyệt đẹp tại đây!
                </p>
              </div>
            </div>
          )}

        </div>

      </div>

      {/* MODAL XEM TOÀN MÀN HÌNH */}
      {isModalOpen && infographicData && (
        <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-xs flex items-center justify-center p-3 sm:p-6 animate-fade-in">
          <div className="bg-white dark:bg-slate-900 rounded-3xl w-full max-w-5xl h-[92vh] flex flex-col border border-slate-200 dark:border-slate-800 shadow-2xl overflow-hidden">
            {/* Modal Header */}
            <div className="px-5 py-3 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between bg-slate-50 dark:bg-slate-800/60 shrink-0">
              <div className="flex items-center gap-2">
                <span className="text-base">📊</span>
                <h4 className="text-sm font-bold text-slate-800 dark:text-slate-100">
                  Infographic: {infographicData.title}
                </h4>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => handleExportPng(modalInfographicRef)}
                  disabled={isExportingImage}
                  className="px-3 py-1.5 bg-teal-600 hover:bg-teal-700 text-white rounded-xl text-xs font-bold transition flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                  title="Tải ảnh PNG độ nét cao"
                >
                  {isExportingImage ? <Loader2 size={13} className="animate-spin" /> : <Download size={13} />}
                  <span>Tải ảnh PNG</span>
                </button>

                <button
                  type="button"
                  onClick={() => handleCopyImageToClipboard(modalInfographicRef)}
                  disabled={isExportingImage}
                  className="px-3 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs font-bold transition flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                  title="Chép ảnh vào bộ nhớ tạm (Ctrl+V)"
                >
                  {copiedImage ? <Check size={13} /> : <Copy size={13} />}
                  <span>{copiedImage ? 'Đã chép!' : 'Chép ảnh'}</span>
                </button>

                <button
                  type="button"
                  onClick={handlePrint}
                  className="px-3 py-1.5 bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 rounded-xl text-xs font-bold transition flex items-center gap-1.5 cursor-pointer"
                  title="In / Xuất PDF"
                >
                  <Printer size={13} />
                  <span>In / PDF</span>
                </button>

                <button
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  className="p-1.5 text-slate-400 hover:text-red-500 rounded-xl transition cursor-pointer"
                  title="Đóng"
                >
                  <X size={20} />
                </button>
              </div>
            </div>

            {/* Modal Body */}
            <div className="flex-1 overflow-y-auto p-4 sm:p-6 bg-slate-100 dark:bg-slate-950">
              <div className="max-w-4xl mx-auto">
                {renderInfographicView(modalInfographicRef)}
              </div>
            </div>
          </div>
        </div>
      )}

    </div>
  );
}

// Hàm sinh mã HTML độc lập cho Infographic
function generateStandaloneHtml(data: InfographicData, palette: ThemePalette): string {
  const colors = {
    teal: { header: 'linear-gradient(135deg, #0f766e, #059669)', primary: '#0d9488', boxBg: '#f0fdfa', border: '#99f6e4' },
    indigo: { header: 'linear-gradient(135deg, #4338ca, #2563eb)', primary: '#4f46e5', boxBg: '#eef2ff', border: '#c7d2fe' },
    amber: { header: 'linear-gradient(135deg, #d97706, #ea580c)', primary: '#d97706', boxBg: '#fffbeb', border: '#fde68a' },
    purple: { header: 'linear-gradient(135deg, #7e22ce, #9333ea)', primary: '#9333ea', boxBg: '#faf5ff', border: '#e9d5ff' },
  }[palette] || { header: 'linear-gradient(135deg, #0f766e, #059669)', primary: '#0d9488', boxBg: '#f0fdfa', border: '#99f6e4' };

  return `<!DOCTYPE html>
<html lang="vi">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>${data.title} - Infographic Bài Học</title>
  <link rel="stylesheet" href="https://cdn.jsdelivr.net/npm/katex@0.16.8/dist/katex.min.css">
  <script defer src="https://cdn.jsdelivr.net/npm/katex@0.16.8/dist/katex.min.js"></script>
  <script defer src="https://cdn.jsdelivr.net/npm/katex@0.16.8/dist/contrib/auto-render.min.js"
    onload="renderMathInElement(document.body, {delimiters: [{left: '$$', right: '$$', display: true}, {left: '$', right: '$', display: false}]});"></script>
  <style>
    * { box-sizing: border-box; margin: 0; padding: 0; }
    body { font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; background: #f8fafc; color: #1e293b; padding: 24px; }
    .infographic { max-width: 900px; margin: 0 auto; background: #ffffff; border-radius: 24px; overflow: hidden; box-shadow: 0 10px 25px rgba(0,0,0,0.06); border: 1px solid #e2e8f0; }
    .header { background: ${colors.header}; color: #ffffff; padding: 32px; }
    .badge { display: inline-block; padding: 4px 12px; border-radius: 999px; background: rgba(255,255,255,0.2); font-size: 11px; font-weight: bold; text-transform: uppercase; margin-bottom: 12px; }
    .title { font-size: 28px; font-weight: 800; margin-bottom: 6px; }
    .subtitle { font-size: 15px; opacity: 0.9; margin-bottom: 16px; }
    .takeaway { background: rgba(255,255,255,0.15); border: 1px solid rgba(255,255,255,0.25); border-radius: 16px; padding: 14px 18px; font-size: 14px; line-height: 1.5; }
    .content { padding: 32px; display: flex; flex-direction: column; gap: 28px; }
    .section-title { font-size: 16px; font-weight: 800; text-transform: uppercase; letter-spacing: 0.5px; border-bottom: 2px solid #e2e8f0; padding-bottom: 8px; margin-bottom: 14px; color: ${colors.primary}; }
    .grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(280px, 1fr)); gap: 14px; }
    .card { background: #ffffff; border: 1px solid #e2e8f0; border-radius: 16px; padding: 16px; }
    .card-title { font-size: 14px; font-weight: bold; margin-bottom: 6px; color: #0f172a; }
    .card-desc { font-size: 13px; color: #475569; line-height: 1.6; }
    .formula-box { background: ${colors.boxBg}; border: 1px solid ${colors.border}; border-radius: 12px; padding: 12px; margin: 10px 0; text-align: center; font-size: 16px; }
    .step-badge { display: inline-flex; width: 26px; height: 26px; border-radius: 50%; background: ${colors.primary}; color: #ffffff; font-weight: bold; font-size: 12px; align-items: center; justify-content: center; margin-right: 8px; }
    .tips-box { background: #f0fdf4; border: 1px solid #bbf7d0; border-radius: 16px; padding: 18px; }
    .pitfalls-box { background: #fff1f2; border: 1px solid #fecdd3; border-radius: 16px; padding: 18px; }
    .list { list-style: none; margin-top: 10px; font-size: 13px; line-height: 1.7; }
    .footer { text-align: center; font-size: 12px; color: #94a3b8; padding-top: 16px; border-top: 1px solid #e2e8f0; margin-top: 10px; }
    @media print { body { padding: 0; background: #ffffff; } .infographic { box-shadow: none; border: none; } }
  </style>
</head>
<body>
  <div class="infographic">
    <div class="header">
      <span class="badge">📊 ${data.badge || 'Infographic Bài Học'}</span>
      <h1 class="title">${data.title}</h1>
      <p class="subtitle">${data.subtitle}</p>
      ${data.coreTakeaway ? `<div class="takeaway">💡 <strong>Thông điệp cốt lõi:</strong> ${data.coreTakeaway}</div>` : ''}
    </div>
    <div class="content">
      ${data.concepts && data.concepts.length > 0 ? `
        <div>
          <h2 class="section-title">I. Khái Niệm & Định Nghĩa Cốt Lõi</h2>
          <div class="grid">
            ${data.concepts.map(c => `
              <div class="card">
                <div class="card-title">● ${c.term}</div>
                <div class="card-desc">${c.definition}</div>
              </div>
            `).join('')}
          </div>
        </div>
      ` : ''}

      ${data.formulas && data.formulas.length > 0 ? `
        <div>
          <h2 class="section-title">II. Công Thức & Định Lý Then Chốt</h2>
          <div class="grid">
            ${data.formulas.map((f, i) => `
              <div class="card">
                <div class="card-title">${i + 1}. ${f.name}</div>
                <div class="formula-box">${f.latex}</div>
                ${f.note ? `<div class="card-desc"><strong>Ý nghĩa:</strong> ${f.note}</div>` : ''}
                ${f.condition ? `<div class="card-desc" style="color: #d97706;"><strong>ĐK áp dụng:</strong> ${f.condition}</div>` : ''}
              </div>
            `).join('')}
          </div>
        </div>
      ` : ''}

      ${data.steps && data.steps.length > 0 ? `
        <div>
          <h2 class="section-title">III. Quy Trình & Các Bước Giải Chuẩn</h2>
          <div class="grid">
            ${data.steps.map((s, i) => `
              <div class="card">
                <div class="card-title"><span class="step-badge">${s.step || i + 1}</span>${s.title}</div>
                <div class="card-desc" style="padding-left: 34px;">${s.desc}</div>
              </div>
            `).join('')}
          </div>
        </div>
      ` : ''}

      ${data.example && data.example.problem ? `
        <div>
          <h2 class="section-title">IV. Ví Dụ Minh Họa Điển Hình</h2>
          <div class="card">
            <div style="background: #f8fafc; padding: 12px; border-radius: 10px; margin-bottom: 10px; font-weight: 600;">
              <strong>Đề bài:</strong> ${data.example.problem}
            </div>
            <div class="card-desc" style="border-left: 3px solid ${colors.primary}; padding-left: 12px;">
              <strong>Lời giải:</strong> ${data.example.solution}
            </div>
          </div>
        </div>
      ` : ''}

      <div class="grid">
        ${data.tips && data.tips.length > 0 ? `
          <div class="tips-box">
            <strong style="color: #15803d;">✓ Kinh Nghiệm & Mẹo Giải Nhanh:</strong>
            <ul class="list">
              ${data.tips.map(t => `<li>✓ ${t}</li>`).join('')}
            </ul>
          </div>
        ` : ''}

        ${data.pitfalls && data.pitfalls.length > 0 ? `
          <div class="pitfalls-box">
            <strong style="color: #be123c;">✗ Cần Tránh & Sai Lầm Thường Gặp:</strong>
            <ul class="list">
              ${data.pitfalls.map(p => `<li>✗ ${p}</li>`).join('')}
            </ul>
          </div>
        ` : ''}
      </div>

      <div class="footer">
        Hệ Thống Trợ Lý Giáo Viên AI • Bản Infographic Trực Quan Bài Học
      </div>
    </div>
  </div>
</body>
</html>`;
}
