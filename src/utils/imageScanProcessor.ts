import { PDFDocument } from 'pdf-lib';
import JSZip from 'jszip';
import type { ScanWorkerRequest, ScanWorkerResponse } from './scanWorker';
import {
  ScanFilterMode,
  NormalizedPoint,
  QuadCorners,
  PixelPipelineOptions,
  processPixelPipeline,
} from './scanPixelCore';

export type { ScanFilterMode, NormalizedPoint, QuadCorners };
export type ScanPageSize = 'a4' | 'letter' | 'fit';

export interface ScanProcessOptions {
  mode: ScanFilterMode;
  /** -50..50: điều chỉnh ngưỡng tách nền / độ sáng */
  brightness: number;
  /** -50..50: điều chỉnh độ tương phản */
  contrast: number;
  /** -50..50: điều chỉnh độ rực màu (cho chế độ Scan Màu) */
  saturation?: number;
  /** Số lần xoay 90 độ theo chiều kim đồng hồ (0..3) */
  rotation?: 0 | 1 | 2 | 3;
  /** 4 góc chuẩn hóa trên ảnh đã xoay (TL, TR, BR, BL) */
  corners?: QuadCorners;
  /** Giới hạn cạnh dài tối đa khi preview để chạy mượt; xuất file dùng độ phân giải cao */
  maxDimension?: number;
}

export const DEFAULT_CORNERS: QuadCorners = [
  { x: 0, y: 0 },
  { x: 1, y: 0 },
  { x: 1, y: 1 },
  { x: 0, y: 1 },
];

export function isFullFrameCorners(corners?: QuadCorners): boolean {
  if (!corners) return true;
  const eps = 0.005;
  return (
    Math.abs(corners[0].x) < eps &&
    Math.abs(corners[0].y) < eps &&
    Math.abs(corners[1].x - 1) < eps &&
    Math.abs(corners[1].y) < eps &&
    Math.abs(corners[2].x - 1) < eps &&
    Math.abs(corners[2].y - 1) < eps &&
    Math.abs(corners[3].x) < eps &&
    Math.abs(corners[3].y - 1) < eps
  );
}

export function loadImageElement(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('Không thể đọc ảnh'));
    img.src = src;
  });
}

/**
 * Vẽ ảnh gốc đã xoay (0/90/180/270 độ) lên canvas và trả về canvas đó.
 */
export function renderRotatedCanvas(
  img: HTMLImageElement,
  rotation: 0 | 1 | 2 | 3 = 0,
  maxDimension?: number
): HTMLCanvasElement {
  const srcW = img.naturalWidth || img.width;
  const srcH = img.naturalHeight || img.height;

  let scale = 1;
  if (maxDimension && Math.max(srcW, srcH) > maxDimension) {
    scale = maxDimension / Math.max(srcW, srcH);
  }

  const w = Math.max(1, Math.round(srcW * scale));
  const h = Math.max(1, Math.round(srcH * scale));

  const canvas = document.createElement('canvas');
  const swap = rotation === 1 || rotation === 3;
  canvas.width = swap ? h : w;
  canvas.height = swap ? w : h;

  const ctx = canvas.getContext('2d');
  if (!ctx) return canvas;

  ctx.save();
  ctx.translate(canvas.width / 2, canvas.height / 2);
  ctx.rotate((rotation * Math.PI) / 2);
  ctx.drawImage(img, -w / 2, -h / 2, w, h);
  ctx.restore();

  return canvas;
}

// --- Web Worker Pool / Singleton cho xử lý ảnh không block UI ---
let scanWorkerInstance: Worker | null = null;
let workerJobSeq = 0;
const pendingWorkerJobs = new Map<
  number,
  { resolve: (res: { buffer: Uint8ClampedArray; width: number; height: number }) => void; reject: (err: Error) => void }
>();

function getScanWorker(): Worker | null {
  if (typeof Worker === 'undefined') return null;
  if (!scanWorkerInstance) {
    try {
      scanWorkerInstance = new Worker(new URL('./scanWorker.ts', import.meta.url), {
        type: 'module',
      });
      scanWorkerInstance.onmessage = (e: MessageEvent<ScanWorkerResponse>) => {
        const { id, buffer, width, height, error } = e.data;
        const job = pendingWorkerJobs.get(id);
        if (!job) return;
        pendingWorkerJobs.delete(id);

        if (error || !buffer || !width || !height) {
          job.reject(new Error(error || 'Lỗi xử lý ảnh'));
        } else {
          job.resolve({ buffer: new Uint8ClampedArray(buffer), width, height });
        }
      };
      scanWorkerInstance.onerror = (err) => {
        console.warn('ScanWorker error, falling back to main thread:', err);
        scanWorkerInstance?.terminate();
        scanWorkerInstance = null;
        for (const [id, job] of pendingWorkerJobs.entries()) {
          pendingWorkerJobs.delete(id);
          job.reject(new Error('Worker failed'));
        }
      };
    } catch {
      scanWorkerInstance = null;
    }
  }
  return scanWorkerInstance;
}

async function runPixelPipelineOffThread(
  srcData: Uint8ClampedArray,
  width: number,
  height: number,
  options: PixelPipelineOptions
): Promise<{ buffer: Uint8ClampedArray; width: number; height: number }> {
  const worker = getScanWorker();
  if (!worker) {
    return processPixelPipeline(srcData, width, height, options);
  }

  const id = ++workerJobSeq;
  const copyBuf = srcData.slice().buffer;
  return new Promise((resolve, reject) => {
    pendingWorkerJobs.set(id, { resolve, reject });
    worker.postMessage(
      {
        id,
        buffer: copyBuf,
        width,
        height,
        options,
      } satisfies ScanWorkerRequest,
      [copyBuf]
    );
  }).catch(() => processPixelPipeline(srcData, width, height, options)) as Promise<{
    buffer: Uint8ClampedArray;
    width: number;
    height: number;
  }>;
}

/**
 * Xử lý toàn bộ pipeline cho 1 ảnh: Xoay -> Nắn 4 góc -> Làm nét -> Lọc Scan -> Khử nhiễu -> Trả về dataURL.
 * Chạy trên Web Worker để giữ giao diện mượt mà.
 */
export async function processImageToScanDataUrl(
  srcDataUrl: string,
  options: ScanProcessOptions,
  outputMime: 'image/jpeg' | 'image/png' = 'image/jpeg',
  quality = 0.94
): Promise<{ dataUrl: string; width: number; height: number }> {
  const img = await loadImageElement(srcDataUrl);
  const rotated = renderRotatedCanvas(img, options.rotation || 0, options.maxDimension);
  const rotCtx = rotated.getContext('2d');
  if (!rotCtx) {
    return { dataUrl: srcDataUrl, width: rotated.width, height: rotated.height };
  }

  const srcImgData = rotCtx.getImageData(0, 0, rotated.width, rotated.height);
  const result = await runPixelPipelineOffThread(srcImgData.data, rotated.width, rotated.height, {
    mode: options.mode,
    brightness: options.brightness,
    contrast: options.contrast,
    saturation: options.saturation ?? 15,
    corners: options.corners,
  });

  const outCanvas = document.createElement('canvas');
  outCanvas.width = result.width;
  outCanvas.height = result.height;
  const outCtx = outCanvas.getContext('2d');
  if (outCtx) {
    const outImg = outCtx.createImageData(result.width, result.height);
    outImg.data.set(result.buffer);
    outCtx.putImageData(outImg, 0, 0);
  }

  return {
    dataUrl: outCanvas.toDataURL(outputMime, quality),
    width: outCanvas.width,
    height: outCanvas.height,
  };
}

/**
 * Tạo file PDF nhiều trang từ danh sách ảnh đã scan.
 */
export async function buildScanPdfBlob(
  scannedImages: { dataUrl: string; width: number; height: number }[],
  pageSize: ScanPageSize = 'a4'
): Promise<Blob> {
  const pdfDoc = await PDFDocument.create();

  const A4_W = 595.28;
  const A4_H = 841.89;
  const LETTER_W = 612;
  const LETTER_H = 792;

  for (const item of scannedImages) {
    const res = await fetch(item.dataUrl);
    const bytes = new Uint8Array(await res.arrayBuffer());
    const isPng = item.dataUrl.startsWith('data:image/png');
    const embedded = isPng ? await pdfDoc.embedPng(bytes) : await pdfDoc.embedJpg(bytes);

    const imgW = embedded.width;
    const imgH = embedded.height;

    let pageW = imgW;
    let pageH = imgH;
    let drawW = imgW;
    let drawH = imgH;
    let drawX = 0;
    let drawY = 0;

    if (pageSize === 'a4' || pageSize === 'letter') {
      const baseW = pageSize === 'a4' ? A4_W : LETTER_W;
      const baseH = pageSize === 'a4' ? A4_H : LETTER_H;
      const isLandscape = imgW > imgH;
      pageW = isLandscape ? baseH : baseW;
      pageH = isLandscape ? baseW : baseH;

      const margin = 18;
      const maxW = pageW - margin * 2;
      const maxH = pageH - margin * 2;
      const ratio = Math.min(maxW / imgW, maxH / imgH);

      drawW = imgW * ratio;
      drawH = imgH * ratio;
      drawX = (pageW - drawW) / 2;
      drawY = (pageH - drawH) / 2;
    }

    const page = pdfDoc.addPage([pageW, pageH]);
    page.drawImage(embedded, {
      x: drawX,
      y: drawY,
      width: drawW,
      height: drawH,
    });
  }

  const pdfBytes = await pdfDoc.save();
  return new Blob([pdfBytes as unknown as BlobPart], { type: 'application/pdf' });
}

/**
 * Tạo file ZIP chứa tất cả các trang ảnh đã scan.
 */
export async function buildScanZipBlob(
  scannedImages: { dataUrl: string; filename: string }[]
): Promise<Blob> {
  const zip = new JSZip();
  for (const item of scannedImages) {
    const base64 = item.dataUrl.split(',')[1];
    if (base64) {
      zip.file(item.filename, base64, { base64: true });
    }
  }
  return zip.generateAsync({ type: 'blob' });
}

/**
 * Tự động phát hiện khung hình chữ nhật của tờ giấy văn bản (loại bỏ nền bàn/gạch xung quanh).
 */
export async function detectDocumentCorners(
  srcDataUrl: string,
  rotation: 0 | 1 | 2 | 3 = 0
): Promise<QuadCorners> {
  try {
    const img = await loadImageElement(srcDataUrl);
    const smallCanvas = renderRotatedCanvas(img, rotation, 220);
    const w = smallCanvas.width;
    const h = smallCanvas.height;
    const ctx = smallCanvas.getContext('2d');
    if (!ctx || w < 30 || h < 30) return DEFAULT_CORNERS;

    const raw = ctx.getImageData(0, 0, w, h).data;
    const total = w * h;

    let bufR = new Float32Array(total);
    let bufG = new Float32Array(total);
    let bufB = new Float32Array(total);
    for (let p = 0, i = 0; p < total; p++, i += 4) {
      bufR[p] = raw[i];
      bufG[p] = raw[i + 1];
      bufB[p] = raw[i + 2];
    }

    const blurPass = (srcArr: Float32Array) => {
      const out = new Float32Array(total);
      for (let y = 0; y < h; y++) {
        for (let x = 0; x < w; x++) {
          let sum = 0;
          let cnt = 0;
          for (let dy = -1; dy <= 1; dy++) {
            const ny = y + dy;
            if (ny < 0 || ny >= h) continue;
            for (let dx = -1; dx <= 1; dx++) {
              const nx = x + dx;
              if (nx < 0 || nx >= w) continue;
              sum += srcArr[ny * w + nx];
              cnt++;
            }
          }
          out[y * w + x] = sum / cnt;
        }
      }
      return out;
    };

    for (let pass = 0; pass < 2; pass++) {
      bufR = blurPass(bufR);
      bufG = blurPass(bufG);
      bufB = blurPass(bufB);
    }

    const samples: { r: number; g: number; b: number; lum: number }[] = [];
    const xStart = Math.floor(w * 0.35);
    const xEnd = Math.ceil(w * 0.65);
    const yStart = Math.floor(h * 0.35);
    const yEnd = Math.ceil(h * 0.65);
    for (let y = yStart; y < yEnd; y++) {
      for (let x = xStart; x < xEnd; x++) {
        const p = y * w + x;
        const lum = 0.299 * bufR[p] + 0.587 * bufG[p] + 0.114 * bufB[p];
        samples.push({ r: bufR[p], g: bufG[p], b: bufB[p], lum });
      }
    }
    if (samples.length === 0) return DEFAULT_CORNERS;
    samples.sort((a, b) => a.lum - b.lum);
    const ref = samples[Math.floor(samples.length * 0.75)];
    if (ref.lum < 85) return DEFAULT_CORNERS;

    const isPaper = new Uint8Array(total);
    for (let p = 0; p < total; p++) {
      const dr = Math.abs(bufR[p] - ref.r);
      const dg = Math.abs(bufG[p] - ref.g);
      const db = Math.abs(bufB[p] - ref.b);
      const lum = 0.299 * bufR[p] + 0.587 * bufG[p] + 0.114 * bufB[p];
      if (dr + dg + db < 105 && lum >= ref.lum * 0.65) {
        isPaper[p] = 1;
      }
    }

    const visited = new Uint8Array(total);
    const queue = new Int32Array(total);
    let head = 0;
    let tail = 0;

    for (let y = Math.floor(h * 0.42); y < Math.ceil(h * 0.58); y++) {
      for (let x = Math.floor(w * 0.42); x < Math.ceil(w * 0.58); x++) {
        const p = y * w + x;
        if (isPaper[p] && !visited[p]) {
          visited[p] = 1;
          queue[tail++] = p;
        }
      }
    }

    if (tail === 0) return DEFAULT_CORNERS;

    while (head < tail) {
      const cur = queue[head++];
      const cx = cur % w;
      const cy = (cur / w) | 0;

      if (cx > 0) {
        const np = cur - 1;
        if (isPaper[np] && !visited[np]) {
          visited[np] = 1;
          queue[tail++] = np;
        }
      }
      if (cx < w - 1) {
        const np = cur + 1;
        if (isPaper[np] && !visited[np]) {
          visited[np] = 1;
          queue[tail++] = np;
        }
      }
      if (cy > 0) {
        const np = cur - w;
        if (isPaper[np] && !visited[np]) {
          visited[np] = 1;
          queue[tail++] = np;
        }
      }
      if (cy < h - 1) {
        const np = cur + w;
        if (isPaper[np] && !visited[np]) {
          visited[np] = 1;
          queue[tail++] = np;
        }
      }
    }

    const rowCounts = new Int32Array(h);
    const colCounts = new Int32Array(w);
    let minX = w,
      maxX = 0,
      minY = h,
      maxY = 0;

    for (let i = 0; i < tail; i++) {
      const p = queue[i];
      const x = p % w;
      const y = (p / w) | 0;
      rowCounts[y]++;
      colCounts[x]++;
      if (x < minX) minX = x;
      if (x > maxX) maxX = x;
      if (y < minY) minY = y;
      if (y > maxY) maxY = y;
    }

    const spanW = maxX - minX + 1;
    const spanH = maxY - minY + 1;
    const minRowPixels = Math.max(4, Math.floor(spanW * 0.25));
    const minColPixels = Math.max(4, Math.floor(spanH * 0.25));

    let rectTop = minY;
    while (rectTop < maxY && rowCounts[rectTop] < minRowPixels) rectTop++;
    let rectBottom = maxY;
    while (rectBottom > rectTop && rowCounts[rectBottom] < minRowPixels) rectBottom--;

    let rectLeft = minX;
    while (rectLeft < maxX && colCounts[rectLeft] < minColPixels) rectLeft++;
    let rectRight = maxX;
    while (rectRight > rectLeft && colCounts[rectRight] < minColPixels) rectRight--;

    const x1 = rectLeft / (w - 1);
    const y1 = rectTop / (h - 1);
    const x2 = rectRight / (w - 1);
    const y2 = rectBottom / (h - 1);

    const area = (x2 - x1) * (y2 - y1);
    if (area < 0.18 || area > 0.96) {
      return DEFAULT_CORNERS;
    }

    return [
      { x: x1, y: y1 },
      { x: x2, y: y1 },
      { x: x2, y: y2 },
      { x: x1, y: y2 },
    ];
  } catch {
    return DEFAULT_CORNERS;
  }
}
