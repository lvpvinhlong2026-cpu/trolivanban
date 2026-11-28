import React, { useState, useRef } from 'react';
import { Upload, FileText, Loader2, Download, AlertCircle, CheckCircle2, Edit3, Settings, Copy, Play, RotateCcw } from 'lucide-react';
import { Document, Packer, Paragraph, TextRun } from 'docx';
import JSZip from 'jszip';
import EditorToolbar from './EditorToolbar';
import MarkdownEditor from './MarkdownEditor';
import {
  buildPdfAndImageBatches,
  splitWordTextIntoChunks,
  buildContinueContextSummary,
} from '../utils/ocrChunkHelper';

interface Props {
  apiKey: string;
  model: string;
}

export default function StandardizeExamGenerator({ apiKey, model }: Props) {
  const [files, setFiles] = useState<File[]>([]);
  const [isProcessing, setIsProcessing] = useState(false);
  const [progress, setProgress] = useState(0);
  const [status, setStatus] = useState<string>('');
  const [error, setError] = useState<string>('');
  const [success, setSuccess] = useState<string>('');
  const [resultText, setResultText] = useState<string>('');
  const [isAiFinished, setIsAiFinished] = useState<boolean>(true);

  const [includeShortSolution, setIncludeShortSolution] = useState<boolean>(false);

  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files.length > 0) {
      const selectedFiles: File[] = Array.from(e.target.files);
      const validTypes = ['application/pdf', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document', 'image/png', 'image/jpeg', 'image/jpg'];

      const filteredFiles: File[] = selectedFiles.filter(f => {
        const ext = f.name.toLowerCase();
        return validTypes.includes(f.type) || ext.endsWith('.docx') || ext.endsWith('.pdf') || ext.endsWith('.png') || ext.endsWith('.jpg') || ext.endsWith('.jpeg');
      });

      if (filteredFiles.length === 0) {
        setError('Vui lòng chọn file PDF, Word (.docx) hoặc Ảnh (PNG/JPG).');
        return;
      }
      setFiles(filteredFiles);
      setError('');
      setSuccess('');
      setResultText('');
    }
  };

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
      const selectedFiles: File[] = Array.from(e.dataTransfer.files);
      const validTypes = ['application/pdf', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document', 'image/png', 'image/jpeg', 'image/jpg'];

      const filteredFiles: File[] = selectedFiles.filter(f => {
        const ext = f.name.toLowerCase();
        return validTypes.includes(f.type) || ext.endsWith('.docx') || ext.endsWith('.pdf') || ext.endsWith('.png') || ext.endsWith('.jpg') || ext.endsWith('.jpeg');
      });

      if (filteredFiles.length === 0) {
        setError('Vui lòng chọn file PDF, Word (.docx) hoặc Ảnh (PNG/JPG).');
        return;
      }
      setFiles(filteredFiles);
      setError('');
      setSuccess('');
      setResultText('');
    }
  };

  const handleReset = () => {
    setFiles([]);
    setIsProcessing(false);
    setProgress(0);
    setStatus('');
    setError('');
    setSuccess('');
    setResultText('');
    setIsAiFinished(true);
    setIncludeShortSolution(false);
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  const generateDocx = async (markdownText: string, originalFilename: string) => {
    setStatus('Đang tạo file Word...');
    setProgress(90);

    try {
      const lines = markdownText.split('\n');

      const paragraphs = lines.map(line => {
        const parts = line.split(/(\*\*.*?\*\*)/g);
        const textRuns = parts.map(part => {
          if (part.startsWith('**') && part.endsWith('**')) {
            return new TextRun({ text: part.slice(2, -2), bold: true, font: "Times New Roman", size: 28 });
          }
          return new TextRun({ text: part, font: "Times New Roman", size: 28 });
        });

        return new Paragraph({
          children: textRuns,
          spacing: { after: 200 }
        });
      });

      const doc = new Document({
        sections: [{
          properties: {},
          children: paragraphs
        }]
      });

      const buffer = await Packer.toBlob(doc);
      const url = window.URL.createObjectURL(buffer);
      const link = document.createElement('a');
      link.href = url;

      let baseName = originalFilename.replace(/\.(pdf|docx|png|jpg|jpeg)$/i, '');
      if (files.length > 1) baseName = 'De_thi_tuong_tu';
      link.download = `${baseName}_De_Moi.docx`;

      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      window.URL.revokeObjectURL(url);

      setSuccess('Lưu đề thi Word thành công! Đã tự động tải file xuống.');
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

    try {
      let extractedText = '';

      if (files.length === 1 && files[0].name.toLowerCase().endsWith('.docx')) {
        const file = files[0];
        setStatus('Đang đọc file Word đề thi (.docx)...');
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
                  } catch (fragErr) {}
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

        if (!parsedText || parsedText.trim().length < 20) {
          throw new Error('Không thể đọc được nội dung câu hỏi từ file Word đã tải lên. Vui lòng kiểm tra lại file Word (.docx) của bạn.');
        }

        setProgress(40);
        const wordChunks = splitWordTextIntoChunks(parsedText, 7000);
        const wordParts: string[] = [];
        let allFinished = true;

        for (let ci = 0; ci < wordChunks.length; ci++) {
          setStatus(
            wordChunks.length > 1
              ? `Đang chuẩn hóa phần ${ci + 1}/${wordChunks.length} của file Word...`
              : 'Đang phân tích cấu trúc đề và sinh đề mới (AI đang làm việc)...'
          );
          setProgress(40 + Math.round((ci / wordChunks.length) * 40));

          const callWord = async (continueText?: string) => {
            const res = await fetch('/api/convert-word', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({
                textContent: wordChunks[ci],
                parsingMode: 'standardize_exam',
                model: model || 'gemini-2.5-flash',
                apiKey: apiKey,
                includeShortSolution,
                ...(continueText ? { continueFromText: continueText } : {}),
              }),
            });
            if (!res.ok) {
              const errData = await res.json().catch(() => ({}));
              throw new Error(errData.error || 'Lỗi từ máy chủ API.');
            }
            return res.json();
          };

          let data = await callWord();
          let acc = (data.text || '') as string;
          let autoLoop = 0;
          while (data.isFinished === false && autoLoop < 3) {
            autoLoop++;
            setStatus(`Đang tự động sinh tiếp phần ${ci + 1}/${wordChunks.length} (lần ${autoLoop})...`);
            data = await callWord(acc);
            if (!data.text || !String(data.text).trim()) break;
            acc += '\n' + data.text;
          }
          if (data.isFinished === false) allFinished = false;
          wordParts.push(acc.trim());
        }

        extractedText = wordParts.filter(Boolean).join('\n\n');
        setIsAiFinished(allFinished);

      } else {
        setStatus('Đang đọc và chia nhỏ trang tài liệu để tránh sót câu...');
        setProgress(25);

        const batches = await buildPdfAndImageBatches(files, 2);
        const batchParts: string[] = [];
        let allFinished = true;

        for (let bi = 0; bi < batches.length; bi++) {
          const batch = batches[bi];
          const rangeLabel =
            batch.startPage === batch.endPage
              ? `trang ${batch.startPage}/${batch.totalPages}`
              : `trang ${batch.startPage}–${batch.endPage}/${batch.totalPages}`;
          setStatus(
            batches.length > 1
              ? `Đang chuẩn hóa ${rangeLabel} (lô ${bi + 1}/${batches.length})...`
              : 'Đang phân tích cấu trúc đề và sinh đề mới (AI đang làm việc - có thể mất vài phút)...'
          );
          setProgress(30 + Math.round((bi / batches.length) * 55));

          const callPdf = async (continueText?: string) => {
            const res = await fetch('/api/convert-pdf', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({
                files: batch.files,
                parsingMode: 'standardize_exam',
                model: model || 'gemini-2.5-flash',
                apiKey: apiKey,
                includeShortSolution,
                ...(continueText ? { continueFromText: continueText } : {}),
              }),
            });
            if (!res.ok) {
              const errData = await res.json().catch(() => ({}));
              throw new Error(errData.error || 'Lỗi từ máy chủ API.');
            }
            return res.json();
          };

          let data = await callPdf();
          let acc = (data.text || '') as string;
          let autoLoop = 0;
          while (data.isFinished === false && autoLoop < 3) {
            autoLoop++;
            setStatus(`Đang tự động sinh tiếp ${rangeLabel} (lần ${autoLoop})...`);
            data = await callPdf(acc);
            if (!data.text || !String(data.text).trim()) break;
            acc += '\n' + data.text;
          }
          if (data.isFinished === false) allFinished = false;
          batchParts.push(acc.trim());
        }

        extractedText = batchParts.filter(Boolean).join('\n\n');
        setIsAiFinished(allFinished);
      }

      setProgress(70);
      setStatus('Hoàn thành sinh đề! Vui lòng kiểm tra lại kết quả.');
      setResultText(extractedText);
      setSuccess('Đã sinh đề thi mới hoàn tất. Bạn có thể chỉnh sửa trực tiếp bên dưới trước khi lưu thành file Word.');
      setProgress(100);

    } catch (err: any) {
      console.error('Generation error:', err);
      setError(err.message || 'Có lỗi xảy ra trong quá trình sinh đề.');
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
    setProgress(25);

    try {
      let appendedText = '';
      let anyUnfinished = false;

      if (files.length === 1 && files[0].name.toLowerCase().endsWith('.docx')) {
         const file = files[0];
         const zip = await JSZip.loadAsync(file);
         const docXmlFile = zip.file('word/document.xml');
         if (!docXmlFile) throw new Error('File Word không hợp lệ.');
         const xmlString = await docXmlFile.async('string');
         const parser = new DOMParser();
         const xsltResponse = await fetch('/OMML2MML.XSL');
         const xsltText = await xsltResponse.text();
         const xmlDoc = parser.parseFromString(xmlString, "application/xml");
         const xsltDoc = parser.parseFromString(xsltText, "application/xml");
         const xsltProcessor = new XSLTProcessor();
         xsltProcessor.importStylesheet(xsltDoc);
         const resultDoc = xsltProcessor.transformToDocument(xmlDoc);
         const serializeNode = (node: Node): string => {
           if (node.nodeType === Node.TEXT_NODE) return node.textContent || '';
           if (node.nodeType === Node.ELEMENT_NODE) {
             const el = node as Element;
             if (el.tagName.includes('mml:math') || el.tagName === 'math') return new XMLSerializer().serializeToString(el) + " ";
             let childText = '';
             for (let i = 0; i < el.childNodes.length; i++) childText += serializeNode(el.childNodes[i]);
             if (el.tagName === 'w:p') return childText + '\n\n';
             return childText;
           }
           return '';
         };
         const parsedText = serializeNode(resultDoc.documentElement);
         const chunks = splitWordTextIntoChunks(parsedText, 7000);
         const parts: string[] = [];
         let runningContext = resultText;

         for (let ci = 0; ci < chunks.length; ci++) {
           setStatus(`Đang đối chiếu phần ${ci + 1}/${chunks.length} của file Word...`);
           setProgress(25 + Math.round((ci / chunks.length) * 60));

           const res = await fetch('/api/convert-word', {
             method: 'POST',
             headers: { 'Content-Type': 'application/json' },
             body: JSON.stringify({
               textContent: chunks[ci],
               parsingMode: 'standardize_exam',
               model: model || 'gemini-2.5-flash',
               apiKey,
               includeShortSolution,
               continueFromText: buildContinueContextSummary(runningContext),
             }),
           });
           if (!res.ok) {
             const errData = await res.json().catch(() => ({}));
             throw new Error(errData.error || 'Lỗi từ máy chủ API.');
           }
           const data = await res.json();
           if (data.isFinished === false) anyUnfinished = true;
           const cleaned = String(data.text || '').replace(/KHONG_CO_NOI_DUNG_MOI/g, '').trim();
           if (cleaned) {
             parts.push(cleaned);
             runningContext += '\n\n' + cleaned;
           }
         }
         appendedText = parts.join('\n\n');
      } else {
         const batches = await buildPdfAndImageBatches(files, 2);
         const parts: string[] = [];
         let runningContext = resultText;

         for (let bi = 0; bi < batches.length; bi++) {
           const batch = batches[bi];
           const rangeLabel =
             batch.startPage === batch.endPage
               ? `trang ${batch.startPage}/${batch.totalPages}`
               : `trang ${batch.startPage}–${batch.endPage}/${batch.totalPages}`;
           setStatus(`Đang kiểm tra và sinh tiếp ${rangeLabel}...`);
           setProgress(25 + Math.round((bi / batches.length) * 60));

           const res = await fetch('/api/convert-pdf', {
             method: 'POST',
             headers: { 'Content-Type': 'application/json' },
             body: JSON.stringify({
               files: batch.files,
               parsingMode: 'standardize_exam',
               model: model || 'gemini-2.5-flash',
               apiKey,
               includeShortSolution,
               continueFromText: buildContinueContextSummary(runningContext),
             }),
           });
           if (!res.ok) {
             const errData = await res.json().catch(() => ({}));
             throw new Error(errData.error || 'Lỗi từ máy chủ API.');
           }
           const data = await res.json();
           if (data.isFinished === false) anyUnfinished = true;
           const cleaned = String(data.text || '').replace(/KHONG_CO_NOI_DUNG_MOI/g, '').trim();
           if (cleaned) {
             parts.push(cleaned);
             runningContext += '\n\n' + cleaned;
           }
         }
         appendedText = parts.join('\n\n');
      }

      if (appendedText.trim()) {
        setResultText(prev => prev.trimEnd() + '\n\n' + appendedText.trim());
        setSuccess('Đã tạo tiếp phần nội dung bị thiếu!');
      } else {
        setSuccess('AI xác nhận toàn bộ các câu hỏi trong tài liệu đã được sinh đầy đủ.');
      }
      setIsAiFinished(!anyUnfinished);
      setProgress(100);
    } catch (err: any) {
      setError(err.message || 'Lỗi khi sinh tiếp nội dung.');
    } finally {
      setIsProcessing(false);
    }
  };

  const handleDownloadWord = () => {
    if (!resultText) return;
    const filename = files.length > 0 ? files[0].name : 'De_thi_tuong_tu';
    generateDocx(resultText, filename);
  };

  return (
    <div className="w-full max-w-[1600px] mx-auto p-6 bg-white dark:bg-slate-800 rounded-3xl shadow-sm border border-slate-200 dark:border-slate-700">
      <div className="mb-8 text-center">
        <h2 className="text-2xl font-bold text-slate-800 dark:text-slate-100 flex items-center justify-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-teal-100 dark:bg-teal-900/50 flex items-center justify-center text-teal-600 dark:text-teal-400">
            <CheckCircle2 size={20} />
          </div>
          Chuẩn hóa đề theo mức độ
        </h2>
        <p className="text-slate-500 dark:text-slate-400 mt-2 text-sm max-w-2xl mx-auto">
          Tải lên một đề thi thô (Word, PDF, Ảnh). Hệ thống sẽ định dạng lại cấu trúc chuẩn (3 phần) và ĐÁNH GIÁ MỨC ĐỘ [B], [H], [VD] cho từng câu hỏi, từng ý.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 mb-8 items-stretch">
        <div className="h-full">
          <div
            className={`border-2 border-dashed rounded-3xl p-8 text-center transition-all h-full flex flex-col justify-center items-center ${
              files.length > 0 ? 'border-teal-500 bg-teal-50/50 dark:bg-teal-900/20' : 'border-slate-300 dark:border-slate-600 hover:bg-slate-50 dark:hover:bg-slate-700/50'
            }`}
            onDragOver={handleDragOver}
            onDrop={handleDrop}
          >
            <input
              type="file"
              multiple
              accept="application/pdf,.docx,image/png,image/jpeg,image/jpg"
              className="hidden"
              ref={fileInputRef}
              onChange={handleFileChange}
            />

            {files.length === 0 ? (
              <div className="flex flex-col items-center justify-center cursor-pointer w-full h-full" onClick={() => fileInputRef.current?.click()}>
                <div className="w-16 h-16 bg-teal-100 dark:bg-teal-900/40 text-teal-600 rounded-full flex items-center justify-center mb-4">
                  <Upload size={28} />
                </div>
                <h3 className="text-lg font-bold text-slate-700 dark:text-slate-200">Kéo thả các file đề gốc vào đây</h3>
                <p className="text-slate-400 text-sm mt-1">Hỗ trợ tải lên nhiều file ảnh cùng lúc</p>
              </div>
            ) : (
              <div className="flex flex-col items-center justify-center w-full">
                <div className="flex flex-wrap gap-2 justify-center mb-4">
                  {files.slice(0, 3).map((f, i) => (
                    <div key={i} className="flex items-center gap-2 px-3 py-1.5 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-600 rounded-lg text-sm shadow-sm">
                      <FileText size={14} className="text-teal-600" />
                      <span className="truncate max-w-[120px] text-slate-700 dark:text-slate-300 font-medium">{f.name}</span>
                    </div>
                  ))}
                  {files.length > 3 && (
                    <div className="flex items-center justify-center px-3 py-1.5 bg-slate-100 dark:bg-slate-700 rounded-lg text-sm text-slate-600 dark:text-slate-300 font-medium shadow-sm">
                      +{files.length - 3} file khác
                    </div>
                  )}
                </div>
                <h3 className="text-lg font-bold text-slate-800 dark:text-slate-100">Đã chọn {files.length} file</h3>

                <button
                  onClick={() => { setFiles([]); setSuccess(''); setError(''); setResultText(''); }}
                  className="mt-4 text-xs font-semibold text-slate-400 hover:text-red-500 transition-colors"
                  disabled={isProcessing}
                >
                  Huỷ bỏ / Chọn file khác
                </button>
              </div>
            )}
          </div>
        </div>

        <div>
          <div className="bg-slate-50 dark:bg-slate-900/50 p-6 rounded-3xl border border-slate-100 dark:border-slate-700 h-full flex flex-col justify-center">
            <h3 className="font-bold text-slate-700 dark:text-slate-200 flex items-center gap-2 mb-4">
              <Settings size={18} className="text-teal-600" />
              Cấu hình xử lý
            </h3>

            <div className="space-y-4">
              <div className="block relative p-4 border border-teal-500 bg-teal-50/50 dark:bg-teal-900/20 rounded-2xl transition-all">
                <div className="flex flex-col gap-3">
                  <label className="flex items-center gap-3 cursor-pointer mt-2">
                    <input
                      type="checkbox"
                      checked={includeShortSolution}
                      onChange={(e) => setIncludeShortSolution(e.target.checked)}
                      className="w-4 h-4 rounded text-teal-600 focus:ring-teal-500 border-gray-300"
                    />
                    <span className="font-semibold text-slate-800 dark:text-slate-200">Kèm lời giải ngắn gọn</span>
                  </label>



                </div>
              </div>
            </div>

            <div className="flex items-center gap-2.5 mt-6">
              <button
                onClick={resultText ? handleContinueConvert : handleConvert}
                disabled={files.length === 0 || isProcessing}
                className={`flex-1 flex items-center justify-center gap-2 px-6 py-3.5 rounded-2xl font-bold text-sm transition-all shadow-lg shadow-teal-500/20 ${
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
                  'Tiếp tục chuẩn hóa đề'
                ) : (
                  'Bắt đầu chuẩn hóa đề'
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
          </div>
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

      {/* LIVE PREVIEW EDITOR */}
      {resultText && (
        <div className="mt-8 border border-slate-200 dark:border-slate-700 rounded-3xl overflow-hidden shadow-sm bg-white dark:bg-slate-800">
          <div className="bg-slate-50 dark:bg-slate-900/50 px-6 py-4 border-b border-slate-200 dark:border-slate-700 flex justify-between items-center">
            <h3 className="font-bold text-slate-800 dark:text-slate-100 flex items-center gap-2">
              <Edit3 size={18} className="text-teal-600" />
              Trình soạn thảo (Live Editor)
            </h3>
            <span className="text-xs font-medium px-2.5 py-1 bg-green-100 text-green-700 dark:bg-green-900/40 dark:text-green-400 rounded-lg">
              Sẵn sàng xuất file
            </span>
          </div>

          <div className="p-0 bg-white dark:bg-slate-800 flex flex-col">
            <EditorToolbar text={resultText} setText={setResultText} onContinue={handleContinueConvert} isProcessing={isProcessing} />
            <MarkdownEditor text={resultText} setText={setResultText} />
          </div>

          <div className="bg-slate-50 dark:bg-slate-900/50 px-6 py-4 border-t border-slate-200 dark:border-slate-700 flex flex-col md:flex-row justify-between items-center gap-4">
            {isAiFinished === false ? (
              <p className="text-sm font-bold text-orange-600 dark:text-orange-400 max-w-lg flex items-center gap-2">
                <AlertCircle size={18} className="shrink-0" />
                AI bị ngắt giữa chừng do văn bản quá dài. Vui lòng nhấn nút "Tiếp tục sinh" để hoàn thành nốt phần bị thiếu!
              </p>
            ) : (
              <p className="text-xs text-slate-500 dark:text-slate-400 max-w-sm">
                Bạn có thể chỉnh sửa tự do trong ô trên. Khi thấy ưng ý, hãy nhấn lưu thành file Word. Nếu AI bị ngắt giữa chừng, hãy nhấn Tiếp tục sinh.
              </p>
            )}
            <div className="flex flex-wrap items-center gap-2.5">
              <button
                type="button"
                onClick={handleReset}
                className="flex items-center gap-1.5 px-4 py-2.5 bg-slate-100 hover:bg-slate-200 text-slate-700 dark:bg-slate-800 dark:hover:bg-slate-700 dark:text-slate-300 font-bold text-xs rounded-xl border border-slate-200 dark:border-slate-700 transition cursor-pointer"
                title="Xóa làm lại - Bắt đầu lại từ đầu"
              >
                <RotateCcw size={14} />
                <span>Xóa làm lại</span>
              </button>

              <button
                onClick={handleContinueConvert}
                disabled={isProcessing || !resultText.trim()}
                className={`flex items-center gap-2 px-6 py-2.5 font-bold text-sm rounded-xl transition-all shadow-sm hover:shadow-md disabled:opacity-50 ${isAiFinished === false ? 'bg-orange-500 hover:bg-orange-600 text-white animate-pulse' : 'bg-emerald-100 hover:bg-emerald-200 text-emerald-800 border border-emerald-300'}`}
              >
                {isProcessing ? <Loader2 size={18} className="animate-spin" /> : <Play size={18} fill="currentColor" />}
                {isAiFinished === false ? 'Tiếp Tục Sinh Phần Thiếu' : 'Tiếp tục sinh'}
              </button>
              <button
                onClick={handleDownloadWord}
                className="flex items-center gap-2 px-6 py-2.5 bg-green-600 hover:bg-green-700 text-white font-bold text-sm rounded-xl transition-all shadow-lg shadow-green-500/20 hover:-translate-y-0.5"
              >
                <Download size={18} />
                Lưu thành file Word (.docx)
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
