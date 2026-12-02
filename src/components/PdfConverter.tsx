import React, { useState, useRef, useEffect } from 'react';
import {
  Upload,
  FileText,
  Loader2,
  Download,
  AlertCircle,
  CheckCircle2,
  Edit3,
  Settings,
  RotateCcw,
  ImageIcon,
  ImagePlus,
  Check,
  Copy,
  Trash2,
  Crop,
  ClipboardPaste,
  X,
  Plus,
} from 'lucide-react';
import JSZip from 'jszip';
import EditorToolbar from './EditorToolbar';
import MarkdownEditor, { PendingClipImage, MarkdownEditorHandle } from './MarkdownEditor';
import VisualCropModal from './VisualCropModal';
import SideBySidePageViewer from './SideBySidePageViewer';
import { downloadDocxFile, DocxFormattingOptions } from '../utils/docxEquationGenerator';
import {
  extractEmbeddedImagesFromPdf,
  renderPdfPagesToCanvases,
  renderImageFileToCanvas,
  processExtractedImagesFromText,
  ExtractedPdfImage,
} from '../utils/pdfImageExtractor';
import { callGeminiWithFilesDetailed } from '../utils/gemini';
import {
  buildPdfAndImageBatches,
  splitWordTextIntoChunks,
  buildContinueContextSummary,
  convertLatexTablesToMarkdown,
  OcrPageRangeInfo,
  OcrBatch,
} from '../utils/ocrChunkHelper';

interface Props {
  apiKey: string;
  model: string;
}

const IMAGE_EXTRACTION_GUIDE = `
VỀ HÌNH ẢNH, ĐỒ THỊ, HÌNH VẼ & BẢNG BIẾN THIÊN (BẮT BUỘC):
- Nếu trong tài liệu PDF/ảnh có hình ảnh minh họa, hình vẽ hình học, đồ thị hàm số, biểu đồ hoặc bảng biến thiên/bảng xét dấu: BẮT BUỘC phải trích xuất bằng cách chèn thẻ tọa độ ngay bên dưới câu hỏi hoặc đoạn văn tương ứng theo đúng cú pháp:
  ![Hình X](crop:page,ymin,xmin,ymax,xmax)
  Trong đó:
  + X là số thứ tự tăng dần (1, 2, 3...).
  + page là số thứ tự trang/ảnh (bắt đầu từ 1).
  + ymin, xmin, ymax, xmax là tọa độ chuẩn hóa trong khoảng 0 đến 1000 (trên, trái, dưới, phải).
  + LƯU Ý: Đối với bảng số liệu thống kê thông thường (bảng tần số, bảng giá trị chữ/số đơn giản), hãy chuyển thành bảng Markdown | ... |; CHỈ dùng thẻ crop cho hình vẽ, đồ thị, bảng biến thiên/bảng xét dấu.
  + QUAN TRỌNG VỀ ĐỘ CHÍNH XÁC & PHÂN BIỆT HÌNH CHUNG / HÌNH RIÊNG:
    * Khoanh SÁT MÉP đúng vùng hình vẽ/đồ thị/bảng biến thiên (chỉ vừa đủ chứa nhãn trục Ox, Oy, tên điểm A, B, C, số liệu trên hình). TUYỆT ĐỐI KHÔNG bao gồm chữ đề bài, đáp án A/B/C/D, số câu hỏi xung quanh.
    * HÌNH RIÊNG: Mỗi câu hỏi có hình/đồ thị/bảng biến thiên riêng thì xuất 1 thẻ crop riêng ngay dưới câu đó; KHÔNG gộp hình của 2 câu khác nhau vào 1 thẻ.
    * HÌNH CHUNG: Nếu nhiều câu dùng chung 1 hình/đồ thị/bảng biến thiên (ví dụ đề dẫn "Dựa vào đồ thị sau trả lời câu 1, 2..."), chỉ xuất 1 thẻ crop duy nhất ở phần đề dẫn chung. Nếu 1 câu có nhiều hình con nằm ngang cạnh nhau (ví dụ 3 hình minh họa hoặc 4 đồ thị A,B,C,D), khoanh 1 thẻ bao trọn nhóm hình đó.
- Nếu đầu vào (từ file Word) đã có sẵn thẻ ![Hình X](image_X), BẮT BUỘC giữ nguyên đúng thẻ đó ở đúng vị trí câu hỏi/đoạn văn tương ứng, không được xóa hay sửa tên thẻ.`;

function buildOcrPrompt(
  parsingMode: string,
  continueFromText?: string,
  pageRangeInfo?: OcrPageRangeInfo
) {
  let prompt = '';
  if (parsingMode === 'normal') {
    prompt = `Bạn là một chuyên gia OCR Toán học. Nhiệm vụ của bạn là bóc tách toàn bộ nội dung văn bản và công thức từ hình ảnh/tài liệu được cung cấp.
BẮT BUỘC TUÂN THỦ CÁC QUY ĐỊNH SAU ĐỂ HỆ THỐNG XỬ LÝ (NẾU KHÔNG SẼ BỊ LỖI):
1. Về Công thức Toán học: Chuyển TẤT CẢ các biểu thức toán học sang mã LaTeX chuẩn. Công thức nội dòng bọc bằng $...$, công thức độc lập bọc bằng $$...$$. Tuyệt đối không dùng ký hiệu Unicode cho các công thức đặc biệt (ví dụ: dùng $\\sqrt{x}$ thay vì √x, $\\Delta$ thay vì Δ, v.v.).
2. Về Cấu trúc Đề thi (Nếu tài liệu là đề thi trắc nghiệm):
   - Mở đầu mỗi câu hỏi PHẢI là "Câu X:" (Ví dụ: Câu 1:, Câu 2:).
   - 4 đáp án bắt buộc phải bắt đầu bằng "A.", "B.", "C.", "D." và nằm trên các dòng riêng biệt.
   - Nếu có lời giải chi tiết, phải bắt đầu bằng cụm từ "Lời giải:" ở dòng mới.
3. Về Cấu trúc Văn bản & Bảng biểu: Giữ nguyên các đoạn văn. TUYỆT ĐỐI KHÔNG tự ý cắt bớt chữ, KHÔNG tóm tắt, KHÔNG bỏ sót bất kỳ câu hỏi hay dòng nào. Nếu có bảng số liệu hoặc bảng Đúng/Sai, hãy dùng bảng Markdown chuẩn (| ... |) hoặc liệt kê các ý a), b), c), d) thành từng dòng; TUYỆT ĐỐI KHÔNG dùng \\begin{tabular}, \\begin{array} hay \\multicolumn cho bảng văn bản.
4. ${IMAGE_EXTRACTION_GUIDE}
5. Output "Sạch": KHÔNG thêm bất kỳ câu giao tiếp nào. CHỈ trả về đúng nội dung đã bóc tách.`;
  } else if (parsingMode === 'tag_questions') {
    prompt = `Bạn là một chuyên gia OCR và phân tích dữ liệu giáo dục. Nhiệm vụ của bạn là bóc tách toàn bộ nội dung văn bản và TỰ ĐỘNG GẮN THẺ mức độ nhận thức ([B], [H], [VD]) cho TẤT CẢ các câu hỏi trắc nghiệm và câu đúng/sai từ hình ảnh/tài liệu được cung cấp. Không được bỏ sót bất kỳ câu nào.
BẮT BUỘC TUÂN THỦ CÁC QUY ĐỊNH SAU:
1. Chuyển TẤT CẢ biểu thức toán học sang LaTeX chuẩn ($...$ và $$...$$).
2. Mở đầu câu trắc nghiệm PHẢI có thẻ: "Câu 1 [B]:", "Câu 2 [H]:", "Câu 3 [VD]:". Đối với Đúng/Sai: "a) [B]...", "b) [H]...".
3. 4 đáp án A, B, C, D nằm trên các dòng riêng biệt.
4. ${IMAGE_EXTRACTION_GUIDE}
5. Output "Sạch": KHÔNG thêm lời giao tiếp nào.`;
  } else {
    prompt = `Bạn là chuyên gia bóc tách dữ liệu giáo dục. Nhiệm vụ của bạn là bóc tách ĐẦY ĐỦ 100% toàn bộ nội dung đề thi trắc nghiệm từ tài liệu được cung cấp sang mã LaTeX chuẩn. Không được bỏ sót hay tóm tắt bất kỳ câu nào.
Mở đầu mỗi câu: "Câu X:". 4 đáp án A, B, C, D trên dòng riêng. Tuyệt đối không tự ý giải bài.
${IMAGE_EXTRACTION_GUIDE}
Output sạch.`;
  }

  if (pageRangeInfo && pageRangeInfo.totalPages > 0) {
    const pageListText =
      pageRangeInfo.startPage === pageRangeInfo.endPage
        ? `trang ${pageRangeInfo.startPage}`
        : `các trang từ ${pageRangeInfo.startPage} đến ${pageRangeInfo.endPage}`;
    prompt += `\n\n[PHẠM VI TRANG ĐANG XỬ LÝ]: Tài liệu đính kèm trong lần gọi này là ${pageListText} (trên tổng số ${pageRangeInfo.totalPages} trang của cả bộ tài liệu).
- BẮT BUỘC bóc tách ĐẦY ĐỦ 100% mọi câu hỏi, đáp án, văn bản và lời giải (nếu có) xuất hiện trong ${pageListText}. KHÔNG dừng giữa chừng.
- Khi chèn thẻ hình ảnh ![Hình X](crop:page,ymin,xmin,ymax,xmax), giá trị \`page\` BẮT BUỘC phải dùng đúng số trang thực tế của tài liệu gốc (ví dụ: trang đầu tiên trong phần đính kèm này là \`page = ${pageRangeInfo.startPage}\`${
      pageRangeInfo.endPage > pageRangeInfo.startPage
        ? `, trang thứ hai là \`page = ${pageRangeInfo.startPage + 1}\``
        : ''
    }).`;
  }

  if (continueFromText) {
    prompt += `\n\n[YÊU CẦU VIẾT TIẾP PHẦN CÒN THIẾU]:
${buildContinueContextSummary(continueFromText)}
Nhiệm vụ của bạn: Đối chiếu với tài liệu đính kèm và CHỈ viết tiếp phần nội dung / các câu hỏi CÒN THIẾU chưa xuất hiện trong phần đã sinh ở trên.
- TUYỆT ĐỐI KHÔNG lặp lại các câu đã có ở trên.
- Nếu tất cả nội dung trong phạm vi trang đính kèm ĐÃ ĐƯỢC SINH ĐỦ ở trên rồi, chỉ trả về đúng chuỗi: KHONG_CO_NOI_DUNG_MOI`;
  }
  return prompt;
}

export default function PdfConverter({ apiKey, model }: Props) {
  const [files, setFiles] = useState<File[]>([]);
  const [isProcessing, setIsProcessing] = useState(false);
  const [progress, setProgress] = useState(0);
  const [status, setStatus] = useState<string>('');
  const [error, setError] = useState<string>('');
  const [success, setSuccess] = useState<string>('');
  const [parsingMode, setParsingMode] = useState<string>('normal');
  const [resultText, setResultText] = useState<string>('');

  // Image extraction states
  const [extractedImages, setExtractedImages] = useState<ExtractedPdfImage[]>([]);
  const [imageMap, setImageMap] = useState<Record<string, string>>({});
  const [isExtractingImages, setIsExtractingImages] = useState(false);
  const [copiedImageId, setCopiedImageId] = useState<string | null>(null);

  // Visual Crop Modal states
  const [isCropModalOpen, setIsCropModalOpen] = useState(false);
  const [cropTargetId, setCropTargetId] = useState('image_1');
  const [cropPage, setCropPage] = useState(1);
  const [pendingClipImage, setPendingClipImage] = useState<PendingClipImage | null>(null);

  // Pre-extraction input image previews & crop state
  const [inputImagePreviews, setInputImagePreviews] = useState<Record<number, string>>({});
  const [inputCropState, setInputCropState] = useState<{
    fileIndex: number;
    canvases: HTMLCanvasElement[];
  } | null>(null);

  // Word export formatting options state (persisted to localStorage)
  const [showWordSettings, setShowWordSettings] = useState(false);
  const [wordFormatting, setWordFormatting] = useState<DocxFormattingOptions>(() => {
    try {
      const saved = localStorage.getItem('lvp_docx_formatting');
      if (saved) return JSON.parse(saved);
    } catch {}
    return {
      fontFamily: 'Times New Roman',
      fontSizePt: 13,
      lineSpacingMultiplier: 1.15,
      marginPreset: 'exam',
      choiceLayout: 'auto',
    };
  });

  const updateWordFormatting = (updates: Partial<DocxFormattingOptions>) => {
    setWordFormatting(prev => {
      const next = { ...prev, ...updates };
      try {
        localStorage.setItem('lvp_docx_formatting', JSON.stringify(next));
      } catch {}
      return next;
    });
  };

  const fileInputRef = useRef<HTMLInputElement>(null);
  const pageCanvasesRef = useRef<HTMLCanvasElement[]>([]);
  const [pageCanvases, setPageCanvases] = useState<HTMLCanvasElement[]>([]);
  const extractedImagesRef = useRef<ExtractedPdfImage[]>([]);
  const imageMapRef = useRef<Record<string, string>>({});
  const manualImageInputRef = useRef<HTMLInputElement>(null);
  const markdownEditorRef = useRef<MarkdownEditorHandle>(null);

  const preparePageCanvasesAndImages = async (fileList: File[]) => {
    setIsExtractingImages(true);
    try {
      const canvases: HTMLCanvasElement[] = [];
      const embedded: ExtractedPdfImage[] = [];

      for (const f of fileList) {
        const lowerName = f.name.toLowerCase();
        if (lowerName.endsWith('.pdf')) {
          try {
            const buf = await f.arrayBuffer();
            // Render all pages to high-res canvases for visual crop (slice copy so pdfjs worker cannot detach buf)
            const pageCanvasList = await renderPdfPagesToCanvases(buf.slice(0), 2.0, 60);
            canvases.push(...pageCanvasList);

            // Also extract embedded raster images if any
            const imgs = await extractEmbeddedImagesFromPdf(buf.slice(0));
            embedded.push(...imgs);
          } catch (pdfErr) {
            console.warn('Không thể bóc tách ảnh từ PDF:', pdfErr);
          }
        } else if (f.type.startsWith('image/') || /\.(png|jpe?g|webp)$/i.test(lowerName)) {
          try {
            const imgCanvas = await renderImageFileToCanvas(f);
            canvases.push(imgCanvas);
            embedded.push({
              id: `image_${embedded.length + 1}`,
              label: f.name.replace(/\.[^/.]+$/, '') || `Hình ${embedded.length + 1}`,
              pageNumber: 1,
              dataUrl: imgCanvas.toDataURL('image/png'),
              width: imgCanvas.width,
              height: imgCanvas.height,
              format: 'png',
              sizeBytes: f.size,
            });
          } catch (imgErr) {
            console.warn('Không thể render ảnh sang canvas:', imgErr);
          }
        } else if (lowerName.endsWith('.docx')) {
          try {
            const zip = await JSZip.loadAsync(f);
            const mediaFiles = zip.file(/^word\/media\//);
            for (const mediaFile of mediaFiles) {
              const ext = mediaFile.name.split('.').pop()?.toLowerCase() || 'png';
              const mime = ext === 'jpg' || ext === 'jpeg' ? 'image/jpeg' : 'image/png';
              const b64 = await mediaFile.async('base64');
              const dataUrl = `data:${mime};base64,${b64}`;
              embedded.push({
                id: `image_${embedded.length + 1}`,
                label: `Hình ${embedded.length + 1}`,
                pageNumber: 1,
                dataUrl,
                width: 350,
                height: 250,
                format: mime.includes('png') ? 'png' : 'jpeg',
                sizeBytes: Math.round((b64.length * 3) / 4),
              });
            }
          } catch (zipErr) {
            console.warn('Không thể bóc tách ảnh từ Word:', zipErr);
          }
        }
      }

      pageCanvasesRef.current = canvases;
      setPageCanvases(canvases);
      extractedImagesRef.current = embedded;
      setExtractedImages(embedded);

      const map: Record<string, string> = {};
      embedded.forEach((img, idx) => {
        const num = (idx + 1).toString();
        map[`image_${num}`] = img.dataUrl;
        map[num] = img.dataUrl;
        map[`hinh_${num}`] = img.dataUrl;
        map[`hình_${num}`] = img.dataUrl;
        map[`hinh ${num}`] = img.dataUrl;
        map[`hình ${num}`] = img.dataUrl;
        if (img.id) {
          map[img.id] = img.dataUrl;
        }
      });
      imageMapRef.current = map;
      setImageMap(map);
      return { canvases, embedded, imageMap: map };
    } catch (err) {
      console.error('Lỗi khi chuẩn bị dữ liệu hình ảnh:', err);
      return null;
    } finally {
      setIsExtractingImages(false);
    }
  };

  const handleAddManualImage = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      const file = e.target.files[0];
      const reader = new FileReader();
      reader.onload = () => {
        const dataUrl = reader.result as string;
        const nextIdx = (extractedImagesRef.current.length || extractedImages.length) + 1;
        const newImg: ExtractedPdfImage = {
          id: `image_${nextIdx}`,
          label: `Hình ${nextIdx} (Thêm tay)`,
          pageNumber: 1,
          dataUrl,
          width: 360,
          height: 240,
          format: file.type.includes('png') ? 'png' : 'jpeg',
          sizeBytes: file.size,
        };
        const updated = [...extractedImagesRef.current, newImg];
        extractedImagesRef.current = updated;
        setExtractedImages(updated);
        const num = nextIdx.toString();
        const updatedMap = {
          ...imageMapRef.current,
          [`image_${num}`]: dataUrl,
          [num]: dataUrl,
          [`hinh_${num}`]: dataUrl,
          [`hình_${num}`]: dataUrl,
          [`hinh${num}`]: dataUrl,
          [`hình${num}`]: dataUrl,
          [`hinh ${num}`]: dataUrl,
          [`hình ${num}`]: dataUrl,
        };
        imageMapRef.current = updatedMap;
        setImageMap(updatedMap);
        if (manualImageInputRef.current) manualImageInputRef.current.value = '';
      };
      reader.readAsDataURL(file);
    }
  };

  const handleDeleteImage = (indexToRemove: number) => {
    const updated = extractedImagesRef.current
      .filter((_, idx) => idx !== indexToRemove)
      .map((img, idx) => ({
        ...img,
        id: `image_${idx + 1}`,
        label: `Hình ${idx + 1}`,
      }));
    const map: Record<string, string> = {};
    updated.forEach((img, idx) => {
      const num = (idx + 1).toString();
      map[`image_${num}`] = img.dataUrl;
      map[num] = img.dataUrl;
      map[`hinh_${num}`] = img.dataUrl;
      map[`hình_${num}`] = img.dataUrl;
      map[`hinh${num}`] = img.dataUrl;
      map[`hình${num}`] = img.dataUrl;
      map[`hinh ${num}`] = img.dataUrl;
      map[`hình ${num}`] = img.dataUrl;
      if (img.id) {
        map[img.id] = img.dataUrl;
      }
    });
    extractedImagesRef.current = updated;
    imageMapRef.current = map;
    setExtractedImages(updated);
    setImageMap(map);
  };

  const handleInsertImageTag = (id: string, label: string) => {
    const tag = `\n\n![${label}](${id})\n\n`;
    setResultText((prev) => (prev ? prev.trimEnd() + tag : tag.trimStart()));
    setCopiedImageId(id);
    setTimeout(() => setCopiedImageId(null), 2000);
  };

  const handleOpenCrop = (targetId?: string, pageNumber: number = 1) => {
    if (pageCanvasesRef.current.length === 0) {
      if (files.length > 0) {
        preparePageCanvasesAndImages(files).then(() => {
          setCropTargetId(targetId || `image_${(extractedImagesRef.current.length || 0) + 1}`);
          setCropPage(pageNumber);
          setIsCropModalOpen(true);
        });
        return;
      }
      setError('Vui lòng chọn file PDF hoặc Ảnh trước khi mở công cụ cắt ảnh.');
      return;
    }
    setCropTargetId(targetId || `image_${(extractedImagesRef.current.length || 0) + 1}`);
    setCropPage(pageNumber);
    setIsCropModalOpen(true);
  };

  const handleSaveCrop = (
    dataUrl: string,
    targetId: string,
    label: string,
    pageNumber: number
  ) => {
    const numMatch = targetId.match(/\d+/);
    const num = numMatch ? numMatch[0] : (extractedImagesRef.current.length + 1).toString();
    const cleanId = targetId.startsWith('image_') ? targetId : `image_${num}`;

    // 1. Update or append to extractedImages
    const existingIdx = extractedImagesRef.current.findIndex(
      (img) => img.id.toLowerCase() === cleanId.toLowerCase() || img.id.toLowerCase() === targetId.toLowerCase()
    );

    const newImgItem: ExtractedPdfImage = {
      id: cleanId,
      label: label || `Hình ${num}`,
      pageNumber,
      dataUrl,
      width: 400,
      height: 300,
      format: 'png',
      sizeBytes: Math.round((dataUrl.length * 3) / 4),
    };

    let updatedList: ExtractedPdfImage[] = [];
    if (existingIdx >= 0) {
      updatedList = [...extractedImagesRef.current];
      updatedList[existingIdx] = newImgItem;
    } else {
      updatedList = [...extractedImagesRef.current, newImgItem];
    }

    extractedImagesRef.current = updatedList;
    setExtractedImages(updatedList);

    // 2. Update imageMapRef and state with all aliases
    const updatedMap = {
      ...imageMapRef.current,
      [cleanId]: dataUrl,
      [targetId]: dataUrl,
      [num]: dataUrl,
      [`hinh_${num}`]: dataUrl,
      [`hình_${num}`]: dataUrl,
      [`hinh${num}`]: dataUrl,
      [`hình${num}`]: dataUrl,
      [`hinh ${num}`]: dataUrl,
      [`hình ${num}`]: dataUrl,
      [label]: dataUrl,
    };
    imageMapRef.current = updatedMap;
    setImageMap(updatedMap);

    // 3. If targetId was NOT in the text, optionally append it
    const tag = `![${label || `Hình ${num}`}](${cleanId})`;
    if (resultText && !resultText.includes(cleanId) && !resultText.includes(targetId)) {
      setResultText((prev) => (prev ? prev.trimEnd() + `\n\n${tag}\n\n` : tag));
    }

    setSuccess(`Đã lưu thành công ảnh "${label}" (${cleanId}) và sẵn sàng nhúng vào Word!`);
  };

  const handleSideBySideQuickCrop = (dataUrl: string, pageNumber: number) => {
    const nextNum = (extractedImagesRef.current.length || 0) + 1;
    // Unique ID so it can NEVER collide with any previously system-cropped image_X
    const id = `clip_${Date.now().toString(36)}_${nextNum}`;
    const label = `Hình cắt ${nextNum}`;

    const newImg: ExtractedPdfImage = {
      id,
      label,
      pageNumber,
      dataUrl,
      width: 400,
      height: 300,
      format: 'png',
      sizeBytes: Math.round((dataUrl.length * 3) / 4),
    };

    const updated = [...extractedImagesRef.current, newImg];
    extractedImagesRef.current = updated;
    setExtractedImages(updated);

    const updatedMap = {
      ...imageMapRef.current,
      [id]: dataUrl,
    };
    imageMapRef.current = updatedMap;
    setImageMap(updatedMap);

    setPendingClipImage({ id, label, dataUrl });
  };

  const isImageFile = (f: File) =>
    f.type.startsWith('image/') || /\.(png|jpe?g|webp)$/i.test(f.name);

  const filesRef = useRef<File[]>([]);
  useEffect(() => {
    filesRef.current = files;
  }, [files]);

  // Generate object URLs for image file thumbnails
  useEffect(() => {
    const urls: Record<number, string> = {};
    const created: string[] = [];
    files.forEach((f, idx) => {
      if (isImageFile(f)) {
        const url = URL.createObjectURL(f);
        urls[idx] = url;
        created.push(url);
      }
    });
    setInputImagePreviews(urls);
    return () => {
      created.forEach((u) => URL.revokeObjectURL(u));
    };
  }, [files]);

  const addInputFiles = (incomingFiles: File[], append: boolean = true, successMsg?: string) => {
    const validTypes = [
      'application/pdf',
      'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
      'image/png',
      'image/jpeg',
      'image/jpg',
      'image/webp',
    ];

    const filteredFiles: File[] = incomingFiles.filter((f) => {
      const ext = f.name.toLowerCase();
      return (
        validTypes.includes(f.type) ||
        ext.endsWith('.docx') ||
        ext.endsWith('.pdf') ||
        ext.endsWith('.png') ||
        ext.endsWith('.jpg') ||
        ext.endsWith('.jpeg') ||
        ext.endsWith('.webp')
      );
    });

    if (filteredFiles.length === 0) {
      setError('Vui lòng chọn file PDF, Word (.docx) hoặc Ảnh (PNG/JPG/WebP).');
      return;
    }

    const nextFiles = append && filesRef.current.length > 0
      ? [...filesRef.current, ...filteredFiles]
      : filteredFiles;

    setFiles(nextFiles);
    setError('');
    setSuccess(successMsg || '');
    setResultText('');
    preparePageCanvasesAndImages(nextFiles);
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files.length > 0) {
      addInputFiles(Array.from(e.target.files), true);
      e.target.value = '';
    }
  };

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
      addInputFiles(Array.from(e.dataTransfer.files), true);
    }
  };

  const normalizePastedImageFile = (file: File, index: number): File => {
    const ext = file.type.includes('jpeg') || file.type.includes('jpg')
      ? 'jpg'
      : file.type.includes('webp')
      ? 'webp'
      : 'png';
    const hasGenericName = !file.name || file.name === 'image.png' || file.name === 'blob';
    const name = hasGenericName
      ? `anh_dan_${new Date().toISOString().slice(11, 19).replace(/:/g, '')}_${index + 1}.${ext}`
      : file.name;
    return new File([file], name, { type: file.type || 'image/png' });
  };

  // Hỗ trợ dán ảnh trực tiếp bằng Ctrl+V khi chưa xuất kết quả
  useEffect(() => {
    const onWindowPaste = (e: ClipboardEvent) => {
      if (resultText || isCropModalOpen || inputCropState || showWordSettings || isProcessing) {
        return;
      }
      const activeEl = document.activeElement as HTMLElement | null;
      const activeTag = (activeEl?.tagName || '').toLowerCase();
      if (activeTag === 'input' || activeTag === 'textarea' || activeEl?.isContentEditable) {
        return;
      }

      const pastedImages: File[] = [];
      const items = e.clipboardData?.items;
      if (items) {
        for (let i = 0; i < items.length; i++) {
          if (items[i].type.startsWith('image/')) {
            const f = items[i].getAsFile();
            if (f) pastedImages.push(normalizePastedImageFile(f, pastedImages.length));
          }
        }
      }
      if (pastedImages.length === 0 && e.clipboardData?.files) {
        const fallbackFiles = Array.from(e.clipboardData.files).filter((f) => isImageFile(f));
        fallbackFiles.forEach((f, idx) => pastedImages.push(normalizePastedImageFile(f, idx)));
      }

      if (pastedImages.length > 0) {
        e.preventDefault();
        addInputFiles(
          pastedImages,
          true,
          `Đã dán trực tiếp ${pastedImages.length} ảnh từ Clipboard!`
        );
      }
    };

    window.addEventListener('paste', onWindowPaste);
    return () => window.removeEventListener('paste', onWindowPaste);
  }, [resultText, isCropModalOpen, inputCropState, showWordSettings, isProcessing]);

  const handlePasteFromClipboardButton = async (e: React.MouseEvent) => {
    e.stopPropagation();
    try {
      if (!navigator.clipboard || typeof navigator.clipboard.read !== 'function') {
        setError('Trình duyệt không hỗ trợ đọc ảnh bằng nút bấm. Hãy nhấn Ctrl+V trực tiếp vào khung này.');
        return;
      }
      const clipboardItems = await navigator.clipboard.read();
      const pastedImages: File[] = [];
      for (const item of clipboardItems) {
        const imgType = item.types.find((t) => t.startsWith('image/'));
        if (imgType) {
          const blob = await item.getType(imgType);
          const ext = imgType.includes('jpeg') ? 'jpg' : imgType.includes('webp') ? 'webp' : 'png';
          const file = new File(
            [blob],
            `anh_dan_${new Date().toISOString().slice(11, 19).replace(/:/g, '')}_${pastedImages.length + 1}.${ext}`,
            { type: imgType }
          );
          pastedImages.push(file);
        }
      }
      if (pastedImages.length === 0) {
        setError('Clipboard hiện chưa có ảnh. Hãy chụp/cắt ảnh (Win+Shift+S) hoặc copy ảnh rồi dán lại.');
        return;
      }
      addInputFiles(
        pastedImages,
        true,
        `Đã dán trực tiếp ${pastedImages.length} ảnh từ Clipboard!`
      );
    } catch {
      setError('Trình duyệt chưa cấp quyền đọc Clipboard. Hãy nhấn Ctrl+V trực tiếp trên bàn phím để dán ảnh.');
    }
  };

  const handleRemoveInputFile = (indexToRemove: number, e: React.MouseEvent) => {
    e.stopPropagation();
    const nextFiles = files.filter((_, idx) => idx !== indexToRemove);
    if (nextFiles.length === 0) {
      handleReset();
      return;
    }
    setFiles(nextFiles);
    setError('');
    setSuccess('');
    setResultText('');
    preparePageCanvasesAndImages(nextFiles);
  };

  const handleOpenInputImageCrop = async (index: number, e: React.MouseEvent) => {
    e.stopPropagation();
    const targetFile = files[index];
    if (!targetFile || !isImageFile(targetFile)) return;
    try {
      const canvas = await renderImageFileToCanvas(targetFile);
      setInputCropState({ fileIndex: index, canvases: [canvas] });
    } catch {
      setError('Không thể mở trình cắt cho ảnh này.');
    }
  };

  const handleSaveInputImageCrop = async (dataUrl: string) => {
    if (!inputCropState) return;
    const { fileIndex } = inputCropState;
    const originalFile = files[fileIndex];
    if (!originalFile) {
      setInputCropState(null);
      return;
    }
    try {
      const res = await fetch(dataUrl);
      const blob = await res.blob();
      const baseName = originalFile.name.replace(/\.[^/.]+$/, '');
      const croppedFile = new File([blob], `${baseName}_cat.png`, { type: 'image/png' });
      const nextFiles = files.map((f, idx) => (idx === fileIndex ? croppedFile : f));
      setFiles(nextFiles);
      setError('');
      setSuccess('Đã cắt gọn ảnh thành công!');
      setResultText('');
      preparePageCanvasesAndImages(nextFiles);
    } catch {
      setError('Không thể lưu ảnh đã cắt.');
    } finally {
      setInputCropState(null);
    }
  };

  const handleReset = () => {
    setFiles([]);
    setIsProcessing(false);
    setProgress(0);
    setStatus('');
    setError('');
    setSuccess('');
    setParsingMode('normal');
    setResultText('');
    setExtractedImages([]);
    setImageMap({});
    setCopiedImageId(null);
    setPendingClipImage(null);
    setInputCropState(null);
    pageCanvasesRef.current = [];
    setPageCanvases([]);
    extractedImagesRef.current = [];
    imageMapRef.current = {};
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  const generateDocx = async (markdownText: string, originalFilename: string) => {
    setStatus('Đang biên dịch công thức sang Microsoft Equation...');
    setProgress(90);

    try {
      let baseName = originalFilename.replace(/\.(pdf|docx|png|jpg|jpeg)$/i, '');
      if (files.length > 1) baseName = 'Tai_lieu_gop';
      const filename = `${baseName}_converted.docx`;

      let finalMap = { ...imageMapRef.current, ...imageMap };

      // Self-healing: if finalMap has no images but files exist, re-extract immediately!
      if (Object.keys(finalMap).length === 0 && files.length > 0) {
        const prep = await preparePageCanvasesAndImages(files);
        if (prep) {
          finalMap = prep.imageMap;
        }
      }

      await downloadDocxFile(markdownText, filename, undefined, finalMap, wordFormatting);

      const imgCount = extractedImagesRef.current.length || extractedImages.length;
      setSuccess(
        `Lưu file Word thành công! Toàn bộ công thức (Equation) ${
          imgCount > 0 ? `và ${imgCount} hình ảnh` : ''
        } đã được tự động nhúng vào file Word.`
      );
      setProgress(100);
    } catch (err: any) {
      console.error('Error generating docx:', err);
      setError('Lỗi khi tạo file Word: ' + err.message);
    }
  };

  const handleConvert = async () => {
    if (files.length === 0) return;
    if (!apiKey) {
      setError('Vui lòng cấu hình API Key ở góc trên cùng bên phải trước khi sử dụng.');
      return;
    }

    setIsProcessing(true);
    setError('');
    setSuccess('');
    setResultText('');
    setProgress(10);

    let currentCanvases = pageCanvasesRef.current;
    let currentEmbedded = extractedImagesRef.current;
    let currentMap = imageMapRef.current;

    // Ensure page canvases and images are prepared if not already done
    if (currentCanvases.length === 0 || currentEmbedded.length === 0) {
      setStatus('Đang chuẩn bị dữ liệu trang và hình ảnh...');
      const prep = await preparePageCanvasesAndImages(files);
      if (prep) {
        currentCanvases = prep.canvases;
        currentEmbedded = prep.embedded;
        currentMap = prep.imageMap;
      }
    }

    try {
      let extractedText = '';

      // Check if all files are DOCX (currently we only support processing one docx at a time for simplicity, but let's handle if it is a docx)
      if (files.length === 1 && files[0].name.toLowerCase().endsWith('.docx')) {
        const file = files[0];
        setStatus('Đang đọc file Word (.docx)...');
        setProgress(15);

        let arrayBuffer = await file.arrayBuffer();
        let parsedText = '';

        // BƯỚC 1: Tiền xử lý chuyển đổi công thức toán học OMML sang MathML
        try {
          const zip = await JSZip.loadAsync(arrayBuffer);
          const docXmlFile = zip.file('word/document.xml');
          if (docXmlFile) {
            const xmlString = await docXmlFile.async('string');
            const parser = new DOMParser();
            const docDom = parser.parseFromString(xmlString, "application/xml");

            let domModified = false;
            const wNs = "http://schemas.openxmlformats.org/wordprocessingml/2006/main";

            // BƯỚC 1a: Chèn thẻ ![Hình X](image_X) vào đúng vị trí ảnh trong Word để Mammoth giữ lại
            try {
              const mediaFiles = zip.file(/^word\/media\//);
              const relsFile = zip.file('word/_rels/document.xml.rels');
              if (mediaFiles.length > 0 && relsFile) {
                const mediaToImageId: Record<string, string> = {};
                mediaFiles.forEach((mf, idx) => {
                  const id = `image_${idx + 1}`;
                  mediaToImageId[mf.name] = id;
                  const baseName = mf.name.replace(/^word\//, '');
                  mediaToImageId[baseName] = id;
                });

                const relsXml = await relsFile.async('string');
                const relsDom = parser.parseFromString(relsXml, "application/xml");
                const rels = relsDom.getElementsByTagName("Relationship");
                const rIdToImageId: Record<string, string> = {};
                for (let i = 0; i < rels.length; i++) {
                  const rId = rels[i].getAttribute("Id") || '';
                  const target = (rels[i].getAttribute("Target") || '').replace(/^\/+/, '');
                  const imgId = mediaToImageId[target] || mediaToImageId[`word/${target}`];
                  if (rId && imgId) {
                    rIdToImageId[rId] = imgId;
                  }
                }

                const replaceImgNodes = (tagName: string, innerTag: string, attrNames: string[]) => {
                  const nodes = Array.from(docDom.getElementsByTagName(tagName));
                  for (let i = nodes.length - 1; i >= 0; i--) {
                    const node = nodes[i];
                    const blips = node.getElementsByTagName(innerTag);
                    let matchedId = '';
                    for (let j = 0; j < blips.length; j++) {
                      for (const attr of attrNames) {
                        const val = blips[j].getAttribute(attr);
                        if (val && rIdToImageId[val]) {
                          matchedId = rIdToImageId[val];
                          break;
                        }
                      }
                      if (matchedId) break;
                    }
                    if (matchedId && node.parentNode) {
                      const num = matchedId.replace('image_', '');
                      const wText = docDom.createElementNS(wNs, "w:t");
                      wText.textContent = `\n![Hình ${num}](${matchedId})\n`;
                      const replacement = node.parentNode.nodeName === 'w:r'
                        ? wText
                        : (() => {
                            const wRun = docDom.createElementNS(wNs, "w:r");
                            wRun.appendChild(wText);
                            return wRun;
                          })();
                      node.parentNode.replaceChild(replacement, node);
                      domModified = true;
                    }
                  }
                };

                replaceImgNodes("w:drawing", "a:blip", ["r:embed", "r:link"]);
                replaceImgNodes("w:pict", "v:imagedata", ["r:id", "o:relid"]);
              }
            } catch (imgInjectErr) {
              console.warn('Lỗi gắn vị trí ảnh trong Word:', imgInjectErr);
            }

            const mathNodes = docDom.getElementsByTagName("m:oMath");
            if (mathNodes.length > 0) {
              setStatus('Đang chuyển đổi công thức Toán học nội tại (OMML -> MathML)...');
              setProgress(25);
              const xsltResponse = await fetch('/OMML2MML.XSL');
              if (xsltResponse.ok) {
                const xsltText = await xsltResponse.text();
                const xsltDoc = parser.parseFromString(xsltText, "application/xml");
                const xsltProcessor = new XSLTProcessor();
                xsltProcessor.importStylesheet(xsltDoc);

                for (let i = mathNodes.length - 1; i >= 0; i--) {
                  const mathNode = mathNodes[i];
                  try {
                    const mathmlFragment = xsltProcessor.transformToFragment(mathNode, docDom);
                    if (mathmlFragment) {
                      const serializer = new XMLSerializer();
                      let mathmlString = serializer.serializeToString(mathmlFragment);
                      mathmlString = mathmlString.replace(/mml:/g, '').replace(/xmlns:mml/g, 'xmlns');

                      const wRun = docDom.createElementNS(wNs, "w:r");
                      const wText = docDom.createElementNS(wNs, "w:t");
                      wText.textContent = ` ${mathmlString} `;
                      wRun.appendChild(wText);

                      if (mathNode.parentNode) {
                        mathNode.parentNode.replaceChild(wRun, mathNode);
                        domModified = true;
                      }
                    }
                  } catch (fragErr) {}
                }
              }
            }

            if (domModified) {
              const serializer = new XMLSerializer();
              const modifiedXml = serializer.serializeToString(docDom);
              zip.file("word/document.xml", modifiedXml);
              arrayBuffer = await zip.generateAsync({ type: "arraybuffer" });
            }
          }
        } catch (preprocessErr) {
          console.warn('Lỗi tiền xử lý toán học OMML:', preprocessErr);
        }

        // BƯỚC 2: Dùng Mammoth để trích xuất toàn bộ văn bản và công thức
        setStatus('Đang trích xuất toàn bộ văn bản và công thức...');
        setProgress(35);
        try {
          const mammoth = await import('mammoth');
          const mammothResult = await mammoth.extractRawText({ arrayBuffer });
          if (mammothResult && mammothResult.value) {
            parsedText = mammothResult.value.trim();
          }
        } catch (mErr) {
          console.warn('Lỗi khi chạy mammoth:', mErr);
        }

        // BƯỚC 3: Dự phòng trích xuất XML trực tiếp nếu Mammoth không trích xuất đủ
        if (!parsedText || parsedText.trim().length < 30) {
          try {
            const zip = await JSZip.loadAsync(file);
            const docXmlFile = zip.file('word/document.xml');
            if (docXmlFile) {
              const xmlString = await docXmlFile.async('string');
              parsedText = xmlString
                .replace(/<w:p[^>]*>/g, '\n\n')
                .replace(/<w:tab[^>]*\/>/g, '\t')
                .replace(/<w:br[^>]*\/>/g, '\n')
                .replace(/<[^>]+>/g, ' ')
                .replace(/[ \t]+/g, ' ')
                .replace(/\n\s+\n/g, '\n\n')
                .trim();
            }
          } catch (fallbackErr) {
            console.error('Lỗi trích xuất dự phòng:', fallbackErr);
          }
        }

        if (!parsedText || parsedText.trim().length < 20) {
          throw new Error('Không thể đọc được nội dung văn bản từ file Word đã tải lên. Vui lòng kiểm tra lại file .docx của bạn.');
        }

        setProgress(40);
        const wordChunks = splitWordTextIntoChunks(parsedText, 7000);
        const wordParts: string[] = [];

        const callWordChunk = async (chunkText: string, continueText?: string) => {
          if (apiKey && apiKey.trim()) {
            try {
              return await callGeminiWithFilesDetailed(
                buildOcrPrompt(parsingMode, continueText) + '\n\n[NỘI DUNG VĂN BẢN WORD GỐC]:\n' + chunkText,
                [],
                { model: model || 'gemini-2.0-flash', apiKey, timeoutMs: 90000 }
              );
            } catch (directErr: any) {
              console.warn('Gọi Google API trực tiếp cho file Word thất bại, thử qua proxy server:', directErr);
            }
          }

          const res = await fetch('/api/convert-word', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              textContent: chunkText,
              parsingMode: parsingMode,
              model: model || 'gemini-2.0-flash',
              apiKey: apiKey,
              ...(continueText ? { continueFromText: continueText } : {})
            })
          });

          if (!res.ok) {
            const errData = await res.json().catch(() => ({}));
            const fallbackMsg = !apiKey
              ? 'Vui lòng bấm vào biểu tượng Cài đặt ở góc trên bên phải để nhập Gemini API Key miễn phí từ Google AI Studio.'
              : 'Máy chủ AI đang tạm thời quá tải hoặc kết nối bị gián đoạn. Vui lòng thử lại sau giây lát.';
            throw new Error(errData.error || fallbackMsg);
          }

          const data = await res.json();
          return {
            text: data.text as string,
            finishReason: (data.finishReason as string) || 'STOP',
            isFinished: data.isFinished !== false
          };
        };

        for (let ci = 0; ci < wordChunks.length; ci++) {
          setStatus(
            wordChunks.length > 1
              ? `Đang chuyển đổi phần ${ci + 1}/${wordChunks.length} của file Word sang LaTeX...`
              : 'Đang gửi dữ liệu đến AI để chuẩn hoá sang LaTeX...'
          );
          setProgress(40 + Math.round((ci / wordChunks.length) * 38));

          let chunkResult = await callWordChunk(wordChunks[ci]);
          let acc = chunkResult.text;
          let autoLoop = 0;
          while (!chunkResult.isFinished && autoLoop < 3) {
            autoLoop++;
            setStatus(`Đang tự động viết tiếp phần ${ci + 1}/${wordChunks.length} (lần ${autoLoop})...`);
            chunkResult = await callWordChunk(wordChunks[ci], acc);
            if (!chunkResult.text || !chunkResult.text.trim()) break;
            acc += '\n' + chunkResult.text;
          }
          wordParts.push(acc.trim());
        }

        extractedText = wordParts.filter(Boolean).join('\n\n');

      } else {
        // PDF or Images (Multiple support + auto-chunking per 2 pages/images)
        setStatus('Đang đọc và chia nhỏ trang tài liệu để tránh sót câu...');
        setProgress(25);

        const batches = await buildPdfAndImageBatches(files, 1);
        const batchResults: string[] = [];
        let runningImages: ExtractedPdfImage[] = [];
        let runningImageMap: Record<string, string> = {};

        // Chỉ nén sang ảnh JPEG nếu 1 trang PDF tách ra quá nặng (> 3.5MB), còn lại giữ nguyên PDF gốc để AI đọc vector & cắt hình chính xác nhất
        const optimizeBatchFiles = (batch: OcrBatch) => {
          return batch.files.map((f, idx) => {
            if (f.mimeType === 'application/pdf' && f.base64.length > 3_500_000) {
              const pageIdx = batch.startPage - 1 + idx;
              const canvas = currentCanvases[pageIdx];
              if (canvas) {
                const jpegUrl = canvas.toDataURL('image/jpeg', 0.9);
                const b64 = jpegUrl.split(',')[1];
                if (b64) {
                  return { base64: b64, mimeType: 'image/jpeg' };
                }
              }
            }
            return f;
          });
        };

        const callFilesBatch = async (batch: OcrBatch, continueText?: string) => {
          const rangeInfo: OcrPageRangeInfo = {
            startPage: batch.startPage,
            endPage: batch.endPage,
            totalPages: batch.totalPages,
          };
          const payloadFiles = optimizeBatchFiles(batch);

          if (apiKey && apiKey.trim()) {
            try {
              return await callGeminiWithFilesDetailed(
                buildOcrPrompt(parsingMode, continueText, rangeInfo),
                payloadFiles,
                { model: model || 'gemini-2.0-flash', apiKey, timeoutMs: 90000 }
              );
            } catch (directErr: any) {
              console.warn('Gọi Google API trực tiếp cho file PDF/Ảnh thất bại, thử qua proxy server:', directErr);
            }
          }

          const res = await fetch('/api/convert-pdf', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              files: payloadFiles,
              parsingMode: parsingMode,
              customPrompt: buildOcrPrompt(parsingMode, continueText, rangeInfo),
              model: model || 'gemini-2.0-flash',
              apiKey: apiKey,
              ...(continueText ? { continueFromText: continueText } : {})
            })
          });

          if (!res.ok) {
            const errData = await res.json().catch(() => ({}));
            const fallbackMsg = !apiKey
              ? 'Vui lòng bấm vào biểu tượng Cài đặt ở góc trên bên phải để nhập Gemini API Key miễn phí từ Google AI Studio.'
              : 'Máy chủ AI đang tạm thời quá tải hoặc kết nối bị gián đoạn. Vui lòng thử lại sau giây lát.';
            throw new Error(errData.error || fallbackMsg);
          }

          const data = await res.json();
          return {
            text: data.text as string,
            finishReason: (data.finishReason as string) || 'STOP',
            isFinished: data.isFinished !== false
          };
        };

        for (let bi = 0; bi < batches.length; bi++) {
          const batch = batches[bi];
          const rangeLabel =
            batch.startPage === batch.endPage
              ? `trang ${batch.startPage}/${batch.totalPages}`
              : `trang ${batch.startPage}–${batch.endPage}/${batch.totalPages}`;
          setStatus(
            batches.length > 1
              ? `Đang OCR ${rangeLabel}...`
              : 'Đang gửi dữ liệu đến AI siêu tốc...'
          );
          setProgress(30 + Math.round((bi / batches.length) * 48));

          let batchRes = await callFilesBatch(batch);
          let acc = batchRes.text;
          let autoLoop = 0;
          while (!batchRes.isFinished && autoLoop < 3) {
            autoLoop++;
            setStatus(`Đang tự động viết tiếp ${rangeLabel} (lần ${autoLoop})...`);
            batchRes = await callFilesBatch(batch, acc);
            if (!batchRes.text || !batchRes.text.trim()) break;
            acc += '\n' + batchRes.text;
          }

          // Cắt ảnh ngay cho đúng trang vừa OCR xong, đánh số tuần tự 1, 2, 3, 4...
          const croppedPage = processExtractedImagesFromText(
            acc.trim(),
            currentCanvases,
            runningImages,
            batch.startPage === batch.endPage ? batch.startPage : undefined
          );
          runningImages = croppedPage.extractedImages;
          runningImageMap = { ...runningImageMap, ...croppedPage.imageMap };
          batchResults.push(croppedPage.processedText.trim());

          if (bi < batches.length - 1) {
            await new Promise(r => setTimeout(r, 350));
          }
        }

        const finalText = convertLatexTablesToMarkdown(batchResults.filter(Boolean).join('\n\n'));
        imageMapRef.current = runningImageMap;
        extractedImagesRef.current = runningImages;
        setResultText(finalText);
        setImageMap(runningImageMap);
        setExtractedImages(runningImages);
        setStatus('Hoàn thành trích xuất! Chữ, công thức và hình ảnh đã được dán ngay dưới từng câu hỏi.');
        setSuccess('Đã trích xuất xong nội dung. Toàn bộ hình ảnh/đồ thị đã được tự động dán ngay bên dưới các câu hỏi tương ứng và sẵn sàng xuất ra file Word.');
        setProgress(100);
        return;
      }

      setProgress(80);
      setStatus('Đang tự động bóc tách và dán hình ảnh vào từng câu hỏi...');
      const { processedText, imageMap: newMap, extractedImages: finalImages } =
        processExtractedImagesFromText(extractedText, currentCanvases, currentEmbedded);

      const mergedMap = { ...currentMap, ...imageMapRef.current, ...newMap };
      imageMapRef.current = mergedMap;
      extractedImagesRef.current = finalImages;

      setResultText(processedText);
      setImageMap(mergedMap);
      setExtractedImages(finalImages);
      setStatus('Hoàn thành trích xuất! Chữ, công thức và hình ảnh đã được dán ngay dưới từng câu hỏi.');
      setSuccess('Đã trích xuất xong nội dung. Toàn bộ hình ảnh/đồ thị đã được tự động dán ngay bên dưới các câu hỏi tương ứng và sẵn sàng xuất ra file Word.');
      setProgress(100);

    } catch (err: any) {
      console.error('Conversion error:', err);
      setError(err.message || 'Có lỗi xảy ra trong quá trình chuyển đổi.');
    } finally {
      setIsProcessing(false);
    }
  };

  const handleContinueConvert = async () => {
    if (files.length === 0 || !resultText) return;

    setIsProcessing(true);
    setError('');
    setSuccess('');
    setStatus('Đang kiểm tra các phần còn thiếu để AI sinh tiếp...');
    setProgress(20);

    try {
      let appendedRawText = '';

      if (files.length === 1 && files[0].name.toLowerCase().endsWith('.docx')) {
        const file = files[0];
        const zip = await JSZip.loadAsync(file);
        const docXmlFile = zip.file('word/document.xml');
        if (!docXmlFile) throw new Error('File Word không hợp lệ.');
        const xmlString = await docXmlFile.async('string');
        const parser = new DOMParser();
        const xsltResponse = await fetch('/OMML2MML.XSL');
        const xsltText = await xsltResponse.text();
        const xmlDoc = parser.parseFromString(xmlString, 'application/xml');
        const xsltDoc = parser.parseFromString(xsltText, 'application/xml');
        const xsltProcessor = new XSLTProcessor();
        xsltProcessor.importStylesheet(xsltDoc);
        const resultDoc = xsltProcessor.transformToDocument(xmlDoc);
        const serializeNode = (node: Node): string => {
          if (node.nodeType === Node.TEXT_NODE) return node.textContent || '';
          if (node.nodeType === Node.ELEMENT_NODE) {
            const el = node as Element;
            if (el.tagName.includes('mml:math') || el.tagName === 'math') {
              return new XMLSerializer().serializeToString(el) + ' ';
            }
            let childText = '';
            for (let i = 0; i < el.childNodes.length; i++) childText += serializeNode(el.childNodes[i]);
            if (el.tagName === 'w:p') return childText + '\n\n';
            return childText;
          }
          return '';
        };
        const parsedText = serializeNode(resultDoc.documentElement);
        const chunks = splitWordTextIntoChunks(parsedText, 7000);
        const accumulatedParts: string[] = [];
        let runningContext = resultText;

        for (let ci = 0; ci < chunks.length; ci++) {
          setStatus(`Đang đối chiếu phần ${ci + 1}/${chunks.length} của file Word...`);
          setProgress(25 + Math.round((ci / chunks.length) * 60));

          let chunkOut = '';
          if (apiKey && apiKey.trim()) {
            try {
              const res = await callGeminiWithFilesDetailed(
                buildOcrPrompt(parsingMode, runningContext) + '\n\n[NỘI DUNG VĂN BẢN WORD GỐC]:\n' + chunks[ci],
                [],
                { model: model || 'gemini-2.0-flash', apiKey, timeoutMs: 90000 }
              );
              chunkOut = res.text;
            } catch (e) {
              console.warn('Direct Word continue AI call failed, trying server:', e);
            }
          }
          if (!chunkOut) {
            const res = await fetch('/api/convert-word', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({
                textContent: chunks[ci],
                parsingMode,
                model: model || 'gemini-2.0-flash',
                apiKey,
                continueFromText: runningContext,
              }),
            });
            if (!res.ok) {
              const errData = await res.json().catch(() => ({}));
              throw new Error(errData.error || 'Không thể tạo tiếp nội dung. Vui lòng thử lại sau.');
            }
            const data = await res.json();
            chunkOut = data.text || '';
          }

          const cleaned = chunkOut.replace(/KHONG_CO_NOI_DUNG_MOI/g, '').trim();
          if (cleaned) {
            accumulatedParts.push(cleaned);
            runningContext += '\n\n' + cleaned;
          }
        }
        appendedRawText = accumulatedParts.join('\n\n');
      } else {
        const batches = await buildPdfAndImageBatches(files, 2);
        const accumulatedParts: string[] = [];
        let runningContext = resultText;

        for (let bi = 0; bi < batches.length; bi++) {
          const batch = batches[bi];
          const rangeInfo: OcrPageRangeInfo = {
            startPage: batch.startPage,
            endPage: batch.endPage,
            totalPages: batch.totalPages,
          };
          const rangeLabel =
            batch.startPage === batch.endPage
              ? `trang ${batch.startPage}/${batch.totalPages}`
              : `trang ${batch.startPage}–${batch.endPage}/${batch.totalPages}`;
          setStatus(`Đang kiểm tra và sinh tiếp ${rangeLabel}...`);
          setProgress(25 + Math.round((bi / batches.length) * 60));

          const prompt = buildOcrPrompt(parsingMode, runningContext, rangeInfo);
          let batchOut = '';

          if (apiKey && apiKey.trim()) {
            try {
              const res = await callGeminiWithFilesDetailed(
                prompt,
                batch.files,
                { model: model || 'gemini-2.0-flash', apiKey, timeoutMs: 90000 }
              );
              batchOut = res.text;
            } catch (e) {
              console.warn('Direct PDF continue AI call failed, trying server:', e);
            }
          }
          if (!batchOut) {
            const res = await fetch('/api/convert-pdf', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({
                files: batch.files,
                parsingMode,
                customPrompt: prompt,
                model: model || 'gemini-2.0-flash',
                apiKey,
                continueFromText: runningContext,
              }),
            });
            if (!res.ok) {
              const errData = await res.json().catch(() => ({}));
              throw new Error(errData.error || 'Không thể tạo tiếp nội dung. Vui lòng thử lại sau.');
            }
            const data = await res.json();
            batchOut = data.text || '';
          }

          const cleaned = batchOut.replace(/KHONG_CO_NOI_DUNG_MOI/g, '').trim();
          if (cleaned) {
            accumulatedParts.push(cleaned);
            runningContext += '\n\n' + cleaned;
          }
        }
        appendedRawText = accumulatedParts.join('\n\n');
      }

      if (!appendedRawText.trim()) {
        setProgress(100);
        setStatus('AI xác nhận toàn bộ nội dung trong file đã được bóc tách đầy đủ.');
        setSuccess('Không phát hiện câu hỏi còn thiếu — nội dung hiện tại đã đầy đủ so với tài liệu gốc.');
        return;
      }

      const { processedText: continuedText, imageMap: continuedMap, extractedImages: continuedImages } =
        processExtractedImagesFromText(appendedRawText, pageCanvasesRef.current, extractedImagesRef.current);
      const mergedContinuedMap = { ...continuedMap, ...imageMapRef.current };
      imageMapRef.current = mergedContinuedMap;
      extractedImagesRef.current = continuedImages;
      setResultText(prev => prev.trimEnd() + '\n\n' + continuedText.trim());
      setImageMap(mergedContinuedMap);
      setExtractedImages(continuedImages);

      setProgress(100);
      setStatus('Đã nối thêm phần nội dung còn thiếu!');
      setSuccess('Đã tạo tiếp phần nội dung bị thiếu thành công!');
    } catch (err: any) {
      setError(err.message || 'Lỗi khi sinh tiếp nội dung.');
    } finally {
      setIsProcessing(false);
    }
  };

  const handleDownloadWord = () => {
    if (!resultText) return;
    const filename = files.length > 0 ? files[0].name : 'Tai_lieu_chuyen_doi';
    generateDocx(resultText, filename);
  };

  // Đồng bộ hai chiều với thanh Ribbon Word
  useEffect(() => {
    window.dispatchEvent(
      new CustomEvent('lvp_vanban_state_change', {
        detail: {
          pdfParsingMode: parsingMode,
          pdfHasResult: Boolean(resultText),
        },
      })
    );
  }, [parsingMode, resultText]);

  useEffect(() => {
    const onRibbonAction = (e: Event) => {
      const action = (e as CustomEvent).detail;
      if (!action) return;
      if (action.type === 'pdf_set_mode' && action.mode) {
        setParsingMode(action.mode);
      } else if (action.type === 'pdf_open_crop') {
        handleOpenCrop();
      } else if (action.type === 'pdf_open_word_settings') {
        setShowWordSettings(true);
      } else if (action.type === 'pdf_reset') {
        handleReset();
      } else if (action.type === 'pdf_download_word') {
        handleDownloadWord();
      }
    };
    window.addEventListener('lvp_vanban_ribbon_action', onRibbonAction);
    return () => window.removeEventListener('lvp_vanban_ribbon_action', onRibbonAction);
  });

  return (
    <div className="flex flex-col w-full space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3 border-b border-slate-200 dark:border-slate-800">
        <div>
          <h2 className="text-base sm:text-lg font-bold text-slate-800 dark:text-slate-100 flex items-center gap-2">
            <FileText size={19} className="text-[#0F6CBD] dark:text-sky-400" />
            <span>Chuyển đổi nâng cao (PDF / Word / Ảnh) sang LaTeX</span>
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Bóc tách văn bản, công thức MathType/OMML sang LaTeX chuẩn và tự động nhúng hình ảnh vào Word (.docx)
          </p>
          <p className="text-xs text-amber-700 dark:text-amber-300 bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800/70 rounded-lg px-2.5 py-1.5 mt-1.5 inline-flex items-center gap-1.5">
            <Crop size={14} className="shrink-0 text-amber-600 dark:text-amber-400" />
            <span>
              <strong>Ghi chú:</strong> Hãy tự cắt ảnh ở khung bên trái rồi dán vào vị trí tương ứng ở khung bên phải trước khi tải file về máy.
            </span>
          </p>
        </div>
        <div className="flex items-center gap-2 text-xs">
          <span className="px-2.5 py-1 rounded-full bg-sky-50 dark:bg-sky-950/40 border border-sky-200 dark:border-sky-800 text-[#0F6CBD] dark:text-sky-300 font-semibold">
            {parsingMode === 'normal'
              ? 'Chế độ: Chuẩn LaTeX'
              : parsingMode === 'tag_questions'
              ? 'Chế độ: Gắn thẻ [B][H][VD]'
              : 'Chế độ: Chỉ đề thi'}
          </span>
        </div>
      </div>

      <div className="max-w-3xl mx-auto w-full mb-3 space-y-3">
        <div
          className={`border-2 border-dashed rounded-2xl transition-all flex flex-col justify-center items-center ${
            files.length > 0
              ? 'p-3.5 border-teal-500 bg-teal-50/50 dark:bg-teal-900/20'
              : 'p-5 min-h-[124px] text-center border-slate-300 dark:border-slate-600 hover:bg-slate-50 dark:hover:bg-slate-700/50'
          }`}
          onDragOver={handleDragOver}
          onDrop={handleDrop}
        >
          <input
            type="file"
            multiple
            accept="application/pdf,.docx,image/png,image/jpeg,image/jpg,image/webp"
            className="hidden"
            ref={fileInputRef}
            onChange={handleFileChange}
          />

          {files.length === 0 ? (
            <div className="flex flex-col items-center justify-center cursor-pointer w-full py-1.5" onClick={() => fileInputRef.current?.click()}>
              <div className="w-11 h-11 bg-teal-100 dark:bg-teal-900/40 text-teal-600 rounded-full flex items-center justify-center mb-2.5">
                <Upload size={22} />
              </div>
              <h3 className="text-sm sm:text-base font-bold text-slate-700 dark:text-slate-200">
                Kéo thả, Chọn file hoặc Dán ảnh (Ctrl+V) vào đây
              </h3>
              <p className="text-slate-400 text-xs mt-0.5">
                Hỗ trợ tải lên nhiều file PDF, Word, Ảnh hoặc cắt dán ảnh trực tiếp từ màn hình
              </p>
              <div className="flex flex-wrap items-center justify-center gap-2 mt-3">
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    fileInputRef.current?.click();
                  }}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-600 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:border-teal-500 hover:text-teal-600 dark:hover:text-teal-400 shadow-xs transition cursor-pointer"
                >
                  <Upload size={13} />
                  Chọn file
                </button>
                <button
                  type="button"
                  onClick={handlePasteFromClipboardButton}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-teal-600 hover:bg-teal-700 text-white text-xs font-semibold shadow-xs transition cursor-pointer"
                >
                  <ClipboardPaste size={13} />
                  Dán ảnh trực tiếp (Ctrl+V)
                </button>
              </div>
            </div>
          ) : (
            <div className="flex flex-col gap-3 w-full">
              <div className="flex flex-wrap items-center gap-2.5">
                {files.map((f, i) => {
                  const previewUrl = inputImagePreviews[i];
                  return previewUrl ? (
                    <div
                      key={`${f.name}-${i}`}
                      className="group relative flex items-center gap-2 p-1.5 pr-2 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-600 rounded-xl shadow-xs"
                    >
                      <img
                        src={previewUrl}
                        alt={f.name}
                        className="w-12 h-12 object-cover rounded-lg border border-slate-200 dark:border-slate-700 shrink-0 bg-slate-100"
                      />
                      <div className="flex flex-col min-w-0 max-w-[130px]">
                        <span className="truncate text-xs text-slate-700 dark:text-slate-200 font-medium" title={f.name}>
                          {f.name}
                        </span>
                        <div className="flex items-center gap-1.5 mt-1">
                          <button
                            type="button"
                            onClick={(e) => handleOpenInputImageCrop(i, e)}
                            disabled={isProcessing}
                            className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-amber-50 dark:bg-amber-900/30 text-amber-700 dark:text-amber-300 hover:bg-amber-100 text-[11px] font-semibold transition cursor-pointer"
                            title="Cắt gọn vùng ảnh này trước khi trích xuất"
                          >
                            <Crop size={11} />
                            Cắt ảnh
                          </button>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={(e) => handleRemoveInputFile(i, e)}
                        disabled={isProcessing}
                        className="p-1 text-slate-400 hover:text-red-500 rounded-lg hover:bg-red-50 dark:hover:bg-red-900/20 transition cursor-pointer"
                        title="Xóa ảnh này"
                      >
                        <X size={13} />
                      </button>
                    </div>
                  ) : (
                    <div
                      key={`${f.name}-${i}`}
                      className="flex items-center gap-1.5 px-2.5 py-1.5 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-600 rounded-xl text-xs shadow-xs"
                    >
                      <FileText size={14} className="text-teal-600 shrink-0" />
                      <span className="truncate max-w-[160px] text-slate-700 dark:text-slate-300 font-medium" title={f.name}>
                        {f.name}
                      </span>
                      <button
                        type="button"
                        onClick={(e) => handleRemoveInputFile(i, e)}
                        disabled={isProcessing}
                        className="ml-0.5 p-0.5 text-slate-400 hover:text-red-500 rounded transition cursor-pointer"
                        title="Xóa file này"
                      >
                        <X size={13} />
                      </button>
                    </div>
                  );
                })}
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-teal-200/70 dark:border-teal-800/50">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-xs font-bold text-slate-700 dark:text-slate-200">
                    Đã chọn {files.length} file
                  </span>
                  <span className="text-[11px] text-slate-500 dark:text-slate-400 hidden sm:inline">
                    (Nhấn Ctrl+V để dán thêm ảnh)
                  </span>
                </div>

                <div className="flex flex-wrap items-center gap-1.5">
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      fileInputRef.current?.click();
                    }}
                    disabled={isProcessing}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-600 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:border-teal-500 hover:text-teal-600 transition cursor-pointer"
                  >
                    <Plus size={12} />
                    Thêm file
                  </button>
                  <button
                    type="button"
                    onClick={handlePasteFromClipboardButton}
                    disabled={isProcessing}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-teal-600 hover:bg-teal-700 text-white text-xs font-semibold transition cursor-pointer"
                  >
                    <ClipboardPaste size={12} />
                    Dán thêm ảnh
                  </button>
                  <button
                    type="button"
                    onClick={handleReset}
                    className="text-xs font-semibold text-slate-500 hover:text-red-500 transition-colors cursor-pointer px-2 py-1 rounded-lg hover:bg-red-50 dark:hover:bg-red-900/20"
                    disabled={isProcessing}
                  >
                    Huỷ bỏ
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>

        <div className="flex items-center justify-center max-w-md mx-auto pt-1">
          <button
            onClick={resultText ? handleContinueConvert : handleConvert}
            disabled={files.length === 0 || isProcessing}
            className={`w-full flex items-center justify-center gap-2 px-6 py-3.5 rounded-2xl font-bold text-sm transition-all shadow-lg shadow-teal-500/20 ${
              files.length === 0 || isProcessing
                ? 'bg-slate-200 text-slate-400 cursor-not-allowed dark:bg-slate-700 dark:text-slate-500 shadow-none'
                : 'bg-teal-600 text-white hover:bg-teal-700 hover:shadow-teal-500/40 hover:-translate-y-0.5'
            }`}
          >
            {isProcessing ? (
              <>
                <Loader2 size={18} className="animate-spin" />
                Đang xử lý...
              </>
            ) : resultText ? (
              'Tiếp Tục Trích Xuất'
            ) : (
              'Bắt Đầu Trích Xuất'
            )}
          </button>
        </div>
      </div>

      {error && (
        <div className="mt-4 p-4 bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 rounded-2xl flex items-start gap-3 text-red-600 dark:text-red-400 text-sm">
          <AlertCircle size={18} className="shrink-0 mt-0.5" />
          <div className="font-medium">{error}</div>
        </div>
      )}

      {success && !resultText && (
        <div className="mt-4 p-4 bg-green-50 dark:bg-green-900/20 border border-green-200 dark:border-green-800 rounded-2xl flex items-start gap-3 text-green-700 dark:text-green-400 text-sm">
          <CheckCircle2 size={18} className="shrink-0 mt-0.5" />
          <div className="font-medium">{success}</div>
        </div>
      )}

      {isProcessing && (
        <div className="mt-6 space-y-3 p-6 bg-slate-50 dark:bg-slate-900/50 rounded-2xl border border-slate-100 dark:border-slate-700">
          <div className="flex items-center justify-between text-sm font-semibold text-teal-700 dark:text-teal-400">
            <div className="flex items-center gap-2">
              <Loader2 size={16} className="animate-spin" />
              {status}
            </div>
            <span>{progress}%</span>
          </div>
          <div className="w-full bg-slate-200 dark:bg-slate-700 rounded-full h-2.5 overflow-hidden">
            <div
              className="bg-teal-600 h-2.5 rounded-full transition-all duration-300 ease-out"
              style={{ width: `${progress}%` }}
            ></div>
          </div>
        </div>
      )}

      {/* LIVE PREVIEW EDITOR - SIDE BY SIDE */}
      {resultText && (
        <div className="mt-8 border border-slate-200 dark:border-slate-700 rounded-3xl overflow-hidden shadow-sm bg-white dark:bg-slate-800">
          <div className="bg-slate-50 dark:bg-slate-900/50 px-6 py-4 border-b border-slate-200 dark:border-slate-700 flex justify-between items-center">
            <h3 className="font-bold text-slate-800 dark:text-slate-100 flex items-center gap-2">
              <Edit3 size={18} className="text-teal-600" />
              Chế độ đối chiếu (Side-by-Side Editor)
            </h3>
            <span className="text-xs font-medium px-2.5 py-1 bg-green-100 text-green-700 dark:bg-green-900/40 dark:text-green-400 rounded-lg">
              Sẵn sàng xuất file
            </span>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 divide-y lg:divide-y-0 lg:divide-x divide-slate-200 dark:divide-slate-700">
            {/* Cột trái: Hiển thị & kéo chuột cắt trực tiếp từ trang gốc */}
            <SideBySidePageViewer
              files={files}
              pageCanvases={pageCanvases.length > 0 ? pageCanvases : pageCanvasesRef.current}
              onQuickCrop={handleSideBySideQuickCrop}
              pendingClipImage={pendingClipImage}
            />

            {/* Cột phải: Khung soạn thảo */}
            <div className="p-0 bg-white dark:bg-slate-800 flex flex-col">
              <EditorToolbar
                text={resultText}
                setText={setResultText}
                onContinue={handleContinueConvert}
                isProcessing={isProcessing}
                hasPendingImage={Boolean(pendingClipImage)}
                onPastePendingImage={() => {
                  if (!pendingClipImage) return;
                  if (markdownEditorRef.current) {
                    markdownEditorRef.current.pastePendingAtSelection();
                  } else {
                    const tag = `\n\n![${pendingClipImage.label}](${pendingClipImage.id})\n\n`;
                    setResultText((prev) => (prev ? prev.trimEnd() + tag : tag.trimStart()));
                    setPendingClipImage(null);
                  }
                }}
              />
              <MarkdownEditor
                ref={markdownEditorRef}
                text={resultText}
                setText={setResultText}
                imageMap={imageMap}
                onOpenCrop={handleOpenCrop}
                pendingClipImage={pendingClipImage}
                onClearPendingClip={() => setPendingClipImage(null)}
                onRegisterClipboardImage={(dataUrl) => {
                  const nextNum = (extractedImagesRef.current.length || 0) + 1;
                  const id = `clip_${Date.now().toString(36)}_${nextNum}`;
                  const label = `Hình dán ${nextNum}`;
                  const newImg: ExtractedPdfImage = {
                    id,
                    label,
                    pageNumber: 1,
                    dataUrl,
                    width: 400,
                    height: 300,
                    format: 'png',
                    sizeBytes: Math.round((dataUrl.length * 3) / 4),
                  };
                  const updated = [...extractedImagesRef.current, newImg];
                  extractedImagesRef.current = updated;
                  setExtractedImages(updated);
                  const updatedMap = { ...imageMapRef.current, [id]: dataUrl };
                  imageMapRef.current = updatedMap;
                  setImageMap(updatedMap);
                  return { id, label };
                }}
              />
            </div>
          </div>

          <div className="bg-slate-50 dark:bg-slate-900/50 px-6 py-3 border-t border-slate-200 dark:border-slate-700 flex items-center justify-between gap-4">
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Bạn có thể nhìn đề bài gốc ở cột bên trái để dò lỗi, kéo cắt hình trực tiếp và dùng thanh công cụ phía trên để <strong>Định dạng Word</strong> hoặc <strong>Xuất file Word (.docx)</strong>.
            </p>
          </div>
        </div>
      )}

      {/* MODAL TÙY CHỈNH ĐỊNH DẠNG WORD */}
      {showWordSettings && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs animate-in fade-in duration-150">
          <div className="bg-white dark:bg-slate-800 rounded-3xl max-w-lg w-full p-6 shadow-2xl border border-slate-200 dark:border-slate-700 relative">
            <div className="flex items-center justify-between pb-4 border-b border-slate-100 dark:border-slate-700 mb-5">
              <div className="flex items-center gap-2.5">
                <div className="w-10 h-10 rounded-xl bg-teal-100 dark:bg-teal-900/50 flex items-center justify-center text-teal-600 dark:text-teal-400 shadow-xs">
                  <Settings size={20} />
                </div>
                <div>
                  <h3 className="font-bold text-slate-800 dark:text-slate-100 text-base">
                    Tùy chỉnh định dạng file Word (.docx)
                  </h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Cấu hình font chữ, căn lề và cách sắp xếp đáp án theo nhu cầu
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowWordSettings(false)}
                className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 text-lg font-bold p-1 cursor-pointer"
              >
                ✕
              </button>
            </div>

            <div className="space-y-4 text-sm">
              {/* Phông chữ */}
              <div>
                <label className="block font-bold text-slate-700 dark:text-slate-300 text-xs mb-1.5">
                  Phông chữ (Font)
                </label>
                <select
                  value={wordFormatting.fontFamily || 'Times New Roman'}
                  onChange={e => updateWordFormatting({ fontFamily: e.target.value })}
                  className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-medium text-slate-800 dark:text-slate-200 focus:outline-none focus:ring-2 focus:ring-teal-500 cursor-pointer"
                >
                  <option value="Times New Roman">Times New Roman (Chuẩn đề thi & văn bản chính thức)</option>
                  <option value="Arial">Arial (Không chân, hiện đại)</option>
                  <option value="Calibri">Calibri (Mặc định MS Office)</option>
                  <option value="Segoe UI">Segoe UI</option>
                </select>
              </div>

              {/* Cỡ chữ & Giãn dòng */}
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-slate-700 dark:text-slate-300 text-xs mb-1.5">
                    Cỡ chữ chính (Font size)
                  </label>
                  <select
                    value={wordFormatting.fontSizePt || 13}
                    onChange={e => updateWordFormatting({ fontSizePt: Number(e.target.value) })}
                    className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-medium text-slate-800 dark:text-slate-200 focus:outline-none focus:ring-2 focus:ring-teal-500 cursor-pointer"
                  >
                    <option value={12}>12 pt (Nhỏ gọn, tiết kiệm trang in)</option>
                    <option value={13}>13 pt (Chuẩn đề thi THPT & văn bản VN)</option>
                    <option value={14}>14 pt (Chữ to, rõ nét)</option>
                  </select>
                </div>

                <div>
                  <label className="block font-bold text-slate-700 dark:text-slate-300 text-xs mb-1.5">
                    Khoảng cách dòng (Line Spacing)
                  </label>
                  <select
                    value={wordFormatting.lineSpacingMultiplier || 1.15}
                    onChange={e => updateWordFormatting({ lineSpacingMultiplier: Number(e.target.value) })}
                    className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-medium text-slate-800 dark:text-slate-200 focus:outline-none focus:ring-2 focus:ring-teal-500 cursor-pointer"
                  >
                    <option value={1.0}>1.0x (Đơn - Single, gọn gàng nhất)</option>
                    <option value={1.15}>1.15x (Chuẩn quy chuẩn Việt Nam)</option>
                    <option value={1.25}>1.25x (Thoáng hơn)</option>
                    <option value={1.5}>1.5x (Thoáng rộng 1.5 dòng)</option>
                  </select>
                </div>
              </div>

              {/* Căn lề trang */}
              <div>
                <label className="block font-bold text-slate-700 dark:text-slate-300 text-xs mb-1.5">
                  Căn lề trang in (Margins)
                </label>
                <select
                  value={wordFormatting.marginPreset || 'exam'}
                  onChange={e => updateWordFormatting({ marginPreset: e.target.value as any })}
                  className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-medium text-slate-800 dark:text-slate-200 focus:outline-none focus:ring-2 focus:ring-teal-500 cursor-pointer"
                >
                  <option value="exam">Chuẩn đề thi (Trên 2.0cm, Dưới 2.0cm, Trái 2.5cm, Phải 2.0cm)</option>
                  <option value="nd30">Nghị định 30/2020 (Trên 2.0cm, Dưới 2.0cm, Trái 3.0cm, Phải 1.5cm)</option>
                  <option value="compact">Tiết kiệm giấy (Lề 1.5cm toàn bộ 4 phía)</option>
                  <option value="standard">Chuẩn MS Word (Mỗi cạnh 2.54cm / 1 inch)</option>
                </select>
              </div>

              {/* Bố cục 4 đáp án A, B, C, D */}
              <div>
                <label className="block font-bold text-slate-700 dark:text-slate-300 text-xs mb-1.5">
                  Bố cục 4 đáp án trắc nghiệm (A, B, C, D)
                </label>
                <select
                  value={wordFormatting.choiceLayout || 'auto'}
                  onChange={e => updateWordFormatting({ choiceLayout: e.target.value as any })}
                  className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-medium text-slate-800 dark:text-slate-200 focus:outline-none focus:ring-2 focus:ring-teal-500 cursor-pointer"
                >
                  <option value="auto">Tự động thông minh (Ngắn trên 1 dòng 4 cột, vừa 2 cột, dài 4 dòng)</option>
                  <option value="two_columns">Luôn chia 2 cột đều nhau (A, B hàng 1 | C, D hàng 2)</option>
                  <option value="one_column">Mỗi đáp án 1 dòng riêng biệt (Thẳng đứng)</option>
                  <option value="keep">Giữ nguyên như văn bản gốc</option>
                </select>
              </div>
            </div>

            <div className="mt-6 pt-4 border-t border-slate-100 dark:border-slate-700 flex justify-between items-center">
              <button
                type="button"
                onClick={() => {
                  updateWordFormatting({
                    fontFamily: 'Times New Roman',
                    fontSizePt: 13,
                    lineSpacingMultiplier: 1.15,
                    marginPreset: 'exam',
                    choiceLayout: 'auto',
                  });
                }}
                className="px-3 py-1.5 text-xs text-slate-500 hover:text-slate-700 dark:text-slate-400 dark:hover:text-slate-200 font-medium cursor-pointer"
              >
                Khôi phục mặc định
              </button>
              <button
                type="button"
                onClick={() => setShowWordSettings(false)}
                className="px-5 py-2 bg-teal-600 hover:bg-teal-700 text-white text-xs font-bold rounded-xl transition shadow-xs cursor-pointer"
              >
                Hoàn tất & Đóng
              </button>
            </div>
          </div>
        </div>
      )}

      {/* MODAL CẮT ẢNH TRỰC TIẾP TỪ TÀI LIỆU (VISUAL SNIP TOOL) */}
      <VisualCropModal
        isOpen={isCropModalOpen}
        onClose={() => setIsCropModalOpen(false)}
        pageCanvases={pageCanvasesRef.current}
        initialTargetId={cropTargetId}
        initialPage={cropPage}
        existingImages={extractedImages}
        onSaveCrop={handleSaveCrop}
      />

      {/* MODAL CẮT ẢNH ĐẦU VÀO TRƯỚC KHI TRÍCH XUẤT */}
      <VisualCropModal
        isOpen={Boolean(inputCropState)}
        onClose={() => setInputCropState(null)}
        pageCanvases={inputCropState?.canvases || []}
        initialPage={1}
        cropOnly={true}
        onSaveCrop={(dataUrl) => handleSaveInputImageCrop(dataUrl)}
      />
    </div>
  );
}
