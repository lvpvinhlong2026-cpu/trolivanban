import { processPixelPipeline, PixelPipelineOptions } from './scanPixelCore';

export interface ScanWorkerRequest {
  id: number;
  buffer: ArrayBuffer;
  width: number;
  height: number;
  options: PixelPipelineOptions;
}

export interface ScanWorkerResponse {
  id: number;
  buffer?: ArrayBuffer;
  width?: number;
  height?: number;
  error?: string;
}

self.onmessage = (e: MessageEvent<ScanWorkerRequest>) => {
  const { id, buffer, width, height, options } = e.data;
  try {
    const srcData = new Uint8ClampedArray(buffer);
    const result = processPixelPipeline(srcData, width, height, options);
    const outBuffer = result.buffer.buffer as ArrayBuffer;
    (self as unknown as Worker).postMessage(
      {
        id,
        buffer: outBuffer,
        width: result.width,
        height: result.height,
      } satisfies ScanWorkerResponse,
      [outBuffer]
    );
  } catch (err: any) {
    (self as unknown as Worker).postMessage({
      id,
      error: err?.message || 'Lỗi xử lý ảnh trong Worker',
    } satisfies ScanWorkerResponse);
  }
};
