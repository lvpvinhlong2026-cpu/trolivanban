import React, { useState, useEffect } from 'react';
import {
  FileCheck2,
  Upload,
  Wand2,
  Sparkles,
  Trash2,
  CheckCircle2,
  AlertCircle,
  Loader2,
  FileText,
  AlignLeft,
  Stamp,
  Copy,
  RefreshCw,
} from 'lucide-react';
import {
  BUILTIN_WORD_TEMPLATES,
  WordTemplateProfile,
} from '../utils/wordTemplateTypes';
import {
  isRunningInWord,
  readWordDocumentParagraphs,
  applyTemplateFormattingInWord,
  getSelectedWordText,
  insertTextIntoWord,
  insertNd30HeaderIntoWord,
  applyPageSetupInWord,
} from '../utils/wordBridge';
import {
  learnTemplateWithFallback,
  alignDocumentWithFallback,
  aiAssistWithFallback,
} from '../utils/wordAiClient';

interface WordFormatterToolProps {
  apiKey: string;
  model: string;
}

const STORAGE_KEY = 'lvp_word_learned_templates_v1';

export default function WordFormatterTool({ apiKey, model }: WordFormatterToolProps) {
  const [inWord, setInWord] = useState<boolean>(false);
  const [templates, setTemplates] = useState<WordTemplateProfile[]>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      const custom: WordTemplateProfile[] = saved ? JSON.parse(saved) : [];
      return [...custom, ...BUILTIN_WORD_TEMPLATES];
    } catch {
      return BUILTIN_WORD_TEMPLATES;
    }
  });

  const [selectedTemplateId, setSelectedTemplateId] = useState<string>(
    templates[0]?.id || BUILTIN_WORD_TEMPLATES[0].id
  );
  const [newTemplateName, setNewTemplateName] = useState<string>('');
  const [isLearning, setIsLearning] = useState<boolean>(false);
  const [isAligning, setIsAligning] = useState<boolean>(false);
  const [isAssisting, setIsAssisting] = useState<boolean>(false);

  const [applyPageSetup, setApplyPageSetup] = useState<boolean>(true);
  const [applyUppercase, setApplyUppercase] = useState<boolean>(true);

  const [assistInput, setAssistInput] = useState<string>('');
  const [assistResult, setAssistResult] = useState<string>('');
  const [customPrompt, setCustomPrompt] = useState<string>('');

  const [statusMsg, setStatusMsg] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  useEffect(() => {
    setInWord(isRunningInWord());
  }, []);

  const persistCustomTemplates = (all: WordTemplateProfile[]) => {
    const builtinIds = new Set(BUILTIN_WORD_TEMPLATES.map((t) => t.id));
    const customOnly = all.filter((t) => !builtinIds.has(t.id));
    localStorage.setItem(STORAGE_KEY, JSON.stringify(customOnly));
  };

  const selectedTemplate =
    templates.find((t) => t.id === selectedTemplateId) || templates[0];

  const handleUploadTemplate = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    e.target.value = '';

    if (!file.name.toLowerCase().endsWith('.docx')) {
      setStatusMsg({ type: 'err', text: 'Vui lòng chọn file Word định dạng .docx' });
      return;
    }

    setIsLearning(true);
    setStatusMsg(null);
    try {
      const base64 = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result || ''));
        reader.onerror = () => reject(new Error('Không đọc được file .docx.'));
        reader.readAsDataURL(file);
      });

      const data = await learnTemplateWithFallback({
        docxBase64: base64,
        fileName: file.name,
        templateName: newTemplateName.trim() || file.name.replace(/\.docx$/i, ''),
        apiKey,
        model,
      });

      const nextList = [data.profile, ...templates];
      setTemplates(nextList);
      persistCustomTemplates(nextList);
      setSelectedTemplateId(data.profile.id);
      setNewTemplateName('');
      setStatusMsg({
        type: 'ok',
        text: `Đã học xong mẫu "${data.profile.name}" (${data.profile.roles.length} quy tắc từ ${data.extractedCount} đoạn).`,
      });
    } catch (err: any) {
      setStatusMsg({ type: 'err', text: err.message || 'Lỗi học mẫu .docx.' });
    } finally {
      setIsLearning(false);
    }
  };

  const handleDeleteTemplate = (id: string) => {
    const isBuiltin = BUILTIN_WORD_TEMPLATES.some((t) => t.id === id);
    if (isBuiltin) return;
    const next = templates.filter((t) => t.id !== id);
    setTemplates(next);
    persistCustomTemplates(next);
    if (selectedTemplateId === id) {
      setSelectedTemplateId(next[0]?.id || '');
    }
  };

  const handleAlignActiveWordDoc = async () => {
    if (!selectedTemplate) return;
    setIsAligning(true);
    setStatusMsg(null);
    try {
      const paragraphs = await readWordDocumentParagraphs();
      if (paragraphs.length === 0) {
        throw new Error('Trang Word hiện tại đang trống.');
      }

      const data = await alignDocumentWithFallback({
        paragraphs,
        profile: selectedTemplate,
        apiKey,
        model,
      });

      const { formattedCount, pageSetupApplied } = await applyTemplateFormattingInWord(
        selectedTemplate,
        data.assignments || [],
        { applyPageSetup, applyUppercase }
      );

      setStatusMsg({
        type: 'ok',
        text: `Đã cân chỉnh ${formattedCount} đoạn theo mẫu "${selectedTemplate.name}"${
          pageSetupApplied ? ' (kèm lề trang A4).' : '.'
        }`,
      });
    } catch (err: any) {
      setStatusMsg({ type: 'err', text: err.message || 'Không thể cân chỉnh văn bản.' });
    } finally {
      setIsAligning(false);
    }
  };

  const handleApplyPageSetupOnly = async () => {
    if (!selectedTemplate?.pageSetup) return;
    setStatusMsg(null);
    const ok = await applyPageSetupInWord(selectedTemplate.pageSetup);
    setStatusMsg(
      ok
        ? {
            type: 'ok',
            text: `Đã đặt lề trang: Trên ${selectedTemplate.pageSetup.marginTopMm}mm, Dưới ${selectedTemplate.pageSetup.marginBottomMm}mm, Trái ${selectedTemplate.pageSetup.marginLeftMm}mm, Phải ${selectedTemplate.pageSetup.marginRightMm}mm.`,
          }
        : {
            type: 'err',
            text: 'Phiên bản Word này chưa hỗ trợ đặt lề trang tự động qua API.',
          }
    );
  };

  const handleInsertNd30Header = async () => {
    setStatusMsg(null);
    try {
      await insertNd30HeaderIntoWord();
      setStatusMsg({ type: 'ok', text: 'Đã chèn khung Quốc hiệu & Tiêu ngữ vào đầu trang Word.' });
    } catch (err: any) {
      setStatusMsg({ type: 'err', text: err.message });
    }
  };

  const handlePullSelection = async () => {
    try {
      const sel = await getSelectedWordText();
      if (!sel.trim()) {
        setStatusMsg({ type: 'err', text: 'Bạn chưa bôi đen đoạn văn bản nào trong Word.' });
        return;
      }
      setAssistInput(sel);
      setStatusMsg({ type: 'ok', text: 'Đã lấy đoạn văn bản đang bôi đen từ Word.' });
    } catch (err: any) {
      setStatusMsg({ type: 'err', text: err.message });
    }
  };

  const handleRunAiAssist = async (
    action: 'fix_spelling' | 'formalize' | 'summarize' | 'to_mcq' | 'custom'
  ) => {
    let sourceText = assistInput.trim();
    if (!sourceText && inWord) {
      try {
        sourceText = (await getSelectedWordText()).trim();
        if (sourceText) setAssistInput(sourceText);
      } catch {
        // ignore
      }
    }

    if (!sourceText) {
      setStatusMsg({
        type: 'err',
        text: 'Hãy bôi đen đoạn văn bản trong Word hoặc nhập nội dung vào ô bên dưới.',
      });
      return;
    }

    setIsAssisting(true);
    setStatusMsg(null);
    try {
      const data = await aiAssistWithFallback({
        text: sourceText,
        action,
        customInstruction: customPrompt,
        apiKey,
        model,
      });
      setAssistResult(data.result || '');
    } catch (err: any) {
      setStatusMsg({ type: 'err', text: err.message });
    } finally {
      setIsAssisting(false);
    }
  };

  return (
    <div className="space-y-4 max-w-4xl mx-auto">
      {/* Banner trạng thái kết nối Word */}
      <div
        className={`rounded-2xl border p-3.5 flex items-center justify-between gap-3 ${
          inWord
            ? 'bg-emerald-50/80 dark:bg-emerald-950/30 border-emerald-200 dark:border-emerald-800 text-emerald-800 dark:text-emerald-200'
            : 'bg-sky-50/80 dark:bg-sky-950/30 border-sky-200 dark:border-sky-800 text-sky-800 dark:text-sky-200'
        }`}
      >
        <div className="flex items-center gap-2.5 text-xs sm:text-sm font-medium">
          {inWord ? (
            <>
              <CheckCircle2 size={18} className="text-emerald-600 shrink-0" />
              <span>
                Đang chạy trực tiếp trong <strong>Microsoft Word</strong> — sẵn sàng cân chỉnh &amp; chèn nội dung.
              </span>
            </>
          ) : (
            <>
              <AlertCircle size={18} className="text-sky-600 shrink-0" />
              <span>
                Đang mở trên trình duyệt web. Bạn vẫn có thể <strong>dạy AI học mẫu .docx</strong> tại đây, hoặc mở trong Word để cân chỉnh trực tiếp.
              </span>
            </>
          )}
        </div>
        <button
          onClick={() => setInWord(isRunningInWord())}
          className="p-1.5 rounded-lg hover:bg-black/5 dark:hover:bg-white/10 transition-colors shrink-0"
          title="Kiểm tra lại kết nối Word"
        >
          <RefreshCw size={15} />
        </button>
      </div>

      {statusMsg && (
        <div
          className={`rounded-xl border px-3.5 py-2.5 text-xs sm:text-sm flex items-start gap-2 ${
            statusMsg.type === 'ok'
              ? 'bg-emerald-50 border-emerald-200 text-emerald-800 dark:bg-emerald-950/40 dark:border-emerald-800 dark:text-emerald-200'
              : 'bg-rose-50 border-rose-200 text-rose-800 dark:bg-rose-950/40 dark:border-rose-800 dark:text-rose-200'
          }`}
        >
          {statusMsg.type === 'ok' ? (
            <CheckCircle2 size={16} className="shrink-0 mt-0.5" />
          ) : (
            <AlertCircle size={16} className="shrink-0 mt-0.5" />
          )}
          <span>{statusMsg.text}</span>
        </div>
      )}

      {/* BƯỚC 1: DẠY AI HỌC MẪU .DOCX */}
      <div className="bg-white dark:bg-slate-800 rounded-2xl border border-slate-200 dark:border-slate-700 p-4 shadow-sm space-y-3">
        <div className="flex items-center justify-between gap-2">
          <h3 className="text-sm font-bold text-slate-800 dark:text-slate-100 flex items-center gap-2">
            <Upload size={16} className="text-[#0F6CBD]" />
            1. Dạy AI học mẫu văn bản (.docx)
          </h3>
        </div>

        <div className="flex flex-col sm:flex-row gap-2">
          <input
            type="text"
            value={newTemplateName}
            onChange={(e) => setNewTemplateName(e.target.value)}
            placeholder="Đặt tên mẫu (vd: Mẫu Công văn Trường)..."
            className="flex-1 px-3 py-2 text-xs sm:text-sm rounded-xl border border-slate-200 dark:border-slate-600 bg-slate-50 dark:bg-slate-900 text-slate-800 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-[#0F6CBD]/30"
          />
          <label className="inline-flex items-center justify-center gap-2 px-4 py-2 rounded-xl bg-[#0F6CBD] hover:bg-[#0c5aa0] text-white text-xs sm:text-sm font-semibold cursor-pointer transition-colors shrink-0">
            {isLearning ? <Loader2 size={15} className="animate-spin" /> : <Upload size={15} />}
            {isLearning ? 'AI đang học mẫu...' : 'Tải file .docx mẫu'}
            <input
              type="file"
              accept=".docx"
              onChange={handleUploadTemplate}
              disabled={isLearning}
              className="hidden"
            />
          </label>
        </div>

        {/* Danh sách mẫu đã lưu */}
        <div className="space-y-1.5">
          <label className="text-xs font-semibold text-slate-500 dark:text-slate-400">
            Chọn mẫu để áp dụng ({templates.length} mẫu):
          </label>
          <div className="grid grid-cols-1 gap-1.5 max-h-48 overflow-y-auto pr-1">
            {templates.map((tpl) => {
              const isSelected = tpl.id === selectedTemplate?.id;
              const isBuiltin = BUILTIN_WORD_TEMPLATES.some((b) => b.id === tpl.id);
              return (
                <div
                  key={tpl.id}
                  onClick={() => setSelectedTemplateId(tpl.id)}
                  className={`flex items-center justify-between gap-2 p-2.5 rounded-xl border cursor-pointer transition-all ${
                    isSelected
                      ? 'border-[#0F6CBD] bg-sky-50/70 dark:bg-sky-950/40'
                      : 'border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-700/40'
                  }`}
                >
                  <div className="min-w-0">
                    <div className="text-xs sm:text-sm font-semibold text-slate-800 dark:text-slate-100 truncate flex items-center gap-1.5">
                      <FileCheck2
                        size={14}
                        className={isSelected ? 'text-[#0F6CBD]' : 'text-slate-400'}
                      />
                      {tpl.name}
                    </div>
                    <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                      {tpl.roles.length} vai trò • Lề A4: {tpl.pageSetup.marginTopMm}/
                      {tpl.pageSetup.marginBottomMm}/{tpl.pageSetup.marginLeftMm}/
                      {tpl.pageSetup.marginRightMm}mm
                    </div>
                  </div>
                  {!isBuiltin && (
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        handleDeleteTemplate(tpl.id);
                      }}
                      className="p-1.5 text-slate-400 hover:text-rose-500 rounded-lg"
                      title="Xóa mẫu này"
                    >
                      <Trash2 size={14} />
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* BƯỚC 2: CÂN CHỈNH FILE WORD ĐANG MỞ */}
      <div className="bg-white dark:bg-slate-800 rounded-2xl border border-slate-200 dark:border-slate-700 p-4 shadow-sm space-y-3">
        <h3 className="text-sm font-bold text-slate-800 dark:text-slate-100 flex items-center gap-2">
          <Wand2 size={16} className="text-emerald-600" />
          2. Cân chỉnh văn bản Word đang mở
        </h3>

        <div className="flex flex-wrap gap-4 text-xs text-slate-600 dark:text-slate-300">
          <label className="inline-flex items-center gap-1.5 cursor-pointer">
            <input
              type="checkbox"
              checked={applyPageSetup}
              onChange={(e) => setApplyPageSetup(e.target.checked)}
              className="rounded accent-[#0F6CBD]"
            />
            Tự động đặt lề trang A4 theo mẫu
          </label>
          <label className="inline-flex items-center gap-1.5 cursor-pointer">
            <input
              type="checkbox"
              checked={applyUppercase}
              onChange={(e) => setApplyUppercase(e.target.checked)}
              className="rounded accent-[#0F6CBD]"
            />
            Tự động IN HOA các mục tiêu đề/Quốc hiệu
          </label>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
          <button
            onClick={handleAlignActiveWordDoc}
            disabled={!inWord || isAligning || !selectedTemplate}
            className="sm:col-span-2 flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 disabled:cursor-not-allowed text-white text-xs sm:text-sm font-bold shadow-sm transition-colors cursor-pointer"
          >
            {isAligning ? <Loader2 size={16} className="animate-spin" /> : <Sparkles size={16} />}
            {isAligning
              ? 'AI đang đọc & cân chỉnh toàn bộ Word...'
              : `Cân chỉnh toàn bộ văn bản theo "${selectedTemplate?.name || 'Mẫu'}"`}
          </button>

          <button
            onClick={handleApplyPageSetupOnly}
            disabled={!inWord || !selectedTemplate}
            className="flex items-center justify-center gap-1.5 py-2 px-3 rounded-xl border border-slate-200 dark:border-slate-600 hover:bg-slate-50 dark:hover:bg-slate-700 disabled:opacity-50 text-xs font-semibold text-slate-700 dark:text-slate-200 cursor-pointer"
          >
            <AlignLeft size={14} />
            Chỉ đặt lề trang A4
          </button>

          <button
            onClick={handleInsertNd30Header}
            disabled={!inWord}
            className="flex items-center justify-center gap-1.5 py-2 px-3 rounded-xl border border-slate-200 dark:border-slate-600 hover:bg-slate-50 dark:hover:bg-slate-700 disabled:opacity-50 text-xs font-semibold text-slate-700 dark:text-slate-200 cursor-pointer"
          >
            <Stamp size={14} />
            Chèn Quốc hiệu &amp; Tiêu ngữ
          </button>
        </div>
      </div>

      {/* BƯỚC 3: TRỢ LÝ AI TRỰC TIẾP TRÊN ĐOẠN BÔI ĐEN */}
      <div className="bg-white dark:bg-slate-800 rounded-2xl border border-slate-200 dark:border-slate-700 p-4 shadow-sm space-y-3">
        <div className="flex items-center justify-between gap-2">
          <h3 className="text-sm font-bold text-slate-800 dark:text-slate-100 flex items-center gap-2">
            <FileText size={16} className="text-indigo-600" />
            3. Trợ lý AI biên tập đoạn đang chọn
          </h3>
          {inWord && (
            <button
              onClick={handlePullSelection}
              className="text-xs font-semibold text-[#0F6CBD] hover:underline cursor-pointer"
            >
              Lấy chữ đang bôi đen
            </button>
          )}
        </div>

        <textarea
          rows={3}
          value={assistInput}
          onChange={(e) => setAssistInput(e.target.value)}
          placeholder="Bôi đen đoạn văn trong Word rồi bấm nút bên dưới, hoặc dán nội dung vào đây..."
          className="w-full p-2.5 text-xs sm:text-sm rounded-xl border border-slate-200 dark:border-slate-600 bg-slate-50 dark:bg-slate-900 text-slate-800 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-indigo-500/30"
        />

        <div className="flex flex-wrap gap-1.5">
          <button
            onClick={() => handleRunAiAssist('fix_spelling')}
            disabled={isAssisting}
            className="px-2.5 py-1.5 rounded-lg bg-slate-100 dark:bg-slate-700 hover:bg-slate-200 dark:hover:bg-slate-600 text-xs font-semibold text-slate-700 dark:text-slate-200 cursor-pointer"
          >
            Sửa chính tả
          </button>
          <button
            onClick={() => handleRunAiAssist('formalize')}
            disabled={isAssisting}
            className="px-2.5 py-1.5 rounded-lg bg-indigo-50 dark:bg-indigo-950/50 hover:bg-indigo-100 text-xs font-semibold text-indigo-700 dark:text-indigo-300 cursor-pointer"
          >
            Viết trang trọng
          </button>
          <button
            onClick={() => handleRunAiAssist('summarize')}
            disabled={isAssisting}
            className="px-2.5 py-1.5 rounded-lg bg-amber-50 dark:bg-amber-950/50 hover:bg-amber-100 text-xs font-semibold text-amber-700 dark:text-amber-300 cursor-pointer"
          >
            Tóm tắt
          </button>
          <button
            onClick={() => handleRunAiAssist('to_mcq')}
            disabled={isAssisting}
            className="px-2.5 py-1.5 rounded-lg bg-emerald-50 dark:bg-emerald-950/50 hover:bg-emerald-100 text-xs font-semibold text-emerald-700 dark:text-emerald-300 cursor-pointer"
          >
            Tạo câu trắc nghiệm
          </button>
        </div>

        <div className="flex gap-2">
          <input
            type="text"
            value={customPrompt}
            onChange={(e) => setCustomPrompt(e.target.value)}
            placeholder="Hoặc nhập yêu cầu riêng cho AI (vd: Dịch sang tiếng Anh)..."
            className="flex-1 px-3 py-1.5 text-xs rounded-xl border border-slate-200 dark:border-slate-600 bg-slate-50 dark:bg-slate-900 text-slate-800 dark:text-slate-100"
          />
          <button
            onClick={() => handleRunAiAssist('custom')}
            disabled={isAssisting || !customPrompt.trim()}
            className="px-3 py-1.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 text-white text-xs font-semibold cursor-pointer"
          >
            {isAssisting ? <Loader2 size={14} className="animate-spin" /> : 'Chạy AI'}
          </button>
        </div>

        {assistResult && (
          <div className="space-y-2 pt-1">
            <textarea
              rows={4}
              value={assistResult}
              onChange={(e) => setAssistResult(e.target.value)}
              className="w-full p-2.5 text-xs sm:text-sm rounded-xl border border-indigo-200 dark:border-indigo-800 bg-indigo-50/40 dark:bg-indigo-950/20 text-slate-800 dark:text-slate-100"
            />
            <div className="flex flex-wrap gap-2">
              {inWord && (
                <button
                  onClick={() => insertTextIntoWord(assistResult, 'replace')}
                  className="px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold cursor-pointer"
                >
                  Thay thế vào chỗ đang chọn trong Word
                </button>
              )}
              <button
                onClick={() => {
                  navigator.clipboard.writeText(assistResult);
                  setStatusMsg({ type: 'ok', text: 'Đã sao chép kết quả.' });
                }}
                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-600 text-xs font-semibold text-slate-700 dark:text-slate-200 cursor-pointer"
              >
                <Copy size={13} />
                Sao chép
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
