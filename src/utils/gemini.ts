/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

export interface GeminiFileInput {
  base64: string;
  mimeType: string;
}

/**
 * Danh sách model Gemini ổn định & phổ biến nhất
 * gemini-2.0-flash: Tốc độ phản hồi cực nhanh (1-2s), hạn ngạch lớn, phù hợp đa phương tiện
 * gemini-1.5-flash: Rất ổn định, bền bỉ
 * gemini-1.5-pro: Khả năng suy luận logic chuyên sâu
 */
export const DEFAULT_GEMINI_MODELS = [
  'gemini-3.8-flash',
  'gemini-3.5-flash',
  'gemini-3-flash-preview',
  'gemini-2.5-flash'
];

// Ghi nhớ các model đã báo 404/ngừng hỗ trợ trong phiên để không lặp lại gây chậm
const deadModelsCache = new Set<string>();
const discoveredModelsCache: Record<string, string[]> = {};

/**
 * Tách chuỗi chứa một hoặc nhiều API Key (ngăn cách bởi xuống dòng, dấu phẩy hoặc chấm phẩy).
 */
export function parseApiKeys(raw?: string | null): string[] {
  if (!raw || typeof raw !== 'string') return [];
  const parts = raw
    .split(/[\r\n,;]+/)
    .map(k => k.trim())
    .filter(k => k.length >= 10);
  return Array.from(new Set(parts));
}

function getOrderedApiKeys(raw?: string | null): string[] {
  const keys = parseApiKeys(raw);
  if (keys.length <= 1) return keys;
  const lastWorkingKey = localStorage.getItem('working_gemini_key');
  if (!lastWorkingKey || !keys.includes(lastWorkingKey)) return keys;
  return [lastWorkingKey, ...keys.filter(k => k !== lastWorkingKey)];
}

async function discoverAvailableGeminiModels(apiKey: string): Promise<string[]> {
  const cacheKey = apiKey.slice(-8);
  if (discoveredModelsCache[cacheKey]) return discoveredModelsCache[cacheKey];
  try {
    const resp = await fetch(`https://generativelanguage.googleapis.com/v1beta/models?key=${encodeURIComponent(apiKey)}`);
    if (!resp.ok) return [];
    const data = await resp.json();
    const models: string[] = (data.models || [])
      .filter((m: any) =>
        Array.isArray(m.supportedGenerationMethods) &&
        m.supportedGenerationMethods.includes('generateContent') &&
        typeof m.name === 'string' &&
        m.name.includes('gemini') &&
        !/embedding|imagen|veo|tts|aqa|robotics|computer-use|audio|live|omni/i.test(m.name)
      )
      .map((m: any) => m.name.replace(/^models\//, ''));

    models.sort((a, b) => {
      const aStandard = /^gemini-\d+(\.\d+)?-flash/i.test(a) ? 0 : 1;
      const bStandard = /^gemini-\d+(\.\d+)?-flash/i.test(b) ? 0 : 1;
      if (aStandard !== bStandard) return aStandard - bStandard;
      const aFlash = /flash/i.test(a) ? 0 : 1;
      const bFlash = /flash/i.test(b) ? 0 : 1;
      if (aFlash !== bFlash) return aFlash - bFlash;
      return b.localeCompare(a, undefined, { numeric: true });
    });
    discoveredModelsCache[cacheKey] = models;
    return models;
  } catch {
    return [];
  }
}

/**
 * Gọi trực tiếp Google Gemini API (v1beta) từ trình duyệt
 * Bỏ qua proxy máy chủ, tốc độ tức thì 1-2 giây, hoạt động 100% trên Vercel và localhost
 */
export interface GeminiDetailedResult {
  text: string;
  finishReason: string;
  isFinished: boolean;
}

async function callGeminiDirectWithFilesMeta(
  prompt: string,
  modelName: string,
  apiKey: string,
  files?: GeminiFileInput[],
  temperature = 0.7,
  timeoutMs?: number
): Promise<GeminiDetailedResult> {
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${modelName}:generateContent?key=${apiKey}`;

  const parts: any[] = [{ text: prompt }];

  if (files && files.length > 0) {
    for (const file of files) {
      if (!file || !file.base64) continue;
      let cleanBase64 = file.base64;
      let mimeType = file.mimeType || 'image/jpeg';

      const match = cleanBase64.match(/^data:([^;]+);base64,/);
      if (match) {
        mimeType = match[1];
        cleanBase64 = cleanBase64.replace(/^data:[^;]+;base64,/, '');
      }

      parts.push({
        inlineData: {
          mimeType: mimeType,
          data: cleanBase64
        }
      });
    }
  }

  const effectiveTimeout = timeoutMs ?? (files && files.length > 0 ? 90000 : 60000);
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), effectiveTimeout);
  let response: Response;
  try {
    response = await fetch(url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json'
      },
      signal: controller.signal,
      body: JSON.stringify({
        contents: [{ parts }],
        generationConfig: {
          temperature: temperature,
          maxOutputTokens: /gemini-(1\.5|2\.0)/i.test(modelName) ? 8192 : 32768
        }
      })
    });
  } catch (err: any) {
    if (err?.name === 'AbortError') {
      throw new Error(`Mô hình ${modelName} phản hồi quá lâu (quá ${Math.round(effectiveTimeout / 1000)} giây).`);
    }
    throw err;
  } finally {
    clearTimeout(timeoutId);
  }

  if (!response.ok) {
    const errorData = await response.json().catch(() => ({}));
    const errorMessage = errorData.error?.message || `Lỗi HTTP ${response.status}`;
    const err: any = new Error(errorMessage);
    err.status = response.status;
    throw err;
  }

  const data = await response.json();
  const candidate = data.candidates?.[0];
  const text = candidate?.content?.parts?.map((p: any) => p?.text || '').join('') || '';
  if (!text) {
    throw new Error('Mô hình AI trả về nội dung rỗng.');
  }

  const finishReason = candidate?.finishReason || 'STOP';
  return {
    text,
    finishReason,
    isFinished: finishReason !== 'MAX_TOKENS'
  };
}

export async function callGeminiDirectWithFiles(
  prompt: string,
  modelName: string,
  apiKey: string,
  files?: GeminiFileInput[],
  temperature = 0.7
): Promise<string> {
  const res = await callGeminiDirectWithFilesMeta(prompt, modelName, apiKey, files, temperature);
  return res.text;
}

/**
 * Gọi AI Gemini với cơ chế bộ nhớ đệm (Working Model Memory Cache)
 * Tự động ghi nhớ model nào chạy thành công để lần sau gọi NGAY LẬP TỨC trong 1-2s,
 * không cần thử qua các model bị nghẽn hay deprecated.
 */
export async function callGeminiAI(
  prompt: string,
  model?: string,
  imageBase64?: string,
  temperature?: number
): Promise<string> {
  const files: GeminiFileInput[] = [];
  if (imageBase64) {
    const match = imageBase64.match(/^data:([^;]+);base64,/);
    const mimeType = match ? match[1] : 'image/jpeg';
    files.push({ base64: imageBase64, mimeType });
  }

  return await callGeminiWithFiles(prompt, files, { model, temperature });
}

export async function callGeminiWithFiles(
  prompt: string,
  files: GeminiFileInput[] = [],
  options: { model?: string; apiKey?: string; temperature?: number; timeoutMs?: number } = {}
): Promise<string> {
  const res = await callGeminiWithFilesDetailed(prompt, files, options);
  return res.text;
}

export async function callGeminiWithFilesDetailed(
  prompt: string,
  files: GeminiFileInput[] = [],
  options: { model?: string; apiKey?: string; temperature?: number; timeoutMs?: number } = {}
): Promise<GeminiDetailedResult> {
  const clientApiKey = options.apiKey || localStorage.getItem('gemini_api_key') || '';
  const apiKeys = getOrderedApiKeys(clientApiKey);
  const preferredModel = options.model || localStorage.getItem('gemini_preferred_model') || DEFAULT_GEMINI_MODELS[0];
  const cachedWorkingModel = localStorage.getItem('working_gemini_model');

  // Danh sách model ưu tiên theo thứ tự tốc độ & độ ổn định (loại bỏ model đã báo 404 trong phiên)
  const rawPool = [
    cachedWorkingModel,
    preferredModel,
    ...DEFAULT_GEMINI_MODELS
  ].filter((m): m is string => Boolean(m) && !deadModelsCache.has(m));

  const modelPool = Array.from(new Set(rawPool.length > 0 ? rawPool : DEFAULT_GEMINI_MODELS));
  let lastError: any = null;
  let validKeyCount = 0;

  // PHƯƠNG ÁN 1: Nếu người dùng đã nhập 1 hoặc nhiều API Key -> Xoay vòng lần lượt từng Key & Model
  if (apiKeys.length > 0) {
    let sawApiResponse = false;
    for (const currentKey of apiKeys) {
      let keyInvalid = false;
      let keyQuotaExhausted = false;
      for (const modelName of modelPool) {
        if (deadModelsCache.has(modelName)) continue;
        try {
          const result = await callGeminiDirectWithFilesMeta(
            prompt,
            modelName,
            currentKey,
            files,
            options.temperature ?? 0.7,
            options.timeoutMs
          );
          localStorage.setItem('working_gemini_model', modelName);
          localStorage.setItem('working_gemini_key', currentKey);
          return result;
        } catch (err: any) {
          const msg = err?.message || String(err);
          const status = err?.status || 0;
          if (status > 0) sawApiResponse = true;
          console.warn(`Lỗi khi gọi model ${modelName} (key ...${currentKey.slice(-4)}):`, msg);
          if (status === 404 || /404|not found|no longer available/i.test(msg)) {
            deadModelsCache.add(modelName);
            if (cachedWorkingModel === modelName) {
              localStorage.removeItem('working_gemini_model');
            }
          }
          lastError = err;
          if (/API_KEY_INVALID|key not valid/i.test(msg)) {
            keyInvalid = true;
            break; // Key này không hợp lệ -> chuyển ngay sang key tiếp theo
          }
          if (status === 429 || /RESOURCE_EXHAUSTED|quota|rate limit/i.test(msg)) {
            if (/limit:\s*0/i.test(msg)) {
              // Model này không có hạn ngạch Free Tier (limit: 0) -> bỏ qua model này, thử model khác trên cùng Key
              deadModelsCache.add(modelName);
              continue;
            }
            keyQuotaExhausted = true;
            break; // Key này hết quota -> chuyển ngay sang key tiếp theo
          }
        }
      }

      if (!keyInvalid && !keyQuotaExhausted) {
        validKeyCount++;
        // Nếu key hợp lệ nhưng model mặc định bị 404/hết hạn -> tự dò model sống trên key này
        const liveModels = await discoverAvailableGeminiModels(currentKey);
        const fallbackPool = liveModels.filter(m => !modelPool.includes(m) && !deadModelsCache.has(m)).slice(0, 6);
        for (const modelName of fallbackPool) {
          try {
            const result = await callGeminiDirectWithFilesMeta(
              prompt,
              modelName,
              currentKey,
              files,
              options.temperature ?? 0.7,
              options.timeoutMs
            );
            localStorage.setItem('working_gemini_model', modelName);
            localStorage.setItem('working_gemini_key', currentKey);
            return result;
          } catch (err: any) {
            const msg = err?.message || String(err);
            if (err?.status === 404 || /404|not found|no longer available/i.test(msg)) {
              deadModelsCache.add(modelName);
            }
            console.warn(`Lỗi khi gọi model tự dò ${modelName} (key ...${currentKey.slice(-4)}):`, msg);
            lastError = err;
            if (err?.status === 429 || /RESOURCE_EXHAUSTED|quota/i.test(msg)) {
              if (/limit:\s*0/i.test(msg)) {
                deadModelsCache.add(modelName);
                continue;
              }
              break;
            }
          }
        }
      }
    }

    if (validKeyCount === 0 && apiKeys.length > 0) {
      const initialMsg = lastError?.message || '';
      if (initialMsg.includes('API_KEY_INVALID') || initialMsg.includes('key not valid')) {
        throw new Error('Tất cả API Key bạn nhập đều không hợp lệ. Vui lòng vào Cấu hình (góc trên bên phải) để kiểm tra lại.');
      }
    }

    // Nếu đã kết nối trực tiếp được tới Google API nhưng tất cả Key đều lỗi (quota/model) -> báo lỗi ngay, không lặp lại qua proxy gây chậm gấp đôi
    if (sawApiResponse && lastError) {
      const errMsg = lastError?.message || '';
      if (lastError?.status === 429 || /RESOURCE_EXHAUSTED|quota|exceeded/i.test(errMsg)) {
        throw new Error(
          `API Key đã hết hạn mức (Quota) hoặc mô hình đang giới hạn Free Tier. Vui lòng vào Cấu hình (bánh răng góc trên phải) thêm nhiều API Key dự phòng hoặc đợi ít phút rồi thử lại. (Chi tiết: ${errMsg.slice(0, 180)}...)`
        );
      }
      throw lastError;
    }
  }

  // PHƯƠNG ÁN 2: Thử gọi qua máy chủ Proxy nội bộ (/api/gemini hoặc /api/convert-pdf)
  for (const modelName of modelPool) {
    try {
      let response: Response;
      if (files.length > 0) {
        response = await fetch('/api/convert-pdf', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            files: files,
            customPrompt: prompt,
            model: modelName,
            apiKey: clientApiKey
          })
        });
      } else {
        response = await fetch('/api/gemini', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            prompt,
            model: modelName,
            apiKey: clientApiKey
          })
        });
      }

      if (response.ok) {
        const data = await response.json();
        if (data.text) {
          localStorage.setItem('working_gemini_model', modelName);
          return {
            text: data.text,
            finishReason: data.finishReason || 'STOP',
            isFinished: data.isFinished !== false
          };
        }
      } else {
        const errorData = await response.json().catch(() => ({}));
        lastError = new Error(errorData.error || `Lỗi máy chủ HTTP ${response.status}`);
      }
    } catch (err: any) {
      console.warn(`Lỗi khi gọi model ${modelName} qua máy chủ:`, err.message || err);
      lastError = err;
    }
  }

  // THÔNG BÁO LỖI RÕ RÀNG HỮU ÍCH CHO NGƯỜI DÙNG:
  throw new Error(
    lastError?.message ||
    'Không thể kết nối với dịch vụ AI. Vui lòng kiểm tra kết nối mạng và đảm bảo bạn đã nhập Google Gemini API Key trong mục "Cấu hình" (góc trên bên phải).'
  );
}

/**
 * Biên soạn bộ câu hỏi Toán tự động theo phân cấu độ khó.
 */
export async function generateAITestBank(
  topicName: string,
  totalQuestions: number,
  ratios: { easy: number; medium: number; hard: number }
): Promise<any[]> {
  const prompt = `
Bạn là Chuyên gia Khảo thí và Thiết kế Đề thi môn Toán học.
Hãy biên soạn một bộ câu hỏi Toán chất lượng cao về chủ đề: "${topicName}".
Tổng số câu hỏi cần tạo: ${totalQuestions} câu.
Phân hóa câu hỏi cụ thể theo cơ cấu độ khó sau:
- Số câu [B]/[H] (Dễ): ${ratios.easy} câu
- Số câu [H]/[VD] (Trung bình): ${ratios.medium} câu
- Số câu [VD] cao (Khó): ${ratios.hard} câu

Yêu cầu định dạng định nghĩa câu hỏi:
Trả về dưới dạng cấu trúc mảng JSON thuần tuý, không bọc trong định dạng markdown \`\`\`json. Schema dạng:
[
  {
    "content": "Câu hỏi chứa LaTeX, ví dụ: Tính đạo hàm của hàm số $y = x^3 - 3x$.",
    "type": "multiple-choice",
    "options": [
      "$y' = 3x^2 - 3$",
      "$y' = x^2 - 3$",
      "$y' = 3x^2 + 3$",
      "$y' = 3x^2$"
    ],
    "correctAnswer": "A",
    "explanation": "Lời giải chi tiết: Ta có đạo hàm của $x^3$ là $3x^2$, đạo hàm của $3x$ là $3$. Do đó $y' = 3x^2 - 3$. Chọn đáp án A.",
    "difficulty": "easy" // hoặc "medium", "hard" tùy theo phân bổ tương ứng
  }
]

Đoán chắc rằng toàn bộ công thức toán đều được bọc trong cặp dấu $...$ đúng cú pháp để MathJax 3 hiển thị chuẩn xác. Các đáp án trắc nghiệm A, B, C, D tương ứng với thứ tự của list options (A là phần tử index 0, B-1, C-2, D-3).
`;

  const result = await callGeminiAI(prompt);
  if (!result) return [];

  try {
    let cleanJson = result.trim();
    if (cleanJson.startsWith('```')) {
      cleanJson = cleanJson.replace(/^```json/i, '').replace(/```$/, '').trim();
    }
    return JSON.parse(cleanJson);
  } catch (err) {
    console.error('Lỗi phân tích JSON câu hỏi từ Gemini:', err, result);
    try {
      const match = result.match(/\[\s*\{[\s\S]*\}\s*\]/);
      if (match) {
        return JSON.parse(match[0]);
      }
    } catch (nestedErr) {
      console.error('Thử nghiệm regex JSON thất bại:', nestedErr);
    }
    throw new Error('Dữ liệu trả về từ AI không đúng định dạng JSON. Vui lòng bấm thử lại.');
  }
}

/**
 * Thiết lập kế hoạch lộ trình cá nhân hóa dựa trên học lực hiện tại.
 */
export async function getAIRecommendations(
  studentName: string,
  weakTopics: string[],
  averageScore: number,
  recentAttemptsCount: number
): Promise<string> {
  const prompt = `
Bạn là Trợ lý Giáo dục Toán học AI cá nhân hóa.
Hãy tạo một lộ trình ôn tập và lời khuyên phát triển năng lực toán học cho học sinh sau:
- Tên học sinh: ${studentName}
- Điểm trung bình hiện tại: ${averageScore.toFixed(1)}/10
- Chủ đề còn yếu: ${weakTopics.join(', ') || 'Chưa ghi nhận (học lực tốt/đồng đều)'}
- Số bài kiểm tra gần đây: ${recentAttemptsCount} bài.

Yêu cầu nội dung phản hồi:
1. Đưa ra đánh giá tổng quan, khích lệ thái độ học tập và chỉ rõ ưu nhược điểm.
2. Thiết lập lộ trình ôn tập cụ thể trong 2-4 tuần tới, hướng dẫn khắc phục các chủ đề còn yếu.
3. Cung cấp 2 ví dụ bài tập Toán tiêu biểu kèm LaTeX minh họa cho chủ đề yếu giúp học sinh tự rèn luyện.
4. Trình bày bằng markdown gọn gàng, có tiêu đề, gạch đầu dòng và công thức toán bằng dấu $...$ rõ ràng để học sinh hứng thú học tập.
`;

  return await callGeminiAI(prompt);
}
