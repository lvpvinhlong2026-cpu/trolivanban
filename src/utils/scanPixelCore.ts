export type ScanFilterMode = 'bw' | 'grayscale' | 'magic_color' | 'original';

export interface NormalizedPoint {
  x: number; // 0..1
  y: number; // 0..1
}

export type QuadCorners = [NormalizedPoint, NormalizedPoint, NormalizedPoint, NormalizedPoint];

export interface PixelPipelineOptions {
  mode: ScanFilterMode;
  brightness: number; // -50..50
  contrast: number; // -50..50
  saturation?: number; // -50..50 (chủ yếu cho magic_color)
  corners?: QuadCorners;
}

export interface PixelBufferResult {
  buffer: Uint8ClampedArray;
  width: number;
  height: number;
}

function clamp255(v: number): number {
  return v < 0 ? 0 : v > 255 ? 255 : v | 0;
}

function isFullFrameCorners(corners?: QuadCorners): boolean {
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
    Math.abs(corners[3].y) < eps
  );
}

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

export function warpPerspectiveBuffer(
  srcData: Uint8ClampedArray,
  sw: number,
  sh: number,
  corners: QuadCorners
): PixelBufferResult {
  if (isFullFrameCorners(corners)) {
    return { buffer: srcData, width: sw, height: sh };
  }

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

  const dstW = Math.max(20, Math.round(Math.max(dist(srcPts[0], srcPts[1]), dist(srcPts[3], srcPts[2]))));
  const dstH = Math.max(20, Math.round(Math.max(dist(srcPts[0], srcPts[3]), dist(srcPts[1], srcPts[2]))));

  const H = computeInverseHomography(dstW, dstH, srcPts);
  if (!H) return { buffer: srcData, width: sw, height: sh };

  const dstData = new Uint8ClampedArray(dstW * dstH * 4);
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

  return { buffer: dstData, width: dstW, height: dstH };
}

export function sharpenBuffer(
  src: Uint8ClampedArray,
  w: number,
  h: number,
  amount = 0.45
): Uint8ClampedArray {
  if (w < 3 || h < 3) return src;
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
  return out;
}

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

function buildBackgroundGrid(
  src: Uint8ClampedArray,
  w: number,
  h: number,
  cellSize: number
): { gw: number; gh: number; bgR: Float32Array; bgG: Float32Array; bgB: Float32Array } {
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

  return { gw, gh, bgR, bgG, bgB };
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
 * Khử các hạt nhiễu cô lập li ti trên nền trắng (Despeckle) mà không ảnh hưởng đến nét chữ liền.
 */
function despeckleBuffer(buf: Uint8ClampedArray, w: number, h: number): Uint8ClampedArray {
  if (w < 5 || h < 5) return buf;
  const out = new Uint8ClampedArray(buf);

  for (let y = 1; y < h - 1; y++) {
    for (let x = 1; x < w - 1; x++) {
      const idx = (y * w + x) * 4;
      const lum = (buf[idx] * 77 + buf[idx + 1] * 150 + buf[idx + 2] * 29) >> 8;
      if (lum >= 245) continue; // Đã trắng sẵn

      // Đếm số pixel lân cận 3x3 là nền trắng (>= 245)
      let whiteNeighbors = 0;
      for (let dy = -1; dy <= 1; dy++) {
        for (let dx = -1; dx <= 1; dx++) {
          if (dx === 0 && dy === 0) continue;
          const nIdx = ((y + dy) * w + (x + dx)) * 4;
          const nLum = (buf[nIdx] * 77 + buf[nIdx + 1] * 150 + buf[nIdx + 2] * 29) >> 8;
          if (nLum >= 245) whiteNeighbors++;
        }
      }

      // Hạt bụi đơn lẻ (7 hoặc 8 hàng xóm đều là trắng) -> đẩy về trắng tinh
      if (whiteNeighbors >= 7) {
        out[idx] = 255;
        out[idx + 1] = 255;
        out[idx + 2] = 255;
      }
    }
  }
  return out;
}

export function applyScanFilterBuffer(
  src: Uint8ClampedArray,
  w: number,
  h: number,
  options: Pick<PixelPipelineOptions, 'mode' | 'brightness' | 'contrast' | 'saturation'>
): Uint8ClampedArray {
  const { mode, brightness, contrast, saturation = 15 } = options;
  if (mode === 'original' && brightness === 0 && contrast === 0) {
    return src;
  }

  const dst = new Uint8ClampedArray(src.length);
  const total = w * h;
  const contrastFactor = Math.pow((100 + contrast) / 100, 2);

  if (mode === 'original') {
    for (let i = 0; i < src.length; i += 4) {
      dst[i] = clamp255((src[i] - 128) * contrastFactor + 128 + brightness * 1.5);
      dst[i + 1] = clamp255((src[i + 1] - 128) * contrastFactor + 128 + brightness * 1.5);
      dst[i + 2] = clamp255((src[i + 2] - 128) * contrastFactor + 128 + brightness * 1.5);
      dst[i + 3] = 255;
    }
    return dst;
  }

  if (mode === 'bw') {
    const gray = new Uint8Array(total);
    for (let p = 0, i = 0; p < total; p++, i += 4) {
      gray[p] = (src[i] * 77 + src[i + 1] * 150 + src[i + 2] * 29) >> 8;
    }
    const radius = Math.max(20, Math.round(Math.min(w, h) * 0.05));
    const integral = buildIntegralImage(gray, w, h);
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
          const ratio = (val - (threshold - softness)) / (2 * softness);
          outVal = clamp255(ratio * 255);
        }

        dst[i] = outVal;
        dst[i + 1] = outVal;
        dst[i + 2] = outVal;
        dst[i + 3] = 255;
      }
    }
    return despeckleBuffer(dst, w, h);
  }

  const cellSize = Math.max(16, Math.round(Math.min(w, h) * 0.032));
  const bgGrid = buildBackgroundGrid(src, w, h, cellSize);
  const whitePoint = Math.max(195, Math.min(250, 236 - brightness * 0.55));
  const blackPoint = Math.max(20, Math.min(145, 78 + contrast * 0.7));
  const gamma = Math.max(1.2, 1.9 + contrast * 0.016);
  const span = Math.max(30, whitePoint - blackPoint);

  if (mode === 'grayscale') {
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const i = (y * w + x) * 4;
        const grayVal = (src[i] * 77 + src[i + 1] * 150 + src[i + 2] * 29) >> 8;
        const bgR = sampleGridBilinear(bgGrid.bgR, bgGrid.gw, bgGrid.gh, cellSize, x, y);
        const bgG = sampleGridBilinear(bgGrid.bgG, bgGrid.gw, bgGrid.gh, cellSize, x, y);
        const bgB = sampleGridBilinear(bgGrid.bgB, bgGrid.gw, bgGrid.gh, cellSize, x, y);
        const localBg = Math.max(30, (bgR * 77 + bgG * 150 + bgB * 29) / 256);
        const norm = Math.min(255, (grayVal / localBg) * 255);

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
    return despeckleBuffer(dst, w, h);
  }

  // magic_color: Hue-aware 3-layer scan (nền trắng | mực màu/con dấu rực | chữ đen sắc nét)
  const satFactor = Math.max(0.5, 1.75 + saturation * 0.02 + contrast * 0.005);

  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const i = (y * w + x) * 4;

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

      // Nhận diện tông màu mực (đỏ con dấu / xanh chữ ký) ngay cả khi hơi nhạt
      const redLead = r - Math.max(g, b);
      const blueLead = b - Math.max(r, g);
      const isInkColor = chromaAfter >= 14 || redLead >= 10 || blueLead >= 12;

      if (normLum >= whitePoint && !isInkColor) {
        r = 255;
        g = 255;
        b = 255;
      } else if (isInkColor) {
        const colorT = Math.max(0, Math.min(1, (normLum - 35) / Math.max(40, whitePoint - 35)));
        const colorTargetLum = Math.max(45, Math.pow(colorT, 1.15) * 235);
        const lumScale = colorTargetLum / Math.max(1, normLum);

        r = r * lumScale;
        g = g * lumScale;
        b = b * lumScale;

        r = colorTargetLum + (r - colorTargetLum) * satFactor;
        g = colorTargetLum + (g - colorTargetLum) * satFactor;
        b = colorTargetLum + (b - colorTargetLum) * satFactor;
      } else {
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

  return despeckleBuffer(dst, w, h);
}

export function processPixelPipeline(
  srcData: Uint8ClampedArray,
  sw: number,
  sh: number,
  options: PixelPipelineOptions
): PixelBufferResult {
  const warped = options.corners
    ? warpPerspectiveBuffer(srcData, sw, sh, options.corners)
    : { buffer: srcData, width: sw, height: sh };

  const sharpened =
    options.mode !== 'original'
      ? sharpenBuffer(warped.buffer, warped.width, warped.height, 0.45)
      : warped.buffer;

  const filtered = applyScanFilterBuffer(sharpened, warped.width, warped.height, options);

  return {
    buffer: filtered,
    width: warped.width,
    height: warped.height,
  };
}
