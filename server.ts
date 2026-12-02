/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import express from "express";
import fs from "fs";
import https from "https";
import path from "path";
import { createServer as createViteServer } from "vite";
import { GoogleGenAI } from "@google/genai";
import dotenv from "dotenv";
import { extractDocxTemplateSpecs } from "./src/utils/docxTemplateParser.ts";

dotenv.config();

async function startServer() {
  const app = express();
  const PORT = Number(process.env.PORT) || 3000;

  // Middleware
  app.use(express.json({ limit: "500mb" }));
  app.use(express.urlencoded({ limit: "500mb", extended: true }));

  // Global Error Handler cho Body Parser (tránh trả về HTML khi file quá lớn)
  app.use((err: any, req: express.Request, res: express.Response, next: express.NextFunction) => {
    if (err instanceof SyntaxError && 'status' in err && err.status === 400 && 'body' in err) {
      return res.status(400).json({ error: "Dữ liệu JSON không hợp lệ." });
    }
    if (err.type === 'entity.too.large') {
      return res.status(413).json({ error: "Kích thước file quá lớn (vượt giới hạn). Vui lòng thử lại với file nhỏ hơn." });
    }
    next(err);
  });

  // Lazy initialization of Gemini client to prevent crashes if key is omitted on startup
  let aiClients: Record<string, GoogleGenAI> = {};
  function getGeminiClient(clientKey?: string, modelName: string = 'gemini-3.8-flash'): GoogleGenAI {
    const safeModelName = typeof modelName === 'string' && modelName ? modelName : 'gemini-3.8-flash';
    const apiVersion = 'v1beta';
    const key = clientKey || process.env.GEMINI_API_KEY;
    if (!key) {
      throw new Error("GEMINI_API_KEY environment variable is required but missing on the server.");
    }
    const clientMapKey = `${key}_${apiVersion}_${safeModelName ? 'v1b' : ''}`;
    if (!aiClients[clientMapKey]) {
       aiClients[clientMapKey] = new GoogleGenAI({ apiKey: key, httpOptions: { apiVersion } });
    }
    return aiClients[clientMapKey];
  }

  // Global cache để ghi nhớ model nào đang hoạt động tốt cho từng API Key (tránh việc loop lại các model đã lỗi gây tốn Quota 15 RPM)
  const workingModelCache: Record<string, string> = {};

  const DEFAULT_SERVER_MODELS = [
    "gemini-3.8-flash",
    "gemini-3.5-flash",
    "gemini-3-flash-preview",
    "gemini-2.5-flash"
  ];

  function parseServerApiKeys(raw?: string): string[] {
    const keys: string[] = [];
    if (raw && typeof raw === "string") {
      for (const part of raw.split(/[\r\n,;]+/)) {
        const trimmed = part.trim();
        if (trimmed.length >= 10) keys.push(trimmed);
      }
    }
    if (process.env.GEMINI_API_KEY && process.env.GEMINI_API_KEY.trim().length >= 10) {
      keys.push(process.env.GEMINI_API_KEY.trim());
    }
    return Array.from(new Set(keys));
  }

  async function discoverLiveGeminiModels(effectiveKey?: string): Promise<string[]> {
    const key = effectiveKey || process.env.GEMINI_API_KEY;
    if (!key) return [];
    try {
      const resp = await fetch(`https://generativelanguage.googleapis.com/v1beta/models?key=${encodeURIComponent(key)}`);
      if (!resp.ok) return [];
      const data = await resp.json();
      const models: string[] = (data.models || [])
        .filter((m: any) =>
          Array.isArray(m.supportedGenerationMethods) &&
          m.supportedGenerationMethods.includes("generateContent") &&
          typeof m.name === "string" &&
          m.name.includes("gemini") &&
          !/embedding|imagen|veo|tts|aqa|robotics|computer-use|audio|live/i.test(m.name)
        )
        .map((m: any) => m.name.replace(/^models\//, ""));

      models.sort((a, b) => {
        const aFlash = /flash/i.test(a) ? 0 : 1;
        const bFlash = /flash/i.test(b) ? 0 : 1;
        if (aFlash !== bFlash) return aFlash - bFlash;
        return b.localeCompare(a, undefined, { numeric: true });
      });
      return models;
    } catch {
      return [];
    }
  }

  async function generateWithAutoFallback(
    apiKey: string | undefined,
    preferredModel: string | undefined,
    contents: any,
    temperature = 0.7,
    maxRetries = 1
  ): Promise<{ text: string; finishReason: string; isFinished: boolean }> {
    const keysToTry = parseServerApiKeys(apiKey);
    if (keysToTry.length === 0) {
      throw new Error("Thiếu Google Gemini API Key. Vui lòng nhập ít nhất 1 API Key trong phần Cấu hình.");
    }

    const allErrors: string[] = [];
    let lastError: any = null;

    for (const currentKey of keysToTry) {
      const clientKeyToUse = currentKey;
      const cachedModel = workingModelCache[clientKeyToUse];
      const basePool = [cachedModel, preferredModel, ...DEFAULT_SERVER_MODELS].filter(Boolean) as string[];
      const initialPool = Array.from(new Set(basePool));

      const tryPool = async (pool: string[]) => {
        for (let attempt = 1; attempt <= maxRetries; attempt++) {
          for (const modelName of pool) {
            try {
              const client = getGeminiClient(currentKey, modelName);
              const response = await client.models.generateContent({
                model: modelName,
                contents,
                config: {
                  temperature,
                  maxOutputTokens: /gemini-(1\.5|2\.0)/i.test(modelName) ? 8192 : 32768
                }
              });
              if (response && response.text) {
                const textValue = typeof (response as any).text === "function"
                  ? await (response as any).text()
                  : response.text;
                workingModelCache[clientKeyToUse] = modelName;
                const finishReason = response.candidates?.[0]?.finishReason || "UNKNOWN";
                return { text: textValue, finishReason, isFinished: finishReason !== "MAX_TOKENS" };
              }
              allErrors.push(`[...${currentKey.slice(-4)}/${modelName}]: No response.text returned`);
            } catch (err: any) {
              const msg = err?.message || String(err);
              console.warn(`Lỗi khi gọi model ${modelName} (key ...${currentKey.slice(-4)}, lần ${attempt}):`, msg);
              if (cachedModel === modelName && /404|not found|no longer available/i.test(msg)) {
                delete workingModelCache[clientKeyToUse];
              }
              lastError = err;
              allErrors.push(`[...${currentKey.slice(-4)}/${modelName}]: ${msg}`);
              if (/API_KEY_INVALID|key not valid/i.test(msg)) {
                return null; // Key lỗi -> chuyển ngay sang key tiếp theo
              }
            }
          }
          if (attempt < maxRetries) {
            await new Promise(resolve => setTimeout(resolve, attempt * 1500));
          }
        }
        return null;
      };

      const firstResult = await tryPool(initialPool);
      if (firstResult) return firstResult;

      // Tự động dò model sống trên key này nếu pool mặc định thất bại
      const liveModels = await discoverLiveGeminiModels(currentKey);
      const fallbackPool = liveModels.filter(m => !initialPool.includes(m));
      if (fallbackPool.length > 0) {
        const discoveredResult = await tryPool(fallbackPool.slice(0, 5));
        if (discoveredResult) return discoveredResult;
      }
    }

    const detail = allErrors.length > 0 ? allErrors.join(" | ") : (lastError?.message || "Unknown error");
    throw new Error(`Tất cả ${keysToTry.length} API Key & model đều lỗi. Chi tiết: ${detail}`);
  }

  // API endpoint proxy to call Gemini
  app.post("/api/gemini", async (req, res) => {
    try {
      const { prompt, model = "gemini-3.8-flash", apiKey, imageBase64 } = req.body;
      if (!prompt && !imageBase64) {
        return res.status(400).json({ error: "Vui lòng truyền dữ liệu đầu vào." });
      }

      let contents: any = prompt;
      if (imageBase64) {
        const match = imageBase64.match(/^data:([^;]+);base64,/);
        const mimeType = match ? match[1] : "image/jpeg";
        const data = imageBase64.includes(",") ? imageBase64.split(",")[1] : imageBase64;
        contents = [
          { text: prompt || "Phân tích hình ảnh này:" },
          { inlineData: { mimeType, data } }
        ];
      }

      const result = await generateWithAutoFallback(apiKey, model, contents, 0.7, 1);
      return res.json(result);
    } catch (error: any) {
      console.error("API Gemini Proxy Exception:", error);
      res.status(500).json({
        error: error.message || "Có lỗi bất ngờ xảy ra khi xử lý phản hồi từ AI."
      });
    }
  });

  // File (PDF/Image) to DOCX Convert Proxy
  app.post("/api/convert-pdf", async (req, res) => {
    try {
      const { pdfBase64, mimeType = "application/pdf", files, parsingMode = "normal", customPrompt = "", model = "gemini-1.5-pro", apiKey, includeShortSolution = false, examCount = 1, contextSuggestion = "", matrixConfig = "[]", continueFromText = "", textContent = "", subject = "", grade = "", lesson = "" } = req.body;
      
      let targetFiles = files;
      if (!targetFiles && pdfBase64) {
        targetFiles = [{ base64: pdfBase64, mimeType }];
      }

      if (!targetFiles || targetFiles.length === 0) {
        return res.status(400).json({ error: "Không tìm thấy dữ liệu file." });
      }

      const imageExtractionGuide = `VỀ HÌNH ẢNH, ĐỒ THỊ, HÌNH VẼ & BẢNG BIẾN THIÊN (BẮT BUỘC):
- Nếu trong tài liệu PDF/ảnh có hình ảnh minh họa, hình vẽ hình học, đồ thị hàm số, biểu đồ hoặc bảng biến thiên/bảng xét dấu: BẮT BUỘC phải trích xuất bằng cách chèn thẻ tọa độ ngay bên dưới câu hỏi hoặc đoạn văn tương ứng theo đúng cú pháp:
  ![Hình X](crop:page,ymin,xmin,ymax,xmax)
  Trong đó: X là số thứ tự tăng dần (1, 2, 3...), page là số thứ tự trang/ảnh (bắt đầu từ 1), ymin/xmin/ymax/xmax là tọa độ chuẩn hóa [0, 1000] khoanh SÁT MÉP đúng vùng hình vẽ/đồ thị/bảng biến thiên (TUYỆT ĐỐI KHÔNG dính chữ đề bài, đáp án A/B/C/D xung quanh). Phân biệt hình chung/riêng: mỗi câu có hình riêng thì xuất 1 thẻ crop riêng; nhiều câu dùng chung 1 hình thì chỉ xuất 1 thẻ ở đề dẫn chung; 1 câu có nhiều hình con xếp ngang thì khoanh trọn nhóm hình đó.`;

      let prompt = "";
      if (customPrompt) {
        prompt = customPrompt;
      } else if (parsingMode === "mindmap") {
        prompt = `Bạn là một Chuyên gia Trích xuất và Hệ thống hóa Kiến thức Giáo dục.
Nhiệm vụ: Hãy đọc kỹ toàn bộ tài liệu/file PDF đính kèm và trích xuất toàn bộ cấu trúc kiến thức thành Sơ đồ tư duy dạng Markmap (Markdown).

[QUY TẮC BẮT BUỘC KHẮT KHE - TUYỆT ĐỐI KHÔNG SÁNG TÁC]:
1. CHỈ TRÍCH XUẤT 100% THÔNG TIN CÓ TRONG TÀI LIỆU ĐƯỢC CUNG CẤP.
2. TUYỆT ĐỐI KHÔNG TỰ Ý SÁNG TÁC, KHÔNG ĐƯA THÊM KIẾN THỨC BÊN NGOÀI, KHÔNG SUY DIỄN HOẶC TỰ BỊA RA NỘI DUNG MÀ TÀI LIỆU KHÔNG ĐỀ CẬP.
3. Bám sát đúng các đề mục lớn, đề mục nhỏ, định nghĩa, định lý, công thức và phân loại có sẵn trong tài liệu.
4. Cấu trúc Markmap: Mã phải được đặt trong một khối code \`\`\`markdown ... \`\`\` duy nhất. Không thêm lời dẫn giải.
5. Bắt buộc có YAML frontmatter ở đầu:
---
markmap:
  colorScheme: default
  math: katex
---
6. Phân cấp chuẩn: \`#\` cho Tên bài học trong tài liệu, \`##\` cho các phần chính (I, II, III...), \`###\` cho các mục nhỏ (1, 2, 3...), và \`-\` cho các chi tiết/công thức.
7. Mọi công thức Toán học phải bọc trong $...$ hoặc $$...$$. Ký hiệu vectơ dùng \\overrightarrow{...}.`;
      } else if (parsingMode === "video_prompt") {
        prompt = `Bạn là Chuyên gia Sư phạm và Kỹ thuật Prompt Engineering cho tính năng Video Overview của Google NotebookLM.
Hãy đọc kỹ toàn bộ nội dung tài liệu bài học (PDF/hình ảnh) được đính kèm.
Nhiệm vụ của bạn: Hãy phân tích các kiến thức cơ bản nhất, định nghĩa, định lý, công thức và CÁC HÌNH VẼ MINH HỌA LÝ THUYẾT (nếu có) trong tài liệu này và VIẾT RA MỘT BẢN CÂU LỆNH (PROMPT) CHỈ ĐẠO HOÀN CHỈNH để người dùng dán vào mục "Tuỳ chỉnh bản Tổng quan bằng video" của Google NotebookLM.
${contextSuggestion ? `YÊU CẦU ĐẶC BIỆT: ${contextSuggestion}` : ''}

QUY TẮC CỐT LÕI (BẮT BUỘC TUÂN THỦ NGHIÊM NGẶT):
- CHỈ TẬP TRUNG VÀO KIẾN THỨC CƠ BẢN NHẤT: Trình bày và làm rõ bản chất các khái niệm nền tảng, định nghĩa, định lý, tính chất và công thức cốt lõi nhất.
- TUYỆT ĐỐI KHÔNG ĐƯỢC ĐƯA VÍ DỤ: Không đưa ví dụ bài tập, không giải bài mẫu, không phân tích ví dụ áp dụng hay bài toán minh họa. Video chỉ thuần túy truyền tải lý thuyết kiến thức trọng tâm.
- HÌNH VẼ MINH HỌA LÝ THUYẾT (KHI TÀI LIỆU CÓ HÌNH ẢNH TƯƠNG ỨNG): Nếu tài liệu tải lên có hình vẽ, hình học, sơ đồ hoặc đồ thị minh họa cho lý thuyết, câu lệnh BẮT BUỘC phải chỉ đạo NotebookLM đưa và mô tả chi tiết hình vẽ minh họa tương ứng đó vào đúng phần lý thuyết (mô tả các yếu tố hình học, điểm, đường nét, góc, vectơ, đồ thị...) để minh họa trực quan cho định nghĩa/định lý.

CẤU TRÚC CÂU LỆNH YÊU CẦU CHO NOTEBOOKLM:
1. Định vị bài giảng và mục tiêu lý thuyết cốt lõi của video.
2. Cấu trúc kịch bản video phân đoạn:
   - Mở đầu: Gợi mở ngắn gọn dẫn dắt vào bài học.
   - Trọng tâm lý thuyết cơ bản nhất (Kèm hình vẽ minh họa tương ứng từ tài liệu nếu có): Giảng giải bản chất kiến thức cơ bản nhất dựa trên tài liệu đính kèm. Kết hợp hiển thị và mô tả hình vẽ minh họa tương ứng từ tài liệu để làm rõ lý thuyết.
   - Yêu cầu cấu trúc: Tập trung 100% vào lý thuyết cốt lõi; Tuyệt đối KHÔNG đưa ví dụ mẫu hay bài tập minh họa.
   - Cảnh báo bẫy sai lầm: Lưu ý 1-2 lỗi học sinh hay hiểu sai về mặt khái niệm, công thức hoặc hình vẽ.
   - Tóm tắt: Nhắc lại các công thức vàng, hình vẽ cốt lõi và kiến thức trọng tâm cần nhớ.
3. Hướng dẫn trực quan: Tận dụng tối đa hình vẽ minh họa trong tài liệu tương ứng với lý thuyết; hiển thị rõ ràng công thức Toán học/khoa học, sơ đồ bảng phấn trực quan.
4. Phong cách giọng điệu thân thiện, sư phạm, bằng Tiếng Việt chuẩn mực, cô đọng, dễ hiểu.

CHỈ TRẢ VỀ DUY NHẤT ĐOẠN CÂU LỆNH ĐỂ DÁN VÀO NOTEBOOKLM, KHÔNG THÊM LỜI DẪN.`;
      } else if (parsingMode === "normal") {
        prompt = `Bạn là một chuyên gia OCR Toán học. Nhiệm vụ của bạn là bóc tách toàn bộ nội dung văn bản và công thức từ hình ảnh/tài liệu được cung cấp.
BẮT BUỘC TUÂN THỦ CÁC QUY ĐỊNH SAU ĐỂ HỆ THỐNG XỬ LÝ (NẾU KHÔNG SẼ BỊ LỖI):
1. Về Công thức Toán học: Chuyển TẤT CẢ các biểu thức toán học sang mã LaTeX chuẩn. Công thức nội dòng bọc bằng $...$, công thức độc lập bọc bằng $$...$$. Tuyệt đối không dùng ký hiệu Unicode cho các công thức đặc biệt (ví dụ: dùng $\\sqrt{x}$ thay vì √x, $\\Delta$ thay vì Δ, v.v.).
2. Về Cấu trúc Đề thi (Nếu tài liệu là đề thi trắc nghiệm):
   - Mở đầu mỗi câu hỏi PHẢI là "Câu X:" (Ví dụ: Câu 1:, Câu 2:).
   - 4 đáp án bắt buộc phải bắt đầu bằng "A.", "B.", "C.", "D." và nằm trên các dòng riêng biệt.
   - Nếu có lời giải chi tiết, phải bắt đầu bằng cụm từ "Lời giải:" ở dòng mới.
3. Về Cấu trúc Văn bản: Giữ nguyên các đoạn văn. Không tự ý cắt bớt chữ.
4. ${imageExtractionGuide}
5. Output "Sạch": KHÔNG thêm bất kỳ câu giao tiếp nào (ví dụ: "Dưới đây là kết quả...", "Đã hoàn thành..."). CHỈ trả về đúng nội dung đã bóc tách.`;
      } else if (parsingMode === "tag_questions") {
        prompt = `Bạn là một chuyên gia OCR và phân tích dữ liệu giáo dục. Nhiệm vụ của bạn là bóc tách nội dung văn bản và TỰ ĐỘNG GẮN THẺ mức độ nhận thức ([B], [H], [VD]) cho các câu hỏi trắc nghiệm và câu đúng/sai từ hình ảnh/tài liệu được cung cấp.
BẮT BUỘC TUÂN THỦ CÁC QUY ĐỊNH SAU ĐỂ HỆ THỐNG XỬ LÝ (NẾU KHÔNG SẼ BỊ LỖI):
1. Về Công thức Toán học: Chuyển TẤT CẢ các biểu thức toán học sang mã LaTeX chuẩn. Công thức nội dòng bọc bằng $...$, công thức độc lập bọc bằng $$...$$. Tuyệt đối không dùng ký hiệu Unicode.
2. Về Cấu trúc Đề thi (Nếu tài liệu là đề thi trắc nghiệm):
   - Mở đầu mỗi câu hỏi trắc nghiệm 4 lựa chọn PHẢI có thẻ tag, ví dụ: "Câu 1 [B]:", "Câu 2 [H]:", "Câu 3 [VD]:". Bạn hãy tự đánh giá độ khó để gắn thẻ phù hợp ([B] Nhận biết, [H] Thông hiểu, [VD] Vận dụng).
   - 4 đáp án bắt buộc phải bắt đầu bằng "A.", "B.", "C.", "D." và nằm trên các dòng riêng biệt.
   - Đối với câu hỏi trắc nghiệm Đúng/Sai (có 4 ý a, b, c, d), bạn phải gắn thẻ ngay trước hoặc sau ký tự a, b, c, d. Ví dụ: "a) [B] Nội dung...", "b) [H] Nội dung...".
   - Nếu có lời giải chi tiết, phải bắt đầu bằng cụm từ "Lời giải:" ở dòng mới.
3. Về Cấu trúc Văn bản: Giữ nguyên các đoạn văn. Không tự ý cắt bớt chữ.
4. ${imageExtractionGuide}
5. Output "Sạch": KHÔNG thêm bất kỳ câu giao tiếp nào. CHỈ trả về đúng nội dung đã bóc tách.`;
      } else if (parsingMode === "exam") {
        prompt = `Bạn là một chuyên gia bóc tách dữ liệu giáo dục. Nhiệm vụ của bạn là bóc tách toàn bộ nội dung đề thi trắc nghiệm từ hình ảnh/tài liệu được cung cấp.
BẮT BUỘC TUÂN THỦ CÁC QUY ĐỊNH SAU ĐỂ HỆ THỐNG XỬ LÝ (NẾU KHÔNG SẼ BỊ LỖI):
1. Về Công thức Toán học: Chuyển TẤT CẢ các biểu thức toán học sang mã LaTeX chuẩn. Công thức nội dòng bọc bằng $...$, công thức độc lập bọc bằng $$...$$. Tuyệt đối không dùng ký hiệu Unicode.
2. Về Cấu trúc Đề thi:
   - Mở đầu mỗi câu hỏi PHẢI là "Câu X:" (Ví dụ: Câu 1:, Câu 2:).
   - 4 đáp án bắt buộc phải bắt đầu bằng "A.", "B.", "C.", "D." và nằm trên các dòng riêng biệt.
3. TUYỆT ĐỐI KHÔNG GIẢI ĐỀ: Nhiệm vụ của bạn CHỈ LÀ TRÍCH XUẤT LẠI NỘI DUNG ĐỀ THI chính xác như bản gốc. KHÔNG tự ý giải bài, KHÔNG đưa ra đáp án đúng.
4. ${imageExtractionGuide}
5. Output "Sạch": KHÔNG thêm bất kỳ câu giao tiếp nào. CHỈ trả về đúng nội dung đã bóc tách.`;
      } else if (parsingMode === "similar_exam") {
        prompt = `Bạn là một chuyên gia giáo dục. Nhiệm vụ của bạn là đọc nội dung đề thi/tài liệu được cung cấp (dưới dạng văn bản hoặc hình ảnh) và TẠO RA ${examCount} ĐỀ THI MỚI TƯƠNG TỰ hoàn toàn.
YÊU CẦU BẮT BUỘC:
- Các đề thi mới phải giữ nguyên cấu trúc (số lượng câu hỏi, dạng bài, mức độ khó, chủ đề, cách trình bày) của đề thi gốc. BẠN PHẢI SINH RA ĐẦY ĐỦ 100% SỐ LƯỢNG CÂU HỎI, KHÔNG ĐƯỢC RÚT GỌN HAY BỎ SÓT.
- CHỈ THAY ĐỔI SỐ LIỆU, thông số, tham số, dữ kiện hoặc ngữ cảnh bài toán sao cho tương đương nhưng không trùng lặp số với đề gốc. Nghiệm số ra đẹp, hợp lý sư phạm.
${contextSuggestion ? `- YÊU CẦU ĐẶC BIỆT TỪ GIÁO VIÊN: "${contextSuggestion}"` : ''}
- Đảm bảo tính chính xác 100% về mặt toán học và khoa học.
- Trình bày dưới dạng Markdown chuẩn.
- Chuyển tất cả công thức toán học sang định dạng LaTeX chuẩn ($...$ cho inline, $$...$$ cho block riêng).
- ĐỊNH DẠNG PHÂN TÁCH ĐỀ (RẤT QUAN TRỌNG): Mỗi đề thi mới PHẢI bắt đầu bằng tiêu đề Markdown cấp 1:
# ĐỀ SỐ 1 (kèm tiêu đề, các câu hỏi và bảng đáp án/lời giải đề 1 nếu có)
${examCount > 1 ? `# ĐỀ SỐ 2 (kèm tiêu đề, các câu hỏi và bảng đáp án/lời giải đề 2 nếu có)
... (lần lượt cho đến đủ ${examCount} đề riêng biệt)` : ''}
- Các câu hỏi phải theo định dạng "Câu X: ...".
- 4 đáp án trắc nghiệm A, B, C, D nằm trên các dòng riêng biệt.
- YÊU CẦU VỀ ĐÁP ÁN: ${includeShortSolution ? 'BẮT BUỘC kèm bảng đáp án và hướng dẫn giải ngắn gọn cho từng đề.' : 'Chỉ xuất ra nội dung đề thi, không kèm lời giải.'}`;
      } else if (parsingMode === "textbook_exercises") {
        prompt = `Bạn là chuyên gia sư phạm hàng đầu theo Chương trình Giáo dục Phổ thông 2018 (Bộ GD&ĐT Việt Nam).
Dựa vào bài học trong sách giáo khoa được cung cấp (tài liệu/ảnh/PDF), hãy phân tích kỹ lý thuyết, công thức, dạng bài và THIẾT KẾ MỘT HỆ THỐNG BÀI TẬP PHÂN HÓA TOÀN DIỆN VỚI 4 MỨC ĐỘ VÀ ĐÁP ÁN CHI TIẾT.

BỐ CỤC BẮT BUỘC (Sử dụng chính xác các tiêu đề Markdown cấp 1 '#' dưới đây để hệ thống tự động bóc tách thành các file Word riêng biệt):

# PHẦN 1: BÀI TẬP MỨC ĐỘ NHẬN BIẾT
- Kiểm tra lý thuyết, định nghĩa, định lý, công thức cơ bản bám sát SGK.
- Nhận diện khái niệm, tính toán trực tiếp 1 bước.

# PHẦN 2: BÀI TẬP MỨC ĐỘ THÔNG HIỂU
- Bài tập biến đổi công thức, giải thích, so sánh, chứng minh ngắn gọn (2 bước tính toán).
- Kiểm tra mức độ hiểu sâu bản chất kiến thức.

# PHẦN 3: BÀI TẬP MỨC ĐỘ VẬN DỤNG
- Bài tập tổng hợp nâng cao, kết hợp nhiều đơn vị kiến thức, đòi hỏi kỹ năng lập luận và giải quyết vấn đề.

# PHẦN 4: BÀI TẬP THỰC TẾ & LIÊN HỆ ĐỜI SỐNG (BẮT BUỘC)
- Các bài toán ứng dụng thực tiễn, kinh tế, đo đạc, kỹ thuật, khoa học hoặc mô hình hóa toán học đời sống đúng tinh thần đổi mới GDPT 2018.
- Số liệu thực tế sinh động, có ý nghĩa giáo dục thực tiễn.

# PHẦN 5: ĐÁP ÁN VÀ HƯỚNG DẪN GIẢI CHI TIẾT
- Bảng đáp án trắc nghiệm (nếu có câu trắc nghiệm).
- Lời giải chi tiết từng bước cho toàn bộ các bài tập ở cả 4 phần trên, nêu rõ phương pháp giải và lưu ý trọng tâm.

${contextSuggestion ? `- YÊU CẦU ĐẶC BIỆT TỪ GIÁO VIÊN: ${contextSuggestion}` : ''}
YÊU CẦU TRÌNH BÀY:
- Trình bày dạng Markdown chuẩn.
- Tất cả công thức toán học/khoa học bắt buộc phải đặt trong dấu LaTeX chuẩn ($...$ cho inline, $$...$$ cho block riêng).
- Đánh số câu rõ ràng: Câu 1, Câu 2,... trong mỗi phần. Không rút gọn, không bỏ dở giữa chừng.`;
      } else if (parsingMode === "matrix_exam") {
        prompt = `Bạn là một chuyên gia giáo dục. Hãy tạo ra MỘT ĐỀ THI ĐÚNG CHUẨN FORMAT 2025 MỚI NHẤT bám sát cấu trúc Ma Trận Đặc Tả sau đây:
${matrixConfig}

YÊU CẦU BẮT BUỘC VỀ ĐỊNH DẠNG & MỨC ĐỘ:
1. Đề thi phải chia làm 3 phần (nếu trong ma trận có số lượng câu tương ứng):
   - PHẦN I. Câu trắc nghiệm nhiều phương án lựa chọn (Mỗi câu có 4 đáp án A, B, C, D).
   - PHẦN II. Câu trắc nghiệm đúng sai. Mỗi câu phải có đúng 4 ý a), b), c), d).
   - PHẦN III. Câu trắc nghiệm trả lời ngắn (Học sinh chỉ cần điền một con số hoặc cụm từ ngắn gọn).

2. Cấu trúc câu hỏi Đúng/Sai (RẤT QUAN TRỌNG):
   - Cột "Cấu trúc ý ĐS (B-H-VD)" trong ma trận định nghĩa số lượng ý Nhận biết - Thông hiểu - Vận dụng cho từng câu hỏi Đúng/Sai thuộc chủ đề đó. 
   - Ví dụ: Cấu trúc "2-1-1" nghĩa là trong 4 ý a,b,c,d của câu hỏi đó, PHẢI CÓ đúng 2 ý ở mức Nhận biết, 1 ý ở mức Thông hiểu, và 1 ý ở mức Vận dụng.
   - Bạn phải gắn thẻ mức độ [B], [H], [VD] ngay sau mỗi ý a,b,c,d để chứng minh. Ví dụ: "a) [B] Nội dung ý a... b) [H] Nội dung ý b...".

3. Gắn thẻ trước mỗi câu hỏi:
   - Các câu phần I và III phải gắn thẻ mức độ: [B], [H], [VD], [VDC]. Ví dụ: "Câu 1 [B]:" hoặc "Câu 3 [VD]:"
   - Giữ nguyên định dạng Markdown và chuyển tất cả công thức sang LaTeX chuẩn ($...$, $$...$$).

YÊU CẦU VỀ NỘI DUNG:
- Hãy sử dụng tài liệu/văn bản/hình ảnh được đính kèm làm cơ sở dữ liệu phụ trợ. Tuy nhiên, bạn BẮT BUỘC phải tuân thủ nghiêm ngặt Ma Trận Đặc Tả (Môn học, Lớp học, Tên bài, Số lượng câu, Mức độ) làm bộ khung chính để tạo đề. TUYỆT ĐỐI KHÔNG ĐƯỢC LÀM TẮT, KHÔNG ĐƯỢC RÚT GỌN, PHẢI SINH ĐỦ 100% SỐ LƯỢNG CÂU HỎI THEO ĐÚNG YÊU CẦU TRONG MA TRẬN.
${contextSuggestion ? `- YÊU CẦU ĐẶC BIỆT TỪ GIÁO VIÊN: Hãy phân tích sâu về ngữ cảnh sau đây để tạo đề dễ hiểu, phù hợp tính sư phạm (áp dụng linh hoạt cho mọi bộ môn): "${contextSuggestion}"` : ''}
- LỆNH TỐI CẦN THIẾT: TUYỆT ĐỐI KHÔNG ĐƯỢC QUÊN PHẦN ĐÁP ÁN/LỜI GIẢI NẾU CÓ YÊU CẦU. KHÔNG giải thích lằng nhằng, chỉ xuất ra đề thi${includeShortSolution ? ' và ĐẦY ĐỦ đáp án/lời giải ở cuối' : ''}.
- YÊU CẦU VỀ LỜI GIẢI (QUAN TRỌNG):
${includeShortSolution ? `  + BẮT BUỘC: Phải kèm theo "Đáp án ngắn gọn" (bảng đáp án hoặc giải thích cực ngắn) ở phần cuối cùng của tài liệu.` : `  + BẮT BUỘC: KHÔNG cung cấp lời giải hay đáp án, chỉ sinh đề thi.`}`;
      } else if (parsingMode === "standardize_exam") {
        prompt = `Bạn là một chuyên gia giáo dục. Nhiệm vụ của bạn là đọc nội dung đề thi/tài liệu được cung cấp (dưới dạng văn bản hoặc hình ảnh) và CHUẨN HÓA lại toàn bộ theo đúng chuẩn cấu trúc thi mới nhất. BẠN PHẢI CHUẨN HÓA TẤT CẢ CÁC CÂU HỎI TRONG ĐỀ GỐC, KHÔNG ĐƯỢC BỎ SÓT, RÚT GỌN HAY LÀM TẮT BẤT KỲ CÂU NÀO.

YÊU CẦU BẮT BUỘC VỀ ĐỊNH DẠNG & MỨC ĐỘ:
1. Đề thi phải chia làm 3 phần chuẩn:
   - PHẦN I. Câu trắc nghiệm nhiều phương án lựa chọn (Mỗi câu có 4 đáp án A, B, C, D).
   - PHẦN II. Câu trắc nghiệm đúng sai (Mỗi câu phải có đúng 4 ý a), b), c), d)).
   - PHẦN III. Câu trắc nghiệm trả lời ngắn.

2. Gắn thẻ mức độ nhận thức (RẤT QUAN TRỌNG):
   - BẠN BẮT BUỘC PHẢI TỰ ĐỘNG ĐÁNH GIÁ và gắn thẻ mức độ [B] (Nhận biết), [H] (Thông hiểu), [VD] (Vận dụng) hoặc [VDC] (Vận dụng cao) cho TỪNG CÂU HỎI.
   - Đối với PHẦN I và PHẦN III: Gắn thẻ ngay trước câu hỏi. Ví dụ: "Câu 1 [B]:" hoặc "Câu 3 [VD]:".
   - Đối với PHẦN II (Đúng/Sai): AI sẽ ĐÁNH GIÁ VÀ GẮN THẺ CHO TỪNG Ý NHỎ a, b, c, d để được kết quả như: "a) [B] Nội dung ý a... b) [H] Nội dung ý b...". BẮT BUỘC TỪNG Ý ĐỀU PHẢI CÓ THẺ.

3. Kỹ thuật hiển thị:
   - Giữ nguyên định dạng Markdown và chuyển tất cả công thức sang LaTeX chuẩn (dùng $...$ và $$...$$).
   - Không tự ý thay đổi số liệu đề gốc, chỉ chuẩn hóa format và đánh giá mức độ.

4. Yêu cầu về Lời giải/Đáp án (QUAN TRỌNG):
${includeShortSolution ? `   - BẮT BUỘC: Ở phần cuối cùng của tài liệu, chỉ cung cấp bảng đáp án và hướng dẫn giải cực kỳ ngắn gọn, dưới tiêu đề "Đáp án ngắn gọn:".` : '   - KHÔNG cung cấp lời giải, chỉ xuất ra đề thi.'}

- KHÔNG giải thích lằng nhằng, chỉ xuất ra đề thi${includeShortSolution ? ' và đáp án/lời giải' : ''}.`;
      } else if (parsingMode === "solve_exam_tutor") {
        prompt = `Bạn là một gia sư AI tài năng, xuất sắc. Nhiệm vụ của bạn là đọc và hiểu tài liệu đề bài được cung cấp (dưới dạng văn bản hoặc hình ảnh).
Sau đó, hãy trình bày lời giải chi tiết, từng bước, khoa học và cực kỳ dễ hiểu cho học sinh trung học phổ thông.

YÊU CẦU BẮT BUỘC VỀ ĐỊNH DẠNG VÀ NỘI DUNG:
1. GIẢI QUYẾT TOÀN BỘ ĐỀ: Bạn BẮT BUỘC phải tìm và giải quyết TẤT CẢ các câu hỏi có trong tài liệu. Tuyệt đối không được bỏ sót câu nào, không được dừng lại giữa chừng hay chỉ giải 1 câu đầu tiên.
2. Trình bày dưới dạng Markdown rõ ràng, phân chia rõ "Câu 1:", "Câu 2:"... để người dùng dễ theo dõi.
3. Toàn bộ các công thức toán học BẮT BUỘC phải bọc trong các cặp thẻ LaTeX: $...$ cho công thức nội dòng và $$...$$ cho biểu thức dạng khối. Tuyệt đối không dùng ký hiệu Unicode (như √, Δ).
4. Sử dụng giọng văn sư phạm, lịch sự, thân thiện và giàu khích lệ.
5. Mọi câu trả lời và kiến thức BẮT BUỘC phải bám sát định hướng của bộ sách "Kết nối tri thức với cuộc sống".
6. PHÂN LOẠI LỜI GIẢI THEO MỨC ĐỘ: Bạn phải tự đánh giá mức độ của từng câu hỏi. Đối với các câu hỏi Nhận biết (dễ, lý thuyết cơ bản mức [B]), CHỈ CẦN đưa ra phương án đúng, KHÔNG giải thích chi tiết. CHỈ ĐƯỢC giải thích chi tiết (từng bước) đối với các câu hỏi Thông hiểu ([H]) và Vận dụng ([VD]).`;
      } else if (parsingMode === "lesson_plan") {
        prompt = `Bạn là một hệ thống tự động biên soạn tài liệu. Nhiệm vụ của bạn là XUẤT RA VĂN BẢN GIÁO ÁN CHI TIẾT.

THÔNG TIN BÀI HỌC CẦN SOẠN:
- Môn học: ${subject || 'Không xác định'}
- Khối lớp: ${grade || 'Không xác định'}
- Tên bài học: ${lesson || 'Không xác định'}

ĐIỀU KIỆN TIÊN QUYẾT:
- KHÔNG CÓ LỜI MỞ ĐẦU (ví dụ: CẤM các câu như "Dưới đây là...", "Kế hoạch bài dạy này...").
- KHÔNG CÓ LỜI KẾT LUẬN.
- Ký tự đầu tiên của kết quả trả về PHẢI là dấu "#" hoặc "**" (bắt đầu ngay vào tiêu đề Kế hoạch bài dạy).

YÊU CẦU BẮT BUỘC VỀ ĐỊNH DẠNG VÀ NỘI DUNG:
1. Bắt đầu từ Tiết 1: BẮT BUỘC phải soạn giáo án bắt đầu từ Tiết 1, sau đó đến Tiết 2... Tuyệt đối KHÔNG ĐƯỢC bỏ qua Tiết 1.
2. Tích hợp năng lực số: Đề xuất các công cụ AI, phần mềm mô phỏng, nền tảng trực tuyến trong các hoạt động.
3. Cấu trúc 4 bước: Khởi động, Hình thành kiến thức, Luyện tập, Vận dụng (Nếu không có mẫu sẵn). 
4. Trình bày Markdown và LaTeX: Bắt buộc dùng $...$ và $$...$$ cho công thức toán.
5. TUÂN THỦ TÀI LIỆU MẪU: Nếu có Mẫu giáo án đính kèm, BẮT BUỘC giữ nguyên cấu trúc các đề mục của mẫu đó và điền nội dung vào.
${contextSuggestion ? `6. YÊU CẦU ĐẶC BIỆT TỪ GIÁO VIÊN: ${contextSuggestion}` : ''}`;
      }
      
      if (customPrompt || parsingMode === "mindmap") {
        // Giữ nguyên câu lệnh dành cho Mindmap
      } else if (parsingMode !== "lesson_plan") {
        prompt += `\n\n[YÊU CẦU BẮT BUỘC CHUNG]: Bạn PHẢI tuân thủ NGHIÊM NGẶT các cấu hình xử lý (bao gồm yêu cầu về lời giải, định dạng, độ khó, ma trận) đã được chỉ định ở trên. TUYỆT ĐỐI KHÔNG tự ý thay đổi, bỏ qua hay làm trái các chỉ thị cấu hình này. Mọi nội dung, ngữ cảnh, thuật ngữ và dữ liệu bạn sinh ra PHẢI tuân thủ và bám sát tuyệt đối theo chuẩn của bộ sách "Kết nối tri thức và cuộc sống", nội dung chuẩn kiến thức kĩ năng của chương trình GDPT 2018. TUYỆT ĐỐI KHÔNG giải thích, nhận xét hay bình luận về sự tuân thủ này. BẠN CHỈ LÀ MỘT HỆ THỐNG TỰ ĐỘNG XUẤT RAW TEXT.\n`;
      } else {
        prompt += `\n\n[HƯỚNG DẪN BIÊN SOẠN]: Nội dung giáo án cần tương thích với định hướng của bộ sách "Kết nối tri thức và cuộc sống", chương trình GDPT 2018 và các văn bản hướng dẫn mới nhất. TRÌNH BÀY GIÁO ÁN NGAY LẬP TỨC, KHÔNG CÓ BẤT KỲ LỜI BÌNH LUẬN NÀO. Bạn tuyệt đối không được tự ý thay đổi các quy định chung của hệ thống.\n`;
      }

      if (continueFromText) {
        prompt += `\n[YÊU CẦU VIẾT TIẾP PHẦN CÒN THIẾU]: Dưới đây là thông tin phần văn bản đã sinh trước đó:\n"""\n${continueFromText.length > 3000 ? continueFromText.substring(continueFromText.length - 3000) : continueFromText}\n"""\nHãy ĐỌC KỸ, đối chiếu với tài liệu đính kèm và CHỈ sinh tiếp những câu hỏi / nội dung CÒN THIẾU chưa xuất hiện ở trên. TUYỆT ĐỐI KHÔNG lặp lại những câu đã sinh. Nếu toàn bộ nội dung trong phần tài liệu này đã được sinh đủ ở trên rồi, chỉ trả về đúng chuỗi: KHONG_CO_NOI_DUNG_MOI\n`;
      }

      if (parsingMode === "lesson_plan") {
        if (textContent) {
          prompt += `\n\n[MẪU GIÁO ÁN / TÀI LIỆU THAM KHẢO TỪ GIÁO VIÊN]:\n${textContent}\n\n(LƯU Ý TỐI QUAN TRỌNG: Các tài liệu đính kèm bên trên CHỈ LÀ MẪU CẤU TRÚC hoặc TÀI LIỆU THAM KHẢO. Bạn BẮT BUỘC phải viết nội dung cho bài học "${lesson}" (Môn ${subject}, ${grade}). TUYỆT ĐỐI KHÔNG sao chép chủ đề của tài liệu mẫu. Bạn CHỈ ĐƯỢC lấy cấu trúc các đề mục từ mẫu này và BẮT BUỘC ĐIỀN KIẾN THỨC CỦA BÀI "${lesson}" VÀO ĐÓ!)`;
        }
      } else if (textContent) {
        prompt += `\n\nNội dung văn bản phụ trợ:\n${textContent}`;
      }

      const contentsArray: any[] = [prompt];
      for (const file of targetFiles) {
        contentsArray.push({
          inlineData: {
            data: file.base64,
            mimeType: file.mimeType
          }
        });
      }

      const result = await generateWithAutoFallback(apiKey, model, contentsArray, 0.7, 1);
      return res.json(result);
    } catch (error: any) {
      console.error("API File Convert Exception:", error);
      res.status(500).json({
        error: error.message || "Có lỗi bất ngờ xảy ra khi bóc tách file."
      });
    }
  });

  // Word (Text+MathML) to Markdown+LaTeX Convert Proxy
  app.post("/api/convert-word", async (req, res) => {
    try {
      const { textContent, parsingMode = "normal", model = "gemini-1.5-pro", apiKey, includeShortSolution = false, examCount = 1, contextSuggestion = "", matrixConfig = "[]", continueFromText = "", subject = "", grade = "", lesson = "" } = req.body;
      if (!textContent && parsingMode !== "matrix_exam") {
        return res.status(400).json({ error: "Không tìm thấy dữ liệu văn bản." });
      }

      const wordImageGuide = `VỀ HÌNH ẢNH, ĐỒ THỊ, HÌNH VẼ & BẢNG BIẾN THIÊN:
- Nếu văn bản đầu vào đã có sẵn thẻ ![Hình X](image_X), BẮT BUỘC giữ nguyên đúng thẻ đó ở đúng vị trí câu hỏi/đoạn văn tương ứng.`;

      let prompt = "";
      if (parsingMode === "normal") {
        prompt = `Bạn là một chuyên gia OCR Toán học. Nhiệm vụ của bạn là chuẩn hóa nội dung văn bản (đã được bóc tách từ file Word) sang Markdown và LaTeX chuẩn.
BẮT BUỘC TUÂN THỦ CÁC QUY ĐỊNH SAU ĐỂ HỆ THỐNG XỬ LÝ (NẾU KHÔNG SẼ BỊ LỖI):
1. Về Công thức Toán học: Văn bản đầu vào có thể chứa mã MathML thô hoặc công thức bị lỗi. Hãy chuyển TẤT CẢ chúng sang mã LaTeX chuẩn. Công thức nội dòng bọc bằng $...$, công thức độc lập bọc bằng $$...$$.
2. Về Cấu trúc Đề thi (Nếu tài liệu là đề thi trắc nghiệm):
   - Mở đầu mỗi câu hỏi PHẢI là "Câu X:" (Ví dụ: Câu 1:, Câu 2:).
   - 4 đáp án bắt buộc phải bắt đầu bằng "A.", "B.", "C.", "D." và nằm trên các dòng riêng biệt.
   - Nếu có lời giải chi tiết, phải bắt đầu bằng cụm từ "Lời giải:" ở dòng mới.
3. Về Cấu trúc Văn bản: Giữ nguyên các đoạn văn. Không tự ý cắt bớt chữ.
4. ${wordImageGuide}
5. Output "Sạch": KHÔNG thêm bất kỳ câu giao tiếp nào (ví dụ: "Dưới đây là kết quả...", "Đã hoàn thành..."). CHỈ trả về đúng nội dung đã bóc tách.`;
      } else if (parsingMode === "tag_questions") {
        prompt = `Bạn là một chuyên gia OCR Toán học. Nhiệm vụ của bạn là chuẩn hóa nội dung văn bản (đã được bóc tách từ file Word) sang Markdown và LaTeX chuẩn, ĐỒNG THỜI TỰ ĐỘNG GẮN THẺ mức độ nhận thức ([B], [H], [VD]) cho các câu hỏi trắc nghiệm và câu đúng/sai.
BẮT BUỘC TUÂN THỦ CÁC QUY ĐỊNH SAU ĐỂ HỆ THỐNG XỬ LÝ (NẾU KHÔNG SẼ BỊ LỖI):
1. Về Công thức Toán học: Văn bản đầu vào có thể chứa mã MathML thô hoặc công thức bị lỗi. Hãy chuyển TẤT CẢ chúng sang mã LaTeX chuẩn. Công thức nội dòng bọc bằng $...$, công thức độc lập bọc bằng $$...$$.
2. Về Cấu trúc Đề thi (Nếu tài liệu là đề thi trắc nghiệm):
   - Mở đầu mỗi câu hỏi trắc nghiệm 4 lựa chọn PHẢI có thẻ tag, ví dụ: "Câu 1 [B]:", "Câu 2 [H]:", "Câu 3 [VD]:". Bạn hãy tự đánh giá độ khó để gắn thẻ phù hợp ([B] Nhận biết, [H] Thông hiểu, [VD] Vận dụng).
   - 4 đáp án bắt buộc phải bắt đầu bằng "A.", "B.", "C.", "D." và nằm trên các dòng riêng biệt.
   - Đối với câu hỏi trắc nghiệm Đúng/Sai (có 4 ý a, b, c, d), bạn phải gắn thẻ ngay trước hoặc sau ký tự a, b, c, d. Ví dụ: "a) [B] Nội dung...", "b) [H] Nội dung...".
   - Nếu có lời giải chi tiết, phải bắt đầu bằng cụm từ "Lời giải:" ở dòng mới.
3. Về Cấu trúc Văn bản: Giữ nguyên các đoạn văn. Không tự ý cắt bớt chữ.
4. ${wordImageGuide}
5. Output "Sạch": KHÔNG thêm bất kỳ câu giao tiếp nào. CHỈ trả về đúng nội dung đã bóc tách.`;
      } else if (parsingMode === "exam") {
        prompt = `Bạn là một chuyên gia bóc tách dữ liệu giáo dục. Nhiệm vụ của bạn là bóc tách toàn bộ nội dung đề thi trắc nghiệm từ tài liệu được cung cấp.
BẮT BUỘC TUÂN THỦ CÁC QUY ĐỊNH SAU ĐỂ HỆ THỐNG XỬ LÝ (NẾU KHÔNG SẼ BỊ LỖI):
1. Về Công thức Toán học: Chuyển TẤT CẢ các biểu thức toán học sang mã LaTeX chuẩn. Công thức nội dòng bọc bằng $...$, công thức độc lập bọc bằng $$...$$. Tuyệt đối không dùng ký hiệu Unicode.
2. Về Cấu trúc Đề thi:
   - Mở đầu mỗi câu hỏi PHẢI là "Câu X:" (Ví dụ: Câu 1:, Câu 2:).
   - 4 đáp án bắt buộc phải bắt đầu bằng "A.", "B.", "C.", "D." và nằm trên các dòng riêng biệt.
3. TUYỆT ĐỐI KHÔNG GIẢI ĐỀ: Nhiệm vụ của bạn CHỈ LÀ TRÍCH XUẤT LẠI NỘI DUNG ĐỀ THI chính xác như bản gốc. KHÔNG tự ý giải bài, KHÔNG đưa ra đáp án đúng.
4. ${wordImageGuide}
5. Output "Sạch": KHÔNG thêm bất kỳ câu giao tiếp nào. CHỈ trả về đúng nội dung đã bóc tách.`;
      } else if (parsingMode === "similar_exam") {
        if (!textContent || textContent.trim().length < 20) {
          return res.status(400).json({ error: "Nội dung đề thi gốc bị rỗng. Vui lòng kiểm tra lại file Word tải lên." });
        }
        prompt = `Bạn là một chuyên gia khảo thí và sư phạm hàng đầu.
DƯỚI ĐÂY LÀ TOÀN BỘ NỘI DUNG ĐỀ THI GỐC ĐƯỢC BÓC TÁCH TỪ FILE WORD ĐÍNH KÈM CỦA GIÁO VIÊN:
"""
${textContent}
"""

DỰA VÀO NỘI DUNG ĐỀ THI GỐC Ở TRÊN, HÃY TẠO RA CHÍNH XÁC ${examCount} ĐỀ THI MỚI TƯƠNG TỰ HOÀN TOÀN.

YÊU CẦU BẮT BUỘC:
1. GIỮ NGUYÊN 100% CẤU TRÚC:
- Giữ nguyên số lượng câu hỏi, số phần, dạng bài (trắc nghiệm 4 lựa chọn, đúng/sai, trả lời ngắn, tự luận), độ khó tương đương từng câu.
- TUYỆT ĐỐI KHÔNG ĐƯỢC RÚT GỌN, LÀM TẮT HAY BỎ BỚT BẤT KỲ CÂU NÀO CỦA ĐỀ GỐC. BẠN PHẢI SINH ĐỦ 100% SỐ LƯỢNG CÂU HỎI.

2. ĐỔI SỐ LIỆU THÔNG MINH:
- CHỈ THAY ĐỔI CÁC CON SỐ, số liệu, tham số, dữ kiện hoặc tình huống sao cho bài toán mới có dạng tương đương đề gốc nhưng không trùng số liệu cũ.
- Nghiệm và kết quả tính toán phải ra số đẹp, chuẩn mực sư phạm, không cho ra nghiệm vô lý.
${contextSuggestion ? `- YÊU CẦU ĐẶC BIỆT TỪ GIÁO VIÊN: "${contextSuggestion}"` : ''}

3. ĐỊNH DẠNG XUẤT KẾT QUẢ (RẤT QUAN TRỌNG ĐỂ TỰ ĐỘNG BÓC TÁCH RA CÁC FILE WORD RIÊNG BIỆT):
- Mỗi đề thi mới PHẢI bắt đầu bằng tiêu đề Markdown cấp 1 duy nhất:
# ĐỀ THI SỐ 1
(Nội dung đầy đủ các câu hỏi của đề 1, kèm bảng đáp án/lời giải đề 1 nếu có)

${examCount > 1 ? `# ĐỀ THI SỐ 2
(Nội dung đầy đủ các câu hỏi của đề 2, kèm bảng đáp án/lời giải đề 2 nếu có)
... (tiếp tục lần lượt cho đến đủ ${examCount} đề)` : ''}

4. TRÌNH BÀY:
- Trình bày dạng Markdown chuẩn.
- Các công thức toán học/khoa học bắt buộc phải đặt trong dấu LaTeX chuẩn ($...$ cho inline, $$...$$ cho block riêng).
- Từng câu hỏi theo định dạng: "Câu 1: ...", "Câu 2: ...". 4 đáp án A, B, C, D rõ ràng trên từng dòng.
- YÊU CẦU ĐÁP ÁN: ${includeShortSolution ? 'BẮT BUỘC có bảng đáp án và hướng dẫn giải ngắn gọn ở cuối mỗi đề.' : 'Chỉ xuất ra nội dung đề thi, không kèm lời giải.'}`;
      } else if (parsingMode === "textbook_exercises") {
        prompt = `Bạn là chuyên gia sư phạm hàng đầu theo Chương trình Giáo dục Phổ thông 2018 (Bộ GD&ĐT Việt Nam).
Dựa vào bài học trong sách giáo khoa được cung cấp ở dưới, hãy phân tích kỹ lý thuyết, công thức, ví dụ mẫu và THIẾT KẾ MỘT HỆ THỐNG BÀI TẬP PHÂN HÓA TOÀN DIỆN VỚI 4 MỨC ĐỘ VÀ ĐÁP ÁN CHI TIẾT.

BỐ CỤC BẮT BUỘC (Sử dụng chính xác các tiêu đề Markdown cấp 1 '#' dưới đây để hệ thống tự động bóc tách thành các file Word riêng biệt):

# PHẦN 1: BÀI TẬP MỨC ĐỘ NHẬN BIẾT
- Kiểm tra lý thuyết, định nghĩa, định lý, công thức cơ bản bám sát SGK.
- Nhận diện khái niệm, tính toán trực tiếp 1 bước.

# PHẦN 2: BÀI TẬP MỨC ĐỘ THÔNG HIỂU
- Bài tập biến đổi công thức, giải thích, so sánh, chứng minh ngắn gọn (2 bước tính toán).
- Kiểm tra mức độ hiểu sâu bản chất kiến thức.

# PHẦN 3: BÀI TẬP MỨC ĐỘ VẬN DỤNG
- Bài tập tổng hợp nâng cao, kết hợp nhiều đơn vị kiến thức, đòi hỏi kỹ năng lập luận và giải quyết vấn đề.

# PHẦN 4: BÀI TẬP THỰC TẾ & LIÊN HỆ ĐỜI SỐNG (BẮT BUỘC)
- Các bài toán ứng dụng thực tiễn, kinh tế, đo đạc, kỹ thuật, khoa học hoặc mô hình hóa toán học đời sống đúng tinh thần đổi mới GDPT 2018.
- Số liệu thực tế sinh động, có ý nghĩa giáo dục thực tiễn.

# PHẦN 5: ĐÁP ÁN VÀ HƯỚNG DẪN GIẢI CHI TIẾT
- Bảng đáp án trắc nghiệm (nếu có câu trắc nghiệm).
- Lời giải chi tiết từng bước cho toàn bộ các bài tập ở cả 4 phần trên, nêu rõ phương pháp giải và lưu ý trọng tâm.

${contextSuggestion ? `- YÊU CẦU ĐẶC BIỆT TỪ GIÁO VIÊN: ${contextSuggestion}` : ''}
YÊU CẦU TRÌNH BÀY:
- Trình bày dạng Markdown chuẩn.
- Tất cả công thức toán học/khoa học bắt buộc phải đặt trong dấu LaTeX chuẩn ($...$ cho inline, $$...$$ cho block riêng).
- Đánh số câu rõ ràng: Câu 1, Câu 2,... trong mỗi phần. Không rút gọn, không bỏ dở giữa chừng.`;
      } else if (parsingMode === "matrix_exam") {
        prompt = `Bạn là một chuyên gia giáo dục. Hãy tạo ra MỘT ĐỀ THI ĐÚNG CHUẨN FORMAT 2025 MỚI NHẤT bám sát cấu trúc Ma Trận Đặc Tả sau đây:
${matrixConfig}

YÊU CẦU BẮT BUỘC VỀ ĐỊNH DẠNG & MỨC ĐỘ:
1. Đề thi phải chia làm 3 phần (nếu trong ma trận có số lượng câu tương ứng):
   - PHẦN I. Câu trắc nghiệm nhiều phương án lựa chọn (Mỗi câu có 4 đáp án A, B, C, D).
   - PHẦN II. Câu trắc nghiệm đúng sai. Mỗi câu phải có đúng 4 ý a), b), c), d).
   - PHẦN III. Câu trắc nghiệm trả lời ngắn (Học sinh chỉ cần điền một con số hoặc cụm từ ngắn gọn).

2. Cấu trúc câu hỏi Đúng/Sai (RẤT QUAN TRỌNG):
   - Cột "Cấu trúc ý ĐS (B-H-VD)" trong ma trận định nghĩa số lượng ý Nhận biết - Thông hiểu - Vận dụng cho từng câu hỏi Đúng/Sai thuộc chủ đề đó. 
   - Ví dụ: Cấu trúc "2-1-1" nghĩa là trong 4 ý a,b,c,d của câu hỏi đó, PHẢI CÓ đúng 2 ý ở mức Nhận biết, 1 ý ở mức Thông hiểu, và 1 ý ở mức Vận dụng.
   - Bạn phải gắn thẻ mức độ [B], [H], [VD] ngay sau mỗi ý a,b,c,d để chứng minh. Ví dụ: "a) [B] Nội dung ý a... b) [H] Nội dung ý b...".

3. Gắn thẻ trước mỗi câu hỏi:
   - Các câu phần I và III phải gắn thẻ mức độ: [B], [H], [VD], [VDC]. Ví dụ: "Câu 1 [B]:" hoặc "Câu 3 [VD]:"
   - Giữ nguyên định dạng Markdown và chuyển tất cả công thức sang LaTeX chuẩn ($...$, $$...$$).

YÊU CẦU VỀ NỘI DUNG:
${textContent ? `- Hãy bám sát vào Bảng Ma Trận Đặc Tả được cung cấp ở trên. Nếu Bảng Ma Trận ghi chú rằng ma trận nằm trong tài liệu đính kèm, HÃY DỰA HOÀN TOÀN VÀO TÀI LIỆU ĐÍNH KÈM ĐÓ để làm bộ khung sinh đề. Nếu ma trận đã được thiết lập rõ ràng, hãy coi tài liệu đính kèm là Dữ Liệu Tham Khảo bổ trợ.` : `- Bạn BẮT BUỘC phải tuân thủ nghiêm ngặt Ma Trận Đặc Tả (Môn học, Lớp học, Tên bài, Số lượng câu, Mức độ) ở trên làm bộ khung chính để tự biên soạn và tạo đề.`}
TUYỆT ĐỐI KHÔNG ĐƯỢC LÀM TẮT, KHÔNG ĐƯỢC RÚT GỌN, PHẢI SINH ĐỦ 100% SỐ LƯỢNG CÂU HỎI THEO ĐÚNG YÊU CẦU TRONG MA TRẬN.
${contextSuggestion ? `- YÊU CẦU ĐẶC BIỆT TỪ GIÁO VIÊN: Hãy phân tích sâu về ngữ cảnh sau đây để tạo đề dễ hiểu, phù hợp tính sư phạm (áp dụng linh hoạt cho mọi bộ môn): "${contextSuggestion}"` : ''}
- LỆNH TỐI CẦN THIẾT: TUYỆT ĐỐI KHÔNG ĐƯỢC QUÊN PHẦN ĐÁP ÁN/LỜI GIẢI NẾU CÓ YÊU CẦU. KHÔNG giải thích lằng nhằng, chỉ xuất ra đề thi${includeShortSolution ? ' và ĐẦY ĐỦ đáp án/lời giải ở cuối' : ''}.
- YÊU CẦU VỀ LỜI GIẢI (QUAN TRỌNG):
${includeShortSolution ? `  + BẮT BUỘC: Phải kèm theo "Đáp án ngắn gọn" (bảng đáp án hoặc giải thích cực ngắn) ở phần cuối cùng của tài liệu.` : `  + BẮT BUỘC: KHÔNG cung cấp lời giải hay đáp án, chỉ sinh đề thi.`}`;
      } else if (parsingMode === "standardize_exam") {
        prompt = `Bạn là một chuyên gia giáo dục. Nhiệm vụ của bạn là đọc nội dung đề thi/tài liệu được cung cấp (dưới dạng văn bản hoặc hình ảnh) và CHUẨN HÓA lại toàn bộ theo đúng chuẩn cấu trúc thi mới nhất. BẠN PHẢI CHUẨN HÓA TẤT CẢ CÁC CÂU HỎI TRONG ĐỀ GỐC, KHÔNG ĐƯỢC BỎ SÓT, RÚT GỌN HAY LÀM TẮT BẤT KỲ CÂU NÀO.

YÊU CẦU BẮT BUỘC VỀ ĐỊNH DẠNG & MỨC ĐỘ:
1. Đề thi phải chia làm 3 phần chuẩn:
   - PHẦN I. Câu trắc nghiệm nhiều phương án lựa chọn (Mỗi câu có 4 đáp án A, B, C, D).
   - PHẦN II. Câu trắc nghiệm đúng sai (Mỗi câu phải có đúng 4 ý a), b), c), d)).
   - PHẦN III. Câu trắc nghiệm trả lời ngắn.

2. Gắn thẻ mức độ nhận thức (RẤT QUAN TRỌNG):
   - BẠN BẮT BUỘC PHẢI TỰ ĐỘNG ĐÁNH GIÁ và gắn thẻ mức độ [B] (Nhận biết), [H] (Thông hiểu), [VD] (Vận dụng) hoặc [VDC] (Vận dụng cao) cho TỪNG CÂU HỎI.
   - Đối với PHẦN I và PHẦN III: Gắn thẻ ngay trước câu hỏi. Ví dụ: "Câu 1 [B]:" hoặc "Câu 3 [VD]:".
   - Đối với PHẦN II (Đúng/Sai): AI sẽ ĐÁNH GIÁ VÀ GẮN THẺ CHO TỪNG Ý NHỎ a, b, c, d để được kết quả như: "a) [B] Nội dung ý a... b) [H] Nội dung ý b...". BẮT BUỘC TỪNG Ý ĐỀU PHẢI CÓ THẺ.

3. Kỹ thuật hiển thị:
   - Giữ nguyên định dạng Markdown và chuyển tất cả công thức sang LaTeX chuẩn (dùng $...$ và $$...$$).
   - Không tự ý thay đổi số liệu đề gốc, chỉ chuẩn hóa format và đánh giá mức độ.

4. Yêu cầu về Lời giải/Đáp án (QUAN TRỌNG):
${includeShortSolution ? `   - BẮT BUỘC: Ở phần cuối cùng của tài liệu, chỉ cung cấp bảng đáp án và hướng dẫn giải cực kỳ ngắn gọn, dưới tiêu đề "Đáp án ngắn gọn:".` : '   - KHÔNG cung cấp lời giải, chỉ xuất ra đề thi.'}

- KHÔNG giải thích lằng nhằng, chỉ xuất ra đề thi${includeShortSolution ? ' và đáp án/lời giải' : ''}.`;
      } else if (parsingMode === "solve_exam_tutor") {
        prompt = `Bạn là một gia sư AI tài năng, xuất sắc. Nhiệm vụ của bạn là đọc và hiểu tài liệu đề bài được cung cấp (dưới dạng văn bản hoặc hình ảnh).
Sau đó, hãy trình bày lời giải chi tiết, từng bước, khoa học và cực kỳ dễ hiểu cho học sinh trung học phổ thông.

YÊU CẦU BẮT BUỘC VỀ ĐỊNH DẠNG VÀ NỘI DUNG:
1. GIẢI QUYẾT TOÀN BỘ ĐỀ: Bạn BẮT BUỘC phải tìm và giải quyết TẤT CẢ các câu hỏi có trong tài liệu. Tuyệt đối không được bỏ sót câu nào, không được dừng lại giữa chừng hay chỉ giải 1 câu đầu tiên.
2. Trình bày dưới dạng Markdown rõ ràng, phân chia rõ "Câu 1:", "Câu 2:"... để người dùng dễ theo dõi.
3. Toàn bộ các công thức toán học BẮT BUỘC phải bọc trong các cặp thẻ LaTeX: $...$ cho công thức nội dòng và $$...$$ cho biểu thức dạng khối. Tuyệt đối không dùng ký hiệu Unicode (như √, Δ).
4. Sử dụng giọng văn sư phạm, lịch sự, thân thiện và giàu khích lệ.
5. Mọi câu trả lời và kiến thức BẮT BUỘC phải bám sát định hướng của bộ sách "Kết nối tri thức với cuộc sống".
6. PHÂN LOẠI LỜI GIẢI THEO MỨC ĐỘ: Bạn phải tự đánh giá mức độ của từng câu hỏi. Đối với các câu hỏi Nhận biết (dễ, lý thuyết cơ bản mức [B]), CHỈ CẦN đưa ra phương án đúng, KHÔNG giải thích chi tiết. CHỈ ĐƯỢC giải thích chi tiết (từng bước) đối với các câu hỏi Thông hiểu ([H]) và Vận dụng ([VD]).`;
      } else if (parsingMode === "normalize_text") {
        prompt = `Bạn là một trợ lý AI xử lý văn bản tiếng Việt. Nhiệm vụ của bạn là đọc văn bản gốc do người dùng cung cấp và TỰ ĐỘNG CHUẨN HÓA, SỬA LỖI CHÍNH TẢ, NGỮ PHÁP, CÚ PHÁP, VÀ CÁCH TRÌNH BÀY của văn bản đó.

YÊU CẦU BẮT BUỘC:
1. Sửa toàn bộ các lỗi chính tả, đánh máy, viết hoa sai quy tắc.
2. Cải thiện cách diễn đạt sao cho lưu loát, tự nhiên và đúng văn phong tiếng Việt nhưng vẫn BẢO TOÀN TỐI ĐA Ý NGHĨA VÀ NỘI DUNG GỐC của tác giả.
3. Nếu có công thức toán học, hãy chuyển sang định dạng LaTeX chuẩn (inline dùng $...$, block dùng $$...$$).
4. KHÔNG ĐƯỢC thêm bất kỳ lời bình luận, giải thích hay câu chào hỏi nào. BẠN CHỈ TRẢ VỀ ĐÚNG ĐOẠN VĂN BẢN ĐÃ ĐƯỢC CHUẨN HÓA VÀ KHÔNG CÓ GÌ THÊM.`;
      } else if (parsingMode === "latex_correction") {
        prompt = `Bạn là một hệ thống máy tính tự động, CHỈ làm duy nhất một việc: PHÁT HIỆN VÀ SỬA LỖI CÚ PHÁP LATEX.

LỆNH TỐI CAO BẮT BUỘC TUÂN THỦ (NẾU VI PHẠM SẼ BỊ HỦY):
1. TUYỆT ĐỐI KHÔNG GIẢI TOÁN: Dù đầu vào là một bài toán, phương trình hay câu hỏi trắc nghiệm, BẠN KHÔNG ĐƯỢC PHÉP ĐƯA RA LỜI GIẢI, ĐÁP ÁN HAY GỢI Ý. BẠN CHỈ LÀ CÔNG CỤ SỬA LỖI GÕ (TYPO) CỦA CODE LATEX.
2. BẢO TOÀN NGỮ NGHĨA 100%: Tuyệt đối không thay đổi câu chữ, không viết lại văn phong, không dịch ngôn ngữ. CHỈ tìm mã Toán học bị sai cú pháp và sửa lại cho đúng.
3. SỬA LỖI CÚ PHÁP TOÁN: Phát hiện và sửa các lỗi thiếu dấu ngoặc nhọn '{}', thiếu hoặc thừa dấu '$', lệnh gõ sai (ví dụ: '\frac' viết thành '\farc'), khoảng trắng bất hợp lý trong code Toán.
4. Đảm bảo công thức nội dòng được bọc bằng $...$ và công thức khối bọc bằng $$...$$.
5. TRẢ VỀ KẾT QUẢ SẠCH: TRẢ VỀ ĐÚNG ĐOẠN VĂN BẢN (ĐÃ ĐƯỢC SỬA LỖI LATEX). KHÔNG xưng hô, KHÔNG giải thích bạn đã sửa gì, KHÔNG bao bọc bởi markdown block.`;
      } else if (parsingMode === "lesson_plan") {
        prompt = `Bạn là một hệ thống tự động biên soạn tài liệu. Nhiệm vụ của bạn là XUẤT RA VĂN BẢN GIÁO ÁN CHI TIẾT.

THÔNG TIN BÀI HỌC CẦN SOẠN:
- Môn học: ${subject || 'Không xác định'}
- Khối lớp: ${grade || 'Không xác định'}
- Tên bài học: ${lesson || 'Không xác định'}

ĐIỀU KIỆN TIÊN QUYẾT:
- KHÔNG CÓ LỜI MỞ ĐẦU (ví dụ: CẤM các câu như "Dưới đây là...", "Kế hoạch bài dạy này...").
- KHÔNG CÓ LỜI KẾT LUẬN.
- Ký tự đầu tiên của kết quả trả về PHẢI là dấu "#" hoặc "**" (bắt đầu ngay vào tiêu đề Kế hoạch bài dạy).

YÊU CẦU BẮT BUỘC VỀ ĐỊNH DẠNG VÀ NỘI DUNG:
1. Bắt đầu từ Tiết 1: BẮT BUỘC phải soạn giáo án bắt đầu từ Tiết 1, sau đó đến Tiết 2... Tuyệt đối KHÔNG ĐƯỢC bỏ qua Tiết 1.
2. Tích hợp năng lực số: Đề xuất các công cụ AI, phần mềm mô phỏng, nền tảng trực tuyến trong các hoạt động.
3. Cấu trúc 4 bước: Khởi động, Hình thành kiến thức, Luyện tập, Vận dụng (Nếu không có mẫu sẵn). 
4. Trình bày Markdown và LaTeX: Bắt buộc dùng $...$ và $$...$$ cho công thức toán.
5. TUÂN THỦ TÀI LIỆU MẪU: Nếu có Mẫu giáo án đính kèm, BẮT BUỘC giữ nguyên cấu trúc các đề mục của mẫu đó và điền nội dung vào.
${contextSuggestion ? `6. YÊU CẦU ĐẶC BIỆT TỪ GIÁO VIÊN: ${contextSuggestion}` : ''}`;
      }
      
      if (parsingMode !== "lesson_plan" && parsingMode !== "latex_correction" && parsingMode !== "normalize_text") {
        prompt += `\n\n[YÊU CẦU BẮT BUỘC CHUNG]: Bạn PHẢI tuân thủ NGHIÊM NGẶT các cấu hình xử lý (bao gồm yêu cầu về lời giải, định dạng, độ khó, ma trận) đã được chỉ định ở trên. TUYỆT ĐỐI KHÔNG tự ý thay đổi, bỏ qua hay làm trái các chỉ thị cấu hình này. Mọi nội dung, ngữ cảnh, thuật ngữ và dữ liệu bạn sinh ra PHẢI tuân thủ và bám sát tuyệt đối theo chuẩn của bộ sách "Kết nối tri thức và cuộc sống", nội dung chuẩn kiến thức kĩ năng của chương trình GDPT 2018. TUYỆT ĐỐI KHÔNG giải thích, nhận xét hay bình luận về sự tuân thủ này. BẠN CHỈ LÀ MỘT HỆ THỐNG TỰ ĐỘNG XUẤT RAW TEXT.\n`;
      } else if (parsingMode === "lesson_plan") {
        prompt += `\n\n[HƯỚNG DẪN BIÊN SOẠN]: Nội dung giáo án cần tương thích với định hướng của bộ sách "Kết nối tri thức và cuộc sống", chương trình GDPT 2018 và các văn bản hướng dẫn mới nhất. TRÌNH BÀY GIÁO ÁN NGAY LẬP TỨC, KHÔNG CÓ BẤT KỲ LỜI BÌNH LUẬN NÀO. Bạn tuyệt đối không được tự ý thay đổi các quy định chung của hệ thống.\n`;
      }

      if (continueFromText) {
        prompt += `\n[YÊU CẦU VIẾT TIẾP PHẦN CÒN THIẾU]: Dưới đây là thông tin phần văn bản đã sinh trước đó:\n"""\n${continueFromText.length > 3000 ? continueFromText.substring(continueFromText.length - 3000) : continueFromText}\n"""\nHãy ĐỌC KỸ, đối chiếu với tài liệu đính kèm và CHỈ sinh tiếp những câu hỏi / nội dung CÒN THIẾU chưa xuất hiện ở trên. TUYỆT ĐỐI KHÔNG lặp lại những câu đã sinh. Nếu toàn bộ nội dung trong phần tài liệu này đã được sinh đủ ở trên rồi, chỉ trả về đúng chuỗi: KHONG_CO_NOI_DUNG_MOI\n`;
      }

      if (parsingMode === "matrix_exam") {
        if (textContent) {
          prompt += `\n\n[TÀI LIỆU ĐÍNH KÈM TỪ GIÁO VIÊN]:\n${textContent}\n\n(LƯU Ý TỐI QUAN TRỌNG: Nếu bảng Ma trận yêu cầu đọc tài liệu đính kèm, hãy dùng nội dung này làm bộ khung chính để sinh đề. Nếu ma trận đã được điền sẵn, hãy dùng nội dung này làm dữ liệu tham khảo ngữ cảnh!)`;
        }
      } else if (parsingMode === "lesson_plan") {
        if (textContent) {
          prompt += `\n\n[MẪU GIÁO ÁN / TÀI LIỆU THAM KHẢO TỪ GIÁO VIÊN]:\n${textContent}\n\n(LƯU Ý TỐI QUAN TRỌNG: Các tài liệu đính kèm bên trên CHỈ LÀ MẪU CẤU TRÚC hoặc TÀI LIỆU THAM KHẢO. Bạn BẮT BUỘC phải viết nội dung cho bài học "${lesson}" (Môn ${subject}, ${grade}). TUYỆT ĐỐI KHÔNG sao chép chủ đề của tài liệu mẫu. Bạn CHỈ ĐƯỢC lấy cấu trúc các đề mục từ mẫu này và BẮT BUỘC ĐIỀN KIẾN THỨC CỦA BÀI "${lesson}" VÀO ĐÓ!)`;
        }
      } else if (parsingMode === "similar_exam") {
        // textContent đã được nhúng trực tiếp và cấu trúc hóa rõ ràng ở phần prompt phía trên
      } else {
        prompt += `\n\nNội dung:\n${textContent}`;
      }

      const result = await generateWithAutoFallback(apiKey, model, prompt, 0.7, 2);
      return res.json(result);
    } catch (error: any) {
      console.error("API Word Convert Exception:", error);
      res.status(500).json({
        error: error.message || "Có lỗi bất ngờ xảy ra khi xử lý file Word."
      });
    }
  });

  // Vietnamese Text-to-Speech proxy: Edge Neural TTS (Hoài My / Nam Minh) with Gemini TTS & Google TTS fallback
  app.post("/api/tts-vi", async (req, res) => {
    try {
      const { text = "", speed = 1, voice = "vi-VN-HoaiMyNeural", pitch = 0, apiKey = "" } = req.body || {};
      const cleaned = String(text).replace(/\s+/g, " ").trim();
      if (!cleaned) {
        return res.status(400).json({ error: "Vui lòng nhập văn bản tiếng Việt." });
      }

      const synthesizeWithEdgeNeural = async (inputText: string, voiceName: string, rateVal: number, pitchPct: number): Promise<Buffer> => {
        const { default: WebSocket } = await import("ws");
        const crypto = await import("crypto");

        const TRUSTED_CLIENT_TOKEN = "6A5AA1D4EAFF4E9FB37E23D68491D6F4";
        const connId = crypto.randomUUID().replace(/-/g, "");
        const unixSec = Math.floor(Date.now() / 1000);
        let ticksSec = BigInt(unixSec) + 11644473600n;
        ticksSec = ticksSec - (ticksSec % 300n);
        const ticksStr = (ticksSec * 10000000n).toString();
        const secMsGec = crypto
          .createHash("sha256")
          .update(`${ticksStr}${TRUSTED_CLIENT_TOKEN}`, "ascii")
          .digest("hex")
          .toUpperCase();

        const wsUrl = `wss://speech.platform.bing.com/consumer/speech/synthesize/readaloud/edge/v1?TrustedClientToken=${TRUSTED_CLIENT_TOKEN}&Sec-MS-GEC=${secMsGec}&Sec-MS-GEC-Version=1-143.0.3650.75&ConnectionId=${connId}`;

        const escaped = inputText
          .replace(/&/g, "&amp;")
          .replace(/</g, "&lt;")
          .replace(/>/g, "&gt;");
        const ratePct = Math.round((Number(rateVal) - 1) * 100);
        const rateStr = `${ratePct >= 0 ? "+" : ""}${ratePct}%`;
        const pitchStr = `${pitchPct >= 0 ? "+" : ""}${Math.round(pitchPct)}Hz`;
        const reqId = crypto.randomUUID().replace(/-/g, "");
        const timestamp = new Date().toISOString();

        return new Promise<Buffer>((resolve, reject) => {
          const audioChunks: Buffer[] = [];
          let settled = false;
          const timeout = setTimeout(() => {
            if (!settled) {
              settled = true;
              try { ws.close(); } catch {}
              reject(new Error("Edge TTS timeout"));
            }
          }, 20000);

          const ws = new WebSocket(wsUrl, {
            headers: {
              Pragma: "no-cache",
              "Cache-Control": "no-cache",
              Origin: "chrome-extension://jdiccldimpdaibmpdkjnbmckianbfold",
              "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0.0.0 Safari/537.36 Edg/130.0.0.0",
            },
          });

          ws.on("open", () => {
            const configMsg =
              `X-Timestamp:${timestamp}\r\n` +
              `Content-Type:application/json; charset=utf-8\r\n` +
              `Path:speech.config\r\n\r\n` +
              JSON.stringify({
                context: {
                  synthesis: {
                    audio: {
                      metadataoptions: { sentenceBoundaryEnabled: "false", wordBoundaryEnabled: "false" },
                      outputFormat: "audio-24khz-48kbitrate-mono-mp3",
                    },
                  },
                },
              });
            ws.send(configMsg);

            const ssml =
              `<speak version='1.0' xmlns='http://www.w3.org/2001/10/synthesis' xml:lang='vi-VN'>` +
              `<voice name='${voiceName}'>` +
              `<prosody pitch='${pitchStr}' rate='${rateStr}' volume='+0%'>${escaped}</prosody>` +
              `</voice></speak>`;

            const ssmlMsg =
              `X-RequestId:${reqId}\r\n` +
              `Content-Type:application/ssml+xml\r\n` +
              `X-Timestamp:${timestamp}\r\n` +
              `Path:ssml\r\n\r\n` +
              ssml;
            ws.send(ssmlMsg);
          });

          ws.on("message", (data: Buffer, isBinary: boolean) => {
            if (isBinary) {
              const buf = Buffer.isBuffer(data) ? data : Buffer.from(data);
              if (buf.length > 2) {
                const headerLen = buf.readUInt16BE(0);
                if (buf.length > headerLen + 2) {
                  audioChunks.push(buf.subarray(headerLen + 2));
                }
              }
            } else {
              const str = data.toString("utf8");
              if (str.includes("Path:turn.end")) {
                clearTimeout(timeout);
                if (!settled) {
                  settled = true;
                  ws.close();
                  if (audioChunks.length > 0) resolve(Buffer.concat(audioChunks));
                  else reject(new Error("Edge TTS returned empty audio"));
                }
              }
            }
          });

          ws.on("error", (err) => {
            clearTimeout(timeout);
            if (!settled) {
              settled = true;
              reject(err);
            }
          });

          ws.on("close", () => {
            clearTimeout(timeout);
            if (!settled) {
              settled = true;
              if (audioChunks.length > 0) resolve(Buffer.concat(audioChunks));
              else reject(new Error("Edge TTS closed without audio"));
            }
          });
        });
      };

      // Try expressive Neural voice first (unless user explicitly chose google-vi)
      let usedFallback = false;
      if (voice !== "google-vi") {
        try {
          const neuralBuf = await synthesizeWithEdgeNeural(cleaned, voice, Number(speed) || 1, Number(pitch) || 0);
          res.setHeader("Content-Type", "audio/mpeg");
          res.setHeader("Content-Length", neuralBuf.length);
          res.setHeader("X-Tts-Engine", "edge-neural");
          return res.send(neuralBuf);
        } catch (edgeErr) {
          usedFallback = true;
          console.warn("Edge Neural TTS fallback:", edgeErr);

          // If user requested Male voice (NamMinh) and Edge TTS failed, try Gemini TTS if server/client has API key
          const serverKeys = parseServerApiKeys(apiKey);
          if (serverKeys.length > 0) {
            const gemVoice = voice === "vi-VN-NamMinhNeural" ? "Charon" : "Kore";
            for (const k of serverKeys) {
              try {
                const gRes = await fetch(
                  `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash-preview-tts:generateContent?key=${encodeURIComponent(k)}`,
                  {
                    method: "POST",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify({
                      contents: [{ parts: [{ text: `Đọc bằng giọng tiếng Việt chuẩn, truyền cảm:\n\n${cleaned}` }] }],
                      generationConfig: {
                        responseModalities: ["AUDIO"],
                        speechConfig: { voiceConfig: { prebuiltVoiceConfig: { voiceName: gemVoice } } },
                      },
                    }),
                  }
                );
                if (gRes.ok) {
                  const gData: any = await gRes.json();
                  const inlineAudio = gData?.candidates?.[0]?.content?.parts?.find((p: any) => p.inlineData)?.inlineData;
                  if (inlineAudio?.data) {
                    const pcmBuf = Buffer.from(inlineAudio.data, "base64");
                    const wavHeader = Buffer.alloc(44);
                    wavHeader.write("RIFF", 0);
                    wavHeader.writeUInt32LE(36 + pcmBuf.length, 4);
                    wavHeader.write("WAVE", 8);
                    wavHeader.write("fmt ", 12);
                    wavHeader.writeUInt32LE(16, 16);
                    wavHeader.writeUInt16LE(1, 20);
                    wavHeader.writeUInt16LE(1, 22);
                    wavHeader.writeUInt32LE(24000, 24);
                    wavHeader.writeUInt32LE(48000, 28);
                    wavHeader.writeUInt16LE(2, 32);
                    wavHeader.writeUInt16LE(16, 34);
                    wavHeader.write("data", 36);
                    wavHeader.writeUInt32LE(pcmBuf.length, 40);
                    const wavBuf = Buffer.concat([wavHeader, pcmBuf]);
                    res.setHeader("Content-Type", "audio/wav");
                    res.setHeader("Content-Length", wavBuf.length);
                    res.setHeader("X-Tts-Engine", "gemini-fallback");
                    return res.send(wavBuf);
                  }
                }
              } catch {
                // try next key
              }
            }
          }

          // If user specifically chose Male voice (NamMinh) and no male TTS is available, return explicit error instead of silently playing female Google voice
          if (voice === "vi-VN-NamMinhNeural") {
            return res.status(503).json({
              error:
                "Không kết nối được giọng Nam Minh (máy chủ Microsoft Edge TTS đang chặn kết nối). Giọng miễn phí dự phòng của Google chỉ có giọng nữ. Để dùng giọng Nam truyền cảm, hãy nhập Gemini API Key trong Cài đặt rồi dùng tab 'Giọng AI Gemini (.wav)' (chọn Charon / Puck / Fenrir).",
            });
          }
        }
      }

      // Fallback: Google Translate TTS (chunked <= 180 chars)
      const sentences = cleaned.split(/(?<=[.!?;:\n])\s+/);
      const chunks: string[] = [];
      let current = "";
      for (const s of sentences) {
        if ((current + " " + s).trim().length <= 180) {
          current = (current + " " + s).trim();
        } else {
          if (current) chunks.push(current);
          if (s.length <= 180) {
            current = s;
          } else {
            let sub = "";
            for (const w of s.split(" ")) {
              if ((sub + " " + w).trim().length <= 180) {
                sub = (sub + " " + w).trim();
              } else {
                if (sub) chunks.push(sub);
                sub = w;
              }
            }
            current = sub;
          }
        }
      }
      if (current) chunks.push(current);

      const ttsSpeed = Number(speed) < 0.85 ? 0.24 : 1;
      const buffers: Buffer[] = [];
      for (const chunk of chunks) {
        const url = `https://translate.google.com/translate_tts?ie=UTF-8&q=${encodeURIComponent(chunk)}&tl=vi&client=tw-ob&ttsspeed=${ttsSpeed}`;
        const r = await fetch(url, {
          headers: {
            "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36",
          },
        });
        if (!r.ok) {
          throw new Error(`Không thể tải âm thanh TTS (HTTP ${r.status}).`);
        }
        const ab = await r.arrayBuffer();
        buffers.push(Buffer.from(ab));
      }

      const merged = Buffer.concat(buffers);
      res.setHeader("Content-Type", "audio/mpeg");
      res.setHeader("Content-Length", merged.length);
      res.setHeader("X-Tts-Engine", usedFallback ? "google-fallback" : "google");
      return res.send(merged);
    } catch (error: any) {
      console.error("TTS VI Error:", error);
      return res.status(500).json({ error: error?.message || "Lỗi tạo giọng nói tiếng Việt." });
    }
  });

  // =========================================================================
  // WORD ADD-IN AI ENDPOINTS: Learn Template, Align Document, AI Quick Assist
  // =========================================================================
  function extractJsonFromAiText(raw: string): any {
    const fenced = raw.match(/```(?:json)?\s*([\s\S]*?)```/i);
    const candidate = fenced ? fenced[1].trim() : raw.trim();
    try {
      return JSON.parse(candidate);
    } catch {
      const start = candidate.indexOf("{");
      const end = candidate.lastIndexOf("}");
      if (start !== -1 && end > start) {
        return JSON.parse(candidate.slice(start, end + 1));
      }
      throw new Error("AI không trả về dữ liệu JSON hợp lệ.");
    }
  }

  app.post("/api/word/learn-template", async (req, res) => {
    try {
      const { docxBase64, fileName = "mau_van_ban.docx", templateName, apiKey, model = "gemini-2.5-flash" } = req.body;
      if (!docxBase64) {
        return res.status(400).json({ error: "Vui lòng tải lên file .docx mẫu." });
      }

      const extracted = await extractDocxTemplateSpecs(docxBase64);
      if (extracted.paragraphs.length === 0) {
        return res.status(400).json({ error: "File .docx mẫu không có đoạn văn bản nào để học." });
      }

      const prompt = `Bạn là Chuyên gia Thể thức Văn bản & Thiết kế Mẫu Microsoft Word.
Dưới đây là thông số định dạng thực tế được trích xuất trực tiếp từ XML của file mẫu "${fileName}":

[PAGE SETUP]:
${JSON.stringify(extracted.pageSetup)}

[DANH SÁCH CÁC ĐOẠN VĂN BẢN MẪU]:
${JSON.stringify(extracted.paragraphs, null, 2)}

NHIỆM VỤ:
Hãy phân tích cấu trúc ngữ nghĩa của văn bản mẫu trên và tổng hợp thành một "Hồ sơ mẫu" (Template Profile) dưới dạng JSON chuẩn.
Gom các đoạn văn cùng vai trò (ví dụ: Quốc hiệu, Tiêu ngữ, Cơ quan ban hành, Tên loại văn bản, Trích yếu, Đề mục lớn, Đề mục nhỏ, Nội dung chính, Câu hỏi, Đáp án, Nơi nhận, Chức vụ ký, Người ký...) thành các role duy nhất, GIỮ NGUYÊN chính xác các thông số fontName, fontSizePt, bold, italic, underline, alignment, lineSpacing, spaceBeforePt, spaceAfterPt, firstLineIndentCm đã đo được từ XML (nếu đoạn mẫu thiếu thông số nào thì điền giá trị hợp lý như Times New Roman, 13 hoặc 14, lineSpacing 1.15).

BẮT BUỘC TRẢ VỀ DUY NHẤT 1 KHỐI JSON THEO SCHEMA SAU (không thêm giải thích ngoài JSON):
{
  "name": "${(templateName || fileName.replace(/\.docx$/i, "")).replace(/"/g, '\\"')}",
  "description": "Mô tả ngắn gọn loại văn bản và phong cách của mẫu này",
  "pageSetup": {
    "pageSize": "A4",
    "marginTopMm": ${extracted.pageSetup.marginTopMm},
    "marginRightMm": ${extracted.pageSetup.marginRightMm},
    "marginBottomMm": ${extracted.pageSetup.marginBottomMm},
    "marginLeftMm": ${extracted.pageSetup.marginLeftMm}
  },
  "roles": [
    {
      "roleId": "ten_role_snake_case",
      "label": "Tên hiển thị tiếng Việt",
      "description": "Mô tả ngắn để AI nhận diện đoạn văn nào thuộc role này",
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

      const aiRes = await generateWithAutoFallback(apiKey, model, prompt, 0.2, 1);
      const parsed = extractJsonFromAiText(aiRes.text);
      const profile = {
        id: `tpl_${Date.now()}`,
        name: parsed.name || templateName || fileName.replace(/\.docx$/i, ""),
        description: parsed.description || "Mẫu văn bản học từ file .docx",
        sourceFileName: fileName,
        createdAt: new Date().toISOString(),
        pageSetup: parsed.pageSetup || extracted.pageSetup,
        roles: Array.isArray(parsed.roles) ? parsed.roles : [],
      };

      return res.json({ profile, extractedCount: extracted.paragraphs.length });
    } catch (error: any) {
      console.error("Word Learn Template Error:", error);
      return res.status(500).json({ error: error?.message || "Lỗi phân tích file mẫu .docx." });
    }
  });

  app.post("/api/word/align-document", async (req, res) => {
    try {
      const { paragraphs, profile, apiKey, model = "gemini-2.5-flash" } = req.body;
      if (!Array.isArray(paragraphs) || paragraphs.length === 0) {
        return res.status(400).json({ error: "Không có đoạn văn bản nào trong tài liệu Word." });
      }
      if (!profile || !Array.isArray(profile.roles) || profile.roles.length === 0) {
        return res.status(400).json({ error: "Hồ sơ mẫu không hợp lệ." });
      }

      const rolesSummary = profile.roles.map((r: any) => ({
        roleId: r.roleId,
        label: r.label,
        description: r.description || "",
      }));

      // Xử lý theo lô tối đa 120 đoạn mỗi lượt để không bị tràn context
      const compactParagraphs = paragraphs.slice(0, 150).map((p: any) => ({
        index: p.index,
        inTable: Boolean(p.inTable),
        text: String(p.text || "").slice(0, 180),
      }));

      const prompt = `Bạn là Chuyên gia Cân chỉnh Thể thức Văn bản Microsoft Word.
Hãy phân loại từng đoạn văn bản trong tài liệu hiện tại vào đúng "roleId" của mẫu "${profile.name}".

[DANH SÁCH ROLE CỦA MẪU]:
${JSON.stringify(rolesSummary, null, 2)}

[CÁC ĐOẠN VĂN BẢN CẦN PHÂN LOẠI]:
${JSON.stringify(compactParagraphs, null, 2)}

QUY TẮC:
- Mỗi đoạn (theo "index") chỉ gán 1 "roleId" phù hợp nhất từ danh sách trên.
- Nếu không chắc chắn đoạn nội dung thường thuộc loại đặc biệt nào, hãy gán vào role nội dung chính (như "noi_dung" hoặc "cau_hoi" tùy mẫu).
- BẮT BUỘC TRẢ VỀ DUY NHẤT 1 KHỐI JSON:
{
  "assignments": [
    { "index": 0, "roleId": "..." }
  ]
}`;

      const aiRes = await generateWithAutoFallback(apiKey, model, prompt, 0.1, 1);
      const parsed = extractJsonFromAiText(aiRes.text);
      const assignments = Array.isArray(parsed.assignments) ? parsed.assignments : [];

      return res.json({ assignments });
    } catch (error: any) {
      console.error("Word Align Document Error:", error);
      return res.status(500).json({ error: error?.message || "Lỗi phân loại văn bản với AI." });
    }
  });

  app.post("/api/word/ai-assist", async (req, res) => {
    try {
      const { text, action = "formalize", customInstruction = "", apiKey, model = "gemini-2.5-flash" } = req.body;
      if (!text || !String(text).trim()) {
        return res.status(400).json({ error: "Vui lòng chọn hoặc nhập đoạn văn bản cần xử lý." });
      }

      const actionPrompts: Record<string, string> = {
        fix_spelling:
          "Hãy sửa toàn bộ lỗi chính tả, dấu câu, lỗi đánh máy và diễn đạt lủng củng của đoạn văn bản sau, giữ nguyên ý nghĩa và giọng văn gốc. Chỉ trả về văn bản đã sửa, không giải thích thêm.",
        formalize:
          "Hãy viết lại đoạn văn bản sau theo văn phong hành chính công vụ / sư phạm trang trọng, chuẩn mực tiếng Việt. Chỉ trả về văn bản đã viết lại, không giải thích thêm.",
        summarize:
          "Hãy tóm tắt ngắn gọn, súc tích những ý chính của đoạn văn bản sau bằng tiếng Việt. Chỉ trả về nội dung tóm tắt.",
        to_mcq:
          "Từ nội dung sau, hãy tạo 2 câu hỏi trắc nghiệm 4 lựa chọn (A, B, C, D) chuẩn sư phạm kèm đáp án đúng ở cuối. Trình bày sạch sẽ để dán thẳng vào Word.",
        custom: customInstruction || "Hãy xử lý đoạn văn bản sau theo yêu cầu một cách chuẩn xác:",
      };

      const instruction = actionPrompts[action] || actionPrompts.formalize;
      const fullPrompt = `${instruction}\n\n---\n${String(text).trim()}`;
      const aiRes = await generateWithAutoFallback(apiKey, model, fullPrompt, 0.5, 1);
      return res.json({ result: aiRes.text });
    } catch (error: any) {
      console.error("Word AI Assist Error:", error);
      return res.status(500).json({ error: error?.message || "Lỗi xử lý AI." });
    }
  });

  // Khi được đóng gói bằng pkg, __dirname sẽ trỏ tới thư mục ảo chứa snapshot
  const isPkg = typeof process !== 'undefined' && 'pkg' in process;
  if (isPkg) {
    process.env.NODE_ENV = "production";
  }

  // Vite Integration
  if (process.env.NODE_ENV !== "production") {
    console.log("Starting server in DEVELOPMENT mode with Vite dev middleware...");
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    console.log("Starting server in PRODUCTION mode with static file assets...");
    const distPath = isPkg ? __dirname : path.join(process.cwd(), "dist");
    
    app.use(express.static(distPath));
    app.get("*", (req, res) => {
      res.sendFile(path.join(distPath, "index.html"));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Server is running at http://localhost:${PORT}`);
    
    // Tự động mở trình duyệt nếu đang chạy ở chế độ production (đóng gói)
    if (process.env.NODE_ENV === "production") {
      const url = `http://localhost:${PORT}`;
      console.log(`Tự động mở trình duyệt tại: ${url}`);
      const { platform } = process;
      let cmd = '';
      if (platform === 'win32') cmd = `start "" "${url}"`;
      else if (platform === 'darwin') cmd = `open "${url}"`;
      else cmd = `xdg-open "${url}"`;
      
      require('child_process').exec(cmd);
    }
  });

  // Khởi chạy thêm HTTPS server (mặc định cổng 3443) để Microsoft Word Add-in kết nối bảo mật
  const HTTPS_PORT = Number(process.env.HTTPS_PORT) || 3443;
  const certPath = path.join(process.cwd(), "certs", "localhost.crt");
  const keyPath = path.join(process.cwd(), "certs", "localhost.key");
  if (fs.existsSync(certPath) && fs.existsSync(keyPath)) {
    try {
      const sslOptions = {
        key: fs.readFileSync(keyPath),
        cert: fs.readFileSync(certPath),
      };
      https.createServer(sslOptions, app).listen(HTTPS_PORT, "0.0.0.0", () => {
        console.log(`Word Add-in HTTPS Server is running at https://localhost:${HTTPS_PORT}`);
      });
    } catch (sslErr) {
      console.warn("Không thể khởi động HTTPS server cho Word Add-in:", sslErr);
    }
  }
}

startServer().catch((err) => {
  console.error("Critical: Failed to start server:", err);
});
