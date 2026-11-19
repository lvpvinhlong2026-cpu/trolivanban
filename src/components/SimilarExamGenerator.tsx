import React, { useState, useRef } from 'react';
import { 
  Upload, 
  FileText, 
  Loader2, 
  Download, 
  AlertCircle, 
  CheckCircle2, 
  Edit3, 
  Settings, 
  Copy, 
  FolderDown, 
  Archive, 
  FileCheck, 
  FolderCheck, 
  Sparkles, 
  BookOpen, 
  Sliders, 
  Check, 
  RefreshCw, 
  Layers, 
  BookOpenCheck,
  Eye,
  FileCode,
  Share2,
  ListOrdered
} from 'lucide-react';
import JSZip from 'jszip';
import EditorToolbar from './EditorToolbar';
import MarkdownEditor from './MarkdownEditor';
import { generateDocxBlob, downloadDocxFile } from '../utils/docxEquationGenerator';
import { KNTT_CURRICULUM } from '../utils/curriculumData';

interface Props {
  apiKey: string;
  model: string;
}

export interface GeneratedDocItem {
  id: string;
  title: string;
  filename: string;
  markdown: string;
  badge?: string;
}

export default function SimilarExamGenerator({ apiKey, model }: Props) {
  // CHẾ ĐỘ: 'docx_similar' (Tạo đề tương tự từ .docx) HOẶC 'textbook_exercises' (Hệ thống bài tập từ SGK)
  const [activeMode, setActiveMode] = useState<'docx_similar' | 'textbook_exercises'>('docx_similar');

  // File đính kèm
  const [files, setFiles] = useState<File[]>([]);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Trạng thái AI
  const [isProcessing, setIsProcessing] = useState(false);
  const [progress, setProgress] = useState(0);
  const [status, setStatus] = useState<string>('');
  const [error, setError] = useState<string>('');
  const [success, setSuccess] = useState<string>('');
  const [resultText, setResultText] = useState<string>('');
  const [isAiFinished, setIsAiFinished] = useState<boolean>(true);

  // Cấu hình chung cho CHẾ ĐỘ 1: TẠO ĐỀ TƯƠNG TỰ TỪ .DOCX
  const [examCount, setExamCount] = useState<number>(2); // Mặc định 2 đề tương tự
  const [keepStructureOnlyChangeNumbers, setKeepStructureOnlyChangeNumbers] = useState<boolean>(true);
  const [includeShortSolution, setIncludeShortSolution] = useState<boolean>(true);
  const [noParameterM, setNoParameterM] = useState<boolean>(false);
  const [useRealWorldData, setUseRealWorldData] = useState<boolean>(false);
  const [contextSuggestion, setContextSuggestion] = useState<string>('');

  // Cấu hình chung cho CHẾ ĐỘ 2: BÀI TẬP SGK PHÂN HÓA
  const [subject, setSubject] = useState<string>('Toán học');
  const [grade, setGrade] = useState<string>('Lớp 10');
  const [selectedTopic, setSelectedTopic] = useState<string>('');
  const [textbookSeries, setTextbookSeries] = useState<string>('Kết nối tri thức với cuộc sống');
  const [lessonNameInput, setLessonNameInput] = useState<string>('');
  const [questionFormat, setQuestionFormat] = useState<'trac_nghiem' | 'tu_luan' | 'ket_hop'>('ket_hop');
  const [countKnow, setCountKnow] = useState<number>(4);
  const [countUnderstand, setCountUnderstand] = useState<number>(3);
  const [countApply, setCountApply] = useState<number>(3);
  const [countRealWorld, setCountRealWorld] = useState<number>(2);

  // Danh sách các file docx riêng lẻ đã bóc tách từ kết quả
  const [docItems, setDocItems] = useState<GeneratedDocItem[]>([]);
  const [activeDocTab, setActiveDocTab] = useState<string>('all');
  const [isSavingFolder, setIsSavingFolder] = useState<boolean>(false);
  const [isZipping, setIsZipping] = useState<boolean>(false);
  const [copyStatus, setCopyStatus] = useState<string | null>(null);

  const topicsList = KNTT_CURRICULUM[subject]?.[grade] || [];

  // =========================================================================
  // XỬ LÝ CHỌN VÀ KÉO THẢ TỆP
  // =========================================================================
  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files.length > 0) {
      processSelectedFiles(Array.from(e.target.files));
    }
  };

  const processSelectedFiles = (selectedFiles: File[]) => {
    const validExts = activeMode === 'docx_similar' 
      ? ['.docx'] 
      : ['.pdf', '.png', '.jpg', '.jpeg', '.docx'];

    const filtered = selectedFiles.filter(f => {
      const ext = '.' + f.name.toLowerCase().split('.').pop();
      return validExts.includes(ext);
    });

    if (filtered.length === 0) {
      setError(
        activeMode === 'docx_similar'
          ? 'Chế độ này yêu cầu tải lên file Word (.docx) đề thi có sẵn!'
          : 'Vui lòng chọn file PDF, Ảnh bài học SGK (PNG/JPG) hoặc Word (.docx).'
      );
      return;
    }

    setFiles(filtered);
    setError('');
    setSuccess('');
    setResultText('');
    setDocItems([]);
  };

  const handleDragOver = (e: React.DragEvent) => e.preventDefault();
  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
      processSelectedFiles(Array.from(e.dataTransfer.files));
    }
  };

  // =========================================================================
  // BÓC TÁCH KẾT QUẢ THÀNH CÁC TÀI LIỆU .DOCX RIÊNG BIỆT
  // =========================================================================
  const splitTextToDocs = (fullText: string, mode: 'docx_similar' | 'textbook_exercises'): GeneratedDocItem[] => {
    const items: GeneratedDocItem[] = [];

    if (mode === 'docx_similar') {
      // Tách theo tiêu đề "# ĐỀ SỐ X" hoặc "## ĐỀ SỐ X" hoặc "---"
      const parts = fullText.split(/(?=(?:^|\n)#+\s*ĐỀ\s*(?:THI\s*)?(?:SỐ\s*)?\d+)/i);
      
      let index = 1;
      for (const part of parts) {
        const trimmed = part.trim();
        if (!trimmed) continue;

        const titleMatch = trimmed.match(/^#+\s*(ĐỀ\s*(?:THI\s*)?(?:SỐ\s*)?\d+[^\n]*)/i);
        const title = titleMatch ? titleMatch[1].replace(/^[#\s]+/, '').trim() : `Đề Thi Số ${index}`;
        const cleanSafeName = title.replace(/[^a-zA-Z0-9_\u00C0-\u1EF9]/g, '_').replace(/_+/g, '_');

        items.push({
          id: `de_${index}`,
          title: title,
          filename: `${cleanSafeName}.docx`,
          markdown: trimmed,
          badge: `Đề ${index}`
        });
        index++;
      }

      // Nếu không tách được theo cấu trúc đề thì giữ làm 1 đề hoàn chỉnh
      if (items.length === 0 && fullText.trim()) {
        items.push({
          id: 'de_1',
          title: 'Đề Thi Tương Tự Số 1',
          filename: 'De_Thi_Tuong_Tu_So_1.docx',
          markdown: fullText.trim(),
          badge: 'Đề 1'
        });
      }
    } else {
      // Chế độ bài tập SGK: Tách theo "# PHẦN 1", "# PHẦN 2",...
      const sectionRegex = /(?=(?:^|\n)#+\s*PHẦN\s*\d+)/i;
      const parts = fullText.split(sectionRegex);

      let sectionIdx = 1;
      for (const part of parts) {
        const trimmed = part.trim();
        if (!trimmed) continue;

        const titleMatch = trimmed.match(/^#+\s*(PHẦN\s*\d+:[^\n]*)/i);
        let title = titleMatch ? titleMatch[1].replace(/^[#\s]+/, '').trim() : `Phần ${sectionIdx}`;
        
        let safeBadge = `Phần ${sectionIdx}`;
        if (title.toLowerCase().includes('nhận biết')) safeBadge = 'Nhận biết';
        else if (title.toLowerCase().includes('thông hiểu')) safeBadge = 'Thông hiểu';
        else if (title.toLowerCase().includes('vận dụng')) safeBadge = 'Vận dụng';
        else if (title.toLowerCase().includes('thực tế') || title.toLowerCase().includes('thực tiễn')) safeBadge = 'Thực tế';
        else if (title.toLowerCase().includes('đáp án') || title.toLowerCase().includes('lời giải')) safeBadge = 'Đáp án';

        const cleanSafeName = `0${sectionIdx}_` + safeBadge.replace(/[^a-zA-Z0-9_\u00C0-\u1EF9]/g, '_').replace(/_+/g, '_');

        items.push({
          id: `sec_${sectionIdx}`,
          title: title,
          filename: `${cleanSafeName}.docx`,
          markdown: trimmed,
          badge: safeBadge
        });
        sectionIdx++;
      }

      if (items.length === 0 && fullText.trim()) {
        items.push({
          id: 'sgk_full',
          title: 'Hệ Thống Bài Tập SGK Trọn Gói',
          filename: 'He_Thong_Bai_Tap_SGK_Tron_Goi.docx',
          markdown: fullText.trim(),
          badge: 'Trọn bộ'
        });
      }
    }

    return items;
  };

  // =========================================================================
  // XỬ LÝ SINH ĐỀ AI
  // =========================================================================
  const handleGenerate = async () => {
    if (!apiKey) {
      setError('Vui lòng cấu hình API Key ở góc trên cùng bên phải trước khi sử dụng.');
      return;
    }

    if (activeMode === 'docx_similar') {
      if (files.length === 0) {
        setError('Vui lòng tải lên file Word (.docx) đề thi cần tạo đề tương tự!');
        return;
      }
    } else {
      if (files.length === 0 && !lessonNameInput.trim() && !selectedTopic) {
        setError('Vui lòng tải lên file PDF/Ảnh bài học SGK hoặc nhập tên bài học cần tạo bài tập!');
        return;
      }
    }

    setIsProcessing(true);
    setError('');
    setSuccess('');
    setResultText('');
    setDocItems([]);
    setProgress(10);

    try {
      let extractedResult = '';

      if (activeMode === 'docx_similar') {
        // --- CHẾ ĐỘ 1: TẠO ĐỀ TƯƠNG TỰ TỪ FILE .DOCX ---
        const file = files[0];
        setStatus('Đang đọc file Word đề thi (.docx)...');
        setProgress(15);

        let arrayBuffer = await file.arrayBuffer();
        let parsedText = '';

        // BƯỚC 1: Tiền xử lý chuyển đổi công thức toán học OMML trong document.xml sang MathML
        try {
          const zip = await JSZip.loadAsync(arrayBuffer);
          const docXmlFile = zip.file('word/document.xml');
          if (docXmlFile) {
            const xmlString = await docXmlFile.async('string');
            const parser = new DOMParser();
            const docDom = parser.parseFromString(xmlString, "application/xml");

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

                      const wNs = "http://schemas.openxmlformats.org/wordprocessingml/2006/main";
                      const wRun = docDom.createElementNS(wNs, "w:r");
                      const wText = docDom.createElementNS(wNs, "w:t");
                      wText.textContent = ` ${mathmlString} `;
                      wRun.appendChild(wText);

                      if (mathNode.parentNode) {
                        mathNode.parentNode.replaceChild(wRun, mathNode);
                      }
                    }
                  } catch (fragErr) {
                    // Tiếp tục xử lý các công thức khác nếu có lỗi đơn lẻ
                  }
                }

                const serializer = new XMLSerializer();
                const modifiedXml = serializer.serializeToString(docDom);
                zip.file("word/document.xml", modifiedXml);
                arrayBuffer = await zip.generateAsync({ type: "arraybuffer" });
              }
            }
          }
        } catch (preprocessErr) {
          console.warn('Lỗi tiền xử lý toán học OMML:', preprocessErr);
        }

        // BƯỚC 2: Dùng Mammoth để trích xuất toàn bộ câu hỏi và cấu trúc đề thi
        setStatus('Đang trích xuất toàn bộ câu hỏi và cấu trúc đề thi...');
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

        // Kiểm tra an toàn: Đảm bảo có nội dung đề gốc trước khi gửi đến AI
        if (!parsedText || parsedText.trim().length < 20) {
          throw new Error('Không thể đọc được nội dung câu hỏi từ file Word đã tải lên. Vui lòng kiểm tra lại file Word (.docx) của bạn.');
        }

        setStatus(`Đã trích xuất ${parsedText.length} ký tự. AI đang phân tích và sinh ${examCount} đề tương tự (giữ nguyên cấu trúc, chỉ đổi số)...`);
        setProgress(50);

        const finalContext = [
          contextSuggestion.trim(),
          keepStructureOnlyChangeNumbers ? '- BẮT BUỘC giữ nguyên 100% bố cục, thứ tự các câu hỏi và dạng bài của đề gốc, chỉ thay đổi số liệu.' : '',
          noParameterM ? '- YÊU CẦU: Các câu hỏi KHÔNG chứa tham số m.' : '',
          useRealWorldData ? '- ƯU TIÊN: Đưa các ngữ cảnh, dữ kiện thực tế vào bài toán.' : ''
        ].filter(Boolean).join('\n');

        const res = await fetch('/api/convert-word', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            textContent: parsedText,
            parsingMode: 'similar_exam',
            model: model || 'gemini-1.5-pro',
            apiKey: apiKey,
            includeShortSolution,
            examCount,
            contextSuggestion: finalContext
          })
        });

        if (!res.ok) {
          const errData = await res.json().catch(() => ({}));
          throw new Error(errData.error || `Lỗi máy chủ HTTP ${res.status}`);
        }

        const data = await res.json();
        extractedResult = data.text || '';
        setIsAiFinished(data.isFinished !== false);

      } else {
        // --- CHẾ ĐỘ 2: HỆ THỐNG BÀI TẬP SGK PHÂN HÓA 4 MỨC ĐỘ ---
        setStatus('Đang phân tích bài học sách giáo khoa...');
        setProgress(25);

        const currentLesson = lessonNameInput.trim() || selectedTopic || 'Chủ đề SGK';
        const finalContext = [
          `Bài học: ${currentLesson} - Môn: ${subject} - ${grade} (${textbookSeries})`,
          `Hình thức bài tập: ${questionFormat === 'trac_nghiem' ? 'Trắc nghiệm khách quan (4 lựa chọn)' : questionFormat === 'tu_luan' ? 'Tự luận giải toán' : 'Kết hợp trắc nghiệm và tự luận'}`,
          `Số lượng câu từng mức độ:`,
          `- Nhận biết: ${countKnow} câu`,
          `- Thông hiểu: ${countUnderstand} câu`,
          `- Vận dụng: ${countApply} câu`,
          `- Bài tập thực tế: ${countRealWorld} câu (gắn liền đời sống, kỹ thuật, đo đạc)`,
          contextSuggestion.trim()
        ].filter(Boolean).join('\n');

        if (files.length > 0 && (files[0].name.toLowerCase().endsWith('.pdf') || files[0].type.startsWith('image/'))) {
          // Gửi file PDF hoặc Ảnh bài học
          const base64Data = await new Promise<string>((resolve, reject) => {
            const reader = new FileReader();
            reader.readAsDataURL(files[0]);
            reader.onload = () => {
              const res = reader.result?.toString().split(',')[1];
              if (res) resolve(res);
              else reject(new Error('Không thể đọc dữ liệu file.'));
            };
            reader.onerror = () => reject(new Error('Lỗi khi đọc file.'));
          });

          setStatus('AI đang phân tích tài liệu bài học và kiến tạo hệ thống bài tập 4 mức độ...');
          setProgress(50);

          const res = await fetch('/api/convert-pdf', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              files: [{
                base64: base64Data,
                mimeType: files[0].type || 'application/pdf'
              }],
              parsingMode: 'textbook_exercises',
              subject,
              grade,
              lesson: currentLesson,
              contextSuggestion: finalContext,
              model: model || 'gemini-1.5-pro',
              apiKey
            })
          });

          if (!res.ok) {
            const errData = await res.json().catch(() => ({}));
            throw new Error(errData.error || `Lỗi máy chủ HTTP ${res.status}`);
          }

          const data = await res.json();
          extractedResult = data.text || '';
          setIsAiFinished(data.isFinished !== false);

        } else {
          // Soạn từ nội dung bài học hoặc file văn bản
          setStatus('AI đang kiến tạo hệ thống bài tập 4 mức độ từ bài học SGK...');
          setProgress(50);

          let inputContent = `Chủ đề / Bài học: ${currentLesson}\nMôn học: ${subject} - ${grade}\nBộ sách: ${textbookSeries}`;
          if (files.length > 0) {
            inputContent += `\nĐính kèm tài liệu: ${files[0].name}`;
          }

          const res = await fetch('/api/convert-word', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              textContent: inputContent,
              parsingMode: 'textbook_exercises',
              model: model || 'gemini-1.5-pro',
              apiKey: apiKey,
              contextSuggestion: finalContext
            })
          });

          if (!res.ok) {
            const errData = await res.json().catch(() => ({}));
            throw new Error(errData.error || `Lỗi máy chủ HTTP ${res.status}`);
          }

          const data = await res.json();
          extractedResult = data.text || '';
          setIsAiFinished(data.isFinished !== false);
        }
      }

      setResultText(extractedResult);
      setStatus('Đang bóc tách thành các tài liệu Word (.docx) riêng biệt...');
      setProgress(85);

      const splitItems = splitTextToDocs(extractedResult, activeMode);
      setDocItems(splitItems);
      setActiveDocTab(splitItems.length > 0 ? splitItems[0].id : 'all');

      setProgress(100);
      setStatus('');
      setSuccess(`Đã tạo thành công ${splitItems.length} tài liệu riêng biệt chuẩn bị sẵn sàng xuất Word!`);

    } catch (err: any) {
      console.error('Lỗi khi sinh đề:', err);
      setError(err.message || 'Đã có lỗi xảy ra trong quá trình xử lý.');
    } finally {
      setIsProcessing(false);
    }
  };

  // =========================================================================
  // XUẤT FOLDER TÙY CHỌN (FILE SYSTEM ACCESS API HOẶC TẢI ZIP)
  // =========================================================================
  const handleSaveToLocalFolder = async () => {
    if (docItems.length === 0) return;

    // Kiểm tra xem trình duyệt có hỗ trợ File System Access API không
    if ('showDirectoryPicker' in window) {
      try {
        setIsSavingFolder(true);
        // Hộp thoại chọn thư mục Windows
        const dirHandle = await (window as any).showDirectoryPicker({
          id: 'lvp_exam_export_folder',
          mode: 'readwrite',
          startIn: 'documents'
        });

        let savedCount = 0;
        for (const item of docItems) {
          const blob = await generateDocxBlob(item.markdown, item.title);
          const fileHandle = await dirHandle.getFileHandle(item.filename, { create: true });
          const writable = await fileHandle.createWritable();
          await writable.write(blob);
          await writable.close();
          savedCount++;
        }

        // Tùy chọn lưu thêm 1 file tổng hợp toàn bộ
        if (resultText && docItems.length > 1) {
          const fullTitle = activeMode === 'docx_similar' ? 'Bo_De_Thi_Tong_Hop' : 'He_Thong_Bai_Tap_SGK_Tong_Hop';
          const fullBlob = await generateDocxBlob(resultText, fullTitle);
          const fullFileHandle = await dirHandle.getFileHandle(`${fullTitle}.docx`, { create: true });
          const writable = await fullFileHandle.createWritable();
          await writable.write(fullBlob);
          await writable.close();
        }

        setSuccess(`Tuyệt vời! Đã ghi thành công ${savedCount} file .docx riêng biệt trực tiếp vào thư mục "${dirHandle.name}"!`);
      } catch (err: any) {
        if (err.name !== 'AbortError') {
          console.error('Lỗi lưu folder:', err);
          setError('Không thể ghi vào folder đã chọn: ' + err.message + '. Đang chuyển sang chế độ tải file nén .ZIP...');
          // Tự động fallback sang tải ZIP
          handleDownloadZip();
        }
      } finally {
        setIsSavingFolder(false);
      }
    } else {
      // Nếu trình duyệt không hỗ trợ showDirectoryPicker, tự động tải file ZIP
      handleDownloadZip();
    }
  };

  // Tải trọn bộ các file .docx đóng gói trong 1 thư mục file .ZIP
  const handleDownloadZip = async () => {
    if (docItems.length === 0) return;
    setIsZipping(true);

    try {
      const zip = new JSZip();
      const folderName = activeMode === 'docx_similar' 
        ? `Bo_De_Tuong_Tu_${Date.now()}` 
        : `Bai_Tap_SGK_${Date.now()}`;
      const folder = zip.folder(folderName);

      for (const item of docItems) {
        const blob = await generateDocxBlob(item.markdown, item.title);
        folder?.file(item.filename, blob);
      }

      // Thêm file tổng hợp toàn bộ nếu có nhiều hơn 1 file
      if (resultText && docItems.length > 1) {
        const fullTitle = activeMode === 'docx_similar' ? '00_Bo_De_Thi_Tong_Hop' : '00_He_Thong_Bai_Tap_SGK_Tong_Hop';
        const fullBlob = await generateDocxBlob(resultText, fullTitle);
        folder?.file(`${fullTitle}.docx`, fullBlob);
      }

      const zipBlob = await zip.generateAsync({ type: 'blob' });
      const url = window.URL.createObjectURL(zipBlob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `${folderName}.zip`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      window.URL.revokeObjectURL(url);

      setSuccess(`Đã tải xuống file nén ZIP chứa ${docItems.length} file .docx riêng biệt trong folder "${folderName}"!`);
    } catch (err: any) {
      console.error('Lỗi nén ZIP:', err);
      setError('Lỗi khi đóng gói file ZIP: ' + err.message);
    } finally {
      setIsZipping(false);
    }
  };

  // Tải lẻ 1 file .docx cụ thể
  const handleDownloadSingleDoc = async (item: GeneratedDocItem) => {
    try {
      await downloadDocxFile(item.markdown, item.filename, item.title);
      setSuccess(`Đã tải file Word: ${item.filename}`);
    } catch (err: any) {
      console.error(err);
      setError('Lỗi khi tải file Word: ' + err.message);
    }
  };

  // Sao chép nội dung
  const handleCopyCurrent = () => {
    const currentDoc = docItems.find(d => d.id === activeDocTab);
    const textToCopy = currentDoc ? currentDoc.markdown : resultText;
    navigator.clipboard.writeText(textToCopy);
    setCopyStatus('copied');
    setTimeout(() => setCopyStatus(null), 2000);
  };

  const currentActiveDoc = docItems.find(d => d.id === activeDocTab) || docItems[0];

  return (
    <div className="space-y-5 animate-fade-in text-slate-800 dark:text-slate-100">
      
      {/* 1. HEADER & MODE SWITCHER TABS */}
      <div className="bg-white dark:bg-slate-900 rounded-3xl p-5 border border-slate-200 dark:border-slate-800 shadow-sm">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-4 border-b border-slate-100 dark:border-slate-800">
          <div>
            <h2 className="text-lg md:text-xl font-black text-slate-900 dark:text-white flex items-center gap-2.5">
              <Sparkles className="w-6 h-6 text-teal-600" />
              Tạo Đề Tương Tự & Hệ Thống Bài Tập SGK
              <span className="text-[10px] font-extrabold uppercase px-2.5 py-0.5 rounded-full bg-teal-100 dark:bg-teal-950 text-teal-800 dark:text-teal-300 border border-teal-200 dark:border-teal-800">
                Xuất Multi-Docx
              </span>
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
              Đổi số đề gốc giữ nguyên bố cục hoặc tạo bài tập phân hóa 4 mức độ từ SGK, xuất các file .docx riêng biệt vào folder tùy chọn.
            </p>
          </div>

          {/* CHUYỂN ĐỔI 2 CHẾ ĐỘ NGHIỆP VỤ */}
          <div className="flex items-center gap-1.5 p-1 bg-slate-100 dark:bg-slate-800 rounded-2xl border border-slate-200/80 dark:border-slate-700/80">
            <button
              onClick={() => {
                setActiveMode('docx_similar');
                setFiles([]);
                setError('');
                setSuccess('');
              }}
              className={`flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-bold transition-all ${
                activeMode === 'docx_similar'
                  ? 'bg-teal-600 text-white shadow-sm ring-1 ring-teal-500'
                  : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              <FileCheck className="w-4 h-4" />
              <span>Đề Tương Tự Từ .docx</span>
              <span className="text-[9px] bg-teal-700 text-white px-1.5 py-0.2 rounded font-mono">Đổi số</span>
            </button>

            <button
              onClick={() => {
                setActiveMode('textbook_exercises');
                setFiles([]);
                setError('');
                setSuccess('');
              }}
              className={`flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-bold transition-all ${
                activeMode === 'textbook_exercises'
                  ? 'bg-teal-600 text-white shadow-sm ring-1 ring-teal-500'
                  : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              <BookOpenCheck className="w-4 h-4" />
              <span>Bài Tập Từ SGK (Biết-Hiểu-VD)</span>
              <span className="text-[9px] bg-teal-700 text-white px-1.5 py-0.2 rounded font-mono">GDPT 2018</span>
            </button>
          </div>
        </div>

        {/* 2. KHU VỰC THIẾT LẬP THAM SỐ THEO TỪNG CHẾ ĐỘ */}
        <div className="pt-4 grid grid-cols-1 lg:grid-cols-12 gap-5">
          
          {/* CỘT TRÁI: TẢI FILE TÀI LIỆU (5 CỘT) */}
          <div className="lg:col-span-5 space-y-3">
            <label className="text-xs font-bold text-slate-700 dark:text-slate-200 flex items-center justify-between">
              <span>
                {activeMode === 'docx_similar' ? '1. Tải lên file đề thi gốc (.docx):' : '1. Tải lên file bài học SGK (PDF/Ảnh):'}
              </span>
              <span className="text-[10px] text-teal-600 font-normal">
                {activeMode === 'docx_similar' ? 'Chỉ nhận .docx' : 'Nhận PDF, PNG, JPG'}
              </span>
            </label>

            <div
              onDragOver={handleDragOver}
              onDrop={handleDrop}
              onClick={() => fileInputRef.current?.click()}
              className="border-2 border-dashed border-slate-300 dark:border-slate-700 hover:border-teal-500 dark:hover:border-teal-500 bg-slate-50/70 dark:bg-slate-800/40 rounded-2xl p-5 text-center cursor-pointer transition flex flex-col items-center justify-center min-h-[160px]"
            >
              <input
                ref={fileInputRef}
                type="file"
                multiple={false}
                accept={activeMode === 'docx_similar' ? '.docx' : '.pdf,.png,.jpg,.jpeg,.docx'}
                onChange={handleFileChange}
                className="hidden"
              />
              <div className="w-12 h-12 rounded-2xl bg-teal-50 dark:bg-teal-950/60 border border-teal-200 dark:border-teal-800 flex items-center justify-center mb-2.5 text-teal-600 dark:text-teal-400 shadow-xs">
                <Upload className="w-6 h-6" />
              </div>
              <p className="text-xs font-bold text-slate-700 dark:text-slate-200">
                {files.length > 0 ? files[0].name : 'Kéo thả hoặc bấm để chọn tệp tài liệu'}
              </p>
              <p className="text-[11px] text-slate-400 mt-1">
                {activeMode === 'docx_similar'
                  ? 'File Word chứa đề thi cần nhân bản sang các đề mới'
                  : 'File PDF hoặc Ảnh chụp trang bài học trong SGK'}
              </p>
              {files.length > 0 && (
                <span className="mt-2 text-[10px] bg-emerald-100 dark:bg-emerald-950 text-emerald-700 dark:text-emerald-300 px-2 py-0.5 rounded-full font-bold">
                  Đã nhận: {(files[0].size / 1024).toFixed(1)} KB
                </span>
              )}
            </div>
          </div>

          {/* CỘT PHẢI: CẤU HÌNH NGHIỆP VỤ (7 CỘT) */}
          <div className="lg:col-span-7 space-y-3.5">
            <label className="text-xs font-bold text-slate-700 dark:text-slate-200 block">
              2. Tùy chọn cấu hình chuyên sâu:
            </label>

            {activeMode === 'docx_similar' ? (
              // TÙY CHỌN CHẾ ĐỘ 1: TẠO ĐỀ TƯƠNG TỰ ĐỔI SỐ
              <div className="space-y-3 bg-slate-50 dark:bg-slate-800/60 p-4 rounded-2xl border border-slate-200 dark:border-slate-700 text-xs">
                
                {/* CHỌN SỐ LƯỢNG ĐỀ CẦN TẠO */}
                <div className="flex items-center justify-between gap-3 pb-3 border-b border-slate-200 dark:border-slate-700">
                  <div>
                    <span className="font-bold text-slate-800 dark:text-slate-100 block">Số lượng đề thi mới cần tạo:</span>
                    <span className="text-[10px] text-slate-500">Mỗi đề sẽ được tách thành 1 file .docx riêng biệt</span>
                  </div>
                  <div className="flex items-center gap-1.5">
                    {[1, 2, 3, 4].map(num => (
                      <button
                        key={num}
                        onClick={() => setExamCount(num)}
                        className={`w-9 h-8 rounded-xl font-bold text-xs transition border ${
                          examCount === num
                            ? 'bg-teal-600 text-white border-teal-600 shadow-sm'
                            : 'bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-300 border-slate-300 dark:border-slate-600 hover:border-teal-400'
                        }`}
                      >
                        {num} đề
                      </button>
                    ))}
                  </div>
                </div>

                {/* CÁC CHECKBOX TÙY CHỌN ĐỔI SỐ & ĐÁP ÁN */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-1">
                  <label className="flex items-center gap-2 cursor-pointer select-none">
                    <input
                      type="checkbox"
                      checked={keepStructureOnlyChangeNumbers}
                      onChange={e => setKeepStructureOnlyChangeNumbers(e.target.checked)}
                      className="w-4 h-4 rounded text-teal-600 focus:ring-teal-500 border-slate-300 cursor-pointer"
                    />
                    <span className="font-medium text-slate-700 dark:text-slate-200">
                      Giữ nguyên cấu trúc, chỉ đổi số
                    </span>
                  </label>

                  <label className="flex items-center gap-2 cursor-pointer select-none">
                    <input
                      type="checkbox"
                      checked={includeShortSolution}
                      onChange={e => setIncludeShortSolution(e.target.checked)}
                      className="w-4 h-4 rounded text-teal-600 focus:ring-teal-500 border-slate-300 cursor-pointer"
                    />
                    <span className="font-medium text-slate-700 dark:text-slate-200">
                      Kèm đáp án & lời giải ngắn gọn
                    </span>
                  </label>

                  <label className="flex items-center gap-2 cursor-pointer select-none">
                    <input
                      type="checkbox"
                      checked={noParameterM}
                      onChange={e => setNoParameterM(e.target.checked)}
                      className="w-4 h-4 rounded text-teal-600 focus:ring-teal-500 border-slate-300 cursor-pointer"
                    />
                    <span className="font-medium text-slate-700 dark:text-slate-200">
                      Không chứa tham số m (môn Toán)
                    </span>
                  </label>

                  <label className="flex items-center gap-2 cursor-pointer select-none">
                    <input
                      type="checkbox"
                      checked={useRealWorldData}
                      onChange={e => setUseRealWorldData(e.target.checked)}
                      className="w-4 h-4 rounded text-teal-600 focus:ring-teal-500 border-slate-300 cursor-pointer"
                    />
                    <span className="font-medium text-slate-700 dark:text-slate-200">
                      Tăng cường dữ kiện thực tế
                    </span>
                  </label>
                </div>

                {/* GHI CHÚ BỔ SUNG CỦA GIÁO VIÊN */}
                <div className="pt-2">
                  <input
                    type="text"
                    value={contextSuggestion}
                    onChange={e => setContextSuggestion(e.target.value)}
                    placeholder="Ghi chú thêm (VD: Cho nghiệm ra số nguyên đẹp, bám sát kiểm tra giữa kỳ...)"
                    className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 focus:outline-none focus:ring-2 focus:ring-teal-500"
                  />
                </div>
              </div>
            ) : (
              // TÙY CHỌN CHẾ ĐỘ 2: BÀI TẬP SGK 4 MỨC ĐỘ
              <div className="space-y-3 bg-slate-50 dark:bg-slate-800/60 p-4 rounded-2xl border border-slate-200 dark:border-slate-700 text-xs">
                
                {/* CHỌN MÔN, LỚP, BỘ SÁCH */}
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                  <div>
                    <span className="text-[10px] text-slate-500 block mb-1">Môn học:</span>
                    <select
                      value={subject}
                      onChange={e => setSubject(e.target.value)}
                      className="w-full px-2.5 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 font-semibold focus:outline-none focus:ring-2 focus:ring-teal-500"
                    >
                      <option value="Toán học">Toán học</option>
                      <option value="Vật lí">Vật lí</option>
                      <option value="Hóa học">Hóa học</option>
                      <option value="Sinh học">Sinh học</option>
                      <option value="Tin học">Tin học</option>
                    </select>
                  </div>

                  <div>
                    <span className="text-[10px] text-slate-500 block mb-1">Khối lớp:</span>
                    <select
                      value={grade}
                      onChange={e => setGrade(e.target.value)}
                      className="w-full px-2.5 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 font-semibold focus:outline-none focus:ring-2 focus:ring-teal-500"
                    >
                      {['Lớp 6', 'Lớp 7', 'Lớp 8', 'Lớp 9', 'Lớp 10', 'Lớp 11', 'Lớp 12'].map(g => (
                        <option key={g} value={g}>{g}</option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <span className="text-[10px] text-slate-500 block mb-1">Bộ sách:</span>
                    <select
                      value={textbookSeries}
                      onChange={e => setTextbookSeries(e.target.value)}
                      className="w-full px-2.5 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 font-semibold focus:outline-none focus:ring-2 focus:ring-teal-500"
                    >
                      <option value="Kết nối tri thức với cuộc sống">Kết nối tri thức</option>
                      <option value="Cánh Diều">Cánh Diều</option>
                      <option value="Chân trời sáng tạo">Chân trời sáng tạo</option>
                    </select>
                  </div>
                </div>

                {/* TÊN BÀI HỌC */}
                <div>
                  <span className="text-[10px] text-slate-500 block mb-1">Tên bài học trong sách giáo khoa:</span>
                  <input
                    type="text"
                    value={lessonNameInput}
                    onChange={e => setLessonNameInput(e.target.value)}
                    placeholder="Nhập tên bài học (VD: Bài 15: Hàm số bậc hai, hoặc để trống nếu đã tải file SGK)"
                    className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 focus:outline-none focus:ring-2 focus:ring-teal-500"
                  />
                </div>

                {/* SỐ LƯỢNG BÀI THEO 4 MỨC ĐỘ */}
                <div className="pt-2 border-t border-slate-200 dark:border-slate-700">
                  <span className="font-bold text-slate-800 dark:text-slate-100 block mb-2">
                    Cấu hình số lượng bài tập theo 4 mức độ:
                  </span>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                    <div className="p-2 bg-blue-50/70 dark:bg-blue-950/40 rounded-xl border border-blue-200 dark:border-blue-800 text-center">
                      <span className="text-[10px] font-bold text-blue-700 dark:text-blue-300 block">Nhận biết</span>
                      <input
                        type="number"
                        min={1}
                        max={15}
                        value={countKnow}
                        onChange={e => setCountKnow(Number(e.target.value))}
                        className="w-14 text-center py-1 mt-1 font-bold text-xs rounded-lg border border-blue-300 bg-white dark:bg-slate-900"
                      />
                    </div>

                    <div className="p-2 bg-indigo-50/70 dark:bg-indigo-950/40 rounded-xl border border-indigo-200 dark:border-indigo-800 text-center">
                      <span className="text-[10px] font-bold text-indigo-700 dark:text-indigo-300 block">Thông hiểu</span>
                      <input
                        type="number"
                        min={1}
                        max={15}
                        value={countUnderstand}
                        onChange={e => setCountUnderstand(Number(e.target.value))}
                        className="w-14 text-center py-1 mt-1 font-bold text-xs rounded-lg border border-indigo-300 bg-white dark:bg-slate-900"
                      />
                    </div>

                    <div className="p-2 bg-purple-50/70 dark:bg-purple-950/40 rounded-xl border border-purple-200 dark:border-purple-800 text-center">
                      <span className="text-[10px] font-bold text-purple-700 dark:text-purple-300 block">Vận dụng</span>
                      <input
                        type="number"
                        min={1}
                        max={15}
                        value={countApply}
                        onChange={e => setCountApply(Number(e.target.value))}
                        className="w-14 text-center py-1 mt-1 font-bold text-xs rounded-lg border border-purple-300 bg-white dark:bg-slate-900"
                      />
                    </div>

                    <div className="p-2 bg-amber-50/70 dark:bg-amber-950/40 rounded-xl border border-amber-200 dark:border-amber-800 text-center">
                      <span className="text-[10px] font-bold text-amber-700 dark:text-amber-300 block">Thực tế ⭐</span>
                      <input
                        type="number"
                        min={1}
                        max={10}
                        value={countRealWorld}
                        onChange={e => setCountRealWorld(Number(e.target.value))}
                        className="w-14 text-center py-1 mt-1 font-bold text-xs rounded-lg border border-amber-300 bg-white dark:bg-slate-900"
                      />
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* NÚT THỰC HIỆN CHÍNH */}
            <div className="pt-2 flex items-center justify-between">
              <span className="text-[11px] text-slate-500 dark:text-slate-400">
                Mô hình AI: <strong>{model || 'gemini-1.5-pro'}</strong>
              </span>

              <button
                onClick={handleGenerate}
                disabled={isProcessing}
                className="flex items-center gap-2 px-5 py-2.5 rounded-xl bg-gradient-to-r from-teal-600 to-indigo-600 hover:from-teal-700 hover:to-indigo-700 text-white font-extrabold text-xs shadow-md shadow-teal-500/20 transition-all disabled:opacity-50 active:scale-95"
              >
                {isProcessing ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin text-white" />
                    <span>{status || 'Đang xử lý...'}</span>
                  </>
                ) : (
                  <>
                    <Sparkles className="w-4 h-4 text-amber-300" />
                    <span>
                      {activeMode === 'docx_similar' ? `Sinh ${examCount} Đề Tương Tự Mới` : 'Tạo Hệ Thống Bài Tập SGK'}
                    </span>
                  </>
                )}
              </button>
            </div>
          </div>
        </div>

        {/* TIẾN TRÌNH XỬ LÝ (PROGRESS BAR) */}
        {isProcessing && (
          <div className="mt-4 pt-3 border-t border-slate-100 dark:border-slate-800 space-y-1.5">
            <div className="flex items-center justify-between text-xs text-slate-600 dark:text-slate-300">
              <span className="flex items-center gap-2 font-medium">
                <Loader2 className="w-3.5 h-3.5 animate-spin text-teal-600" />
                {status}
              </span>
              <span className="font-bold text-teal-600">{progress}%</span>
            </div>
            <div className="w-full bg-slate-100 dark:bg-slate-800 h-2 rounded-full overflow-hidden">
              <div 
                className="bg-gradient-to-r from-teal-500 to-indigo-600 h-full transition-all duration-300 rounded-full" 
                style={{ width: `${progress}%` }}
              />
            </div>
          </div>
        )}

        {/* THÔNG BÁO LỖI & THÀNH CÔNG */}
        {error && (
          <div className="mt-4 p-3 bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 rounded-xl text-rose-700 dark:text-rose-300 text-xs flex items-center gap-2 animate-shake">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        {success && (
          <div className="mt-4 p-3 bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 rounded-xl text-emerald-800 dark:text-emerald-200 text-xs flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-600" />
              <span>{success}</span>
            </div>
          </div>
        )}
      </div>

      {/* 3. KHU VỰC KẾT QUẢ ĐẦU RA VÀ THANH CÔNG CỤ XUẤT FOLDER */}
      {docItems.length > 0 && (
        <div className="bg-white dark:bg-slate-900 rounded-3xl p-5 border border-slate-200 dark:border-slate-800 shadow-sm space-y-4">
          
          {/* THANH ĐIỀU HƯỚNG TỪNG TÀI LIỆU VÀ CÁC NÚT XUẤT FOLDER */}
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 pb-3 border-b border-slate-100 dark:border-slate-800">
            
            {/* DANH SÁCH CÁC TAB ĐỀ THI / PHẦN BÀI TẬP RIÊNG BIỆT */}
            <div className="flex items-center gap-1.5 overflow-x-auto pb-1 max-w-full">
              {docItems.map((doc, idx) => (
                <button
                  key={doc.id}
                  onClick={() => setActiveDocTab(doc.id)}
                  className={`flex items-center gap-2 px-3 py-1.5 rounded-xl text-xs font-bold transition whitespace-nowrap border ${
                    activeDocTab === doc.id
                      ? 'bg-teal-600 text-white border-teal-600 shadow-xs ring-1 ring-teal-400/50'
                      : 'bg-slate-50 dark:bg-slate-800 hover:bg-slate-100 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700'
                  }`}
                >
                  <FileText className="w-3.5 h-3.5" />
                  <span>{doc.title}</span>
                  <span className={`text-[9px] px-1.5 py-0.2 rounded font-mono ${
                    activeDocTab === doc.id ? 'bg-teal-700 text-white' : 'bg-slate-200 dark:bg-slate-700 text-slate-600 dark:text-slate-300'
                  }`}>
                    .docx
                  </span>
                </button>
              ))}

              {docItems.length > 1 && (
                <button
                  onClick={() => setActiveDocTab('all')}
                  className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold transition whitespace-nowrap border ${
                    activeDocTab === 'all'
                      ? 'bg-slate-800 text-white border-slate-800 shadow-xs'
                      : 'bg-slate-50 dark:bg-slate-800 text-slate-600 dark:text-slate-400 border-slate-200 dark:border-slate-700'
                  }`}
                >
                  <Layers className="w-3.5 h-3.5" />
                  <span>Xem Toàn Bộ</span>
                </button>
              )}
            </div>

            {/* BỘ CÔNG CỤ XUẤT FOLDER VÀ TẢI ZIP HÀNG LOẠT */}
            <div className="flex items-center gap-2 shrink-0">
              
              {/* NÚT 1: LƯU TRỰC TIẾP VÀO FOLDER TRÊN MÁY TÍNH (FILE SYSTEM ACCESS) */}
              <button
                onClick={handleSaveToLocalFolder}
                disabled={isSavingFolder}
                className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-700 hover:to-teal-700 text-white font-extrabold text-xs shadow-sm transition active:scale-95 disabled:opacity-50"
                title="Chọn một thư mục trên máy tính để lưu thẳng tất cả các file .docx riêng biệt vào đó"
              >
                {isSavingFolder ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <FolderCheck className="w-4 h-4 text-emerald-200" />
                )}
                <span>Lưu Hàng Loạt Vào Folder Trên Máy</span>
              </button>

              {/* NÚT 2: TẢI TRỌN BỘ FILE NÉN .ZIP */}
              <button
                onClick={handleDownloadZip}
                disabled={isZipping}
                className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-amber-500 hover:bg-amber-600 text-slate-950 font-extrabold text-xs shadow-sm transition active:scale-95 disabled:opacity-50"
                title="Tải về file nén .ZIP chứa folder với đầy đủ từng file .docx riêng biệt"
              >
                {isZipping ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <Archive className="w-4 h-4" />
                )}
                <span>Tải Trọn Bộ File Nén (.ZIP)</span>
              </button>

              {/* NÚT 3: TẢI LẺ FILE DOCX HIỆN TẠI */}
              {activeDocTab !== 'all' && currentActiveDoc && (
                <button
                  onClick={() => handleDownloadSingleDoc(currentActiveDoc)}
                  className="flex items-center gap-1.5 px-3 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 font-bold text-xs transition border border-slate-200 dark:border-slate-700"
                  title="Tải riêng tệp Word này"
                >
                  <Download className="w-3.5 h-3.5 text-blue-600" />
                  <span>Tải Tệp Này</span>
                </button>
              )}

              {/* NÚT SAO CHÉP */}
              <button
                onClick={handleCopyCurrent}
                className="p-2 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 text-slate-600 dark:text-slate-300 transition"
                title="Sao chép nội dung văn bản"
              >
                {copyStatus === 'copied' ? (
                  <Check className="w-4 h-4 text-emerald-600" />
                ) : (
                  <Copy className="w-4 h-4" />
                )}
              </button>
            </div>
          </div>

          {/* HIỂN THỊ CHI TIẾT TÀI LIỆU HIỆN TẠI */}
          <div className="bg-slate-50 dark:bg-slate-950/50 p-4 rounded-2xl border border-slate-200 dark:border-slate-800 space-y-3">
            <div className="flex items-center justify-between text-xs pb-2 border-b border-slate-200 dark:border-slate-800">
              <span className="font-bold text-slate-700 dark:text-slate-200 flex items-center gap-2">
                <FileText className="w-4 h-4 text-teal-600" />
                {activeDocTab === 'all' ? 'Toàn bộ nội dung tổng hợp' : currentActiveDoc?.title}
              </span>
              <span className="text-[11px] text-slate-500 font-mono">
                {activeDocTab === 'all' ? 'Tong_hop_tat_ca.docx' : currentActiveDoc?.filename}
              </span>
            </div>

            {/* TRÌNH CHỈNH SỬA & HIỂN THỊ MARKDOWN LATEX */}
            <MarkdownEditor
              value={activeDocTab === 'all' ? resultText : (currentActiveDoc?.markdown || '')}
              onChange={(newVal) => {
                if (activeDocTab === 'all') {
                  setResultText(newVal);
                } else {
                  setDocItems(prev => prev.map(d => d.id === activeDocTab ? { ...d, markdown: newVal } : d));
                }
              }}
              readOnly={false}
              minHeight="420px"
            />
          </div>
        </div>
      )}
    </div>
  );
}
