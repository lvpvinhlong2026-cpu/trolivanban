import React, { useState, useEffect, useRef } from 'react';
import {
  Volume2,
  Play,
  Pause,
  Square,
  Download,
  Loader2,
  Sparkles,
  AlertCircle,
  CheckCircle2,
  Trash2,
  Sliders,
  Mic,
} from 'lucide-react';
import { parseApiKeys } from '../utils/gemini';

interface Props {
  apiKey: string;
}

type TtsMode = 'vi_standard' | 'gemini' | 'browser';

const VI_NEURAL_VOICES = [
  { id: 'vi-VN-HoaiMyNeural', label: '🇻🇳 Hoài My (Nữ - Truyền cảm, tự nhiên)' },
  { id: 'vi-VN-NamMinhNeural', label: '🇻🇳 Nam Minh (Nam - Trầm ấm, chững chạc)' },
  { id: 'google-vi', label: '🇻🇳 Google Tiếng Việt (Nữ - Chuẩn cơ bản)' },
];

const GEMINI_VOICES = [
  { id: 'Kore', label: 'Kore (Nữ - Rõ ràng, chuẩn mực)' },
  { id: 'Aoede', label: 'Aoede (Nữ - Tự nhiên, nhẹ nhàng)' },
  { id: 'Zephyr', label: 'Zephyr (Nữ - Tươi sáng, truyền cảm)' },
  { id: 'Puck', label: 'Puck (Nam - Trẻ trung, năng động)' },
  { id: 'Charon', label: 'Charon (Nam - Trầm ấm, chững chạc)' },
  { id: 'Fenrir', label: 'Fenrir (Nam - Mạnh mẽ, dứt khoát)' },
];

const SAMPLE_TEXTS = [
  {
    label: 'Bài giảng Toán',
    text: 'Chào mừng các em đến với tiết học Toán hôm nay. Trong bài học này, chúng ta sẽ cùng tìm hiểu cách khảo sát sự biến thiên và vẽ đồ thị của hàm số bậc ba.',
  },
  {
    label: 'Thông báo học đường',
    text: 'Thông báo: Nhà trường tổ chức kỳ thi thử tốt nghiệp trung học phổ thông năm 2026 vào sáng thứ Bảy tuần này. Đề nghị các em học sinh có mặt đúng 7 giờ 15 phút tại phòng thi.',
  },
];

/**
 * Split long text into natural chunks (~180 chars) so browser speechSynthesis
 * never stalls on long Vietnamese paragraphs.
 */
function splitTextIntoChunks(raw: string, maxLen = 180): string[] {
  const cleaned = raw.replace(/\s+/g, ' ').trim();
  if (!cleaned) return [];
  const sentences = cleaned.split(/(?<=[.!?;:\n])\s+/);
  const chunks: string[] = [];
  let current = '';

  for (const s of sentences) {
    if ((current + ' ' + s).trim().length <= maxLen) {
      current = (current + ' ' + s).trim();
    } else {
      if (current) chunks.push(current);
      if (s.length <= maxLen) {
        current = s;
      } else {
        // Split very long sentence by commas or spaces
        const words = s.split(' ');
        let sub = '';
        for (const w of words) {
          if ((sub + ' ' + w).trim().length <= maxLen) {
            sub = (sub + ' ' + w).trim();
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
  return chunks;
}

/**
 * Wrap raw 16-bit PCM bytes (24kHz mono from Gemini TTS) into a standard .wav Blob
 */
function pcm16Base64ToWavBlob(base64Pcm: string, sampleRate = 24000): Blob {
  const binary = atob(base64Pcm);
  const pcmLen = binary.length;
  const wavBuffer = new ArrayBuffer(44 + pcmLen);
  const view = new DataView(wavBuffer);

  const writeStr = (offset: number, str: string) => {
    for (let i = 0; i < str.length; i++) {
      view.setUint8(offset + i, str.charCodeAt(i));
    }
  };

  writeStr(0, 'RIFF');
  view.setUint32(4, 36 + pcmLen, true);
  writeStr(8, 'WAVE');
  writeStr(12, 'fmt ');
  view.setUint32(16, 16, true); // PCM chunk size
  view.setUint16(20, 1, true); // PCM format
  view.setUint16(22, 1, true); // Mono
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * 2, true); // Byte rate
  view.setUint16(32, 2, true); // Block align
  view.setUint16(34, 16, true); // Bits per sample
  writeStr(36, 'data');
  view.setUint32(40, pcmLen, true);

  const bytes = new Uint8Array(wavBuffer, 44);
  for (let i = 0; i < pcmLen; i++) {
    bytes[i] = binary.charCodeAt(i);
  }

  return new Blob([wavBuffer], { type: 'audio/wav' });
}

export default function TextToSpeechTool({ apiKey }: Props) {
  const [mode, setMode] = useState<TtsMode>('vi_standard');
  const [text, setText] = useState<string>(SAMPLE_TEXTS[0].text);
  const [audioExt, setAudioExt] = useState<'mp3' | 'wav'>('mp3');
  const [viNeuralVoice, setViNeuralVoice] = useState<string>('vi-VN-HoaiMyNeural');
  const [viPitchHz, setViPitchHz] = useState<number>(0);

  // Browser Web Speech API states
  const [voices, setVoices] = useState<SpeechSynthesisVoice[]>([]);
  const [selectedVoiceURI, setSelectedVoiceURI] = useState<string>('');
  const [rate, setRate] = useState<number>(1.0);
  const [pitch, setPitch] = useState<number>(1.0);
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [isPaused, setIsPaused] = useState(false);
  const [chunkProgress, setChunkProgress] = useState<{ current: number; total: number } | null>(null);

  // Gemini TTS states
  const [geminiVoice, setGeminiVoice] = useState<string>('Kore');
  const [stylePrompt, setStylePrompt] = useState<string>('Đọc bằng giọng tiếng Việt chuẩn, rõ ràng, tự nhiên như giáo viên giảng bài');
  const [isGenerating, setIsGenerating] = useState(false);
  const [audioUrl, setAudioUrl] = useState<string | null>(null);

  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  const stopRequestedRef = useRef(false);

  // Load browser voices (prioritizing Vietnamese vi-VN)
  useEffect(() => {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;

    const loadVoices = () => {
      const all = window.speechSynthesis.getVoices();
      if (all.length === 0) return;

      const sorted = [...all].sort((a, b) => {
        const aVi = a.lang.toLowerCase().startsWith('vi') ? 0 : 1;
        const bVi = b.lang.toLowerCase().startsWith('vi') ? 0 : 1;
        if (aVi !== bVi) return aVi - bVi;
        return a.name.localeCompare(b.name);
      });

      setVoices(sorted);
      setSelectedVoiceURI((prev) => {
        if (prev && sorted.some((v) => v.voiceURI === prev)) return prev;
        const viVoice = sorted.find((v) => v.lang.toLowerCase().startsWith('vi'));
        return viVoice ? viVoice.voiceURI : sorted[0].voiceURI;
      });
    };

    loadVoices();
    window.speechSynthesis.onvoiceschanged = loadVoices;

    return () => {
      window.speechSynthesis.cancel();
    };
  }, []);

  useEffect(() => {
    return () => {
      if (audioUrl) URL.revokeObjectURL(audioUrl);
    };
  }, [audioUrl]);

  const handleBrowserSpeak = () => {
    if (!text.trim()) {
      setError('Vui lòng nhập văn bản tiếng Việt cần chuyển thành giọng nói.');
      return;
    }
    if (!('speechSynthesis' in window)) {
      setError('Trình duyệt hiện tại không hỗ trợ Web Speech API.');
      return;
    }

    setError('');
    setSuccess('');

    if (isPaused) {
      window.speechSynthesis.resume();
      setIsPaused(false);
      setIsSpeaking(true);
      return;
    }

    window.speechSynthesis.cancel();
    stopRequestedRef.current = false;

    const chunks = splitTextIntoChunks(text);
    if (chunks.length === 0) return;

    const chosenVoice = voices.find((v) => v.voiceURI === selectedVoiceURI);
    setIsSpeaking(true);
    setIsPaused(false);

    const speakNext = (idx: number) => {
      if (stopRequestedRef.current || idx >= chunks.length) {
        setIsSpeaking(false);
        setIsPaused(false);
        setChunkProgress(null);
        if (!stopRequestedRef.current && idx >= chunks.length) {
          setSuccess('Đã đọc xong toàn bộ văn bản.');
        }
        return;
      }

      setChunkProgress({ current: idx + 1, total: chunks.length });
      const utter = new SpeechSynthesisUtterance(chunks[idx]);
      if (chosenVoice) {
        utter.voice = chosenVoice;
        utter.lang = chosenVoice.lang || 'vi-VN';
      } else {
        utter.lang = 'vi-VN';
      }
      utter.rate = rate;
      utter.pitch = pitch;

      utter.onend = () => {
        if (!stopRequestedRef.current) {
          speakNext(idx + 1);
        }
      };
      utter.onerror = () => {
        if (!stopRequestedRef.current) {
          setIsSpeaking(false);
          setIsPaused(false);
          setChunkProgress(null);
          setError('Không thể phát giọng nói trên trình duyệt. Hãy thử chọn giọng khác hoặc dùng chế độ Tạo file âm thanh AI.');
        }
      };

      window.speechSynthesis.speak(utter);
    };

    speakNext(0);
  };

  const handleBrowserPause = () => {
    if (!('speechSynthesis' in window) || !isSpeaking) return;
    window.speechSynthesis.pause();
    setIsPaused(true);
  };

  const handleBrowserStop = () => {
    stopRequestedRef.current = true;
    if ('speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }
    setIsSpeaking(false);
    setIsPaused(false);
    setChunkProgress(null);
  };

  const handleGenerateViStandard = async () => {
    if (!text.trim()) {
      setError('Vui lòng nhập văn bản tiếng Việt cần đọc.');
      return;
    }
    setError('');
    setSuccess('');
    setIsGenerating(true);

    if (audioUrl) {
      URL.revokeObjectURL(audioUrl);
      setAudioUrl(null);
    }

    try {
      const res = await fetch('/api/tts-vi', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          text: text.trim(),
          speed: rate,
          voice: viNeuralVoice,
          pitch: viPitchHz,
          apiKey,
        }),
      });

      if (res.status === 404) {
        // Fallback: If user has Gemini API Key, automatically use Gemini TTS (works without backend restart/Vercel)
        if (parseApiKeys(apiKey).length > 0) {
          setIsGenerating(false);
          await handleGenerateGeminiAudio();
          return;
        }
        throw new Error(
          'Máy chủ chưa nhận route /api/tts-vi (HTTP 404). Vui lòng tắt cửa sổ chạy hiện tại và mở lại start.bat (hoặc nhập Gemini API Key ở Cài đặt góc trên phải để dùng Giọng AI Gemini).'
        );
      }

      if (!res.ok) {
        const errData = await res.json().catch(() => ({}));
        throw new Error(errData.error || `Lỗi tạo giọng nói (HTTP ${res.status}).`);
      }

      const engine = res.headers.get('X-Tts-Engine') || '';
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      setAudioExt(engine === 'gemini-fallback' ? 'wav' : 'mp3');
      setAudioUrl(url);
      if (engine === 'google-fallback') {
        setSuccess(
          'Máy chủ Microsoft Neural TTS tạm thời bị chặn nên đã tự động chuyển sang giọng Google Tiếng Việt (Nữ).'
        );
      } else if (engine === 'gemini-fallback') {
        setSuccess('Đã tạo giọng đọc Tiếng Việt bằng Gemini AI (.wav)!');
      } else {
        setSuccess('Đã tạo giọng đọc Tiếng Việt chuẩn! Đang sẵn sàng phát và tải về (.mp3).');
      }
    } catch (e: any) {
      setError(e?.message || 'Không thể tạo giọng nói Tiếng Việt. Hãy thử chuyển sang tab Giọng AI Gemini.');
    } finally {
      setIsGenerating(false);
    }
  };

  const handleGenerateGeminiAudio = async () => {
    if (!text.trim()) {
      setError('Vui lòng nhập văn bản tiếng Việt cần tạo giọng nói.');
      return;
    }
    const keys = parseApiKeys(apiKey);
    if (keys.length === 0) {
      setError('Vui lòng bấm vào Cài đặt ở góc trên bên phải để nhập Gemini API Key trước khi tạo file âm thanh.');
      return;
    }

    setError('');
    setSuccess('');
    setIsGenerating(true);

    if (audioUrl) {
      URL.revokeObjectURL(audioUrl);
      setAudioUrl(null);
    }

    const promptText = stylePrompt.trim()
      ? `${stylePrompt.trim()}:\n\n${text.trim()}`
      : text.trim();

    let lastErr = '';
    for (const key of keys) {
      try {
        const res = await fetch(
          `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash-preview-tts:generateContent?key=${encodeURIComponent(key)}`,
          {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              contents: [{ parts: [{ text: promptText }] }],
              generationConfig: {
                responseModalities: ['AUDIO'],
                speechConfig: {
                  voiceConfig: {
                    prebuiltVoiceConfig: {
                      voiceName: geminiVoice,
                    },
                  },
                },
              },
            }),
          }
        );

        if (!res.ok) {
          const errData = await res.json().catch(() => ({}));
          lastErr = errData?.error?.message || `Lỗi HTTP ${res.status}`;
          continue;
        }

        const data = await res.json();
        const inlineAudio = data?.candidates?.[0]?.content?.parts?.find((p: any) => p.inlineData)?.inlineData;
        if (!inlineAudio?.data) {
          lastErr = 'Mô hình không trả về dữ liệu âm thanh.';
          continue;
        }

        let blob: Blob;
        if (inlineAudio.mimeType && inlineAudio.mimeType.includes('wav')) {
          const bin = atob(inlineAudio.data);
          const bytes = new Uint8Array(bin.length);
          for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
          blob = new Blob([bytes], { type: 'audio/wav' });
        } else {
          blob = pcm16Base64ToWavBlob(inlineAudio.data, 24000);
        }

        const url = URL.createObjectURL(blob);
        setAudioExt('wav');
        setAudioUrl(url);
        setSuccess('Đã tạo file giọng nói tiếng Việt thành công! Bạn có thể nghe thử hoặc tải về máy.');
        setIsGenerating(false);
        return;
      } catch (e: any) {
        lastErr = e?.message || 'Lỗi kết nối đến Gemini TTS.';
      }
    }

    setIsGenerating(false);
    setError(lastErr || 'Không thể tạo giọng nói AI. Vui lòng thử lại hoặc dùng chế độ Đọc trực tiếp miễn phí.');
  };

  const viCount = voices.filter((v) => v.lang.toLowerCase().startsWith('vi')).length;

  return (
    <div className="space-y-6 max-w-5xl mx-auto animate-fade-in text-slate-800 dark:text-slate-100">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-200 dark:border-slate-800">
        <div>
          <h2 className="text-base sm:text-lg font-bold text-slate-800 dark:text-slate-100 flex items-center gap-2">
            <Volume2 size={20} className="text-teal-600 dark:text-teal-400" />
            <span>Chuyển Văn Bản Tiếng Việt Thành Giọng Nói (TTS)</span>
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Đọc trực tiếp miễn phí trên trình duyệt hoặc tạo file âm thanh AI (.wav) tải về chèn vào bài giảng / video
          </p>
        </div>

        <div className="flex items-center gap-1.5 bg-slate-100 dark:bg-slate-800 p-1 rounded-xl border border-slate-200 dark:border-slate-700 self-start flex-wrap">
          <button
            type="button"
            onClick={() => setMode('vi_standard')}
            className={`px-3 py-1.5 rounded-lg text-xs font-bold transition cursor-pointer ${
              mode === 'vi_standard'
                ? 'bg-white dark:bg-slate-700 text-teal-700 dark:text-teal-300 shadow-xs'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900'
            }`}
          >
            🇻🇳 Tiếng Việt chuẩn (Miễn phí)
          </button>
          <button
            type="button"
            onClick={() => setMode('gemini')}
            className={`flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-bold transition cursor-pointer ${
              mode === 'gemini'
                ? 'bg-white dark:bg-slate-700 text-indigo-700 dark:text-indigo-300 shadow-xs'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900'
            }`}
          >
            <Sparkles size={13} />
            Giọng AI Gemini (.wav)
          </button>
          <button
            type="button"
            onClick={() => setMode('browser')}
            className={`px-3 py-1.5 rounded-lg text-xs font-bold transition cursor-pointer ${
              mode === 'browser'
                ? 'bg-white dark:bg-slate-700 text-slate-800 dark:text-slate-200 shadow-xs'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900'
            }`}
          >
            Trình duyệt (Offline)
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Cột trái: Nhập văn bản */}
        <div className="lg:col-span-7 bg-white dark:bg-slate-800 p-5 rounded-3xl border border-slate-200 dark:border-slate-700 shadow-xs space-y-3 flex flex-col">
          <div className="flex items-center justify-between gap-2 flex-wrap">
            <span className="text-xs font-bold text-slate-700 dark:text-slate-200">
              Nội dung văn bản tiếng Việt ({text.length} ký tự)
            </span>
            <div className="flex items-center gap-1.5 flex-wrap">
              {SAMPLE_TEXTS.map((s) => (
                <button
                  key={s.label}
                  type="button"
                  onClick={() => setText(s.text)}
                  className="px-2.5 py-1 rounded-lg bg-slate-100 hover:bg-teal-50 dark:bg-slate-700 dark:hover:bg-teal-900/40 text-[11px] font-semibold text-slate-600 dark:text-slate-300 hover:text-teal-700 transition cursor-pointer"
                >
                  Mẫu: {s.label}
                </button>
              ))}
              <button
                type="button"
                onClick={() => setText('')}
                className="flex items-center gap-1 px-2.5 py-1 rounded-lg bg-rose-50 hover:bg-rose-100 dark:bg-rose-950/30 text-[11px] font-semibold text-rose-600 dark:text-rose-400 transition cursor-pointer"
              >
                <Trash2 size={12} /> Xóa
              </button>
            </div>
          </div>

          <textarea
            value={text}
            onChange={(e) => setText(e.target.value)}
            placeholder="Nhập hoặc dán đoạn văn bản tiếng Việt cần đọc thành giọng nói tại đây..."
            className="w-full flex-1 min-h-[280px] p-4 rounded-2xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-sm text-slate-800 dark:text-slate-100 leading-relaxed outline-none focus:ring-2 focus:ring-teal-500 resize-y"
          />
        </div>

        {/* Cột phải: Cấu hình giọng đọc & điều khiển */}
        <div className="lg:col-span-5 bg-white dark:bg-slate-800 p-5 rounded-3xl border border-slate-200 dark:border-slate-700 shadow-xs space-y-5">
          <div className="flex items-center gap-2 pb-2 border-b border-slate-100 dark:border-slate-700 text-xs font-bold text-slate-700 dark:text-slate-200">
            <Sliders size={15} className="text-teal-600" />
            <span>
              {mode === 'vi_standard'
                ? 'Giọng Tiếng Việt chuẩn (Mọi trình duyệt)'
                : mode === 'browser'
                ? 'Cấu hình giọng đọc trình duyệt'
                : 'Cấu hình giọng đọc Gemini AI'}
            </span>
          </div>

          {mode === 'vi_standard' ? (
            <div className="space-y-4">
              <div>
                <label className="block text-xs font-bold text-slate-600 dark:text-slate-300 mb-1.5">
                  Chọn giọng đọc Tiếng Việt truyền cảm
                </label>
                <select
                  value={viNeuralVoice}
                  onChange={(e) => setViNeuralVoice(e.target.value)}
                  disabled={isGenerating}
                  className="w-full px-3 py-2.5 rounded-xl text-xs bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 outline-none focus:ring-2 focus:ring-teal-500"
                >
                  {VI_NEURAL_VOICES.map((v) => (
                    <option key={v.id} value={v.id}>
                      {v.label}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <div className="flex justify-between text-xs font-semibold mb-1">
                  <span className="text-slate-600 dark:text-slate-300">Tốc độ đọc</span>
                  <span className="text-teal-600 font-bold">{rate.toFixed(2)}x</span>
                </div>
                <input
                  type="range"
                  min={0.75}
                  max={1.35}
                  step={0.05}
                  value={rate}
                  onChange={(e) => setRate(Number(e.target.value))}
                  disabled={isGenerating}
                  className="w-full accent-teal-600 cursor-pointer"
                />
              </div>

              {viNeuralVoice !== 'google-vi' && (
                <div>
                  <div className="flex justify-between text-xs font-semibold mb-1">
                    <span className="text-slate-600 dark:text-slate-300">Độ trầm / bổng (Ngữ điệu)</span>
                    <span className="text-teal-600 font-bold">
                      {viPitchHz > 0 ? `+${viPitchHz} Hz` : `${viPitchHz} Hz`}
                    </span>
                  </div>
                  <input
                    type="range"
                    min={-15}
                    max={15}
                    step={3}
                    value={viPitchHz}
                    onChange={(e) => setViPitchHz(Number(e.target.value))}
                    disabled={isGenerating}
                    className="w-full accent-teal-600 cursor-pointer"
                  />
                </div>
              )}

              <button
                type="button"
                onClick={handleGenerateViStandard}
                disabled={isGenerating || !text.trim()}
                className="w-full flex items-center justify-center gap-2 px-4 py-3 rounded-2xl bg-teal-600 hover:bg-teal-700 disabled:bg-slate-300 dark:disabled:bg-slate-700 text-white font-bold text-xs shadow-md shadow-teal-500/20 transition cursor-pointer disabled:cursor-not-allowed"
              >
                {isGenerating ? (
                  <>
                    <Loader2 size={15} className="animate-spin" />
                    Đang tạo giọng đọc Tiếng Việt...
                  </>
                ) : (
                  <>
                    <Play size={15} fill="currentColor" />
                    Đọc & Tạo file MP3 Tiếng Việt
                  </>
                )}
              </button>

              {audioUrl && (
                <div className="p-3.5 rounded-2xl bg-teal-50/70 dark:bg-teal-950/40 border border-teal-200 dark:border-teal-800 space-y-3">
                  <audio
                    src={audioUrl}
                    controls
                    autoPlay
                    onError={() => setError('Trình duyệt không phát được luồng âm thanh này. Hãy thử tạo lại hoặc dùng tab Giọng AI Gemini.')}
                    className="w-full h-9"
                  />
                  <a
                    href={audioUrl}
                    download={`giong_noi_tieng_viet_${Date.now()}.${audioExt}`}
                    className="w-full flex items-center justify-center gap-2 px-4 py-2 rounded-xl bg-green-600 hover:bg-green-700 text-white font-bold text-xs transition shadow-xs"
                  >
                    <Download size={14} />
                    Tải file âm thanh (.{audioExt})
                  </a>
                </div>
              )}
            </div>
          ) : mode === 'browser' ? (
            <div className="space-y-4">
              <div>
                <label className="block text-xs font-bold text-slate-600 dark:text-slate-300 mb-1.5">
                  Chọn giọng đọc ({viCount > 0 ? `${viCount} giọng Tiếng Việt` : 'Giọng hệ thống'})
                </label>
                <select
                  value={selectedVoiceURI}
                  onChange={(e) => setSelectedVoiceURI(e.target.value)}
                  className="w-full px-3 py-2.5 rounded-xl text-xs bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 outline-none focus:ring-2 focus:ring-teal-500"
                >
                  {voices.length === 0 ? (
                    <option value="">Đang tải danh sách giọng đọc...</option>
                  ) : (
                    voices.map((v) => (
                      <option key={v.voiceURI} value={v.voiceURI}>
                        {v.lang.toLowerCase().startsWith('vi') ? '🇻🇳 ' : ''}
                        {v.name} ({v.lang})
                      </option>
                    ))
                  )}
                </select>
                {viCount === 0 && voices.length > 0 && (
                  <p className="text-[11px] text-amber-600 dark:text-amber-400 mt-1.5">
                    Trình duyệt hiện chưa thấy giọng Tiếng Việt (<code>vi-VN</code>). Gợi ý: Mở bằng <strong>Microsoft Edge</strong> để có sẵn giọng <em>HoaiMy / NamMinh</em> rất tự nhiên, hoặc chuyển sang tab <strong>Tạo file âm thanh AI (.wav)</strong>.
                  </p>
                )}
              </div>

              <div>
                <div className="flex justify-between text-xs font-semibold mb-1">
                  <span className="text-slate-600 dark:text-slate-300">Tốc độ đọc</span>
                  <span className="text-teal-600 font-bold">{rate.toFixed(1)}x</span>
                </div>
                <input
                  type="range"
                  min={0.6}
                  max={1.8}
                  step={0.1}
                  value={rate}
                  onChange={(e) => setRate(Number(e.target.value))}
                  className="w-full accent-teal-600 cursor-pointer"
                />
              </div>

              <div>
                <div className="flex justify-between text-xs font-semibold mb-1">
                  <span className="text-slate-600 dark:text-slate-300">Cao độ giọng</span>
                  <span className="text-teal-600 font-bold">{pitch.toFixed(1)}</span>
                </div>
                <input
                  type="range"
                  min={0.7}
                  max={1.4}
                  step={0.1}
                  value={pitch}
                  onChange={(e) => setPitch(Number(e.target.value))}
                  className="w-full accent-teal-600 cursor-pointer"
                />
              </div>

              {chunkProgress && (
                <div className="p-3 rounded-xl bg-teal-50 dark:bg-teal-950/40 border border-teal-200 dark:border-teal-800 text-xs font-semibold text-teal-700 dark:text-teal-300 flex items-center justify-between">
                  <span>Đang đọc đoạn {chunkProgress.current}/{chunkProgress.total}...</span>
                  <Volume2 size={15} className="animate-pulse" />
                </div>
              )}

              <div className="flex items-center gap-2 pt-2">
                <button
                  type="button"
                  onClick={handleBrowserSpeak}
                  className="flex-1 flex items-center justify-center gap-2 px-4 py-3 rounded-2xl bg-teal-600 hover:bg-teal-700 text-white font-bold text-xs shadow-md shadow-teal-500/20 transition cursor-pointer"
                >
                  <Play size={15} fill="currentColor" />
                  {isPaused ? 'Đọc tiếp' : isSpeaking ? 'Đọc lại' : 'Đọc ngay'}
                </button>

                {isSpeaking && !isPaused && (
                  <button
                    type="button"
                    onClick={handleBrowserPause}
                    className="px-4 py-3 rounded-2xl bg-amber-500 hover:bg-amber-600 text-white font-bold text-xs transition cursor-pointer flex items-center gap-1.5"
                  >
                    <Pause size={15} /> Tạm dừng
                  </button>
                )}

                {(isSpeaking || isPaused) && (
                  <button
                    type="button"
                    onClick={handleBrowserStop}
                    className="px-4 py-3 rounded-2xl bg-rose-500 hover:bg-rose-600 text-white font-bold text-xs transition cursor-pointer flex items-center gap-1.5"
                  >
                    <Square size={14} fill="currentColor" /> Dừng
                  </button>
                )}
              </div>
            </div>
          ) : (
            <div className="space-y-4">
              <div>
                <label className="block text-xs font-bold text-slate-600 dark:text-slate-300 mb-1.5">
                  Chọn giọng đọc AI
                </label>
                <select
                  value={geminiVoice}
                  onChange={(e) => setGeminiVoice(e.target.value)}
                  disabled={isGenerating}
                  className="w-full px-3 py-2.5 rounded-xl text-xs bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 outline-none focus:ring-2 focus:ring-indigo-500"
                >
                  {GEMINI_VOICES.map((v) => (
                    <option key={v.id} value={v.id}>
                      {v.label}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-600 dark:text-slate-300 mb-1.5">
                  Phong cách đọc (tùy chọn)
                </label>
                <input
                  type="text"
                  value={stylePrompt}
                  onChange={(e) => setStylePrompt(e.target.value)}
                  disabled={isGenerating}
                  placeholder="Ví dụ: Đọc chậm rãi, truyền cảm..."
                  className="w-full px-3 py-2 rounded-xl text-xs bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 outline-none focus:ring-2 focus:ring-indigo-500"
                />
              </div>

              <button
                type="button"
                onClick={handleGenerateGeminiAudio}
                disabled={isGenerating || !text.trim()}
                className="w-full flex items-center justify-center gap-2 px-4 py-3 rounded-2xl bg-indigo-600 hover:bg-indigo-700 disabled:bg-slate-300 dark:disabled:bg-slate-700 text-white font-bold text-xs shadow-md shadow-indigo-500/20 transition cursor-pointer disabled:cursor-not-allowed"
              >
                {isGenerating ? (
                  <>
                    <Loader2 size={15} className="animate-spin" />
                    Đang tạo giọng nói AI...
                  </>
                ) : (
                  <>
                    <Mic size={15} />
                    Tạo file giọng nói (.wav)
                  </>
                )}
              </button>

              {audioUrl && (
                <div className="p-3.5 rounded-2xl bg-indigo-50/70 dark:bg-indigo-950/40 border border-indigo-200 dark:border-indigo-800 space-y-3">
                  <audio
                    src={audioUrl}
                    controls
                    autoPlay
                    onError={() => setError('Trình duyệt không phát được luồng âm thanh này. Hãy thử tạo lại hoặc dùng tab Giọng AI Gemini.')}
                    className="w-full h-9"
                  />
                  <a
                    href={audioUrl}
                    download={`giong_noi_tieng_viet_${Date.now()}.${audioExt}`}
                    className="w-full flex items-center justify-center gap-2 px-4 py-2 rounded-xl bg-green-600 hover:bg-green-700 text-white font-bold text-xs transition shadow-xs"
                  >
                    <Download size={14} />
                    Tải file âm thanh (.{audioExt})
                  </a>
                </div>
              )}
            </div>
          )}

          {error && (
            <div className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-800 text-rose-600 dark:text-rose-400 text-xs flex items-start gap-2">
              <AlertCircle size={15} className="shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          {success && (
            <div className="p-3 rounded-xl bg-green-50 dark:bg-green-950/30 border border-green-200 dark:border-green-800 text-green-700 dark:text-green-400 text-xs flex items-start gap-2">
              <CheckCircle2 size={15} className="shrink-0 mt-0.5" />
              <span>{success}</span>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
