import { PDFDocument } from 'pdf-lib';
import JSZip from 'jszip';

export type ScanFilterMode = 'bw' | 'grayscale' | 'magic_color' | 'original';
export type ScanPageSize = 'a4' | 'letter' | 'fit';

export interface NormalizedPoint {
  x: number; // 0..1
  y: number; // 0..1
}

export type QuadCorners = [NormalizedPoint, NormalizedPoint, NormalizedPoint, NormalizedPoint]; // TL, TR, BR, BL

export interface ScanProcessOptions {
  mode: ScanFilterMode;
  /** -50..50: điều chỉnh ngưỡng tách nền / độ sáng */
  brightness: number;
  /** -50..50: điều chỉnh độ tương phản */
  contrast: number;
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

/**
 * Giải hệ phương trình tuyến tính Ax = b bằng khử Gauss (cho ma trận nhỏ 8x8).
 */
function solveLinearSystem(A: number[][], b: number[]): number[] | null {
  const n = b.length;
  const M = A.map((row, i) => [...row, b[i]]);

  for (let col = 0; col < n; col++) {
    let maxRow = col;
    for (let row = col + 1; row < n; row++) {
      if (Math.abs(M[row][col]) > Math.abs(M[maxRow][col])) {
        maxRow = row;
      }
    }
    if (Math.abs(M[maxRow][col]) < 1e-10) return null;
    [M[col], M[maxRow]] = [M[maxRow], M[col]];

    const pivot = M[col][col];
    for (let j = col; j <= n; j++) M[col][j] /= pivot;

    for (let row = 0; row < n; row++) {
      if (row === col) continue;
      const factor = M[row][col];
      for (let j = col; j <= n; j++) {
        M[row][j] -= factor * M[col][j];
      }
    }
  }

  return M.map((row) => row[n]);
}

/**
 * Tính ma trận Homography 3x3 ánh xạ từ (x, y) của ảnh đích (0..dstW, 0..dstH)
 * sang tọa độ (u, v) trên ảnh nguồn (4 góc TL, TR, BR, BL).
 */
function computeInverseHomography(
  dstW: number,
  dstH: number,
  srcPts: [{ x: number; y: number }, { x: number; y: number }, { x: number; y: number }, { x: number; y: number }]
): number[] | null {
  const dstPts = [
    { x: 0, y: 0 },
    { x: dstW, y: 0 },
    { x: dstW, y: dstH },
    { x: 0, y: dstH },
  ];

  const A: number[][] = [];
  const b: number[] = [];

  for (let i = 0; i < 4; i++) {
    const { x, y } = dstPts[i];
    const { x: u, y: v } = srcPts[i];
    A.push([x, y, 1, 0, 0, 0, -u * x, -u * y]);
    b.push(u);
    A.push([0, 0, 0, x, y, 1, -v * x, -v * y]);
    b.push(v);
  }

  const h = solveLinearSystem(A, b);
  if (!h) return null;
  return [...h, 1];
}

/**
 * Nắn thẳng ảnh từ 4 góc (Perspective Warp) với nội suy song tuyến (bilinear).
 */
export function warpPerspectiveCanvas(
  srcCanvas: HTMLCanvasElement,
  corners: QuadCorners
): HTMLCanvasElement {
  if (isFullFrameCorners(corners)) {
    return srcCanvas;
  }

  const sw = srcCanvas.width;
  const sh = srcCanvas.height;

  const srcPts: [
    { x: number; y: number },
    { x: number; y: number },
    { x: number; y: number },
    { x: number; y: number },
  ] = [
    { x: corners[0].x * sw, y: corners[0].y * sh },
    { x: corners[1].x * sw, y: corners[1].y * sh },
    { x: corners[2].x * sw, y: corners[2].y * sh },
    { x: corners[3].x * sw, y: corners[3].y * sh },
  ];

  const dist = (p1: { x: number; y: number }, p2: { x: number; y: number }) =>
    Math.hypot(p2.x - p1.x, p2.y - p1.y);

  const topW = dist(srcPts[0], srcPts[1]);
  const bottomW = dist(srcPts[3], srcPts[2]);
  const leftH = dist(srcPts[0], srcPts[3]);
  const rightH = dist(srcPts[1], srcPts[2]);

  const dstW = Math.max(20, Math.round(Math.max(topW, bottomW)));
  const dstH = Math.max(20, Math.round(Math.max(leftH, rightH)));

  const H = computeInverseHomography(dstW, dstH, srcPts);
  if (!H) return srcCanvas;

  const srcCtx = srcCanvas.getContext('2d');
  if (!srcCtx) return srcCanvas;
  const srcData = srcCtx.getImageData(0, 0, sw, sh).data;

  const dstCanvas = document.createElement('canvas');
  dstCanvas.width = dstW;
  dstCanvas.height = dstH;
  const dstCtx = dstCanvas.getContext('2d');
  if (!dstCtx) return srcCanvas;

  const dstImg = dstCtx.createImageData(dstW, dstH);
  const dstData = dstImg.data;

  const [h0, h1, h2, h3, h4, h5, h6, h7] = H;

  for (let y = 0; y < dstH; y++) {
    const h1y = h1 * y + h2;
    const h4y = h4 * y + h5;
    const h7y = h7 * y + 1;

    for (let x = 0; x < dstW; x++) {
      const denom = h6 * x + h7y;
      const u = (h0 * x + h1y) / denom;
      const v = (h3 * x + h4y) / denom;

      const dstIdx = (y * dstW + x) * 4;
      if (u < 0 || u >= sw - 1 || v < 0 || v >= sh - 1) {
        dstData[dstIdx] = 255;
        dstData[dstIdx + 1] = 255;
        dstData[dstIdx + 2] = 255;
        dstData[dstIdx + 3] = 255;
        continue;
      }

      const x0 = u | 0;
      const y0 = v | 0;
      const dx = u - x0;
      const dy = v - y0;
      const w00 = (1 - dx) * (1 - dy);
      const w10 = dx * (1 - dy);
      const w01 = (1 - dx) * dy;
      const w11 = dx * dy;

      const idx00 = (y0 * sw + x0) * 4;
      const idx10 = idx00 + 4;
      const idx01 = idx00 + sw * 4;
      const idx11 = idx01 + 4;

      dstData[dstIdx] =
        srcData[idx00] * w00 + srcData[idx10] * w10 + srcData[idx01] * w01 + srcData[idx11] * w11;
      dstData[dstIdx + 1] =
        srcData[idx00 + 1] * w00 +
        srcData[idx10 + 1] * w10 +
        srcData[idx01 + 1] * w01 +
        srcData[idx11 + 1] * w11;
      dstData[dstIdx + 2] =
        srcData[idx00 + 2] * w00 +
        srcData[idx10 + 2] * w10 +
        srcData[idx01 + 2] * w01 +
        srcData[idx11 + 2] * w11;
      dstData[dstIdx + 3] = 255;
    }
  }

  dstCtx.putImageData(dstImg, 0, 0);
  return dstCanvas;
}

/**
 * Xây dựng ảnh tích phân (Integral Image) cho mảng độ sáng để tính trung bình cục bộ O(1).
 */
function buildIntegralImage(gray: Uint8Array, w: number, h: number): Float64Array {
  const integral = new Float64Array((w + 1) * (h + 1));
  const stride = w + 1;
  for (let y = 1; y <= h; y++) {
    let rowSum = 0;
    const srcRow = (y - 1) * w;
    const curRow = y * stride;
    const prevRow = (y - 1) * stride;
    for (let x = 1; x <= w; x++) {
      rowSum += gray[srcRow + (x - 1)];
      integral[curRow + x] = integral[prevRow + x] + rowSum;
    }
  }
  return integral;
}

function getBoxMean(
  integral: Float64Array,
  w: number,
  h: number,
  cx: number,
  cy: number,
  radius: number
): number {
  const stride = w + 1;
  const x1 = Math.max(0, cx - radius);
  const y1 = Math.max(0, cy - radius);
  const x2 = Math.min(w - 1, cx + radius);
  const y2 = Math.min(h - 1, cy + radius);
  const area = (x2 - x1 + 1) * (y2 - y1 + 1);
  const sum =
    integral[(y2 + 1) * stride + (x2 + 1)] -
    integral[y1 * stride + (x2 + 1)] -
    integral[(y2 + 1) * stride + x1] +
    integral[y1 * stride + x1];
  return sum / area;
}

function clamp255(v: number): number {
  return v < 0 ? 0 : v > 255 ? 255 : v | 0;
}

/**
 * Ước lượng bản đồ nền giấy (R, G, B) theo lưới ô (tương tự Morphological Closing của CamScanner):
 * Lấy trung bình top 25% pixel sáng nhất trong mỗi ô để bỏ qua hoàn toàn chữ đen và con dấu,
 * sau đó làm mượt lưới 3x3 để nền chuyển tiếp đều và không làm cháy/mất nét chữ mảnh.
 */
function buildBackgroundGrid(
  src: Uint8ClampedArray,
  w: number,
  h: number,
  cellSize: number
): { gw: number; gh: number; cellSize: number; bgR: Float32Array; bgG: Float32Array; bgB: Float32Array } {
  const gw = Math.max(2, Math.ceil(w / cellSize));
  const gh = Math.max(2, Math.ceil(h / cellSize));
  const totalCells = gw * gh;
  let bgR = new Float32Array(totalCells);
  let bgG = new Float32Array(totalCells);
  let bgB = new Float32Array(totalCells);

  for (let gy = 0; gy < gh; gy++) {
    const y0 = gy * cellSize;
    const y1 = Math.min(h, y0 + cellSize);
    for (let gx = 0; gx < gw; gx++) {
      const x0 = gx * cellSize;
      const x1 = Math.min(w, x0 + cellSize);

      // Lấy mẫu bước nhảy 2px để chạy cực nhanh
      const samples: { lum: number; r: number; g: number; b: number }[] = [];
      for (let y = y0; y < y1; y += 2) {
        for (let x = x0; x < x1; x += 2) {
          const i = (y * w + x) * 4;
          const r = src[i];
          const g = src[i + 1];
          const b = src[i + 2];
          samples.push({ lum: r * 77 + g * 150 + b * 29, r, g, b });
        }
      }

      const cIdx = gy * gw + gx;
      if (samples.length === 0) {
        bgR[cIdx] = 255;
        bgG[cIdx] = 255;
        bgB[cIdx] = 255;
        continue;
      }

      samples.sort((a, b) => b.lum - a.lum);
      const topCount = Math.max(1, Math.ceil(samples.length * 0.25));
      let sr = 0,
        sg = 0,
        sb = 0;
      for (let k = 0; k < topCount; k++) {
        sr += samples[k].r;
        sg += samples[k].g;
        sb += samples[k].b;
      }
      bgR[cIdx] = sr / topCount;
      bgG[cIdx] = sg / topCount;
      bgB[cIdx] = sb / topCount;
    }
  }

  // Làm mượt lưới 3x3 (2 lượt) để loại bỏ vùng tối cục bộ (ví dụ con dấu/tiêu đề lớn)
  const smoothGrid = (arr: Float32Array) => {
    const out = new Float32Array(totalCells);
    for (let gy = 0; gy < gh; gy++) {
      for (let gx = 0; gx < gw; gx++) {
        let sum = 0;
        let cnt = 0;
        for (let dy = -1; dy <= 1; dy++) {
          const ny = gy + dy;
          if (ny < 0 || ny >= gh) continue;
          for (let dx = -1; dx <= 1; dx++) {
            const nx = gx + dx;
            if (nx < 0 || nx >= gw) continue;
            sum += arr[ny * gw + nx];
            cnt++;
          }
        }
        out[gy * gw + gx] = sum / cnt;
      }
    }
    return out;
  };

  bgR = smoothGrid(smoothGrid(bgR));
  bgG = smoothGrid(smoothGrid(bgG));
  bgB = smoothGrid(smoothGrid(bgB));

  return { gw, gh, cellSize, bgR, bgG, bgB };
}

function sampleGridBilinear(
  grid: Float32Array,
  gw: number,
  gh: number,
  cellSize: number,
  x: number,
  y: number
): number {
  const fx = Math.max(0, Math.min(gw - 1, x / cellSize - 0.5));
  const fy = Math.max(0, Math.min(gh - 1, y / cellSize - 0.5));
  const x0 = Math.floor(fx);
  const y0 = Math.floor(fy);
  const x1 = Math.min(gw - 1, x0 + 1);
  const y1 = Math.min(gh - 1, y0 + 1);
  const dx = fx - x0;
  const dy = fy - y0;

  const v00 = grid[y0 * gw + x0];
  const v10 = grid[y0 * gw + x1];
  const v01 = grid[y1 * gw + x0];
  const v11 = grid[y1 * gw + x1];

  return (v00 * (1 - dx) + v10 * dx) * (1 - dy) + (v01 * (1 - dx) + v11 * dx) * dy;
}

/**
 * Áp dụng bộ lọc Scan (khử bóng, làm trắng nền, tăng nét chữ) trực tiếp trên canvas.
 */
export function applyScanFilter(
  inputCanvas: HTMLCanvasElement,
  options: Pick<ScanProcessOptions, 'mode' | 'brightness' | 'contrast'>
): HTMLCanvasElement {
  const { mode, brightness, contrast } = options;
  if (mode === 'original' && brightness === 0 && contrast === 0) {
    return inputCanvas;
  }

  const w = inputCanvas.width;
  const h = inputCanvas.height;
  const outCanvas = document.createElement('canvas');
  outCanvas.width = w;
  outCanvas.height = h;

  const inCtx = inputCanvas.getContext('2d');
  const outCtx = outCanvas.getContext('2d');
  if (!inCtx || !outCtx) return inputCanvas;

  const srcImg = inCtx.getImageData(0, 0, w, h);
  const src = srcImg.data;
  const dstImg = outCtx.createImageData(w, h);
  const dst = dstImg.data;

  const total = w * h;
  const contrastFactor = Math.pow((100 + contrast) / 100, 2);

  if (mode === 'original') {
    for (let i = 0; i < src.length; i += 4) {
      const r = (src[i] - 128) * contrastFactor + 128 + brightness * 1.5;
      const g = (src[i + 1] - 128) * contrastFactor + 128 + brightness * 1.5;
      const b = (src[i + 2] - 128) * contrastFactor + 128 + brightness * 1.5;
      dst[i] = clamp255(r);
      dst[i + 1] = clamp255(g);
      dst[i + 2] = clamp255(b);
      dst[i + 3] = 255;
    }
    outCtx.putImageData(dstImg, 0, 0);
    return outCanvas;
  }

  // Tính độ sáng xám (luminance)
  const gray = new Uint8Array(total);
  for (let p = 0, i = 0; p < total; p++, i += 4) {
    gray[p] = (src[i] * 77 + src[i + 1] * 150 + src[i + 2] * 29) >> 8;
  }

  // Bán kính cửa sổ ước lượng nền cục bộ đủ lớn để chữ không làm tối nền xung quanh
  const radius = Math.max(20, Math.round(Math.min(w, h) * 0.05));
  const integral = buildIntegralImage(gray, w, h);

  if (mode === 'bw') {
    // Bradley-Roth Adaptive Thresholding với hiệu chỉnh mềm để chữ mượt không răng cưa quá gắt
    // brightness > 0: nền trắng hơn (ít nhiễu hơn), brightness < 0: giữ nét mảnh nhiều hơn
    const tBias = 0.13 - brightness * 0.0018;
    const softness = Math.max(6, 18 - contrast * 0.2);

    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const p = y * w + x;
        const i = p * 4;
        const localMean = getBoxMean(integral, w, h, x, y, radius);
        const threshold = localMean * (1 - tBias);
        const val = gray[p];

        let outVal: number;
        if (val <= threshold - softness) {
          outVal = 0;
        } else if (val >= threshold + softness) {
          outVal = 255;
        } else {
          // Chuyển tiếp mượt quanh ngưỡng giúp chữ rõ và tự nhiên như máy scan 300dpi
          const ratio = (val - (threshold - softness)) / (2 * softness);
          outVal = clamp255(ratio * 255);
        }

        dst[i] = outVal;
        dst[i + 1] = outVal;
        dst[i + 2] = outVal;
        dst[i + 3] = 255;
      }
    }
  } else if (mode === 'grayscale') {
    // Khử bóng nền bằng lưới nền giấy chuẩn xác + kéo điểm đen & gamma để chữ đậm rõ
    const cellSize = Math.max(16, Math.round(Math.min(w, h) * 0.032));
    const bgGrid = buildBackgroundGrid(src, w, h, cellSize);
    const whitePoint = Math.max(195, Math.min(250, 238 - brightness * 0.55));
    const blackPoint = Math.max(20, Math.min(145, 75 + contrast * 0.7));
    const gamma = Math.max(1.2, 1.85 + contrast * 0.016);
    const span = Math.max(30, whitePoint - blackPoint);

    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const p = y * w + x;
        const i = p * 4;
        const bgR = sampleGridBilinear(bgGrid.bgR, bgGrid.gw, bgGrid.gh, cellSize, x, y);
        const bgG = sampleGridBilinear(bgGrid.bgG, bgGrid.gw, bgGrid.gh, cellSize, x, y);
        const bgB = sampleGridBilinear(bgGrid.bgB, bgGrid.gw, bgGrid.gh, cellSize, x, y);
        const localBg = Math.max(30, (bgR * 77 + bgG * 150 + bgB * 29) / 256);
        const norm = Math.min(255, (gray[p] / localBg) * 255);

        let outVal: number;
        if (norm >= whitePoint) {
          outVal = 255;
        } else if (norm <= blackPoint) {
          outVal = 0;
        } else {
          const t = (norm - blackPoint) / span;
          outVal = clamp255(Math.pow(t, gamma) * 255);
        }

        dst[i] = outVal;
        dst[i + 1] = outVal;
        dst[i + 2] = outVal;
        dst[i + 3] = 255;
      }
    }
  } else if (mode === 'magic_color') {
    // Scan Màu chuẩn điện thoại (CamScanner Magic Color):
    // 1. Ước lượng bản đồ nền giấy thuần khiết theo từng kênh RGB (không bị chữ làm tối nền)
    // 2. Chia chuẩn hóa để khử hoàn toàn ám xanh/vàng đèn
    // 3. Tách 3 lớp: Nền trắng tinh | Chữ đen sắc nét | Mực màu & con dấu đỏ/xanh rực rỡ
    const cellSize = Math.max(16, Math.round(Math.min(w, h) * 0.032));
    const bgGrid = buildBackgroundGrid(src, w, h, cellSize);

    const whitePoint = Math.max(195, Math.min(250, 236 - brightness * 0.55));
    const blackPoint = Math.max(20, Math.min(145, 78 + contrast * 0.7));
    const gamma = Math.max(1.2, 1.9 + contrast * 0.016);
    const span = Math.max(30, whitePoint - blackPoint);

    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const p = y * w + x;
        const i = p * 4;

        const bgR = Math.max(35, sampleGridBilinear(bgGrid.bgR, bgGrid.gw, bgGrid.gh, cellSize, x, y));
        const bgG = Math.max(35, sampleGridBilinear(bgGrid.bgG, bgGrid.gw, bgGrid.gh, cellSize, x, y));
        const bgB = Math.max(35, sampleGridBilinear(bgGrid.bgB, bgGrid.gw, bgGrid.gh, cellSize, x, y));

        let r = Math.min(255, (src[i] / bgR) * 255);
        let g = Math.min(255, (src[i + 1] / bgG) * 255);
        let b = Math.min(255, (src[i + 2] / bgB) * 255);

        const normLum = (r * 77 + g * 150 + b * 29) / 256;
        const maxC = Math.max(r, g, b);
        const minC = Math.min(r, g, b);
        const chromaAfter = maxC - minC;

        if (normLum >= whitePoint && chromaAfter < 20) {
          // Lớp 1: Nền giấy -> trắng tinh
          r = 255;
          g = 255;
          b = 255;
        } else if (chromaAfter >= 15) {
          // Lớp 2: Con dấu đỏ/xanh, chữ ký màu -> giữ màu tươi & đậm nét
          const colorT = Math.max(0, Math.min(1, (normLum - 35) / Math.max(40, whitePoint - 35)));
          const colorTargetLum = Math.max(45, Math.pow(colorT, 1.15) * 235);
          const lumScale = colorTargetLum / Math.max(1, normLum);

          r = r * lumScale;
          g = g * lumScale;
          b = b * lumScale;

          const colorBoost = 1.85 + contrast * 0.008;
          r = colorTargetLum + (r - colorTargetLum) * colorBoost;
          g = colorTargetLum + (g - colorTargetLum) * colorBoost;
          b = colorTargetLum + (b - colorTargetLum) * colorBoost;
        } else {
          // Lớp 3: Chữ đen/xám trung tính -> kéo đậm rõ nét
          let targetLum: number;
          if (normLum <= blackPoint) {
            targetLum = 0;
          } else if (normLum >= whitePoint) {
            targetLum = 242;
          } else {
            const t = (normLum - blackPoint) / span;
            targetLum = Math.pow(t, gamma) * 255;
          }

          const lumScale = targetLum / Math.max(1, normLum);
          r = r * lumScale;
          g = g * lumScale;
          b = b * lumScale;
        }

        dst[i] = clamp255(r);
        dst[i + 1] = clamp255(g);
        dst[i + 2] = clamp255(b);
        dst[i + 3] = 255;
      }
    }
  }

  outCtx.putImageData(dstImg, 0, 0);
  return outCanvas;
}

/**
 * Làm nét cạnh chữ (Unsharp Mask 3x3) giúp chữ nhỏ sắc nét hơn sau khi nắn góc.
 */
function sharpenCanvas(canvas: HTMLCanvasElement, amount = 0.55): HTMLCanvasElement {
  const w = canvas.width;
  const h = canvas.height;
  const ctx = canvas.getContext('2d');
  if (!ctx || w < 3 || h < 3) return canvas;

  const img = ctx.getImageData(0, 0, w, h);
  const src = img.data;
  const out = new Uint8ClampedArray(src.length);

  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const idx = (y * w + x) * 4;
      if (x === 0 || x === w - 1 || y === 0 || y === h - 1) {
        out[idx] = src[idx];
        out[idx + 1] = src[idx + 1];
        out[idx + 2] = src[idx + 2];
        out[idx + 3] = 255;
        continue;
      }
      const up = idx - w * 4;
      const down = idx + w * 4;
      const left = idx - 4;
      const right = idx + 4;

      for (let c = 0; c < 3; c++) {
        const lap = 4 * src[idx + c] - src[up + c] - src[down + c] - src[left + c] - src[right + c];
        out[idx + c] = clamp255(src[idx + c] + amount * lap);
      }
      out[idx + 3] = 255;
    }
  }

  img.data.set(out);
  ctx.putImageData(img, 0, 0);
  return canvas;
}

/**
 * Xử lý toàn bộ pipeline cho 1 ảnh: Xoay -> Nắn 4 góc -> Làm nét -> Lọc Scan -> Trả về dataURL.
 */
export async function processImageToScanDataUrl(
  srcDataUrl: string,
  options: ScanProcessOptions,
  outputMime: 'image/jpeg' | 'image/png' = 'image/jpeg',
  quality = 0.94
): Promise<{ dataUrl: string; width: number; height: number }> {
  const img = await loadImageElement(srcDataUrl);
  const rotated = renderRotatedCanvas(img, options.rotation || 0, options.maxDimension);
  const warped = options.corners ? warpPerspectiveCanvas(rotated, options.corners) : rotated;
  if (options.mode !== 'original') {
    sharpenCanvas(warped, 0.45);
  }
  const scanned = applyScanFilter(warped, {
    mode: options.mode,
    brightness: options.brightness,
    contrast: options.contrast,
  });

  return {
    dataUrl: scanned.toDataURL(outputMime, quality),
    width: scanned.width,
    height: scanned.height,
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

  // Kích thước chuẩn tính bằng points (1 inch = 72 pt)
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
      // Tự động xoay khổ giấy ngang nếu ảnh ngang
      const isLandscape = imgW > imgH;
      pageW = isLandscape ? baseH : baseW;
      pageH = isLandscape ? baseW : baseH;

      const margin = 18; // ~6.3mm lề gọn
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
 * Tự động phát hiện 4 góc của tờ giấy văn bản (loại bỏ nền bàn/gạch xung quanh).
 * Chạy trên ảnh thu nhỏ (~220px) để đạt tốc độ tức thì.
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

    // Làm mờ nhẹ (box blur 3x3, 2 lượt) để hòa tan chữ nhỏ bên trong tờ giấy,
    // giữ nguyên ranh giới giữa tờ giấy và nền xung quanh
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

    // Lấy mẫu vùng trung tâm (35%..65%) để ước lượng màu nền tờ giấy (percentile 75% độ sáng)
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

    // Tạo mask các pixel có màu tương đồng với nền tờ giấy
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

    // Flood fill (BFS) từ các điểm thuộc tờ giấy ở vùng trung tâm để loại bỏ mảng sáng ngoài nền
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

    // Tìm khung hình chữ nhật ôm khít vùng tờ giấy (lọc nhiễu ở mép bằng mật độ hàng/cột)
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
