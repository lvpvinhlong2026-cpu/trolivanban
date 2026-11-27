import React, { useState, useRef, useEffect } from 'react';
import {
  Film,
  Upload,
  ArrowUp,
  ArrowDown,
  Trash2,
  Play,
  Download,
  Loader2,
  AlertCircle,
  CheckCircle2,
  Scissors,
  Sliders,
  XCircle,
  Sparkles,
  GripVertical,
  ArrowUpDown
} from 'lucide-react';

interface VideoItem {
  id: string;
  file: File;
  url: string;
  name: string;
  sizeMB: string;
  duration: number;
  width: number;
  height: number;
}

type ResolutionPreset = 'match_first' | 'hd_720' | 'fhd_1080';
type FitMode = 'contain' | 'cover';
type TransitionMode = 'none' | 'fade';

function formatDuration(sec: number): string {
  if (!Number.isFinite(sec) || sec <= 0) return '00:00';
  const m = Math.floor(sec / 60);
  const s = Math.floor(sec % 60);
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

function pickSupportedMimeType(): { mimeType: string; ext: string } {
  const candidates = [
    { mimeType: 'video/mp4;codecs=avc1,mp4a.40.2', ext: 'mp4' },
    { mimeType: 'video/mp4', ext: 'mp4' },
    { mimeType: 'video/webm;codecs=vp9,opus', ext: 'webm' },
    { mimeType: 'video/webm;codecs=vp8,opus', ext: 'webm' },
    { mimeType: 'video/webm', ext: 'webm' }
  ];
  for (const c of candidates) {
    if (typeof MediaRecorder !== 'undefined' && MediaRecorder.isTypeSupported(c.mimeType)) {
      return c;
    }
  }
  return { mimeType: '', ext: 'webm' };
}

function loadVideoMetadata(url: string): Promise<{ duration: number; width: number; height: number }> {
  return new Promise((resolve, reject) => {
    const v = document.createElement('video');
    v.preload = 'metadata';
    v.src = url;
    v.onloadedmetadata = () => {
      resolve({
        duration: v.duration || 0,
        width: v.videoWidth || 1280,
        height: v.videoHeight || 720
      });
    };
    v.onerror = () => reject(new Error('Không đọc được định dạng video này.'));
  });
}

export default function VideoMergerTool() {
  const [videos, setVideos] = useState<VideoItem[]>([]);
  const [resolution, setResolution] = useState<ResolutionPreset>('match_first');
  const [fitMode, setFitMode] = useState<FitMode>('contain');
  const [transition, setTransition] = useState<TransitionMode>('none');

  const [isMerging, setIsMerging] = useState(false);
  const [progress, setProgress] = useState(0);
  const [statusText, setStatusText] = useState('');
  const [error, setError] = useState('');

  const [mergedUrl, setMergedUrl] = useState<string | null>(null);
  const [mergedExt, setMergedExt] = useState('webm');
  const [mergedSizeMB, setMergedSizeMB] = useState('');
  const [dragIndex, setDragIndex] = useState<number | null>(null);
  const [dragOverIndex, setDragOverIndex] = useState<number | null>(null);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const cancelFlagRef = useRef(false);
  const activeVideoRef = useRef<HTMLVideoElement | null>(null);

  useEffect(() => {
    return () => {
      videos.forEach(v => URL.revokeObjectURL(v.url));
      if (mergedUrl) URL.revokeObjectURL(mergedUrl);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleFilesSelected = async (fileList: FileList | null) => {
    if (!fileList || fileList.length === 0) return;
    setError('');

    const added: VideoItem[] = [];
    for (const file of Array.from(fileList)) {
      if (!file.type.startsWith('video/')) continue;
      const url = URL.createObjectURL(file);
      try {
        const meta = await loadVideoMetadata(url);
        added.push({
          id: `${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
          file,
          url,
          name: file.name,
          sizeMB: (file.size / (1024 * 1024)).toFixed(2),
          duration: meta.duration,
          width: meta.width,
          height: meta.height
        });
      } catch {
        URL.revokeObjectURL(url);
        setError(`Không thể đọc file "${file.name}". Vui lòng chọn file MP4/WebM/MOV hợp lệ.`);
      }
    }

    if (added.length > 0) {
      setVideos(prev => [...prev, ...added]);
    }
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  const moveVideo = (index: number, dir: -1 | 1) => {
    const target = index + dir;
    if (target < 0 || target >= videos.length) return;
    setVideos(prev => {
      const next = [...prev];
      [next[index], next[target]] = [next[target], next[index]];
      return next;
    });
  };

  const moveVideoTo = (fromIndex: number, toIndex: number) => {
    if (fromIndex === toIndex || toIndex < 0 || toIndex >= videos.length) return;
    setVideos(prev => {
      const next = [...prev];
      const [moved] = next.splice(fromIndex, 1);
      next.splice(toIndex, 0, moved);
      return next;
    });
  };

  const reverseVideos = () => {
    if (videos.length < 2 || isMerging) return;
    setVideos(prev => [...prev].reverse());
  };

  const removeVideo = (id: string) => {
    setVideos(prev => {
      const target = prev.find(v => v.id === id);
      if (target) URL.revokeObjectURL(target.url);
      return prev.filter(v => v.id !== id);
    });
  };

  const clearAll = () => {
    videos.forEach(v => URL.revokeObjectURL(v.url));
    setVideos([]);
    if (mergedUrl) {
      URL.revokeObjectURL(mergedUrl);
      setMergedUrl(null);
    }
    setError('');
    setProgress(0);
    setStatusText('');
  };

  const handleCancelMerge = () => {
    cancelFlagRef.current = true;
    if (activeVideoRef.current) {
      activeVideoRef.current.pause();
    }
  };

  const handleMergeVideos = async () => {
    if (videos.length < 2) {
      setError('Vui lòng chọn ít nhất 2 video để nối với nhau.');
      return;
    }
    if (typeof MediaRecorder === 'undefined') {
      setError('Trình duyệt hiện tại không hỗ trợ MediaRecorder để ghép video.');
      return;
    }

    setError('');
    setIsMerging(true);
    setProgress(0);
    cancelFlagRef.current = false;

    if (mergedUrl) {
      URL.revokeObjectURL(mergedUrl);
      setMergedUrl(null);
    }

    const first = videos[0];
    let targetW = first.width || 1280;
    let targetH = first.height || 720;
    if (resolution === 'hd_720') {
      targetW = 1280;
      targetH = 720;
    } else if (resolution === 'fhd_1080') {
      targetW = 1920;
      targetH = 1080;
    }
    // Đảm bảo kích thước chẵn cho codec video
    targetW = targetW % 2 === 0 ? targetW : targetW + 1;
    targetH = targetH % 2 === 0 ? targetH : targetH + 1;

    const canvas = document.createElement('canvas');
    canvas.width = targetW;
    canvas.height = targetH;
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      setError('Không khởi tạo được Canvas xử lý video.');
      setIsMerging(false);
      return;
    }

    let audioCtx: AudioContext | null = null;
    let recorder: MediaRecorder | null = null;
    let rafId = 0;

    try {
      audioCtx = new AudioContext();
      if (audioCtx.state === 'suspended') {
        await audioCtx.resume();
      }
      const audioDest = audioCtx.createMediaStreamDestination();

      // Tạo nguồn im lặng nhẹ để giữ track audio liên tục giữa các video
      const silentOsc = audioCtx.createOscillator();
      const silentGain = audioCtx.createGain();
      silentGain.gain.value = 0;
      silentOsc.connect(silentGain);
      silentGain.connect(audioDest);
      silentOsc.start();

      const canvasStream = canvas.captureStream(30);
      const combinedStream = new MediaStream([
        ...canvasStream.getVideoTracks(),
        ...audioDest.stream.getAudioTracks()
      ]);

      const { mimeType, ext } = pickSupportedMimeType();
      setMergedExt(ext);

      const chunks: BlobPart[] = [];
      recorder = mimeType
        ? new MediaRecorder(combinedStream, { mimeType, videoBitsPerSecond: 4_500_000 })
        : new MediaRecorder(combinedStream, { videoBitsPerSecond: 4_500_000 });

      recorder.ondataavailable = e => {
        if (e.data && e.data.size > 0) chunks.push(e.data);
      };

      const recordingDone = new Promise<Blob>((resolve, reject) => {
        if (!recorder) return reject(new Error('Recorder chưa sẵn sàng.'));
        recorder.onstop = () => {
          resolve(new Blob(chunks, { type: mimeType || 'video/webm' }));
        };
        recorder.onerror = () => reject(new Error('Lỗi trong quá trình ghi video.'));
      });

      recorder.start(250);

      const totalDuration = videos.reduce((sum, v) => sum + (v.duration || 1), 0);
      let elapsedBefore = 0;

      for (let idx = 0; idx < videos.length; idx++) {
        if (cancelFlagRef.current) break;

        const item = videos[idx];
        setStatusText(`Đang ghép Video ${idx + 1}/${videos.length}: ${item.name}`);

        const videoEl = document.createElement('video');
        activeVideoRef.current = videoEl;
        videoEl.src = item.url;
        videoEl.playsInline = true;
        videoEl.crossOrigin = 'anonymous';
        videoEl.muted = false;

        await new Promise<void>((resolve, reject) => {
          videoEl.onloadeddata = () => resolve();
          videoEl.onerror = () => reject(new Error(`Lỗi phát video "${item.name}".`));
        });

        let sourceNode: MediaElementAudioSourceNode | null = null;
        try {
          sourceNode = audioCtx.createMediaElementSource(videoEl);
          sourceNode.connect(audioDest);
        } catch {
          // Video không có audio hoặc trình duyệt hạn chế -> vẫn tiếp tục phần hình
        }

        const drawFrame = () => {
          if (cancelFlagRef.current || videoEl.paused || videoEl.ended) return;

          ctx.fillStyle = '#000000';
          ctx.fillRect(0, 0, targetW, targetH);

          const vw = videoEl.videoWidth || targetW;
          const vh = videoEl.videoHeight || targetH;
          const scale =
            fitMode === 'cover'
              ? Math.max(targetW / vw, targetH / vh)
              : Math.min(targetW / vw, targetH / vh);

          const dw = vw * scale;
          const dh = vh * scale;
          const dx = (targetW - dw) / 2;
          const dy = (targetH - dh) / 2;

          let alpha = 1;
          if (transition === 'fade') {
            const fadeSec = 0.5;
            if (idx > 0 && videoEl.currentTime < fadeSec) {
              alpha = Math.min(1, videoEl.currentTime / fadeSec);
            } else if (idx < videos.length - 1 && item.duration - videoEl.currentTime < fadeSec) {
              alpha = Math.max(0, (item.duration - videoEl.currentTime) / fadeSec);
            }
          }

          ctx.save();
          ctx.globalAlpha = alpha;
          ctx.drawImage(videoEl, dx, dy, dw, dh);
          ctx.restore();

          const currentTotal = elapsedBefore + (videoEl.currentTime || 0);
          setProgress(Math.min(99, Math.round((currentTotal / totalDuration) * 100)));

          rafId = requestAnimationFrame(drawFrame);
        };

        await new Promise<void>((resolve, reject) => {
          videoEl.onended = () => {
            cancelAnimationFrame(rafId);
            resolve();
          };
          videoEl.onerror = () => {
            cancelAnimationFrame(rafId);
            reject(new Error(`Lỗi khi đọc khung hình "${item.name}".`));
          };
          videoEl
            .play()
            .then(() => {
              rafId = requestAnimationFrame(drawFrame);
            })
            .catch(err => reject(err));
        });

        if (sourceNode) {
          try {
            sourceNode.disconnect();
          } catch {
            // ignore
          }
        }
        elapsedBefore += item.duration || 0;
        activeVideoRef.current = null;
      }

      if (recorder.state !== 'inactive') {
        recorder.stop();
      }
      silentOsc.stop();

      const blob = await recordingDone;
      if (cancelFlagRef.current) {
        setStatusText('Đã hủy quá trình nối video.');
        setProgress(0);
        return;
      }

      const outUrl = URL.createObjectURL(blob);
      setMergedUrl(outUrl);
      setMergedSizeMB((blob.size / (1024 * 1024)).toFixed(2));
      setProgress(100);
      setStatusText(`Hoàn tất! Đã nối ${videos.length} video thành công.`);
    } catch (err: any) {
      setError(err?.message || 'Có lỗi xảy ra khi nối video.');
      if (recorder && recorder.state !== 'inactive') {
        try {
          recorder.stop();
        } catch {
          // ignore
        }
      }
    } finally {
      cancelAnimationFrame(rafId);
      if (audioCtx) {
        try {
          await audioCtx.close();
        } catch {
          // ignore
        }
      }
      setIsMerging(false);
    }
  };

  const totalSec = videos.reduce((sum, v) => sum + v.duration, 0);

  return (
    <div className="space-y-6 max-w-6xl mx-auto animate-fade-in text-slate-800 dark:text-slate-100">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* CỘT TRÁI: CHỌN VIDEO & CẤU HÌNH NỐI */}
        <div className="lg:col-span-5 bg-white dark:bg-slate-800 p-6 rounded-3xl border border-slate-200 dark:border-slate-700 shadow-xs space-y-5">
          <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-700">
            <span className="font-bold text-sm text-slate-800 dark:text-slate-100 flex items-center gap-2">
              <Film className="w-4 h-4 text-teal-600 dark:text-teal-400" />
              Nối 2 hoặc Nhiều Video (Offline)
            </span>
            {videos.length > 0 && (
              <button
                type="button"
                onClick={clearAll}
                disabled={isMerging}
                className="text-[11px] text-rose-500 hover:underline disabled:opacity-50 cursor-pointer"
              >
                Xóa tất cả
              </button>
            )}
          </div>

          {/* Nút chọn file video */}
          <div>
            <input
              ref={fileInputRef}
              type="file"
              accept="video/*"
              multiple
              onChange={e => handleFilesSelected(e.target.files)}
              className="hidden"
            />
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              disabled={isMerging}
              className="w-full py-5 px-4 rounded-2xl border-2 border-dashed border-teal-300 dark:border-teal-700 bg-teal-50/50 dark:bg-teal-950/20 hover:bg-teal-50 dark:hover:bg-teal-950/40 text-teal-700 dark:text-teal-300 transition flex flex-col items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
            >
              <Upload className="w-6 h-6" />
              <span className="font-bold text-xs">Chọn Video từ máy tính (MP4, WebM, MOV...)</span>
              <span className="text-[11px] text-slate-500 dark:text-slate-400">
                Có thể chọn nhiều file cùng lúc hoặc bấm thêm từng file
              </span>
            </button>
          </div>

          {/* Danh sách video đã chọn */}
          {videos.length > 0 && (
            <div className="space-y-2">
              <div className="flex items-center justify-between text-xs font-bold text-slate-600 dark:text-slate-300 gap-2 flex-wrap">
                <span>Thứ tự nối ({videos.length} video) — Kéo thả để đổi</span>
                <div className="flex items-center gap-2">
                  {videos.length >= 2 && (
                    <button
                      type="button"
                      onClick={reverseVideos}
                      disabled={isMerging}
                      title="Đảo ngược thứ tự trước sau của các video"
                      className="flex items-center gap-1 px-2 py-0.5 rounded-lg bg-slate-100 hover:bg-slate-200 dark:bg-slate-700 dark:hover:bg-slate-600 text-[11px] font-semibold text-slate-700 dark:text-slate-200 transition cursor-pointer disabled:opacity-40"
                    >
                      <ArrowUpDown className="w-3 h-3" />
                      Đảo ngược
                    </button>
                  )}
                  <span className="text-teal-600 dark:text-teal-400">
                    Tổng: {formatDuration(totalSec)}
                  </span>
                </div>
              </div>

              <div className="space-y-2 max-h-64 overflow-y-auto pr-1">
                {videos.map((v, idx) => (
                  <div
                    key={v.id}
                    draggable={!isMerging}
                    onDragStart={() => setDragIndex(idx)}
                    onDragOver={(e) => {
                      e.preventDefault();
                      if (dragOverIndex !== idx) setDragOverIndex(idx);
                    }}
                    onDragLeave={() => {
                      if (dragOverIndex === idx) setDragOverIndex(null);
                    }}
                    onDrop={(e) => {
                      e.preventDefault();
                      if (dragIndex !== null && dragIndex !== idx) {
                        moveVideoTo(dragIndex, idx);
                      }
                      setDragIndex(null);
                      setDragOverIndex(null);
                    }}
                    onDragEnd={() => {
                      setDragIndex(null);
                      setDragOverIndex(null);
                    }}
                    className={`p-3 rounded-2xl border flex items-center justify-between gap-2 transition ${
                      dragOverIndex === idx && dragIndex !== idx
                        ? 'border-teal-500 bg-teal-50/70 dark:bg-teal-950/40 ring-2 ring-teal-400/50'
                        : dragIndex === idx
                        ? 'opacity-50 bg-slate-100 dark:bg-slate-800 border-teal-400'
                        : 'bg-slate-50 dark:bg-slate-900 border-slate-200 dark:border-slate-700'
                    } ${!isMerging ? 'cursor-grab active:cursor-grabbing' : ''}`}
                  >
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2">
                        <GripVertical className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                        <select
                          value={idx}
                          disabled={isMerging}
                          onChange={(e) => moveVideoTo(idx, Number(e.target.value))}
                          title="Chọn vị trí thứ tự cho video này"
                          className="px-1.5 py-0.5 rounded-full bg-teal-600 text-white text-[10px] font-bold cursor-pointer outline-none shrink-0"
                        >
                          {videos.map((_, optIdx) => (
                            <option key={optIdx} value={optIdx} className="bg-white text-slate-800">
                              #{optIdx + 1}
                            </option>
                          ))}
                        </select>
                        <span className="font-bold text-xs truncate text-slate-800 dark:text-slate-100">
                          {v.name}
                        </span>
                      </div>
                      <div className="text-[10px] text-slate-400 mt-1 pl-12">
                        {formatDuration(v.duration)} • {v.width}×{v.height} • {v.sizeMB} MB
                      </div>
                    </div>

                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() => moveVideo(idx, -1)}
                        disabled={idx === 0 || isMerging}
                        title="Đưa lên"
                        className="p-1.5 rounded-lg hover:bg-slate-200 dark:hover:bg-slate-800 disabled:opacity-30 cursor-pointer"
                      >
                        <ArrowUp className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => moveVideo(idx, 1)}
                        disabled={idx === videos.length - 1 || isMerging}
                        title="Đưa xuống"
                        className="p-1.5 rounded-lg hover:bg-slate-200 dark:hover:bg-slate-800 disabled:opacity-30 cursor-pointer"
                      >
                        <ArrowDown className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => removeVideo(v.id)}
                        disabled={isMerging}
                        title="Xóa"
                        className="p-1.5 rounded-lg text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/40 disabled:opacity-30 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Tùy chọn ghép */}
          <div className="space-y-3 pt-2 border-t border-slate-100 dark:border-slate-700">
            <div className="flex items-center gap-1.5 text-xs font-bold text-slate-700 dark:text-slate-200">
              <Sliders className="w-3.5 h-3.5 text-teal-600" />
              <span>Tùy chọn xuất Video</span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <div>
                <label className="block text-[11px] font-semibold text-slate-500 dark:text-slate-400 mb-1">
                  Độ phân giải
                </label>
                <select
                  value={resolution}
                  onChange={e => setResolution(e.target.value as ResolutionPreset)}
                  disabled={isMerging}
                  className="w-full px-3 py-2 rounded-xl text-xs bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700"
                >
                  <option value="match_first">Theo Video 1 (Khuyên dùng)</option>
                  <option value="hd_720">HD 720p (1280×720)</option>
                  <option value="fhd_1080">Full HD 1080p (1920×1080)</option>
                </select>
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-slate-500 dark:text-slate-400 mb-1">
                  Khớp khung hình
                </label>
                <select
                  value={fitMode}
                  onChange={e => setFitMode(e.target.value as FitMode)}
                  disabled={isMerging}
                  className="w-full px-3 py-2 rounded-xl text-xs bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700"
                >
                  <option value="contain">Giữ nguyên tỷ lệ (Nền đen)</option>
                  <option value="cover">Lấp đầy khung hình</option>
                </select>
              </div>
            </div>

            <div>
              <label className="block text-[11px] font-semibold text-slate-500 dark:text-slate-400 mb-1">
                Hiệu ứng chuyển cảnh
              </label>
              <div className="grid grid-cols-2 gap-2">
                {[
                  { id: 'none', label: 'Cắt thẳng (Nối liền)' },
                  { id: 'fade', label: 'Mờ dần (Fade 0.5s)' }
                ].map(opt => (
                  <button
                    key={opt.id}
                    type="button"
                    disabled={isMerging}
                    onClick={() => setTransition(opt.id as TransitionMode)}
                    className={`p-2 rounded-xl text-xs font-semibold border transition cursor-pointer ${
                      transition === opt.id
                        ? 'bg-teal-50 dark:bg-teal-950/40 border-teal-500 text-teal-800 dark:text-teal-200'
                        : 'bg-slate-50 dark:bg-slate-900 border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {error && (
            <div className="p-3 bg-red-50 dark:bg-red-900/30 border border-red-200 dark:border-red-800 rounded-xl flex items-center gap-2 text-red-700 dark:text-red-300 text-xs">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          {/* Nút nối video */}
          {!isMerging ? (
            <button
              type="button"
              onClick={handleMergeVideos}
              disabled={videos.length < 2}
              className="w-full py-3 px-4 rounded-2xl bg-teal-600 hover:bg-teal-700 text-white font-bold text-xs flex items-center justify-center gap-2 transition shadow-md shadow-teal-600/20 disabled:opacity-50 cursor-pointer"
            >
              <Scissors className="w-4 h-4" />
              <span>BẮT ĐẦU NỐI {videos.length >= 2 ? `${videos.length} VIDEO` : 'VIDEO'}</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={handleCancelMerge}
              className="w-full py-3 px-4 rounded-2xl bg-rose-600 hover:bg-rose-700 text-white font-bold text-xs flex items-center justify-center gap-2 transition cursor-pointer"
            >
              <XCircle className="w-4 h-4" />
              <span>Hủy nối video</span>
            </button>
          )}
        </div>

        {/* CỘT PHẢI: TIẾN ĐỘ & KẾT QUẢ VIDEO */}
        <div className="lg:col-span-7 space-y-5">
          {isMerging && (
            <div className="bg-white dark:bg-slate-800 p-6 rounded-3xl border border-teal-200 dark:border-teal-800 shadow-xs space-y-3">
              <div className="flex items-center justify-between text-xs font-bold text-teal-700 dark:text-teal-300">
                <span className="flex items-center gap-2">
                  <Loader2 className="w-4 h-4 animate-spin" />
                  {statusText || 'Đang xử lý nối video...'}
                </span>
                <span>{progress}%</span>
              </div>
              <div className="w-full h-3 rounded-full bg-slate-100 dark:bg-slate-900 overflow-hidden">
                <div
                  className="h-full bg-teal-600 transition-all duration-200 rounded-full"
                  style={{ width: `${progress}%` }}
                />
              </div>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                Lưu ý: Trình duyệt đang phát và ghi lại trực tiếp trên máy của bạn (100% offline, giữ nguyên âm thanh). Vui lòng giữ tab này mở cho đến khi hoàn tất.
              </p>
            </div>
          )}

          {mergedUrl ? (
            <div className="bg-white dark:bg-slate-800 p-6 rounded-3xl border border-slate-200 dark:border-slate-700 shadow-xs space-y-4 animate-fade-in">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2 text-emerald-700 dark:text-emerald-300 font-bold text-xs">
                  <CheckCircle2 className="w-4 h-4" />
                  <span>Video đã nối xong ({mergedSizeMB} MB • .{mergedExt})</span>
                </div>
                <a
                  href={mergedUrl}
                  download={`video_da_noi.${mergedExt}`}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-teal-600 hover:bg-teal-700 text-white font-bold text-xs shadow-sm transition"
                >
                  <Download className="w-4 h-4" />
                  <span>Tải xuống Video</span>
                </a>
              </div>

              <div className="rounded-2xl overflow-hidden bg-black border border-slate-200 dark:border-slate-700">
                <video src={mergedUrl} controls className="w-full max-h-[420px] mx-auto" />
              </div>
            </div>
          ) : (
            !isMerging && (
              <div className="bg-white dark:bg-slate-800 p-8 rounded-3xl border border-dashed border-slate-300 dark:border-slate-700 text-center min-h-[380px] flex flex-col items-center justify-center">
                <div className="w-14 h-14 rounded-2xl bg-teal-50 dark:bg-teal-900/30 text-teal-600 flex items-center justify-center mb-3">
                  <Play className="w-7 h-7" />
                </div>
                <h4 className="font-bold text-slate-700 dark:text-slate-200 text-sm">
                  Chưa có video nào được nối
                </h4>
                <p className="text-xs text-slate-400 mt-1 max-w-sm leading-relaxed">
                  Chọn ít nhất 2 video ở cột bên trái, sắp xếp thứ tự mong muốn rồi bấm <strong>"BẮT ĐẦU NỐI 2 VIDEO"</strong>. Quá trình xử lý diễn ra trực tiếp trên trình duyệt, không cần cài đặt thêm phần mềm.
                </p>
                <div className="mt-4 inline-flex items-center gap-1.5 text-[11px] text-teal-700 dark:text-teal-300 bg-teal-50 dark:bg-teal-950/40 px-3 py-1.5 rounded-full">
                  <Sparkles className="w-3.5 h-3.5" />
                  <span>Hoạt động 100% Offline & Giữ nguyên âm thanh gốc</span>
                </div>
              </div>
            )
          )}
        </div>
      </div>
    </div>
  );
}
