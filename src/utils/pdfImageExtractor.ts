import { PDFDocument, PDFName, PDFRawStream, decodePDFRawStream } from 'pdf-lib';
import * as pdfjsLib from 'pdfjs-dist';

// Configure pdfjs worker for client-side rendering
if (typeof window !== 'undefined') {
  pdfjsLib.GlobalWorkerOptions.workerSrc = '/pdf.worker.min.js';
}

export interface ExtractedPdfImage {
  id: string; // e.g. "image_1"
  label: string; // e.g. "Hình 1"
  pageNumber: number;
  dataUrl: string; // "data:image/jpeg;base64,..." or "data:image/png;base64,..."
  width: number;
  height: number;
  format: 'jpeg' | 'png';
  sizeBytes: number;
}

/**
 * Convert Uint8Array to Base64 in chunks to prevent stack overflow on large files
 */
export function uint8ArrayToBase64(bytes: Uint8Array): string {
  let binary = '';
  const len = bytes.byteLength;
  const chunkSize = 8192;
  for (let i = 0; i < len; i += chunkSize) {
    const chunk = bytes.subarray(i, Math.min(i + chunkSize, len));
    binary += String.fromCharCode.apply(null, Array.from(chunk));
  }
  return btoa(binary);
}

/**
 * Convert Base64 or DataURL to Uint8Array
 */
export function dataUrlToUint8Array(dataUrl: string): Uint8Array {
  const base64 = dataUrl.includes(',') ? dataUrl.split(',')[1] : dataUrl;
  const binary = atob(base64);
  const len = binary.length;
  const bytes = new Uint8Array(len);
  for (let i = 0; i < len; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

/**
 * Extract all embedded raster images from a PDF file using pdf-lib
 */
export async function extractEmbeddedImagesFromPdf(pdfBytes: ArrayBuffer): Promise<ExtractedPdfImage[]> {
  const images: ExtractedPdfImage[] = [];

  try {
    const pdfDoc = await PDFDocument.load(pdfBytes, { ignoreEncryption: true });
    const objects = pdfDoc.context.enumerateIndirectObjects();
    let imgCount = 0;

    for (const [, obj] of objects) {
      if (!(obj instanceof PDFRawStream)) continue;

      const dict = obj.dict;
      const subtype = dict.get(PDFName.of('Subtype'));
      if (subtype !== PDFName.of('Image')) continue;

      const widthObj = dict.get(PDFName.of('Width'));
      const heightObj = dict.get(PDFName.of('Height'));
      const width = typeof (widthObj as any)?.asNumber === 'function' ? (widthObj as any).asNumber() : Number(widthObj?.toString()) || 200;
      const height = typeof (heightObj as any)?.asNumber === 'function' ? (heightObj as any).asNumber() : Number(heightObj?.toString()) || 200;

      // Filter out 1x1 or tiny 10px tracking pixels/spacers
      if (width < 20 || height < 20) continue;

      // Filter out full-page scans or wide page-background banners
      const isFullPageScan =
        (width >= 1000 && height >= 1300) ||
        (width >= 1300 && height >= 900);
      if (isFullPageScan) continue;

      const filter = dict.get(PDFName.of('Filter'));
      const filterStr = filter ? filter.toString() : '';

      // Case 1: DCTDecode (Native JPEG)
      if (filterStr.includes('DCTDecode')) {
        imgCount++;
        const rawBytes = obj.contents;
        const b64 = uint8ArrayToBase64(rawBytes);
        const dataUrl = `data:image/jpeg;base64,${b64}`;

        images.push({
          id: `image_${imgCount}`,
          label: `Hình ${imgCount} (${width}x${height})`,
          pageNumber: 1,
          dataUrl,
          width,
          height,
          format: 'jpeg',
          sizeBytes: rawBytes.byteLength,
        });
      }
      // Case 2: FlateDecode (PNG / raw pixels)
      else if (filterStr.includes('FlateDecode') && typeof document !== 'undefined') {
        try {
          const decoded = decodePDFRawStream(obj);
          const rawBytes = ((decoded as any)?.contents || (decoded as any)?.data || decoded) as Uint8Array;
          const colorSpace = dict.get(PDFName.of('ColorSpace'))?.toString() || '';
          const bpcObj = dict.get(PDFName.of('BitsPerComponent'));
          const bpc = typeof (bpcObj as any)?.asNumber === 'function' ? (bpcObj as any).asNumber() : 8;

          // Only convert 8-bit RGB or Grayscale to Canvas
          if (bpc === 8 && width > 0 && height > 0) {
            const canvas = document.createElement('canvas');
            canvas.width = width;
            canvas.height = height;
            const ctx = canvas.getContext('2d');

            if (ctx) {
              const imgData = ctx.createImageData(width, height);
              const data = imgData.data;

              const isGray = colorSpace.includes('DeviceGray');
              const bytesPerPixel = isGray ? 1 : 3;

              let srcIdx = 0;
              for (let y = 0; y < height; y++) {
                for (let x = 0; x < width; x++) {
                  const targetIdx = (y * width + x) * 4;
                  if (srcIdx < rawBytes.length) {
                    if (isGray) {
                      const g = rawBytes[srcIdx++];
                      data[targetIdx] = g;
                      data[targetIdx + 1] = g;
                      data[targetIdx + 2] = g;
                      data[targetIdx + 3] = 255;
                    } else {
                      data[targetIdx] = rawBytes[srcIdx++];
                      data[targetIdx + 1] = rawBytes[srcIdx++];
                      data[targetIdx + 2] = rawBytes[srcIdx++];
                      data[targetIdx + 3] = 255;
                    }
                  }
                }
              }

              ctx.putImageData(imgData, 0, 0);
              if (isCanvasMostlyBlank(canvas)) continue;
              const dataUrl = canvas.toDataURL('image/png');
              imgCount++;

              images.push({
                id: `image_${imgCount}`,
                label: `Hình ${imgCount} (${width}x${height})`,
                pageNumber: 1,
                dataUrl,
                width,
                height,
                format: 'png',
                sizeBytes: rawBytes.byteLength,
              });
            }
          }
        } catch (flateErr) {
          console.warn('FlateDecode image parsing skipped:', flateErr);
        }
      }
    }
  } catch (err) {
    console.error('Error extracting images from PDF:', err);
  }

  return images;
}

/**
 * Render a PDF page onto an HTML Canvas at high resolution (e.g. scale = 2 for 300 DPI equivalent)
 */
export async function renderPdfPageToCanvas(
  pdfBytes: ArrayBuffer,
  pageNumber: number,
  scale: number = 2.0
): Promise<HTMLCanvasElement> {
  const loadingTask = pdfjsLib.getDocument({ data: pdfBytes });
  const pdf = await loadingTask.promise;
  const page = await pdf.getPage(pageNumber);

  const viewport = page.getViewport({ scale });
  const canvas = document.createElement('canvas');
  const ctx = canvas.getContext('2d');

  if (!ctx) throw new Error('Cannot get 2D context from canvas');

  canvas.width = viewport.width;
  canvas.height = viewport.height;

  await page.render({
    canvasContext: ctx,
    viewport: viewport,
  }).promise;

  return canvas;
}

/**
 * Estimate paper background luminance (handles scanned/off-white PDFs)
 */
function estimateBackgroundLuminance(data: Uint8ClampedArray, w: number, h: number): number {
  const step = Math.max(1, Math.floor((w * h) / 2000));
  const lums: number[] = [];
  for (let i = 0; i < data.length; i += 4 * step) {
    if (data[i + 3] > 24) {
      lums.push(0.299 * data[i] + 0.587 * data[i + 1] + 0.114 * data[i + 2]);
    }
  }
  if (lums.length === 0) return 255;
  lums.sort((a, b) => a - b);
  // 85th percentile represents clean paper background even if figure is dense
  return lums[Math.min(lums.length - 1, Math.floor(lums.length * 0.85))];
}

function makeInkChecker(data: Uint8ClampedArray, bgLum: number) {
  const lumCutoff = Math.min(238, Math.max(150, bgLum - 32));
  return (idx: number) => {
    if (data[idx + 3] <= 24) return false;
    const r = data[idx];
    const g = data[idx + 1];
    const b = data[idx + 2];
    const lum = 0.299 * r + 0.587 * g + 0.114 * b;
    const maxC = Math.max(r, g, b);
    const minC = Math.min(r, g, b);
    // Ink if significantly darker than paper OR has noticeable color (blue/red curves, etc.)
    return lum < lumCutoff || (maxC - minC > 28 && lum < bgLum - 12);
  };
}

/**
 * Check if a canvas is mostly blank/white (e.g. empty PDF spacer/mask)
 */
function isCanvasMostlyBlank(canvas: HTMLCanvasElement): boolean {
  const ctx = canvas.getContext('2d');
  if (!ctx || canvas.width === 0 || canvas.height === 0) return true;
  const { data } = ctx.getImageData(0, 0, canvas.width, canvas.height);
  const bgLum = estimateBackgroundLuminance(data, canvas.width, canvas.height);
  const isInk = makeInkChecker(data, bgLum);
  const step = Math.max(1, Math.floor((canvas.width * canvas.height) / 4000));
  let nonWhite = 0;
  let sampled = 0;
  for (let i = 0; i < data.length; i += 4 * step) {
    sampled++;
    if (isInk(i)) nonWhite++;
  }
  return sampled === 0 || nonWhite / sampled < 0.002;
}

/**
 * Tightly trim whitespace and separate stray question/answer text lines
 * from a cropped diagram/graph/variation-table canvas.
 */
function trimCanvasToContent(sourceCanvas: HTMLCanvasElement, padding: number = 4): HTMLCanvasElement {
  const w = sourceCanvas.width;
  const h = sourceCanvas.height;
  const ctx = sourceCanvas.getContext('2d');
  if (!ctx || w < 4 || h < 4) return sourceCanvas;

  const { data } = ctx.getImageData(0, 0, w, h);
  const bgLum = estimateBackgroundLuminance(data, w, h);
  const isInk = makeInkChecker(data, bgLum);

  const minRowInk = w >= 40 ? 2 : 1;
  const rowInkCount = new Int32Array(h);
  const rowMinX = new Int32Array(h);
  const rowMaxX = new Int32Array(h);

  for (let y = 0; y < h; y++) {
    let count = 0;
    let rMin = w;
    let rMax = -1;
    const rowOffset = y * w * 4;
    for (let x = 0; x < w; x++) {
      if (isInk(rowOffset + x * 4)) {
        count++;
        if (x < rMin) rMin = x;
        if (x > rMax) rMax = x;
      }
    }
    rowInkCount[y] = count;
    rowMinX[y] = rMin;
    rowMaxX[y] = rMax;
  }

  // Group contiguous non-empty horizontal bands separated by >= 5 blank rows
  const gapThreshold = 5;
  interface Band {
    top: number;
    bottom: number;
    ink: number;
    minX: number;
    maxX: number;
  }
  const bands: Band[] = [];
  let inBand = false;
  let bandTop = 0;
  let bandInk = 0;
  let bandMinX = w;
  let bandMaxX = -1;
  let blankRun = 0;
  let lastInkRow = 0;

  for (let y = 0; y < h; y++) {
    const hasInk = rowInkCount[y] >= minRowInk;
    if (hasInk) {
      if (!inBand) {
        inBand = true;
        bandTop = y;
        bandInk = 0;
        bandMinX = w;
        bandMaxX = -1;
      }
      bandInk += rowInkCount[y];
      if (rowMinX[y] < bandMinX) bandMinX = rowMinX[y];
      if (rowMaxX[y] > bandMaxX) bandMaxX = rowMaxX[y];
      lastInkRow = y;
      blankRun = 0;
    } else if (inBand) {
      blankRun++;
      if (blankRun >= gapThreshold) {
        bands.push({ top: bandTop, bottom: lastInkRow, ink: bandInk, minX: bandMinX, maxX: bandMaxX });
        inBand = false;
        blankRun = 0;
      }
    }
  }
  if (inBand) {
    bands.push({ top: bandTop, bottom: lastInkRow, ink: bandInk, minX: bandMinX, maxX: bandMaxX });
  }

  if (bands.length === 0) return sourceCanvas;

  // Pick the primary band (tallest / largest content block = the actual diagram/graph/table)
  let mainIdx = 0;
  let bestScore = -1;
  for (let i = 0; i < bands.length; i++) {
    const bh = bands[i].bottom - bands[i].top + 1;
    const score = bh * bh * Math.sqrt(bands[i].ink);
    if (score > bestScore) {
      bestScore = score;
      mainIdx = i;
    }
  }

  const mainBand = bands[mainIdx];
  const mainH = mainBand.bottom - mainBand.top + 1;
  let minY = mainBand.top;
  let maxY = mainBand.bottom;

  // Helper: detect stray question/answer text line (thin <= 34px, wide >= 100px or >= 45% width, separated by gap)
  const isStrayTextBand = (b: Band, gap: number) => {
    const bh = b.bottom - b.top + 1;
    const bw = b.maxX - b.minX + 1;
    if (gap >= 16) return true;
    if (bh <= 34 && (bw >= 100 || bw >= w * 0.45)) return true;
    return false;
  };

  if (mainH < 50) {
    // Small figure: keep nearby non-text bands
    for (let i = mainIdx - 1; i >= 0; i--) {
      const gap = minY - bands[i].bottom;
      if (!isStrayTextBand(bands[i], gap)) minY = bands[i].top;
      else break;
    }
    for (let i = mainIdx + 1; i < bands.length; i++) {
      const gap = bands[i].top - maxY;
      if (!isStrayTextBand(bands[i], gap)) maxY = bands[i].bottom;
      else break;
    }
  } else {
    for (let i = mainIdx - 1; i >= 0; i--) {
      const gap = minY - bands[i].bottom;
      if (!isStrayTextBand(bands[i], gap)) minY = bands[i].top;
      else break;
    }
    for (let i = mainIdx + 1; i < bands.length; i++) {
      const gap = bands[i].top - maxY;
      if (!isStrayTextBand(bands[i], gap)) maxY = bands[i].bottom;
      else break;
    }
  }

  // Tightly trim left & right within [minY, maxY]
  const minColInk = maxY - minY + 1 >= 40 ? 2 : 1;
  let minX = w - 1;
  let maxX = 0;
  for (let x = 0; x < w; x++) {
    let colInk = 0;
    for (let y = minY; y <= maxY; y++) {
      if (isInk((y * w + x) * 4)) {
        colInk++;
        if (colInk >= minColInk) break;
      }
    }
    if (colInk >= minColInk) {
      if (x < minX) minX = x;
      if (x > maxX) maxX = x;
    }
  }

  if (minX > maxX) return sourceCanvas;

  const x0 = Math.max(0, minX - padding);
  const y0 = Math.max(0, minY - padding);
  const x1 = Math.min(w - 1, maxX + padding);
  const y1 = Math.min(h - 1, maxY + padding);
  const outW = x1 - x0 + 1;
  const outH = y1 - y0 + 1;

  if (outW < 10 || outH < 10) return sourceCanvas;

  const trimmed = document.createElement('canvas');
  trimmed.width = outW;
  trimmed.height = outH;
  const tCtx = trimmed.getContext('2d');
  if (!tCtx) return sourceCanvas;
  tCtx.drawImage(sourceCanvas, x0, y0, outW, outH, 0, 0, outW, outH);
  return trimmed;
}

/**
 * Crop a specific bounding box from a rendered page canvas and trim whitespace tightly
 */
export function cropCanvasRegion(
  sourceCanvas: HTMLCanvasElement,
  x: number,
  y: number,
  width: number,
  height: number,
  autoTrim: boolean = true
): string {
  const cropCanvas = document.createElement('canvas');
  cropCanvas.width = width;
  cropCanvas.height = height;
  const ctx = cropCanvas.getContext('2d');
  if (!ctx) return '';

  ctx.drawImage(sourceCanvas, x, y, width, height, 0, 0, width, height);
  const finalCanvas = autoTrim ? trimCanvasToContent(cropCanvas, 4) : cropCanvas;
  return finalCanvas.toDataURL('image/png');
}

/**
 * Render multiple pages of a PDF to Canvas array at high resolution (scale = 2.0 ~ 300 DPI)
 */
export async function renderPdfPagesToCanvases(
  pdfBytes: ArrayBuffer,
  scale: number = 2.0,
  maxPages: number = 25
): Promise<HTMLCanvasElement[]> {
  const canvases: HTMLCanvasElement[] = [];
  try {
    const loadingTask = pdfjsLib.getDocument({ data: pdfBytes });
    const pdf = await loadingTask.promise;
    const numPages = Math.min(pdf.numPages, maxPages);

    for (let pageNum = 1; pageNum <= numPages; pageNum++) {
      const page = await pdf.getPage(pageNum);
      const viewport = page.getViewport({ scale });
      const canvas = document.createElement('canvas');
      canvas.width = viewport.width;
      canvas.height = viewport.height;
      const ctx = canvas.getContext('2d');
      if (ctx) {
        await page.render({
          canvasContext: ctx,
          viewport: viewport,
        }).promise;
        canvases.push(canvas);
      }
    }
  } catch (err) {
    console.warn('Error rendering PDF pages to canvases:', err);
  }
  return canvases;
}

/**
 * Render an uploaded image file (PNG/JPG) to an HTML Canvas
 */
export async function renderImageFileToCanvas(file: File): Promise<HTMLCanvasElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    const url = URL.createObjectURL(file);
    img.onload = () => {
      const canvas = document.createElement('canvas');
      canvas.width = img.naturalWidth || img.width;
      canvas.height = img.naturalHeight || img.height;
      const ctx = canvas.getContext('2d');
      if (ctx) {
        ctx.drawImage(img, 0, 0);
        URL.revokeObjectURL(url);
        resolve(canvas);
      } else {
        URL.revokeObjectURL(url);
        reject(new Error('Cannot get 2d context for image canvas'));
      }
    };
    img.onerror = (err) => {
      URL.revokeObjectURL(url);
      reject(err);
    };
    img.src = url;
  });
}

/**
 * Crop normalized (0-1000) bounding box from a canvas with slight margin
 */
export function cropImageFromCanvas(
  canvas: HTMLCanvasElement,
  ymin: number,
  xmin: number,
  ymax: number,
  xmax: number,
  padding: number = 4
): string {
  if (!canvas || canvas.width === 0 || canvas.height === 0) return '';

  const actualYmin = Math.min(ymin, ymax);
  const actualYmax = Math.max(ymin, ymax);
  const actualXmin = Math.min(xmin, xmax);
  const actualXmax = Math.max(xmin, xmax);

  const rawX = (actualXmin / 1000) * canvas.width;
  const rawY = (actualYmin / 1000) * canvas.height;
  const rawW = ((actualXmax - actualXmin) / 1000) * canvas.width;
  const rawH = ((actualYmax - actualYmin) / 1000) * canvas.height;

  // Add slight padding around the bounding box (more on top/left/right to rescue clipped borders before auto-trim)
  const padYTop = Math.max(padding, 16);
  const padX = Math.max(padding, 14);
  const x = Math.max(0, Math.floor(rawX - padX));
  const y = Math.max(0, Math.floor(rawY - padYTop));
  const w = Math.min(canvas.width - x, Math.ceil(rawW + padX * 2));
  const h = Math.min(canvas.height - y, Math.ceil(rawH + padYTop + padding));

  if (w < 10 || h < 10) return '';

  return cropCanvasRegion(canvas, x, y, w, h);
}

/**
 * Automatically process text from AI:
 * - Detects crop coordinates for diagrams/graphs (crop:page,ymin,xmin,ymax,xmax)
 * - Crops high-resolution images from page canvases
 * - Replaces crop tags with clean ![Hình X](image_X) right below the questions
 * - Maps image data into imageMap so they display in preview and embed in Word
 */
export function processExtractedImagesFromText(
  markdownText: string,
  pageCanvases: HTMLCanvasElement[] = [],
  embeddedImages: ExtractedPdfImage[] = []
): {
  processedText: string;
  imageMap: Record<string, string>;
  extractedImages: ExtractedPdfImage[];
} {
  const imageMap: Record<string, string> = {};
  const extractedImages: ExtractedPdfImage[] = [...embeddedImages];

  // Seed imageMap with embedded images first
  embeddedImages.forEach((img, idx) => {
    const num = (idx + 1).toString();
    imageMap[`image_${num}`] = img.dataUrl;
    imageMap[num] = img.dataUrl;
    imageMap[`hinh_${num}`] = img.dataUrl;
    imageMap[`hình_${num}`] = img.dataUrl;
    imageMap[`hinh ${num}`] = img.dataUrl;
    imageMap[`hình ${num}`] = img.dataUrl;
  });

  let count = extractedImages.length;

  // Regex to match crop tags from AI in all flexible variants:
  // 1. ![Hình 1](crop:1,150,220,430,780)
  // 2. ![Hình 1](crop: page 1, [150, 220, 430, 780])
  // 3. ![Hình 1](crop:[150, 220, 430, 780])
  // 4. crop:1,150,220,430,780
  const cropRegex = /!\[(.*?)\]\(\s*crop:\s*(?:(?:page\s*)?(\d+)\s*,)?\s*\[?(\d+)\s*,\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)\]?\s*\)|crop:\s*(?:(?:page\s*)?(\d+)\s*,)?\s*\[?(\d+)\s*,\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)\]?/gi;

  const processedText = markdownText.replace(
    cropRegex,
    (match, alt, p1, y1, x1, y2, x2, p2, y3, x3, y4, x4) => {
      const pageStr = p1 || p2 || '1';
      const yminStr = y1 || y3;
      const xminStr = x1 || x3;
      const ymaxStr = y2 || y4;
      const xmaxStr = x2 || x4;

      const pageNum = parseInt(pageStr, 10) || 1;
      const ymin = Math.min(parseInt(yminStr, 10) || 0, 1000);
      const xmin = Math.min(parseInt(xminStr, 10) || 0, 1000);
      const ymax = Math.min(parseInt(ymaxStr, 10) || 1000, 1000);
      const xmax = Math.min(parseInt(xmaxStr, 10) || 1000, 1000);

      const canvas = pageCanvases[pageNum - 1] || pageCanvases[0];
      if (canvas) {
        const croppedDataUrl = cropImageFromCanvas(canvas, ymin, xmin, ymax, xmax, 4);
        if (croppedDataUrl) {
          count++;
          const imgId = `image_${count}`;
          const label = alt && alt.trim() ? alt.trim() : `Hình ${count}`;

          extractedImages.push({
            id: imgId,
            label,
            pageNumber: pageNum,
            dataUrl: croppedDataUrl,
            width: Math.round(((xmax - xmin) / 1000) * canvas.width),
            height: Math.round(((ymax - ymin) / 1000) * canvas.height),
            format: 'png',
            sizeBytes: Math.round((croppedDataUrl.length * 3) / 4),
          });

          const num = count.toString();
          imageMap[imgId] = croppedDataUrl;
          imageMap[num] = croppedDataUrl;
          imageMap[`hinh_${num}`] = croppedDataUrl;
          imageMap[`hình_${num}`] = croppedDataUrl;
          imageMap[`hinh ${num}`] = croppedDataUrl;
          imageMap[`hình ${num}`] = croppedDataUrl;
          imageMap[match] = croppedDataUrl;

          return `\n\n![${label}](${imgId})\n\n`;
        }
      }

      // Fallback
      count++;
      const imgId = `image_${count}`;
      return `\n\n![${alt && alt.trim() ? alt.trim() : 'Hình ' + count}](${imgId})\n\n`;
    }
  );

  return {
    processedText,
    imageMap,
    extractedImages,
  };
}
