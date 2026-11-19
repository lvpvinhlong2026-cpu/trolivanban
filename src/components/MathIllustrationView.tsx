import React, { useState, useRef } from 'react';
import {
  Compass,
  Sparkles,
  Copy,
  Check,
  ExternalLink,
  Upload,
  Image as ImageIcon,
  Loader2,
  AlertCircle,
  RotateCcw,
  Download,
  Lightbulb,
  Maximize2,
  Layers,
  Ruler,
  HelpCircle,
  Eye,
  Camera,
  CheckCircle2
} from 'lucide-react';
import { callGeminiAI, callGeminiWithFiles } from '../utils/gemini';

interface Props {
  apiKey: string;
  model: string;
}

const MATH_PRESETS = [
  {
    title: 'Đo chiều cao tòa tháp (Lượng giác bóng nắng)',
    icon: '🏢',
    subject: 'Toán 10 & 11 - Hệ thức lượng trong tam giác',
    text: 'Một người đứng cách chân một tòa tháp hiện đại một khoảng 40m trên mặt đất bằng phẳng. Người đó dùng giác kế đo được góc nâng từ điểm đặt mắt đến đỉnh tòa tháp là 42 độ. Biết chiều cao từ mặt đất đến mắt người quan sát là 1.6m. Hãy vẽ bức tranh minh họa người quan sát, tòa tháp, bóng nắng và góc nâng 42 độ rõ ràng.'
  },
  {
    title: 'Hải đăng & Con tàu trên biển (Góc hạ 30°)',
    icon: '🚢',
    subject: 'Toán 9 & 10 - Góc nâng, góc hạ trong thực tế',
    text: 'Từ trên đỉnh ngọn hải đăng trắng cao 65m đứng sừng sững bên bờ biển đá, người lính canh hải đăng nhìn thấy một con tàu đánh cá đang trôi trên mặt biển với góc hạ 30 độ. Hãy minh họa ngọn hải đăng bên bờ đại dương mênh mông, con tàu ở phía xa và đường dóng thị giác với góc hạ 30 độ.'
  },
  {
    title: 'Cầu vòm Parabol bắc qua sông (Hàm số bậc 2)',
    icon: '🌉',
    subject: 'Toán 10 - Ứng dụng Parabol trong kiến trúc',
    text: 'Một cây cầu hiện đại bắc qua một dòng sông lớn có khung vòm chịu lực dạng hình Parabol tuyệt đẹp. Khoảng cách giữa hai chân vòm cầu trên mặt đất là 120m. Điểm cao nhất của đỉnh vòm cầu cách mặt sàn cầu 24m. Hãy minh họa cây cầu với ánh sáng ban ngày rực rỡ, phản chiếu xuống mặt nước sông.'
  },
  {
    title: 'Lều bạt chóp tứ giác đều (Hình học không gian)',
    icon: '🎪',
    subject: 'Toán 8, 11 & 12 - Thể tích & Diện tích xung quanh',
    text: 'Một chiếc lều cắm trại hiện đại dựng trên bãi cỏ xanh có hình dạng hình chóp tứ giác đều S.ABCD. Đáy ABCD là hình vuông cạnh 3.2m, đỉnh lều S cao 2.2m so với tâm đáy. Hãy minh họa chiếc lều giữa khung cảnh thiên nhiên dã ngoại tươi đẹp, thấy rõ 4 mái tam giác cân.'
  },
  {
    title: 'Vườn hoa Elip công viên (Tích phân tính diện tích)',
    icon: '🌸',
    subject: 'Toán 12 - Ứng dụng tích phân trong thực tế',
    text: 'Một khu vườn hoa nghệ thuật trong công viên có hình dạng một đường Elip lớn với trục lớn dài 24m và trục nhỏ 14m. Phần dải trung tâm trồng hoa tulip rực rỡ, hai bên lát đá cuội và cỏ xanh uốn lượn. Hãy minh họa góc nhìn từ trên cao (Flycam / Aerial view).'
  },
  {
    title: 'Chuyển động ô tô hãm phanh (Đạo hàm & Vận tốc)',
    icon: '🚗',
    subject: 'Toán 11 & 12 - Ý nghĩa vật lý của Đạo hàm',
    text: 'Một chiếc xe hơi thể thao đang chạy trên đường cao tốc với vận tốc 72 km/h thì người lái xe phát hiện chướng ngại vật ở phía xa và đạp phanh, xe giảm tốc đều để dừng lại an toàn trước vạch dừng. Hãy minh họa chiếc xe trên đường cao tốc với hiệu ứng vệt chuyển động và khoảng cách phanh an toàn.'
  }
];

export default function MathIllustrationView({ apiKey, model }: Props) {
  const [problemText, setProblemText] = useState('');
  const [mathStyle, setMathStyle] = useState<'realistic_3d' | 'technical_blueprint' | 'flat_vector' | 'pixar_3d'>('realistic_3d');
  const [aspectRatio, setAspectRatio] = useState<'landscape_16_9' | 'standard_4_3' | 'square_1_1'>('landscape_16_9');
  const [includeDimensionLines, setIncludeDimensionLines] = useState(true);
  
  // OCR từ ảnh đề bài
  const [uploadedImageBase64, setUploadedImageBase64] = useState<string | null>(null);
  const [isOcrReading, setIsOcrReading] = useState(false);
  const imageInputRef = useRef<HTMLInputElement>(null);

  // Kết quả Prompt
  const [designConcept, setDesignConcept] = useState('');
  const [promptVi, setPromptVi] = useState('');
  const [promptEn, setPromptEn] = useState('');
  const [previewImageUrls, setPreviewImageUrls] = useState<string[]>([]);
  
  // State quá trình
  const [isGenerating, setIsGenerating] = useState(false);
  const [error, setError] = useState('');
  const [copiedVi, setCopiedVi] = useState(false);
  const [copiedEn, setCopiedEn] = useState(false);

  // Xử lý upload ảnh đề bài
  const handleImageFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = () => {
      const base64 = reader.result as string;
      setUploadedImageBase64(base64);
    };
    reader.readAsDataURL(file);
  };

  // OCR bóc tách đề bài từ ảnh
  const handleOcrRead = async () => {
    if (!uploadedImageBase64) return;
    setIsOcrReading(true);
    setError('');

    try {
      const ocrPrompt = 'Bạn là chuyên gia số hóa đề thi. Hãy đọc kỹ hình ảnh bài toán này và bóc tách nguyên văn nội dung đề bài (bao gồm số liệu, kích thước, giả thiết) thành văn bản thuần túy. KHÔNG giải bài toán, chỉ trích xuất đúng đề bài:';
      const extracted = await callGeminiAI(ocrPrompt, model || 'gemini-2.0-flash', uploadedImageBase64);
      if (extracted && extracted.trim()) {
        setProblemText(extracted.trim());
      } else {
        throw new Error('Không đọc được nội dung chữ từ ảnh.');
      }
    } catch (err: any) {
      setError(err.message || 'Lỗi khi đọc chữ từ ảnh bài toán.');
    } finally {
      setIsOcrReading(false);
    }
  };

  // Sinh Prompt minh họa toán
  const handleGeneratePrompt = async () => {
    if (!problemText.trim()) {
      setError('Vui lòng nhập nội dung đề bài toán thực tế hoặc chọn một mẫu gợi ý bên trên.');
      return;
    }

    setIsGenerating(true);
    setError('');
    setDesignConcept('');
    setPromptVi('');
    setPromptEn('');
    setPreviewImageUrls([]);

    try {
      let styleDesc = '';
      if (mathStyle === 'realistic_3d') {
        styleDesc = 'PHONG CÁCH 3D CHÂN THỰC (Photorealistic / Cinematic Photography): Bối cảnh ngoài đời thực chân thực, ánh sáng ban ngày tự nhiên, sắc nét từng chi tiết vật thể, chiều sâu trường ảnh (depth of field) chuẩn mực.';
      } else if (mathStyle === 'technical_blueprint') {
        styleDesc = 'PHONG CÁCH BẢN VẼ KỸ THUẬT SƯ PHẠM (Architectural / Engineering Blueprint): Tông màu xanh navy kỹ thuật hoặc giấy can kẻ ô ly, có các đường nét phác họa kiến trúc thanh mảnh, mũi tên đo kích thước rõ ràng, khoa học.';
      } else if (mathStyle === 'flat_vector') {
        styleDesc = 'PHONG CÁCH ĐỒ HỌA PHẲNG HIỆN ĐẠI (Modern Flat Vector / Isometric): Màu sắc tươi sáng, các khối hình rõ ràng, trang nhã, rất phù hợp chèn vào slide bài giảng PowerPoint hoặc đề kiểm tra.';
      } else {
        styleDesc = 'PHONG CÁCH HOẠT HÌNH 3D PIXAR (3D Animation / Pixar Style): Nhân vật và khung cảnh 3D tròn trịa, biểu cảm sinh động, ánh sáng ấm áp, tạo sự hứng thú khám phá khoa học cho học sinh.';
      }

      let ratioText = 'TỶ LỆ KHUNG HÌNH 16:9 (Ngang - Trình chiếu slide)';
      let arTag = '--ar 16:9';
      if (aspectRatio === 'standard_4_3') {
        ratioText = 'TỶ LỆ KHUNG HÌNH 4:3 (Tiêu chuẩn đề thi & giáo án)';
        arTag = '--ar 4:3';
      } else if (aspectRatio === 'square_1_1') {
        ratioText = 'TỶ LỆ KHUNG HÌNH 1:1 (Hình vuông)';
        arTag = '--ar 1:1';
      }

      const promptToAi = `Bạn là Chuyên gia Đồ họa Sư phạm Toán học và Kỹ thuật Prompt Engineering hàng đầu theo chương trình GDPT 2018 (Việt Nam).
Nhiệm vụ của bạn: Hãy phân tích kỹ đề bài toán thực tế sau và viết ra bản câu lệnh (Prompt) chất lượng cao nhất để AI vẽ tranh tạo ra bức tranh minh họa trực quan, chuẩn xác, giàu tính giáo dục cho bài toán này.

NỘI DUNG ĐỀ BÀI TOÁN THỰC TẾ:
"""
${problemText}
"""

CẤU HÌNH YÊU CẦU:
- ${styleDesc}
- ${ratioText}
- YẾU TỐ HÌNH HỌC & ĐO ĐẠC: ${includeDimensionLines ? 'BẮT BUỘC chỉ đạo AI mô tả các đường dóng nét đứt (dashed guidelines), các mũi tên đo kích thước khoảng cách, góc nâng/góc hạ (ký hiệu góc alpha hoặc độ) một cách tinh tế để học sinh dễ dàng liên hệ với các công thức toán học.' : 'Tập trung vào cảnh quan thiên nhiên thực tế sống động, không hiển thị các đường vẽ đo đạc.'}
- QUY TẮC CHỐNG LỖI AI VẼ TRANH: TUYỆT ĐỐI không in các đoạn văn bản dài hay chữ viết phức tạp lên ảnh vì AI dễ bị lỗi chính tả méo chữ. Chỉ tập trung vào phối cảnh, cấu trúc hình học của vật thể (tam giác vuông, parabol, hình chóp, khối trụ...), ánh sáng và bố cục tỷ lệ chuẩn xác.

HÃY XUẤT RA KẾT QUẢ ĐÚNG 3 PHẦN THEO ĐỊNH DẠNG SAU:

[PHẦN 1: Ý TƯỞNG BỐ CỤC TOÁN HỌC & SƯ PHẠM]
(Mô tả ngắn gọn bằng tiếng Việt: Bài toán thuộc chủ đề hình học/đại số nào, đối tượng trung tâm cần làm nổi bật, góc đặt máy ảnh (camera angle: góc nghiêng, tầm mắt ngang, hay flycam từ trên cao) và bố cục để làm rõ bản chất toán học của bài toán).

[PHẦN 2: CÂU LỆNH PROMPT TIẾNG VIỆT] (Dùng để copy dán trực tiếp vào Google Gemini, Canva Magic Media, ChatGPT):
(Một đoạn văn prompt tiếng Việt hoàn chỉnh, miêu tả chi tiết đối tượng, bối cảnh thực tế, ánh sáng, góc nhìn, tỷ lệ tương quan để AI tạo ra bức ảnh minh họa sư phạm tuyệt đẹp).

[PHẦN 3: CÂU LỆNH PROMPT TIẾNG ANH CHUYÊN NGHIỆP] (Dùng để copy dán vào Midjourney, DALL-E 3, Flux, Bing Image Creator):
(Đoạn prompt tiếng Anh tối ưu hóa đỉnh cao với các thuật ngữ chuyên ngành đồ họa: highly detailed mathematical real-world visualization, realistic perspective, architectural engineering precision, educational clarity, volumetric daylight, 8k resolution, award-winning illustration ${arTag} --no distorted text, blurry labels, messy gibberish).`;

      const fullText = await callGeminiAI(promptToAi, model || 'gemini-2.0-flash');

      const part1Match = fullText.match(/\[PHẦN 1:?[^\]]*\]([\s\S]*?)(?=\[PHẦN 2|$)/i);
      const part2Match = fullText.match(/\[PHẦN 2:?[^\]]*\]([\s\S]*?)(?=\[PHẦN 3|$)/i);
      const part3Match = fullText.match(/\[PHẦN 3:?[^\]]*\]([\s\S]*?)$/i);

      setDesignConcept(part1Match ? part1Match[1].trim() : '');
      const vi = part2Match ? part2Match[1].trim() : fullText.trim();
      const en = part3Match ? part3Match[1].trim() : '';

      setPromptVi(vi);
      setPromptEn(en);

      // Tạo preview ảnh nhanh qua Pollinations Flux
      if (en) {
        const cleanEn = en.replace(/--ar\s+\d+:\d+/g, '').replace(/--no.*$/g, '').slice(0, 320);
        const encoded = encodeURIComponent(cleanEn);
        const seed1 = Math.floor(Math.random() * 100000);
        const seed2 = Math.floor(Math.random() * 100000);
        const w = aspectRatio === 'landscape_16_9' ? 640 : (aspectRatio === 'standard_4_3' ? 512 : 512);
        const h = aspectRatio === 'landscape_16_9' ? 360 : (aspectRatio === 'standard_4_3' ? 384 : 512);

        setPreviewImageUrls([
          `https://image.pollinations.ai/prompt/${encoded}?nologo=true&seed=${seed1}&width=${w}&height=${h}&model=flux`,
          `https://image.pollinations.ai/prompt/${encoded}?nologo=true&seed=${seed2}&width=${w}&height=${h}&model=flux`
        ]);
      }

    } catch (err: any) {
      setError(err.message || 'Lỗi khi tạo prompt minh họa bài toán thực tế.');
    } finally {
      setIsGenerating(false);
    }
  };

  const copyToClipboard = (text: string, type: 'vi' | 'en') => {
    navigator.clipboard.writeText(text);
    if (type === 'vi') {
      setCopiedVi(true);
      setTimeout(() => setCopiedVi(false), 2000);
    } else {
      setCopiedEn(true);
      setTimeout(() => setCopiedEn(false), 2000);
    }
  };

  return (
    <div className="space-y-6 max-w-6xl mx-auto animate-fade-in text-slate-800 dark:text-slate-100">
      
      {/* 1. MẪU BÀI TOÁN THỰC TẾ CHUẨN MỰC (1-CLICK PRESETS) */}
      <div className="bg-white dark:bg-slate-800 p-5 rounded-3xl border border-slate-200 dark:border-slate-700 shadow-xs">
        <div className="flex items-center justify-between mb-3">
          <div className="flex items-center gap-2">
            <span className="text-xs font-bold uppercase tracking-wider text-teal-700 dark:text-teal-400 bg-teal-50 dark:bg-teal-900/40 px-2.5 py-1 rounded-full border border-teal-200 dark:border-teal-800 flex items-center gap-1.5">
              <Compass className="w-3.5 h-3.5" />
              Mẫu Bài Toán Thực Tế Điển Hình (GDPT 2018)
            </span>
          </div>
          <span className="text-[11px] text-slate-400">Bấm 1-Click để nạp nhanh đề bài mẫu</span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
          {MATH_PRESETS.map((preset, index) => (
            <button
              key={index}
              type="button"
              onClick={() => {
                setProblemText(preset.text);
                setError('');
              }}
              className="text-left p-3 rounded-2xl bg-slate-50 dark:bg-slate-900/60 border border-slate-200/80 dark:border-slate-700/80 hover:border-teal-400 dark:hover:border-teal-500 hover:bg-teal-50/40 dark:hover:bg-teal-950/20 transition group flex flex-col justify-between"
            >
              <div>
                <div className="flex items-center gap-2 font-bold text-xs text-slate-800 dark:text-slate-200 group-hover:text-teal-600 dark:group-hover:text-teal-400">
                  <span className="text-base">{preset.icon}</span>
                  <span>{preset.title}</span>
                </div>
                <div className="text-[10px] text-teal-600 dark:text-teal-400 mt-1 font-semibold">
                  {preset.subject}
                </div>
                <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1.5 line-clamp-2 leading-relaxed">
                  {preset.text}
                </p>
              </div>
              <div className="mt-2 text-[10px] font-bold text-teal-600 dark:text-teal-400 flex items-center gap-1">
                <span>Áp dụng mẫu này</span>
                <span className="transition-transform group-hover:translate-x-1">→</span>
              </div>
            </button>
          ))}
        </div>
      </div>

      {/* 2. KHU VỰC THAO TÁC CHÍNH */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        
        {/* CỘT TRÁI: FORM NHẬP THÔNG TIN */}
        <div className="lg:col-span-5 bg-white dark:bg-slate-800 p-6 rounded-3xl border border-slate-200 dark:border-slate-700 shadow-xs space-y-5">
          <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-700">
            <span className="font-bold text-sm text-slate-800 dark:text-slate-100 flex items-center gap-2">
              <Ruler className="w-4 h-4 text-teal-600 dark:text-teal-400" />
              Nội Dung Đề Bài & Phong Cách Vẽ
            </span>
          </div>

          {/* Ô nhập đề bài */}
          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-200">
                Nội dung bài toán thực tế <span className="text-rose-500">*</span>
              </label>
              <button
                type="button"
                onClick={() => setProblemText('')}
                className="text-[11px] text-slate-400 hover:text-slate-600 dark:hover:text-slate-300"
              >
                Xóa nội dung
              </button>
            </div>
            <textarea
              rows={5}
              value={problemText}
              onChange={e => setProblemText(e.target.value)}
              placeholder="Dán nội dung đề bài toán thực tế vào đây (Ví dụ: Một người đứng cách ngọn hải đăng 50m nhìn lên đỉnh với góc nâng 45 độ...)"
              className="w-full px-3.5 py-2.5 rounded-xl text-xs bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 focus:outline-none focus:ring-2 focus:ring-teal-500 text-slate-800 dark:text-slate-100 placeholder-slate-400 leading-relaxed"
            />
          </div>

          {/* Tải ảnh đề bài từ SGK / Đề thi để OCR */}
          <div className="p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-900/60 border border-dashed border-slate-300 dark:border-slate-700 space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-slate-700 dark:text-slate-300 flex items-center gap-1.5">
                <Camera className="w-3.5 h-3.5 text-teal-600 dark:text-teal-400" />
                Hoặc tải ảnh đề bài từ SGK / Đề thi
              </span>
              {uploadedImageBase64 && (
                <button
                  type="button"
                  onClick={() => setUploadedImageBase64(null)}
                  className="text-[11px] text-rose-500 hover:underline"
                >
                  Xóa ảnh
                </button>
              )}
            </div>

            <input
              type="file"
              ref={imageInputRef}
              accept="image/*"
              onChange={handleImageFileChange}
              className="hidden"
            />

            {!uploadedImageBase64 ? (
              <button
                type="button"
                onClick={() => imageInputRef.current?.click()}
                className="w-full py-2.5 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-700 flex items-center justify-center gap-2 transition"
              >
                <Upload className="w-3.5 h-3.5 text-slate-400" />
                <span>Chọn ảnh đề bài (.png, .jpg)</span>
              </button>
            ) : (
              <div className="space-y-2">
                <div className="relative rounded-xl overflow-hidden max-h-32 border border-slate-200 dark:border-slate-700 bg-black/5">
                  <img src={uploadedImageBase64} alt="Đề bài" className="w-full h-auto object-contain max-h-32" />
                </div>
                <button
                  type="button"
                  onClick={handleOcrRead}
                  disabled={isOcrReading}
                  className="w-full py-2 rounded-xl bg-teal-600 hover:bg-teal-700 text-white font-bold text-xs flex items-center justify-center gap-2 transition shadow-xs disabled:opacity-50"
                >
                  {isOcrReading ? (
                    <>
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      <span>AI đang bóc tách chữ từ ảnh...</span>
                    </>
                  ) : (
                    <>
                      <Sparkles className="w-3.5 h-3.5" />
                      <span>Đọc & Bóc tách đề bài vào ô văn bản</span>
                    </>
                  )}
                </button>
              </div>
            )}
          </div>

          {/* Chọn phong cách vẽ */}
          <div className="space-y-1.5">
            <label className="block text-xs font-bold text-slate-700 dark:text-slate-200">
              Phong cách tranh minh họa
            </label>
            <div className="grid grid-cols-2 gap-2">
              {[
                { id: 'realistic_3d', label: '3D Chân thực', sub: 'Ảnh chụp đời thực sắc nét' },
                { id: 'technical_blueprint', label: 'Bản vẽ Kỹ thuật', sub: 'Blueprint có thước đo & góc' },
                { id: 'flat_vector', label: 'Đồ họa Phẳng', sub: 'Flat Vector hiện đại cho slide' },
                { id: 'pixar_3d', label: 'Hoạt hình 3D Pixar', sub: 'Sinh động, thân thiện học sinh' },
              ].map(st => (
                <button
                  key={st.id}
                  type="button"
                  onClick={() => setMathStyle(st.id as any)}
                  className={`p-2.5 rounded-xl text-left border transition ${
                    mathStyle === st.id
                      ? 'bg-teal-50 dark:bg-teal-950/40 border-teal-500 text-teal-800 dark:text-teal-200 ring-1 ring-teal-500/30'
                      : 'bg-slate-50 dark:bg-slate-900 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-100'
                  }`}
                >
                  <div className="font-bold text-xs">{st.label}</div>
                  <div className="text-[10px] text-slate-400 mt-0.5">{st.sub}</div>
                </button>
              ))}
            </div>
          </div>

          {/* Tỷ lệ khung hình */}
          <div className="space-y-1.5">
            <label className="block text-xs font-bold text-slate-700 dark:text-slate-200">
              Tỷ lệ khung hình
            </label>
            <div className="grid grid-cols-3 gap-2">
              {[
                { id: 'landscape_16_9', label: '16 : 9', sub: 'PowerPoint / Slide' },
                { id: 'standard_4_3', label: '4 : 3', sub: 'Tài liệu & Đề thi' },
                { id: 'square_1_1', label: '1 : 1', sub: 'Hình vuông' },
              ].map(ar => (
                <button
                  key={ar.id}
                  type="button"
                  onClick={() => setAspectRatio(ar.id as any)}
                  className={`p-2 rounded-xl text-center border transition ${
                    aspectRatio === ar.id
                      ? 'bg-teal-50 dark:bg-teal-950/40 border-teal-500 text-teal-800 dark:text-teal-200 font-bold'
                      : 'bg-slate-50 dark:bg-slate-900 border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300'
                  }`}
                >
                  <div className="text-xs">{ar.label}</div>
                  <div className="text-[10px] text-slate-400 mt-0.5">{ar.sub}</div>
                </button>
              ))}
            </div>
          </div>

          {/* Tùy chọn sư phạm */}
          <div className="pt-2 border-t border-slate-100 dark:border-slate-700">
            <label className="flex items-center gap-2 cursor-pointer text-xs font-medium text-slate-700 dark:text-slate-300">
              <input
                type="checkbox"
                checked={includeDimensionLines}
                onChange={e => setIncludeDimensionLines(e.target.checked)}
                className="w-4 h-4 text-teal-600 rounded-sm focus:ring-teal-500"
              />
              <span>Vẽ kèm các đường dóng kích thước, chiều cao & góc α toán học</span>
            </label>
          </div>

          {/* Thông báo lỗi nếu có */}
          {error && (
            <div className="p-3 bg-red-50 dark:bg-red-900/30 border border-red-200 dark:border-red-800 rounded-xl flex items-center gap-2 text-red-700 dark:text-red-300 text-xs">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          {/* NÚT TẠO PROMPT */}
          <button
            type="button"
            onClick={handleGeneratePrompt}
            disabled={isGenerating}
            className="w-full py-3 px-4 rounded-2xl bg-teal-600 hover:bg-teal-700 active:scale-[0.99] text-white font-bold text-xs flex items-center justify-center gap-2 transition shadow-md shadow-teal-600/20 disabled:opacity-50 cursor-pointer"
          >
            {isGenerating ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                <span>AI đang phân tích bài toán & viết prompt...</span>
              </>
            ) : (
              <>
                <Sparkles className="w-4 h-4" />
                <span>TẠO CÂU LỆNH PROMPT AI MINH HỌA</span>
              </>
            )}
          </button>
        </div>

        {/* CỘT PHẢI: KẾT QUẢ PROMPT & PREVIEW */}
        <div className="lg:col-span-7 space-y-5">
          {promptVi || promptEn ? (
            <div className="space-y-5 animate-fade-in">
              
              {/* Phân tích cấu trúc sư phạm */}
              {designConcept && (
                <div className="bg-white dark:bg-slate-800 p-5 rounded-3xl border border-slate-200 dark:border-slate-700 shadow-xs">
                  <div className="flex items-center gap-2 text-teal-600 dark:text-teal-400 font-bold text-xs mb-2">
                    <Lightbulb className="w-4 h-4" />
                    <span>PHÂN TÍCH BỐ CỤC TOÁN HỌC & SƯ PHẠM</span>
                  </div>
                  <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed whitespace-pre-wrap">
                    {designConcept}
                  </p>
                </div>
              )}

              {/* Thẻ Prompt Tiếng Anh (Cho Midjourney, DALL-E, Flux) */}
              <div className="bg-white dark:bg-slate-800 p-5 rounded-3xl border border-slate-200 dark:border-slate-700 shadow-xs space-y-3">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <span className="w-2.5 h-2.5 rounded-full bg-indigo-500"></span>
                    <span className="font-bold text-xs text-slate-800 dark:text-slate-100 uppercase tracking-wider">
                      Prompt Tiếng Anh (Midjourney, DALL-E 3, Flux, Bing Image)
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => copyToClipboard(promptEn, 'en')}
                    className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-indigo-50 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-300 border border-indigo-200 dark:border-indigo-800 text-xs font-bold hover:bg-indigo-100 transition cursor-pointer"
                  >
                    {copiedEn ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
                    <span>{copiedEn ? 'Đã sao chép!' : 'Sao chép 1-Click'}</span>
                  </button>
                </div>
                <div className="p-3.5 rounded-xl bg-slate-900 text-slate-100 font-mono text-xs leading-relaxed max-h-44 overflow-y-auto border border-slate-800 select-all">
                  {promptEn}
                </div>
              </div>

              {/* Thẻ Prompt Tiếng Việt (Cho Canva, Gemini, ChatGPT) */}
              <div className="bg-white dark:bg-slate-800 p-5 rounded-3xl border border-slate-200 dark:border-slate-700 shadow-xs space-y-3">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <span className="w-2.5 h-2.5 rounded-full bg-teal-500"></span>
                    <span className="font-bold text-xs text-slate-800 dark:text-slate-100 uppercase tracking-wider">
                      Prompt Tiếng Việt (Canva Magic Media, Google Gemini, ChatGPT)
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => copyToClipboard(promptVi, 'vi')}
                    className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-teal-50 dark:bg-teal-950/60 text-teal-700 dark:text-teal-300 border border-teal-200 dark:border-teal-800 text-xs font-bold hover:bg-teal-100 transition cursor-pointer"
                  >
                    {copiedVi ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
                    <span>{copiedVi ? 'Đã sao chép!' : 'Sao chép 1-Click'}</span>
                  </button>
                </div>
                <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-900 text-slate-700 dark:text-slate-300 text-xs leading-relaxed max-h-40 overflow-y-auto border border-slate-200 dark:border-slate-700 select-all">
                  {promptVi}
                </div>
              </div>

              {/* XEM TRƯỚC TRANH MINH HỌA TRỰC TIẾP */}
              {previewImageUrls.length > 0 && (
                <div className="bg-white dark:bg-slate-800 p-5 rounded-3xl border border-slate-200 dark:border-slate-700 shadow-xs space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-xs text-slate-800 dark:text-slate-100 flex items-center gap-2">
                      <Eye className="w-4 h-4 text-amber-500" />
                      Xem Trước Tranh Minh Họa AI
                    </span>
                    <span className="text-[10px] text-slate-400">Tự động sinh bởi Flux AI</span>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    {previewImageUrls.map((url, idx) => (
                      <div key={idx} className="relative rounded-2xl overflow-hidden border border-slate-200 dark:border-slate-700 bg-slate-100 dark:bg-slate-900 group">
                        <img
                          src={url}
                          alt={`Minh họa ${idx + 1}`}
                          className="w-full h-auto object-cover group-hover:scale-105 transition duration-300 min-h-[160px]"
                          loading="lazy"
                        />
                        <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-transparent opacity-0 group-hover:opacity-100 transition flex items-end justify-between p-3">
                          <span className="text-[11px] text-white font-medium">Bản vẽ minh họa #{idx + 1}</span>
                          <a
                            href={url}
                            target="_blank"
                            rel="noopener noreferrer"
                            download={`minh_hoa_toan_${idx + 1}.jpg`}
                            className="p-1.5 rounded-lg bg-white/90 text-slate-900 hover:bg-white text-xs font-bold flex items-center gap-1 shadow-sm"
                          >
                            <Download className="w-3.5 h-3.5" />
                            <span>Tải ảnh</span>
                          </a>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* NÚT MỞ NHANH CÁC CÔNG CỤ BÊN NGOÀI */}
              <div className="bg-white dark:bg-slate-800 p-5 rounded-3xl border border-slate-200 dark:border-slate-700 shadow-xs space-y-3">
                <span className="text-xs font-bold text-slate-600 dark:text-slate-300 block">
                  🚀 Phím tắt mở công cụ AI vẽ tranh bằng 1-Click:
                </span>
                <div className="flex flex-wrap gap-2">
                  <a
                    href="https://gemini.google.com/app"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-blue-50 dark:bg-blue-950/50 text-blue-700 dark:text-blue-300 border border-blue-200 dark:border-blue-800 font-bold text-xs hover:bg-blue-100 transition"
                  >
                    <ExternalLink className="w-3.5 h-3.5" />
                    Mở Google Gemini
                  </a>

                  <a
                    href="https://chatgpt.com/"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800 font-bold text-xs hover:bg-emerald-100 transition"
                  >
                    <ExternalLink className="w-3.5 h-3.5" />
                    Mở ChatGPT (DALL-E)
                  </a>

                  <a
                    href="https://www.canva.com/create/images/"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-sky-50 dark:bg-sky-950/50 text-sky-700 dark:text-sky-300 border border-sky-200 dark:border-sky-800 font-bold text-xs hover:bg-sky-100 transition"
                  >
                    <ExternalLink className="w-3.5 h-3.5" />
                    Mở Canva Magic Media
                  </a>

                  <a
                    href="https://www.bing.com/images/create"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-purple-50 dark:bg-purple-950/50 text-purple-700 dark:text-purple-300 border border-purple-200 dark:border-purple-800 font-bold text-xs hover:bg-purple-100 transition"
                  >
                    <ExternalLink className="w-3.5 h-3.5" />
                    Mở Bing Image Creator
                  </a>
                </div>
              </div>

            </div>
          ) : (
            <div className="bg-white dark:bg-slate-800 p-8 rounded-3xl border border-dashed border-slate-300 dark:border-slate-700 text-center min-h-[380px] flex flex-col items-center justify-center">
              <div className="w-14 h-14 rounded-2xl bg-teal-50 dark:bg-teal-900/30 text-teal-600 flex items-center justify-center mb-3">
                <Compass className="w-7 h-7" />
              </div>
              <h4 className="font-bold text-slate-700 dark:text-slate-200 text-sm">
                Chưa có câu lệnh Prompt Minh họa nào
              </h4>
              <p className="text-xs text-slate-400 mt-1 max-w-sm">
                Chọn một bài toán mẫu ở danh sách trên hoặc dán đề bài vào ô bên trái, sau đó bấm <strong>"TẠO CÂU LỆNH PROMPT AI MINH HỌA"</strong> để hệ thống tự động thiết kế hình ảnh sư phạm.
              </p>
            </div>
          )}
        </div>

      </div>

    </div>
  );
}
