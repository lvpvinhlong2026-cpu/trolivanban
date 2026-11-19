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
  'gemini-2.0-flash',
  'gemini-1.5-flash',
  'gemini-2.5-flash',
  'gemini-1.5-pro'
];

/**
 * Gọi trực tiếp Google Gemini API (v1beta) từ trình duyệt
 * Bỏ qua proxy máy chủ, tốc độ tức thì 1-2 giây, hoạt động 100% trên Vercel và localhost
 */
export async function callGeminiDirectWithFiles(
  prompt: string,
  modelName: string,
  apiKey: string,
  files?: GeminiFileInput[],
  temperature = 0.7
): Promise<string> {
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

  const response = await fetch(url, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json'
    },
    body: JSON.stringify({
      contents: [{ parts }],
      generationConfig: {
        temperature: temperature,
        maxOutputTokens: 8192
      }
    })
  });

  if (!response.ok) {
    const errorData = await response.json().catch(() => ({}));
    const errorMessage = errorData.error?.message || `Lỗi HTTP ${response.status}`;
    throw new Error(errorMessage);
  }

  const data = await response.json();
  const text = data.candidates?.[0]?.content?.parts?.[0]?.text;
  if (!text) {
    throw new Error('Mô hình AI trả về nội dung rỗng.');
  }

  return text;
}

/**
 * Gọi AI Gemini với cơ chế bộ nhớ đệm (Working Model Memory Cache)
 * Tự động ghi nhớ model nào chạy thành công để lần sau gọi NGAY LẬP TỨC trong 1-2s,
 * không cần thử qua các model bị nghẽn hay deprecated.
 */
export async function callGeminiAI(
  prompt: string,
  model?: string,
  imageBase64?: string
): Promise<string> {
  const files: GeminiFileInput[] = [];
  if (imageBase64) {
    const match = imageBase64.match(/^data:([^;]+);base64,/);
    const mimeType = match ? match[1] : 'image/jpeg';
    files.push({ base64: imageBase64, mimeType });
  }

  return await callGeminiWithFiles(prompt, files, { model });
}

export async function callGeminiWithFiles(
  prompt: string,
  files: GeminiFileInput[] = [],
  options: { model?: string; apiKey?: string; temperature?: number } = {}
): Promise<string> {
  const clientApiKey = options.apiKey || localStorage.getItem('gemini_api_key') || '';
  const preferredModel = options.model || localStorage.getItem('gemini_preferred_model') || 'gemini-2.0-flash';
  const cachedWorkingModel = localStorage.getItem('working_gemini_model');

  // Danh sách model ưu tiên theo thứ tự tốc độ & độ ổn định
  const rawPool = [
    cachedWorkingModel,
    preferredModel,
    'gemini-2.0-flash',
    'gemini-1.5-flash',
    'gemini-2.5-flash',
    'gemini-1.5-pro'
  ].filter(Boolean) as string[];

  const modelPool = Array.from(new Set(rawPool));
  let lastError: any = null;

  // PHƯƠNG ÁN 1: Nếu người dùng đã nhập API Key -> Gọi TRỰC TIẾP Google API (Tốc độ tối đa, chạy mọi nơi kể cả Vercel)
  if (clientApiKey && clientApiKey.trim()) {
    for (const modelName of modelPool) {
      try {
        const text = await callGeminiDirectWithFiles(
          prompt,
          modelName,
          clientApiKey.trim(),
          files,
          options.temperature ?? 0.7
        );
        // Lưu lại model này vì nó đã phản hồi thành công tức thì
        localStorage.setItem('working_gemini_model', modelName);
        return text;
      } catch (err: any) {
        console.warn(`Lỗi khi gọi model ${modelName} trực tiếp:`, err.message || err);
        lastError = err;
      }
    }
    // Nếu gọi trực tiếp thất bại hoàn toàn và có lỗi quota/key
    const errorMsg = lastError?.message || 'Không thể gọi AI trực tiếp.';
    if (errorMsg.includes('API_KEY_INVALID') || errorMsg.includes('key not valid')) {
      throw new Error('Khóa API Key của bạn không hợp lệ. Vui lòng vào Cấu hình (góc trên bên phải) để kiểm tra lại API Key từ Google AI Studio.');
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
          return data.text;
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
