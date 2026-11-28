import { PDFDocument } from 'pdf-lib';
import { uint8ArrayToBase64 } from './pdfImageExtractor';
import { GeminiFileInput } from './gemini';

export interface OcrPageRangeInfo {
  startPage: number;
  endPage: number;
  totalPages: number;
}

export interface OcrBatch {
  files: GeminiFileInput[];
  startPage: number;
  endPage: number;
  totalPages: number;
}

/**
 * Chia văn bản Word dài thành các đoạn ~maxChars ký tự, ưu tiên cắt trước mốc "Câu X" / "Bài X".
 */
export function splitWordTextIntoChunks(text: string, maxChars = 7000): string[] {
  const trimmed = text.trim();
  if (trimmed.length <= maxChars) return [trimmed];

  const blocks = trimmed.split(/\n(?=(?:Câu|Bài)\s+\d+[\s:.\[])/i);
  const chunks: string[] = [];
  let current = '';

  const pushPiece = (piece: string) => {
    if (!piece) return;
    if (current.length + piece.length + 1 <= maxChars) {
      current = current ? `${current}\n${piece}` : piece;
    } else {
      if (current) chunks.push(current.trim());
      if (piece.length <= maxChars) {
        current = piece;
      } else {
        const paras = piece.split(/\n\n+/);
        current = '';
        for (const p of paras) {
          if (current.length + p.length + 2 <= maxChars) {
            current = current ? `${current}\n\n${p}` : p;
          } else {
            if (current) chunks.push(current.trim());
            current = p;
          }
        }
      }
    }
  };

  for (const b of blocks) {
    pushPiece(b);
  }
  if (current.trim()) chunks.push(current.trim());
  return chunks.length > 0 ? chunks : [trimmed];
}

/**
 * Tách các file PDF nhiều trang thành từng lô nhỏ (mặc định 2 trang/lô) và gom ảnh tối đa 2 ảnh/lô,
 * đồng thời giữ chính xác chỉ số trang thực tế (1-indexed) cho tính năng crop ảnh.
 */
export async function buildPdfAndImageBatches(fileList: File[], pagesPerBatch = 2): Promise<OcrBatch[]> {
  const rawItems: Array<
    | { kind: 'pdf-batch'; file: GeminiFileInput; pageCount: number }
    | { kind: 'image'; file: GeminiFileInput }
  > = [];

  const fileToBase64 = (f: File) =>
    new Promise<string>((resolve, reject) => {
      const reader = new FileReader();
      reader.readAsDataURL(f);
      reader.onload = () => {
        const result = reader.result?.toString().split(',')[1];
        if (result) resolve(result);
        else reject(new Error('Không thể đọc dữ liệu file.'));
      };
      reader.onerror = () => reject(new Error('Lỗi khi đọc file trên trình duyệt.'));
    });

  let totalPages = 0;

  for (const f of fileList) {
    const lowerName = f.name.toLowerCase();
    if (lowerName.endsWith('.docx')) {
      throw new Error('Chế độ xử lý hàng loạt hiện tại chỉ hỗ trợ Ảnh và PDF, không hỗ trợ trộn file Word chung với Ảnh.');
    }

    if (lowerName.endsWith('.pdf') || f.type === 'application/pdf') {
      const buf = await f.arrayBuffer();
      try {
        const srcDoc = await PDFDocument.load(buf, { ignoreEncryption: true });
        const numPages = srcDoc.getPageCount();
        totalPages += numPages;

        if (numPages <= pagesPerBatch) {
          rawItems.push({
            kind: 'pdf-batch',
            file: { base64: uint8ArrayToBase64(new Uint8Array(buf)), mimeType: 'application/pdf' },
            pageCount: numPages,
          });
        } else {
          for (let start = 0; start < numPages; start += pagesPerBatch) {
            const end = Math.min(start + pagesPerBatch, numPages);
            const subDoc = await PDFDocument.create();
            const indices = Array.from({ length: end - start }, (_, idx) => start + idx);
            const copiedPages = await subDoc.copyPages(srcDoc, indices);
            copiedPages.forEach(p => subDoc.addPage(p));
            const subBytes = await subDoc.save();
            rawItems.push({
              kind: 'pdf-batch',
              file: { base64: uint8ArrayToBase64(subBytes), mimeType: 'application/pdf' },
              pageCount: indices.length,
            });
          }
        }
      } catch (pdfSplitErr) {
        console.warn('Không thể tách trang PDF bằng pdf-lib, gửi nguyên file:', pdfSplitErr);
        const b64 = await fileToBase64(f);
        totalPages += 1;
        rawItems.push({
          kind: 'pdf-batch',
          file: { base64: b64, mimeType: 'application/pdf' },
          pageCount: 1,
        });
      }
    } else {
      const b64 = await fileToBase64(f);
      totalPages += 1;
      rawItems.push({
        kind: 'image',
        file: { base64: b64, mimeType: f.type || 'image/jpeg' },
      });
    }
  }

  const batches: OcrBatch[] = [];
  let pageCursor = 1;
  let pendingImages: GeminiFileInput[] = [];
  let imageBatchStartPage = 1;

  const flushImages = () => {
    if (pendingImages.length === 0) return;
    const count = pendingImages.length;
    batches.push({
      files: pendingImages,
      startPage: imageBatchStartPage,
      endPage: imageBatchStartPage + count - 1,
      totalPages,
    });
    pendingImages = [];
  };

  for (const item of rawItems) {
    if (item.kind === 'pdf-batch') {
      flushImages();
      batches.push({
        files: [item.file],
        startPage: pageCursor,
        endPage: pageCursor + item.pageCount - 1,
        totalPages,
      });
      pageCursor += item.pageCount;
    } else {
      if (pendingImages.length === 0) {
        imageBatchStartPage = pageCursor;
      }
      pendingImages.push(item.file);
      pageCursor += 1;
      if (pendingImages.length >= pagesPerBatch) {
        flushImages();
      }
    }
  }
  flushImages();

  return batches;
}

/**
 * Tạo tóm tắt ngữ cảnh cho nút "Tiếp tục sinh" gồm danh sách các câu đã có và đoạn cuối gần nhất.
 */
export function buildContinueContextSummary(existingText: string): string {
  const questionMatches = Array.from(
    existingText.matchAll(/(?:^|\n)\s*(?:\*\*)?(?:Câu|Bài)\s+\d+[^\n:]*/gi)
  ).map(m => m[0].trim());
  const uniqueQuestions = Array.from(new Set(questionMatches));
  const tail = existingText.slice(-2500);

  return `${
    uniqueQuestions.length > 0
      ? `DANH SÁCH CÁC CÂU ĐÃ CÓ (${uniqueQuestions.length} mục): ${uniqueQuestions.join(', ')}\n\n`
      : ''
  }ĐOẠN CUỐI ĐÃ SINH:\n"""${tail}"""`;
}
