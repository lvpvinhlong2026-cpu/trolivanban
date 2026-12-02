import { extractDocxTemplateSpecs } from './docxTemplateParser';
import type { WordTemplateProfile } from './wordTemplateTypes';
import type { WordAssignment, WordParagraphItem } from './wordBridge';

async function callGeminiDirect(apiKey: string, model: string, prompt: string, temperature = 0.2): Promise<string> {
  if (!apiKey || !apiKey.trim()) {
    throw new Error('Vui lòng nhập Gemini API Key trong phần Cài đặt (góc trên bên phải) để sử dụng AI trên bản Web.');
  }
  const safeModel = model || 'gemini-2.5-flash';
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(safeModel)}:generateContent?key=${encodeURIComponent(apiKey.trim())}`;
  const resp = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      contents: [{ parts: [{ text: prompt }] }],
      generationConfig: { temperature },
    }),
  });
  const data = await resp.json();
  if (!resp.ok) {
    throw new Error(data?.error?.message || `Lỗi Gemini API (${resp.status})`);
  }
  const text = data?.candidates?.[0]?.content?.parts?.[0]?.text;
  if (!text) throw new Error('Gemini không trả về nội dung.');
  return text;
}

function parseJsonBlock(raw: string): any {
  const fenced = raw.match(/```(?:json)?\s*([\s\S]*?)```/i);
  const candidate = fenced ? fenced[1].trim() : raw.trim();
  try {
    return JSON.parse(candidate);
  } catch {
    const start = candidate.indexOf('{');
    const end = candidate.lastIndexOf('}');
    if (start !== -1 && end > start) {
      return JSON.parse(candidate.slice(start, end + 1));
    }
    throw new Error('AI không trả về dữ liệu JSON hợp lệ.');
  }
}

export async function learnTemplateWithFallback(params: {
  docxBase64: string;
  fileName: string;
  templateName: string;
  apiKey: string;
  model: string;
}): Promise<{ profile: WordTemplateProfile; extractedCount: number }> {
  try {
    const resp = await fetch('/api/word/learn-template', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(params),
    });
    const ct = resp.headers.get('content-type') || '';
    if (resp.status !== 404 && ct.includes('application/json')) {
      const data = await resp.json();
      if (!resp.ok) throw new Error(data.error || 'Không thể phân tích file mẫu.');
      return data;
    }
  } catch (err: any) {
    if (err?.message && !/404|fetch|json/i.test(err.message)) throw err;
  }

  // Fallback chạy trực tiếp trên trình duyệt (dành cho Vercel static)
  const extracted = await extractDocxTemplateSpecs(params.docxBase64);
  if (extracted.paragraphs.length === 0) {
    throw new Error('File .docx mẫu không có đoạn văn bản nào để học.');
  }

  const prompt = `Bạn là Chuyên gia Thể thức Văn bản & Thiết kế Mẫu Microsoft Word.
Thông số đo từ file "${params.fileName}":
[PAGE SETUP]: ${JSON.stringify(extracted.pageSetup)}
[PARAGRAPHS]: ${JSON.stringify(extracted.paragraphs, null, 2)}

Hãy gom các đoạn cùng vai trò thành danh sách "roles" và giữ nguyên chính xác fontName, fontSizePt, bold, italic, underline, alignment, lineSpacing, spaceBeforePt, spaceAfterPt, firstLineIndentCm.
TRẢ VỀ DUY NHẤT 1 KHỐI JSON:
{
  "name": "${params.templateName.replace(/"/g, '\\"')}",
  "description": "Mô tả ngắn gọn mẫu văn bản",
  "pageSetup": ${JSON.stringify(extracted.pageSetup)},
  "roles": [
    {
      "roleId": "ten_role_snake_case",
      "label": "Tên tiếng Việt",
      "description": "Mô tả để nhận diện",
      "fontName": "Times New Roman",
      "fontSizePt": 14,
      "bold": false,
      "italic": false,
      "underline": false,
      "uppercase": false,
      "alignment": "justify",
      "lineSpacing": 1.15,
      "spaceBeforePt": 0,
      "spaceAfterPt": 6,
      "firstLineIndentCm": 1.0
    }
  ]
}`;

  const raw = await callGeminiDirect(params.apiKey, params.model, prompt, 0.2);
  const parsed = parseJsonBlock(raw);
  return {
    extractedCount: extracted.paragraphs.length,
    profile: {
      id: `tpl_${Date.now()}`,
      name: parsed.name || params.templateName,
      description: parsed.description || 'Mẫu văn bản học từ file .docx',
      sourceFileName: params.fileName,
      createdAt: new Date().toISOString(),
      pageSetup: parsed.pageSetup || extracted.pageSetup,
      roles: Array.isArray(parsed.roles) ? parsed.roles : [],
    },
  };
}

export async function alignDocumentWithFallback(params: {
  paragraphs: WordParagraphItem[];
  profile: WordTemplateProfile;
  apiKey: string;
  model: string;
}): Promise<{ assignments: WordAssignment[] }> {
  try {
    const resp = await fetch('/api/word/align-document', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(params),
    });
    const ct = resp.headers.get('content-type') || '';
    if (resp.status !== 404 && ct.includes('application/json')) {
      const data = await resp.json();
      if (!resp.ok) throw new Error(data.error || 'Lỗi AI phân loại văn bản.');
      return data;
    }
  } catch (err: any) {
    if (err?.message && !/404|fetch|json/i.test(err.message)) throw err;
  }

  const rolesSummary = params.profile.roles.map((r) => ({
    roleId: r.roleId,
    label: r.label,
    description: r.description || '',
  }));
  const compact = params.paragraphs.slice(0, 150).map((p) => ({
    index: p.index,
    text: p.text.slice(0, 180),
  }));

  const prompt = `Phân loại từng đoạn văn bản sau vào đúng "roleId" của mẫu "${params.profile.name}".
[ROLES]: ${JSON.stringify(rolesSummary)}
[PARAGRAPHS]: ${JSON.stringify(compact)}
TRẢ VỀ DUY NHẤT JSON: { "assignments": [ { "index": 0, "roleId": "..." } ] }`;

  const raw = await callGeminiDirect(params.apiKey, params.model, prompt, 0.1);
  const parsed = parseJsonBlock(raw);
  return { assignments: Array.isArray(parsed.assignments) ? parsed.assignments : [] };
}

export async function aiAssistWithFallback(params: {
  text: string;
  action: string;
  customInstruction?: string;
  apiKey: string;
  model: string;
}): Promise<{ result: string }> {
  try {
    const resp = await fetch('/api/word/ai-assist', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(params),
    });
    const ct = resp.headers.get('content-type') || '';
    if (resp.status !== 404 && ct.includes('application/json')) {
      const data = await resp.json();
      if (!resp.ok) throw new Error(data.error || 'Lỗi AI.');
      return data;
    }
  } catch (err: any) {
    if (err?.message && !/404|fetch|json/i.test(err.message)) throw err;
  }

  const actionPrompts: Record<string, string> = {
    fix_spelling: 'Sửa toàn bộ lỗi chính tả, dấu câu và diễn đạt lủng củng của đoạn văn sau. Chỉ trả về văn bản đã sửa:',
    formalize: 'Viết lại đoạn văn sau theo văn phong hành chính/sư phạm trang trọng, chuẩn tiếng Việt. Chỉ trả về văn bản đã viết lại:',
    summarize: 'Tóm tắt ngắn gọn, súc tích ý chính của đoạn văn sau bằng tiếng Việt:',
    to_mcq: 'Từ nội dung sau, tạo 2 câu hỏi trắc nghiệm 4 lựa chọn (A, B, C, D) kèm đáp án đúng ở cuối:',
    custom: params.customInstruction || 'Xử lý đoạn văn bản sau:',
  };
  const prompt = `${actionPrompts[params.action] || actionPrompts.formalize}\n\n---\n${params.text}`;
  const result = await callGeminiDirect(params.apiKey, params.model, prompt, 0.5);
  return { result };
}
