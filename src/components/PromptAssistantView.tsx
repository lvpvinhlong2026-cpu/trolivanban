import React, { useState, useRef, useEffect } from 'react';
import { 
  Sparkles, 
  Copy, 
  Check, 
  ExternalLink, 
  Upload, 
  FileText, 
  Video, 
  Image as ImageIcon, 
  Loader2, 
  AlertCircle, 
  RotateCcw, 
  Download, 
  Play, 
  Layers, 
  BookOpen, 
  Lightbulb, 
  HelpCircle,
  Eye,
  Info,
  Megaphone,
  Calendar,
  MapPin,
  Users,
  Award,
  Palette,
  LayoutTemplate
} from 'lucide-react';

interface Props {
  apiKey: string;
  model: string;
  initialMode?: 'concept' | 'notebook' | 'poster';
}

export default function PromptAssistantView({ apiKey, model, initialMode = 'concept' }: Props) {
  const [activeMode, setActiveMode] = useState<'concept' | 'notebook' | 'poster'>(initialMode);

  useEffect(() => {
    if (initialMode) {
      setActiveMode(initialMode);
    }
  }, [initialMode]);

  // ==========================================
  // STATE CHẾ ĐỘ 1: TẠO PROMPT ẢNH KHÁI NIỆM
  // ==========================================
  const [conceptText, setConceptText] = useState('');
  const [conceptStyle, setConceptStyle] = useState<'puns' | '3d_pixar' | 'flat_vector' | 'chalkboard'>('puns');
  const [conceptSubject, setConceptSubject] = useState('Toán học');
  const [conceptGrade, setConceptGrade] = useState('Lớp 12');
  const [conceptDraft, setConceptDraft] = useState('');
  const [conceptPromptVi, setConceptPromptVi] = useState('');
  const [conceptPromptEn, setConceptPromptEn] = useState('');
  const [previewImageUrls, setPreviewImageUrls] = useState<string[]>([]);
  const [isGeneratingConcept, setIsGeneratingConcept] = useState(false);
  const [conceptError, setConceptError] = useState('');
  const [copiedConceptVi, setCopiedConceptVi] = useState(false);
  const [copiedConceptEn, setCopiedConceptEn] = useState(false);

  // ==========================================
  // STATE CHẾ ĐỘ 2: TẠO PROMPT VIDEO NOTEBOOK (NOTEBOOKLM)
  // ==========================================
  const [notebookFiles, setNotebookFiles] = useState<File[]>([]);
  const [notebookLessonText, setNotebookLessonText] = useState('');
  const [includeDiagrams, setIncludeDiagrams] = useState(true);
  const [pureTheoryOnly, setPureTheoryOnly] = useState(true);
  const [videoDuration, setVideoDuration] = useState<'short' | 'medium' | 'deep'>('medium');
  const [notebookExtraPrompt, setNotebookExtraPrompt] = useState('');
  const [generatedNotebookPrompt, setGeneratedNotebookPrompt] = useState('');
  const [isGeneratingNotebook, setIsGeneratingNotebook] = useState(false);
  const [notebookError, setNotebookError] = useState('');
  const [notebookStatus, setNotebookStatus] = useState('');
  const [copiedNotebook, setCopiedNotebook] = useState(false);
  const notebookFileInputRef = useRef<HTMLInputElement>(null);

  // ==========================================
  // STATE CHẾ ĐỘ 3: TẠO PROMPT POSTER THÔNG BÁO
  // ==========================================
  const [posterTitle, setPosterTitle] = useState('');
  const [posterSubtitle, setPosterSubtitle] = useState('');
  const [posterOrganizer, setPosterOrganizer] = useState('');
  const [posterDetails, setPosterDetails] = useState('');
  const [posterStyle, setPosterStyle] = useState<'modern' | 'dynamic' | 'ceremonial' | 'scitech' | 'blackboard'>('dynamic');
  const [posterAspectRatio, setPosterAspectRatio] = useState<'portrait_3_4' | 'landscape_16_9' | 'square_1_1'>('portrait_3_4');
  const [posterColorTheme, setPosterColorTheme] = useState('Xanh navy & Vàng gold (Trang trọng, vinh danh)');
  const [posterDesignConcept, setPosterDesignConcept] = useState('');
  const [posterPromptVi, setPosterPromptVi] = useState('');
  const [posterPromptEn, setPosterPromptEn] = useState('');
  const [isGeneratingPoster, setIsGeneratingPoster] = useState(false);
  const [posterError, setPosterError] = useState('');
  const [copiedPosterVi, setCopiedPosterVi] = useState(false);
  const [copiedPosterEn, setCopiedPosterEn] = useState(false);

  // =========================================================================
  // XỬ LÝ 1: SINH PROMPT TẠO ẢNH KHÁI NIỆM
  // =========================================================================
  const handleGenerateConceptPrompt = async () => {
    if (!conceptText.trim()) {
      setConceptError('Vui lòng nhập tên khái niệm hoặc từ khóa (ví dụ: Đạo hàm, Tích phân, Vectơ, Thấu kính hội tụ...)');
      return;
    }
    if (!apiKey) {
      setConceptError('Vui lòng cấu hình API Key ở góc trên cùng bên phải trước khi sử dụng.');
      return;
    }

    setIsGeneratingConcept(true);
    setConceptError('');
    setConceptDraft('');
    setConceptPromptVi('');
    setConceptPromptEn('');
    setPreviewImageUrls([]);

    try {
      let styleInstruction = '';
      if (conceptStyle === 'puns') {
        styleInstruction = `PHONG CÁCH: ĐỐ VUI LIÊN TƯỞNG TỪ ĐỒNG ÂM TIẾNG VIỆT (Visual Wordplay).
Yêu cầu:
- Tìm 2-3 hình ảnh/sự vật ĐƠN GIẢN trong tiếng Việt sao cho khi ghép tên các sự vật lại tạo thành đúng từng âm tiết của khái niệm "${conceptText}".
- Ví dụ: "đạo hàm" -> Đạo sĩ + Chiếc hàm răng; "tiệm cận" -> Tiệm bánh/Tiệm may + Chiếc cân; "tích phân" -> Con tích tắc / Tích kê + Bao phân bón.
- Phải dùng từ đồng âm chuẩn nghĩa đen trong tiếng Việt, tuyệt đối không dùng từ tiếng Anh hoặc sai dấu.`;
      } else if (conceptStyle === '3d_pixar') {
        styleInstruction = `PHONG CÁCH: MINH HỌA 3D HOẠT HÌNH PIXAR (3D Disney/Pixar Character).
Yêu cầu:
- Hình ảnh nhân vật hoặc đồ vật 3D sống động, tươi sáng, biểu cảm thân thiện, dễ mến.
- Mô tả không gian, ánh sáng cinematic ấm áp, giàu tính gợi mở sư phạm.`;
      } else if (conceptStyle === 'flat_vector') {
        styleInstruction = `PHONG CÁCH: VECTOR INFOGRAPHIC HIỆN ĐẠI (Flat Vector / Isometric Art).
Yêu cầu:
- Tối giản, các đường nét rõ ràng, phối màu gradient tinh tế, chuẩn phong cách infographic giáo dục hiện đại.`;
      } else {
        styleInstruction = `PHONG CÁCH: BẢNG PHẤN HỌC ĐƯỜNG (Chalkboard Sketch & Hand-drawn Math).
Yêu cầu:
- Nét vẽ phấn trắng và phấn màu vẽ tay trên nền bảng đen/xanh đậm của lớp học, kèm các biểu thức và hình học phác thảo sinh động.`;
      }

      const promptToAi = `Bạn là Chuyên gia Prompt Engineering hàng đầu thế giới về AI Tạo Ảnh (Midjourney, DALL-E 3, Gemini Imagen, Flux).
Người dùng là giáo viên cần tạo câu lệnh (Prompt) để tạo ảnh minh họa/ảnh đố vui cho Khái niệm: "${conceptText}" (Môn ${conceptSubject} - ${conceptGrade}).

${styleInstruction}

NHIỆM VỤ CỦA BẠN: Hãy sinh ra 3 phần rõ ràng theo đúng format sau:

[PHẦN 1: Ý TƯỞNG SƯ PHẠM]:
(Mô tả ngắn gọn 2-3 câu bằng tiếng Việt về ý tưởng hình ảnh, các đối tượng chính và cách học sinh liên tưởng đến khái niệm).

[PHẦN 2: CÂU LỆNH PROMPT TIẾNG VIỆT] (Dùng để copy dán trực tiếp vào Gemini hoặc ChatGPT tiếng Việt):
(Một đoạn prompt tiếng Việt hoàn chỉnh, miêu tả chi tiết đối tượng, bố cục, góc nhìn, màu sắc, phong cách để AI hiểu và vẽ chuẩn xác).

[PHẦN 3: CÂU LỆNH PROMPT TIẾNG ANH] (Dùng để copy dán vào Midjourney, DALL-E 3, Flux, Bing Image Creator):
(Đoạn prompt tiếng Anh tối ưu, sử dụng các từ khóa chất lượng cao như: 8k resolution, cinematic lighting, masterpiece, clean solid background, vivid colors... Có gắn từ khóa phong cách tương ứng).`;

      const response = await fetch('/api/gemini', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          prompt: promptToAi,
          model: model || 'gemini-2.5-flash',
          apiKey: apiKey
        })
      });

      if (!response.ok) {
        const errData = await response.json().catch(() => ({}));
        throw new Error(errData.error || 'Lỗi khi gọi máy chủ AI.');
      }

      const data = await response.json();
      const fullText: string = data.text || '';

      // Tách các phần kết quả
      const part1Match = fullText.match(/\[PHẦN 1:?[^\]]*\]([\s\S]*?)(?=\[PHẦN 2|$)/i);
      const part2Match = fullText.match(/\[PHẦN 2:?[^\]]*\]([\s\S]*?)(?=\[PHẦN 3|$)/i);
      const part3Match = fullText.match(/\[PHẦN 3:?[^\]]*\]([\s\S]*?)$/i);

      const draft = part1Match ? part1Match[1].trim() : '';
      const promptVi = part2Match ? part2Match[1].trim() : fullText.trim();
      const promptEn = part3Match ? part3Match[1].trim() : '';

      setConceptDraft(draft);
      setConceptPromptVi(promptVi);
      setConceptPromptEn(promptEn);

      // Tạo gợi ý preview query
      const searchKeywords = encodeURIComponent(`${conceptText} math concept illustration`);
      setPreviewImageUrls([
        `https://images.unsplash.com/photo-1635070041078-e363dbe005cb?auto=format&fit=crop&w=400&q=80`,
        `https://images.unsplash.com/photo-1509228468518-180dd4864904?auto=format&fit=crop&w=400&q=80`
      ]);

    } catch (err: any) {
      setConceptError(err.message || 'Có lỗi xảy ra khi tạo prompt.');
    } finally {
      setIsGeneratingConcept(false);
    }
  };

  // =========================================================================
  // XỬ LÝ 2: SINH PROMPT VIDEO NOTEBOOK (NOTEBOOKLM)
  // =========================================================================
  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files) {
      const selected = Array.from(e.target.files);
      setNotebookFiles(prev => [...prev, ...selected]);
    }
  };

  const handleRemoveFile = (index: number) => {
    setNotebookFiles(prev => prev.filter((_, i) => i !== index));
  };

  const fileToBase64 = (file: File): Promise<string> => {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => {
        const result = reader.result as string;
        const base64 = result.split(',')[1] || result;
        resolve(base64);
      };
      reader.onerror = reject;
      reader.readAsDataURL(file);
    });
  };

  const handleGenerateNotebookPrompt = async () => {
    if (notebookFiles.length === 0 && !notebookLessonText.trim()) {
      setNotebookError('Vui lòng tải lên ít nhất 1 file SGK (PDF, Word, Ảnh) hoặc dán nội dung bài học vào ô bên dưới.');
      return;
    }
    if (!apiKey) {
      setNotebookError('Vui lòng cấu hình API Key ở góc trên cùng bên phải trước khi sử dụng.');
      return;
    }

    setIsGeneratingNotebook(true);
    setNotebookError('');
    setNotebookStatus('Đang đọc và phân tích tài liệu bài học...');
    setGeneratedNotebookPrompt('');

    try {
      let durationInstruction = 'Thời lượng video: Trung bình (Khoảng 3-5 phút, súc tích, đi thẳng vào các định nghĩa và công thức then chốt).';
      if (videoDuration === 'short') {
        durationInstruction = 'Thời lượng video: Ngắn gọn (1-2 phút dạng Short/Overview, tóm tắt nhanh nhất có thể).';
      } else if (videoDuration === 'deep') {
        durationInstruction = 'Thời lượng video: Chuyên sâu (Phân tích chi tiết từng định lý, nguồn gốc công thức và ứng dụng thực tiễn).';
      }

      let diagramInstruction = includeDiagrams 
        ? '- BẮT BUỘC TRÍCH XUẤT VÀ MÔ TẢ HÌNH VẼ: Nếu trong tài liệu có sơ đồ, hình học không gian, đồ thị hàm số hoặc hình minh họa lý thuyết, bạn PHẢI trích xuất và chỉ đạo NotebookLM mô tả chi tiết hình vẽ này để người xem video dễ hình dung.'
        : '- Không cần tập trung nhiều vào mô tả hình vẽ phức tạp, chú trọng vào biểu thức đại số và định nghĩa.';

      let theoryConstraint = pureTheoryOnly
        ? '- TUYỆT ĐỐI KHÔNG GIẢI BÀI TẬP: Lọc bỏ toàn bộ các ví dụ giải toán, bài tập mẫu, câu hỏi trắc nghiệm luyện tập. Video CHỈ tập trung 100% vào hệ thống kiến thức cốt lõi, khái niệm, tính chất và công thức.'
        : '- Có thể điểm qua 1 bài toán thực tế tiêu biểu để làm nổi bật ứng dụng của lý thuyết.';

      // Chuẩn bị payload gửi lên server
      if (notebookFiles.length > 0) {
        setNotebookStatus('Đang mã hóa tệp và trích xuất dữ liệu bằng AI...');
        const firstFile = notebookFiles[0];
        const base64 = await fileToBase64(firstFile);

        const customPrompt = `Bạn là Chuyên gia Sư phạm và Kỹ thuật Prompt Engineering cho tính năng Video Overview của Google NotebookLM.
Nhiệm vụ của bạn: Hãy phân tích các kiến thức cơ bản nhất, định nghĩa, định lý, công thức và CÁC HÌNH VẼ MINH HỌA LÝ THUYẾT (nếu có) trong tài liệu này và VIẾT RA MỘT BẢN CÂU LỆNH (PROMPT) CHỈ ĐẠO HOÀN CHỈNH để người dùng dán vào mục "Tuỳ chỉnh bản Tổng quan bằng video" của Google NotebookLM.

CÁC YÊU CẦU ĐẶC BIỆT BẮT BUỘC PHẢI TUÂN THỦ:
1. ${theoryConstraint}
2. ${diagramInstruction}
3. ${durationInstruction}
${notebookExtraPrompt ? `4. Yêu cầu bổ sung từ giáo viên: ${notebookExtraPrompt}` : ''}

CẤU TRÚC BẢN PROMPT MÀ BẠN CẦN SINH RA:
Hãy viết bản Prompt theo phong cách chỉ đạo trực tiếp cho AI của NotebookLM, dùng đại từ "Bạn hãy...", có các phần:
- [MỤC TIÊU VIDEO]: Nêu rõ tên bài học và mục đích truyền tải.
- [HỆ THỐNG KIẾN THỨC CỐT LÕI]: Liệt kê các định nghĩa, định lý, công thức trọng tâm cần xuất hiện trong video (dùng ký hiệu LaTeX chuẩn $...$).
- [HƯỚNG DẪN MÔ TẢ TRỰC QUAN]: Chỉ đạo cách diễn giải các hình vẽ lý thuyết, đồ thị hoặc sơ đồ nếu tài liệu có đề cập.
- [LƯU Ý NGHIÊM NGẶT]: Nhắc nhở NotebookLM tuyệt đối không giải bài tập ví dụ, giữ nhịp độ thuyết minh rõ ràng, mạch lạc, giọng điệu thân thiện.

Hãy xuất thẳng bản Prompt hoàn chỉnh này bằng tiếng Việt để người dùng bấm copy là dùng được ngay!`;

        const response = await fetch('/api/convert-pdf', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            pdfBase64: base64,
            mimeType: firstFile.type || 'application/pdf',
            parsingMode: 'video_prompt',
            customPrompt: customPrompt,
            model: model || 'gemini-2.5-flash',
            apiKey: apiKey,
            textContent: notebookLessonText
          })
        });

        if (!response.ok) {
          const errData = await response.json().catch(() => ({}));
          throw new Error(errData.error || 'Lỗi khi phân tích tài liệu.');
        }

        const data = await response.json();
        setGeneratedNotebookPrompt(data.text || '');
      } else {
        // Chỉ có text
        setNotebookStatus('Đang xử lý nội dung văn bản...');
        const promptToAi = `Bạn là Chuyên gia Sư phạm và Kỹ thuật Prompt Engineering cho tính năng Video Overview của Google NotebookLM.
Nội dung bài học do giáo viên cung cấp:
"""
${notebookLessonText}
"""

Nhiệm vụ của bạn: Hãy phân tích các kiến thức cơ bản nhất, định nghĩa, định lý, công thức và CÁC HÌNH VẼ MINH HỌA LÝ THUYẾT (nếu có) trong nội dung trên và VIẾT RA MỘT BẢN CÂU LỆNH (PROMPT) CHỈ ĐẠO HOÀN CHỈNH để người dùng dán vào mục "Tuỳ chỉnh bản Tổng quan bằng video" của Google NotebookLM.

CÁC YÊU CẦU ĐẶC BIỆT:
1. ${theoryConstraint}
2. ${diagramInstruction}
3. ${durationInstruction}
${notebookExtraPrompt ? `4. Yêu cầu bổ sung từ giáo viên: ${notebookExtraPrompt}` : ''}

Hãy xuất thẳng bản Prompt hoàn chỉnh này bằng tiếng Việt (có các mục rõ ràng: Mục tiêu video, Kiến thức cốt lõi, Mô tả trực quan, Lưu ý không giải bài tập) để người dùng bấm copy là dùng được ngay!`;

        const response = await fetch('/api/gemini', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            prompt: promptToAi,
            model: model || 'gemini-2.5-flash',
            apiKey: apiKey
          })
        });

        if (!response.ok) {
          const errData = await response.json().catch(() => ({}));
          throw new Error(errData.error || 'Lỗi khi gọi máy chủ AI.');
        }

        const data = await response.json();
        setGeneratedNotebookPrompt(data.text || '');
      }
    } catch (err: any) {
      setNotebookError(err.message || 'Có lỗi xảy ra khi tạo prompt.');
    } finally {
      setIsGeneratingNotebook(false);
      setNotebookStatus('');
    }
  };

  // =========================================================================
  // XỬ LÝ 3: SINH PROMPT POSTER THÔNG BÁO
  // =========================================================================
  const applyPosterPreset = (type: 'khaigiang' | 'stem' | '2011' | 'hsg' | 'rungchuong') => {
    if (type === 'khaigiang') {
      setPosterTitle('LỄ KHAI GIẢNG NĂM HỌC MỚI 2026 - 2027');
      setPosterSubtitle('Vững bước tương lai - Khát vọng vươn xa');
      setPosterOrganizer('Trường THPT Lê Hoàng Chiếu');
      setPosterDetails('Thời gian: 07h00 ngày 05/09/2026 tại Sân trường chính. Thành phần: Toàn thể Cán bộ, Giáo viên và Học sinh các khối 10, 11, 12.');
      setPosterStyle('ceremonial');
      setPosterAspectRatio('portrait_3_4');
      setPosterColorTheme('Đỏ cờ & Vàng rực rỡ (Khai mạc, lễ hội truyền thống)');
    } else if (type === 'stem') {
      setPosterTitle('NGÀY HỘI KHOA HỌC & SÁNG TẠO STEM EXPO');
      setPosterSubtitle('Khám phá tri thức - Kiến tạo tương lai');
      setPosterOrganizer('Câu Lạc Bộ STEM & Đoàn Thanh Niên');
      setPosterDetails('Thi đấu xe robot dò đường, triển lãm mô hình năng lượng xanh, lập trình AI và thí nghiệm khoa học vui. 08h00 ngày 26/03 tại Hội trường A.');
      setPosterStyle('scitech');
      setPosterAspectRatio('portrait_3_4');
      setPosterColorTheme('Xanh Cyan & Tím Neon (Công nghệ STEM, Futuristic)');
    } else if (type === '2011') {
      setPosterTitle('LỄ KỶ NIỆM NGÀY NHÀ GIÁO VIỆT NAM 20/11');
      setPosterSubtitle('Người thầy - Người thắp sáng ước mơ');
      setPosterOrganizer('Ban Giám Hiệu & Công Đoàn Trường');
      setPosterDetails('Chương trình ca múa nhạc tri ân, vinh danh giáo viên dạy giỏi tiêu biểu và triển lãm báo tường học sinh các chi đoàn.');
      setPosterStyle('modern');
      setPosterAspectRatio('portrait_3_4');
      setPosterColorTheme('Xanh navy & Cam ấm áp (Trang trọng, thân thiện)');
    } else if (type === 'hsg') {
      setPosterTitle('LỄ TUYÊN DƯƠNG HỌC SINH GIỎI & TRAO HỌC BỔNG TÀI NĂNG');
      setPosterSubtitle('Tỏa sáng tài năng - Tự hào mái trường');
      setPosterOrganizer('Hội Khuyến Học & Ban Thi Đua Khen Thưởng');
      setPosterDetails('Khen thưởng học sinh đạt giải Kỳ thi Học sinh Giỏi cấp Tỉnh, học sinh đỗ thủ khoa và gương học tập vượt khó tiêu biểu.');
      setPosterStyle('ceremonial');
      setPosterAspectRatio('portrait_3_4');
      setPosterColorTheme('Xanh navy & Vàng gold (Trang trọng, vinh danh)');
    } else {
      setPosterTitle('HỘI THI RUNG CHUÔNG VÀNG TRI THỨC');
      setPosterSubtitle('Chinh phục đỉnh cao - Khẳng định bản lĩnh');
      setPosterOrganizer('Đoàn Trường & Tổ Chuyên Môn Toán - Tin');
      setPosterDetails('Cuộc thi đấu trí liên môn gồm 100 thí sinh xuất sắc nhất các khối lớp. Phần thưởng giá trị và cúp vô địch Rung Chuông Vàng.');
      setPosterStyle('dynamic');
      setPosterAspectRatio('portrait_3_4');
      setPosterColorTheme('Xanh dương & Cam (Trẻ trung, hiện đại)');
    }
  };

  const handleGeneratePosterPrompt = async () => {
    if (!posterTitle.trim()) {
      setPosterError('Vui lòng nhập Tiêu đề chính của sự kiện hoặc thông báo.');
      return;
    }
    if (!apiKey) {
      setPosterError('Vui lòng cấu hình API Key ở góc trên cùng bên phải trước khi sử dụng.');
      return;
    }

    setIsGeneratingPoster(true);
    setPosterError('');
    setPosterDesignConcept('');
    setPosterPromptVi('');
    setPosterPromptEn('');

    try {
      let styleText = '';
      if (posterStyle === 'modern') {
        styleText = 'PHONG CÁCH: HIỆN ĐẠI & TỐI GIẢN (Modern Minimalist Graphic Poster). Bố cục tinh tế, mảng màu phẳng thanh lịch, khoảng trống thoáng đãng cho Typography, chuẩn đồ họa truyền thông học đường cao cấp.';
      } else if (posterStyle === 'dynamic') {
        styleText = 'PHONG CÁCH: TRẺ TRUNG & NĂNG ĐỘNG (Dynamic Teen & Student Vibes). Họa tiết hình học sinh động, năng lượng tích cực, phong cách thể thao, hoạt động ngoại khóa, màu sắc tươi sáng.';
      } else if (posterStyle === 'ceremonial') {
        styleText = 'PHONG CÁCH: TRANG TRỌNG & LỄ HỘI VINH DANH (Formal & Ceremonial Luxury). Rực rỡ ánh hào quang, phông nền hoàng gia/sân khấu trang nghiêm, dải ruy băng, ánh sáng vàng kim vinh quang.';
      } else if (posterStyle === 'scitech') {
        styleText = 'PHONG CÁCH: KHOA HỌC & CÔNG NGHỆ STEM (Futuristic Sci-Tech & STEM Expo). Đồ họa vi mạch, đường lưới không gian 3D, hạt photon phát sáng, robot, công nghệ vũ trụ và toán học hiện đại.';
      } else {
        styleText = 'PHONG CÁCH: PHẤN BẢNG & HỌC ĐƯỜNG TRUYỀN THỐNG (Vintage Chalkboard Heritage). Nét vẽ phấn màu trên bảng đen, hoa phượng, trang vở học trò, hoài niệm và ấm áp tình thầy trò.';
      }

      let ratioText = 'Tỉ lệ khung hình: Dọc (Portrait 3:4 hoặc 9:16) - Dành cho in Poster A3/A4 và Standee sân trường';
      let arTag = '--ar 3:4';
      if (posterAspectRatio === 'landscape_16_9') {
        ratioText = 'Tỉ lệ khung hình: Ngang (Landscape 16:9) - Dành cho màn hình LED sân khấu, Backdrop và Banner Website';
        arTag = '--ar 16:9';
      } else if (posterAspectRatio === 'square_1_1') {
        ratioText = 'Tỉ lệ khung hình: Vuông (Square 1:1) - Dành cho đăng bài Facebook Fanpage, Zalo OA';
        arTag = '--ar 1:1';
      }

      const promptToAi = `Bạn là Giám đốc Nghệ thuật Đồ họa (Graphic Art Director) và Chuyên gia Prompt Engineering hàng đầu thế giới về thiết kế Poster học đường, biểu trưng sự kiện giáo dục (School Event & Announcement Poster).
Thông tin sự kiện do giáo viên cung cấp:
- TIÊU ĐỀ CHÍNH: "${posterTitle}"
- TIÊU ĐỀ PHỤ / SLOGAN: "${posterSubtitle || 'Không có'}"
- ĐƠN VỊ TỔ CHỨC: "${posterOrganizer || 'Trường học'}"
- THỜI GIAN, ĐỊA ĐIỂM & CHI TIẾT: "${posterDetails || 'Không có'}"
- ${styleText}
- TONE MÀU CHỦ ĐẠO: "${posterColorTheme}"
- ${ratioText}

NHIỆM VỤ CỦA BẠN: Hãy phân tích và sinh ra 3 phần rõ ràng theo đúng format sau:

[PHẦN 1: Ý TƯỞNG THIẾT KẾ & BỐ CỤC THỊ GIÁC]:
(Mô tả ngắn gọn bằng tiếng Việt: Cấu trúc phân tầng thị giác (Visual Hierarchy), hình ảnh trung tâm minh họa, bảng màu phối hợp, và đặc biệt là KHU VỰC KHOẢNG TRỐNG (Negative Space / Typography Placeholder) ở phía trên hoặc giữa để người dùng chèn chữ tiêu đề bằng Canva/Photoshop mà không bị che khuất).

[PHẦN 2: CÂU LỆNH PROMPT TIẾNG VIỆT] (Dùng để copy dán trực tiếp vào Gemini hoặc ChatGPT DALL-E 3):
(Một đoạn prompt tiếng Việt hoàn chỉnh, miêu tả chi tiết bối cảnh, đối tượng trung tâm, phong cách ánh sáng, bảng màu, bố cục chừa sẵn khoảng trống an toàn cho văn bản để AI vẽ ra tấm nền poster chuyên nghiệp).

[PHẦN 3: CÂU LỆNH PROMPT TIẾNG ANH CHUYÊN NGHIỆP] (Dùng để copy dán vào Midjourney, DALL-E 3, Flux, Bing Image Creator, Canva AI):
(Đoạn prompt tiếng Anh tối ưu với các thuật ngữ đồ họa cao cấp: professional school event poster design, bold layout, clean central/top negative space for typography, stunning visual elements, cinematic lighting, 8k resolution, graphic design masterpiece, vivid aesthetic ${arTag}).`;

      const response = await fetch('/api/gemini', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          prompt: promptToAi,
          model: model || 'gemini-2.5-flash',
          apiKey: apiKey
        })
      });

      if (!response.ok) {
        const errData = await response.json().catch(() => ({}));
        throw new Error(errData.error || 'Lỗi khi gọi máy chủ AI.');
      }

      const data = await response.json();
      const fullText: string = data.text || '';

      const part1Match = fullText.match(/\[PHẦN 1:?[^\]]*\]([\s\S]*?)(?=\[PHẦN 2|$)/i);
      const part2Match = fullText.match(/\[PHẦN 2:?[^\]]*\]([\s\S]*?)(?=\[PHẦN 3|$)/i);
      const part3Match = fullText.match(/\[PHẦN 3:?[^\]]*\]([\s\S]*?)$/i);

      setPosterDesignConcept(part1Match ? part1Match[1].trim() : '');
      setPosterPromptVi(part2Match ? part2Match[1].trim() : fullText.trim());
      setPosterPromptEn(part3Match ? part3Match[1].trim() : '');
    } catch (err: any) {
      setPosterError(err.message || 'Có lỗi xảy ra khi tạo prompt poster.');
    } finally {
      setIsGeneratingPoster(false);
    }
  };

  // Sao chép Prompt vào clipboard
  const copyToClipboard = (text: string, type: 'concept_vi' | 'concept_en' | 'notebook' | 'poster_vi' | 'poster_en') => {
    navigator.clipboard.writeText(text);
    if (type === 'concept_vi') {
      setCopiedConceptVi(true);
      setTimeout(() => setCopiedConceptVi(false), 2000);
    } else if (type === 'concept_en') {
      setCopiedConceptEn(true);
      setTimeout(() => setCopiedConceptEn(false), 2000);
    } else if (type === 'notebook') {
      setCopiedNotebook(true);
      setTimeout(() => setCopiedNotebook(false), 2000);
    } else if (type === 'poster_vi') {
      setCopiedPosterVi(true);
      setTimeout(() => setCopiedPosterVi(false), 2000);
    } else if (type === 'poster_en') {
      setCopiedPosterEn(true);
      setTimeout(() => setCopiedPosterEn(false), 2000);
    }
  };

  return (
    <div className="space-y-6 max-w-6xl mx-auto animate-fade-in text-slate-800 dark:text-slate-100">
      
      {/* 1. HEADER & MODE SWITCHER TABS */}
      <div className="bg-white dark:bg-slate-800 p-5 rounded-3xl border border-slate-200 dark:border-slate-700 shadow-xs flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <span className="text-xs font-bold uppercase tracking-wider text-teal-700 dark:text-teal-400 bg-teal-50 dark:bg-teal-900/40 px-2.5 py-1 rounded-full border border-teal-200 dark:border-teal-800 flex items-center gap-1.5">
              <Sparkles className="w-3.5 h-3.5" />
              Trợ Lý Viết Prompt AI Sư Phạm
            </span>
          </div>
          <h2 className="text-xl font-bold text-slate-900 dark:text-white mt-1.5 flex items-center gap-2">
            Biên Soạn Câu Lệnh AI Chuẩn Mực
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            Tự động sinh Prompt chất lượng cao kèm nút sao chép 1-Click để dán vào Gemini, ChatGPT, Canva và Google NotebookLM.
          </p>
        </div>

        {/* 3 NÚT CHUYỂN CHẾ ĐỘ CHÍNH */}
        <div className="flex items-center gap-1.5 bg-slate-100 dark:bg-slate-900/60 p-1.5 rounded-2xl border border-slate-200 dark:border-slate-700 shrink-0">
          <button
            onClick={() => setActiveMode('concept')}
            className={`flex items-center gap-2 px-3.5 py-2.5 rounded-xl font-bold text-xs transition cursor-pointer ${
              activeMode === 'concept'
                ? 'bg-teal-600 text-white shadow-sm ring-1 ring-teal-400/50'
                : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white hover:bg-slate-200/60'
            }`}
          >
            <ImageIcon className="w-4 h-4" />
            <span>Ảnh Khái Niệm</span>
          </button>

          <button
            onClick={() => setActiveMode('notebook')}
            className={`flex items-center gap-2 px-3.5 py-2.5 rounded-xl font-bold text-xs transition cursor-pointer ${
              activeMode === 'notebook'
                ? 'bg-indigo-600 text-white shadow-sm ring-1 ring-indigo-400/50'
                : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white hover:bg-slate-200/60'
            }`}
          >
            <Video className="w-4 h-4" />
            <span>Video NotebookLM</span>
          </button>

          <button
            onClick={() => setActiveMode('poster')}
            className={`flex items-center gap-2 px-3.5 py-2.5 rounded-xl font-bold text-xs transition cursor-pointer ${
              activeMode === 'poster'
                ? 'bg-amber-600 text-white shadow-sm ring-1 ring-amber-400/50'
                : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white hover:bg-slate-200/60'
            }`}
          >
            <Megaphone className="w-4 h-4" />
            <span>Poster Thông Báo</span>
          </button>
        </div>
      </div>

      {/* =====================================================================
          2. NỘI DUNG CHẾ ĐỘ 1: TẠO PROMPT ẢNH KHÁI NIỆM
      ====================================================================== */}
      {activeMode === 'concept' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* CỘT TRÁI: FORM NHẬP THÔNG TIN KHÁI NIỆM */}
          <div className="lg:col-span-5 bg-white dark:bg-slate-800 p-6 rounded-3xl border border-slate-200 dark:border-slate-700 shadow-xs space-y-5">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-700">
              <span className="font-bold text-sm text-slate-800 dark:text-slate-100 flex items-center gap-2">
                <ImageIcon className="w-4 h-4 text-teal-600 dark:text-teal-400" />
                Cấu hình Khái niệm & Phong cách
              </span>
            </div>

            {/* Khái niệm / Từ khóa */}
            <div className="space-y-1.5">
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-200">
                Tên khái niệm hoặc từ khóa <span className="text-rose-500">*</span>
              </label>
              <input
                type="text"
                value={conceptText}
                onChange={e => setConceptText(e.target.value)}
                placeholder="VD: Đạo hàm, Tích phân, Tiệm cận, Khúc xạ ánh sáng..."
                className="w-full px-3.5 py-2.5 rounded-xl text-xs bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 focus:outline-none focus:ring-2 focus:ring-teal-500 text-slate-800 dark:text-slate-100 placeholder-slate-400"
              />
              <div className="flex flex-wrap gap-1.5 pt-1">
                <span className="text-[11px] text-slate-400">Gợi ý nhanh:</span>
                {['Đạo hàm', 'Tích phân', 'Tiệm cận', 'Vectơ', 'Liên kết ion', 'Khúc xạ'].map(item => (
                  <button
                    key={item}
                    type="button"
                    onClick={() => setConceptText(item)}
                    className="text-[11px] px-2 py-0.5 rounded-md bg-slate-100 dark:bg-slate-700 text-slate-600 dark:text-slate-300 hover:bg-teal-50 hover:text-teal-700 transition"
                  >
                    {item}
                  </button>
                ))}
              </div>
            </div>

            {/* Môn học & Lớp */}
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-200">
                  Môn học
                </label>
                <select
                  value={conceptSubject}
                  onChange={e => setConceptSubject(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl text-xs bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-100"
                >
                  <option value="Toán học">Toán học</option>
                  <option value="Vật lý">Vật lý</option>
                  <option value="Hóa học">Hóa học</option>
                  <option value="Sinh học">Sinh học</option>
                  <option value="Tin học">Tin học</option>
                </select>
              </div>

              <div className="space-y-1.5">
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-200">
                  Khối lớp
                </label>
                <select
                  value={conceptGrade}
                  onChange={e => setConceptGrade(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl text-xs bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-100"
                >
                  <option value="Lớp 10">Lớp 10</option>
                  <option value="Lớp 11">Lớp 11</option>
                  <option value="Lớp 12">Lớp 12</option>
                  <option value="THCS">THCS</option>
                </select>
              </div>
            </div>

            {/* Phong cách tạo ảnh */}
            <div className="space-y-2">
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-200">
                Phong cách nghệ thuật (Art Style)
              </label>

              <div className="grid grid-cols-1 gap-2">
                <label className={`p-3 rounded-2xl border cursor-pointer flex items-start gap-3 transition ${
                  conceptStyle === 'puns'
                    ? 'border-teal-500 bg-teal-50/50 dark:bg-teal-950/30 ring-1 ring-teal-500'
                    : 'border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-750'
                }`}>
                  <input
                    type="radio"
                    name="concept_style"
                    value="puns"
                    checked={conceptStyle === 'puns'}
                    onChange={() => setConceptStyle('puns')}
                    className="mt-0.5 text-teal-600 focus:ring-teal-500"
                  />
                  <div>
                    <span className="text-xs font-bold block text-slate-800 dark:text-slate-100">
                      🎯 Đố vui Chơi chữ (Visual Wordplay)
                    </span>
                    <span className="text-[11px] text-slate-500 dark:text-slate-400 block mt-0.5">
                      Ghép các hình ảnh đồng âm trong tiếng Việt (Ví dụ: Đạo sĩ + Hàm răng = Đạo hàm).
                    </span>
                  </div>
                </label>

                <label className={`p-3 rounded-2xl border cursor-pointer flex items-start gap-3 transition ${
                  conceptStyle === '3d_pixar'
                    ? 'border-teal-500 bg-teal-50/50 dark:bg-teal-950/30 ring-1 ring-teal-500'
                    : 'border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-750'
                }`}>
                  <input
                    type="radio"
                    name="concept_style"
                    value="3d_pixar"
                    checked={conceptStyle === '3d_pixar'}
                    onChange={() => setConceptStyle('3d_pixar')}
                    className="mt-0.5 text-teal-600 focus:ring-teal-500"
                  />
                  <div>
                    <span className="text-xs font-bold block text-slate-800 dark:text-slate-100">
                      🎨 3D Hoạt hình Pixar (Disney Character)
                    </span>
                    <span className="text-[11px] text-slate-500 dark:text-slate-400 block mt-0.5">
                      Nhân vật 3D dễ thương, ánh sáng ấm áp, biểu cảm sinh động cuốn hút học sinh.
                    </span>
                  </div>
                </label>

                <label className={`p-3 rounded-2xl border cursor-pointer flex items-start gap-3 transition ${
                  conceptStyle === 'flat_vector'
                    ? 'border-teal-500 bg-teal-50/50 dark:bg-teal-950/30 ring-1 ring-teal-500'
                    : 'border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-750'
                }`}>
                  <input
                    type="radio"
                    name="concept_style"
                    value="flat_vector"
                    checked={conceptStyle === 'flat_vector'}
                    onChange={() => setConceptStyle('flat_vector')}
                    className="mt-0.5 text-teal-600 focus:ring-teal-500"
                  />
                  <div>
                    <span className="text-xs font-bold block text-slate-800 dark:text-slate-100">
                      📐 Vector Infographic Hiện đại (Flat Art)
                    </span>
                    <span className="text-[11px] text-slate-500 dark:text-slate-400 block mt-0.5">
                      Đường nét tối giản, màu sắc phân cấp rõ nét, chuẩn phong cách đồ họa giáo khoa.
                    </span>
                  </div>
                </label>

                <label className={`p-3 rounded-2xl border cursor-pointer flex items-start gap-3 transition ${
                  conceptStyle === 'chalkboard'
                    ? 'border-teal-500 bg-teal-50/50 dark:bg-teal-950/30 ring-1 ring-teal-500'
                    : 'border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-750'
                }`}>
                  <input
                    type="radio"
                    name="concept_style"
                    value="chalkboard"
                    checked={conceptStyle === 'chalkboard'}
                    onChange={() => setConceptStyle('chalkboard')}
                    className="mt-0.5 text-teal-600 focus:ring-teal-500"
                  />
                  <div>
                    <span className="text-xs font-bold block text-slate-800 dark:text-slate-100">
                      ✏️ Bảng phấn học đường (Chalkboard Sketch)
                    </span>
                    <span className="text-[11px] text-slate-500 dark:text-slate-400 block mt-0.5">
                      Nét vẽ phấn màu trên nền bảng đen lớp học, gần gũi với phong cách giảng dạy truyền thống.
                    </span>
                  </div>
                </label>
              </div>
            </div>

            {conceptError && (
              <div className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 text-xs text-rose-600 dark:text-rose-400 flex items-start gap-2">
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                <span>{conceptError}</span>
              </div>
            )}

            <button
              onClick={handleGenerateConceptPrompt}
              disabled={isGeneratingConcept}
              className="w-full py-3 rounded-2xl bg-gradient-to-r from-teal-600 to-emerald-600 hover:from-teal-700 hover:to-emerald-700 text-white font-bold text-xs shadow-md transition flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
            >
              {isGeneratingConcept ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>AI đang thiết kế Prompt...</span>
                </>
              ) : (
                <>
                  <Sparkles className="w-4 h-4 text-amber-300" />
                  <span>Tạo Prompt Ảnh Khái Niệm Bằng AI</span>
                </>
              )}
            </button>
          </div>

          {/* CỘT PHẢI: KẾT QUẢ PROMPT ĐỂ COPY & MỞ NHANH */}
          <div className="lg:col-span-7 space-y-4">
            {conceptPromptVi || conceptPromptEn ? (
              <div className="space-y-4">
                {/* 1. Ý tưởng sư phạm */}
                {conceptDraft && (
                  <div className="p-4 bg-teal-50/70 dark:bg-teal-950/40 rounded-2xl border border-teal-200/80 dark:border-teal-800/60 space-y-1.5">
                    <span className="text-xs font-extrabold uppercase tracking-wider text-teal-800 dark:text-teal-300 flex items-center gap-1.5">
                      <Lightbulb className="w-4 h-4 text-amber-500" />
                      Ý tưởng sư phạm & Cách liên tưởng:
                    </span>
                    <p className="text-xs text-slate-700 dark:text-slate-300 leading-relaxed">
                      {conceptDraft}
                    </p>
                  </div>
                )}

                {/* 2. CÂU LỆNH PROMPT TIẾNG VIỆT */}
                <div className="bg-white dark:bg-slate-800 p-5 rounded-3xl border border-slate-200 dark:border-slate-700 shadow-xs space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-slate-800 dark:text-slate-200 flex items-center gap-1.5">
                      🇻🇳 Câu Lệnh Tiếng Việt (Dán vào Gemini / ChatGPT):
                    </span>

                    <button
                      onClick={() => copyToClipboard(conceptPromptVi, 'concept_vi')}
                      className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-teal-600 hover:bg-teal-700 text-white font-bold text-xs shadow transition cursor-pointer"
                    >
                      {copiedConceptVi ? <Check className="w-3.5 h-3.5 text-emerald-300" /> : <Copy className="w-3.5 h-3.5" />}
                      <span>{copiedConceptVi ? 'Đã sao chép!' : 'Sao chép Prompt'}</span>
                    </button>
                  </div>

                  <div className="p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs text-slate-700 dark:text-slate-300 leading-relaxed font-mono whitespace-pre-wrap select-all">
                    {conceptPromptVi}
                  </div>
                </div>

                {/* 3. CÂU LỆNH PROMPT TIẾNG ANH (MIDJOURNEY / DALL-E) */}
                <div className="bg-white dark:bg-slate-800 p-5 rounded-3xl border border-slate-200 dark:border-slate-700 shadow-xs space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-slate-800 dark:text-slate-200 flex items-center gap-1.5">
                      🇬🇧 Câu Lệnh Tiếng Anh (Dán vào Midjourney / DALL-E 3 / Flux):
                    </span>

                    <button
                      onClick={() => copyToClipboard(conceptPromptEn, 'concept_en')}
                      className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-700 hover:bg-slate-800 text-white font-bold text-xs shadow transition cursor-pointer"
                    >
                      {copiedConceptEn ? <Check className="w-3.5 h-3.5 text-emerald-300" /> : <Copy className="w-3.5 h-3.5" />}
                      <span>{copiedConceptEn ? 'Đã sao chép!' : 'Sao chép Prompt'}</span>
                    </button>
                  </div>

                  <div className="p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs text-slate-700 dark:text-slate-300 leading-relaxed font-mono whitespace-pre-wrap select-all">
                    {conceptPromptEn}
                  </div>
                </div>

                {/* 4. CÁC NÚT MỞ NHANH CÔNG CỤ TẠO ẢNH */}
                <div className="p-4 bg-slate-50 dark:bg-slate-900/60 rounded-3xl border border-slate-200 dark:border-slate-700 space-y-2.5">
                  <span className="text-xs font-bold text-slate-700 dark:text-slate-300 block">
                    🚀 Mở nhanh các công cụ AI tạo ảnh (Dán prompt vào để vẽ ngay):
                  </span>

                  <div className="flex flex-wrap gap-2">
                    <a
                      href="https://gemini.google.com/"
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-teal-50 dark:bg-teal-950/50 text-teal-700 dark:text-teal-300 border border-teal-200 dark:border-teal-800 font-bold text-xs hover:bg-teal-100 transition"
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
                      href="https://www.midjourney.com/"
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-purple-50 dark:bg-purple-950/50 text-purple-700 dark:text-purple-300 border border-purple-200 dark:border-purple-800 font-bold text-xs hover:bg-purple-100 transition"
                    >
                      <ExternalLink className="w-3.5 h-3.5" />
                      Mở Midjourney
                    </a>
                  </div>
                </div>
              </div>
            ) : (
              <div className="bg-white dark:bg-slate-800 p-8 rounded-3xl border border-dashed border-slate-300 dark:border-slate-700 text-center min-h-[380px] flex flex-col items-center justify-center">
                <div className="w-14 h-14 rounded-2xl bg-teal-50 dark:bg-teal-900/30 text-teal-600 flex items-center justify-center mb-3">
                  <ImageIcon className="w-7 h-7" />
                </div>
                <h4 className="font-bold text-slate-700 dark:text-slate-200 text-sm">
                  Chưa có câu lệnh Prompt nào
                </h4>
                <p className="text-xs text-slate-400 mt-1 max-w-sm">
                  Nhập tên khái niệm hoặc chọn gợi ý ở cột bên trái và bấm <strong>"Tạo Prompt Ảnh Khái Niệm"</strong> để AI sáng tạo câu lệnh sư phạm tối ưu.
                </p>
              </div>
            )}
          </div>
        </div>
      )}

      {/* =====================================================================
          3. NỘI DUNG CHẾ ĐỘ 2: TẠO PROMPT VIDEO NOTEBOOK (NOTEBOOKLM)
      ====================================================================== */}
      {activeMode === 'notebook' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* CỘT TRÁI: TẢI TÀI LIỆU SGK & CẤU HÌNH VIDEO */}
          <div className="lg:col-span-5 bg-white dark:bg-slate-800 p-6 rounded-3xl border border-slate-200 dark:border-slate-700 shadow-xs space-y-5">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-700">
              <span className="font-bold text-sm text-slate-800 dark:text-slate-100 flex items-center gap-2">
                <Video className="w-4 h-4 text-indigo-600 dark:text-indigo-400" />
                Tài liệu Bài học & Yêu cầu Video
              </span>
            </div>

            {/* Tải tệp SGK */}
            <div className="space-y-2">
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-200">
                Tải lên trang sách giáo khoa (PDF, Word, Ảnh)
              </label>

              <div 
                onClick={() => notebookFileInputRef.current?.click()}
                className="border-2 border-dashed border-slate-300 dark:border-slate-600 hover:border-indigo-500 dark:hover:border-indigo-400 rounded-2xl p-4 text-center cursor-pointer transition bg-slate-50 dark:bg-slate-900/40"
              >
                <Upload className="w-7 h-7 text-indigo-500 mx-auto mb-1.5" />
                <span className="text-xs font-bold text-slate-700 dark:text-slate-200 block">
                  Bấm để chọn file hoặc kéo thả vào đây
                </span>
                <span className="text-[11px] text-slate-400 block mt-0.5">
                  Hỗ trợ: .pdf, .docx, .png, .jpg, .jpeg
                </span>
                <input
                  ref={notebookFileInputRef}
                  type="file"
                  multiple
                  accept=".pdf,.docx,.doc,image/*"
                  onChange={handleFileSelect}
                  className="hidden"
                />
              </div>

              {/* Danh sách tệp đã chọn */}
              {notebookFiles.length > 0 && (
                <div className="space-y-1.5 pt-1">
                  {notebookFiles.map((f, i) => (
                    <div key={i} className="flex items-center justify-between p-2 rounded-xl bg-slate-100 dark:bg-slate-700/50 text-xs">
                      <span className="truncate max-w-[200px] font-medium text-slate-700 dark:text-slate-200">
                        📄 {f.name} ({(f.size / 1024).toFixed(1)} KB)
                      </span>
                      <button
                        onClick={() => handleRemoveFile(i)}
                        className="text-rose-500 hover:text-rose-700 text-xs font-bold px-1"
                      >
                        ✕
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Dán nội dung text bài học */}
            <div className="space-y-1.5">
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-200">
                Hoặc dán trực tiếp nội dung bài học SGK
              </label>
              <textarea
                value={notebookLessonText}
                onChange={e => setNotebookLessonText(e.target.value)}
                placeholder="Dán nội dung lý thuyết bài học, các định nghĩa, định lý, công thức..."
                rows={4}
                className="w-full px-3.5 py-2.5 rounded-xl text-xs bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 focus:outline-none focus:ring-2 focus:ring-indigo-500 text-slate-800 dark:text-slate-100 placeholder-slate-400 resize-none font-mono"
              />
            </div>

            {/* Các tùy chọn chuyên biệt cho NotebookLM Video Overview */}
            <div className="space-y-3 pt-2 border-t border-slate-100 dark:border-slate-700">
              <span className="text-xs font-bold text-slate-800 dark:text-slate-200 block">
                Cấu hình Sư phạm cho Video Overview:
              </span>

              {/* Checkbox 1: Không bài tập, chỉ lý thuyết cốt lõi */}
              <label className="flex items-start gap-2.5 cursor-pointer">
                <input
                  type="checkbox"
                  checked={pureTheoryOnly}
                  onChange={e => setPureTheoryOnly(e.target.checked)}
                  className="mt-0.5 text-indigo-600 focus:ring-indigo-500 rounded"
                />
                <div>
                  <span className="text-xs font-bold text-slate-800 dark:text-slate-200 block">
                    🎯 Chỉ tập trung lý thuyết cốt lõi (Tuyệt đối không giải bài tập)
                  </span>
                  <span className="text-[11px] text-slate-500 dark:text-slate-400 block mt-0.5 leading-relaxed">
                    Yêu cầu NotebookLM loại bỏ toàn bộ các ví dụ và bài tập giải mẫu, tập trung 100% vào định nghĩa, định lý và công thức.
                  </span>
                </div>
              </label>

              {/* Checkbox 2: Trích xuất và mô tả hình vẽ lý thuyết */}
              <label className="flex items-start gap-2.5 cursor-pointer">
                <input
                  type="checkbox"
                  checked={includeDiagrams}
                  onChange={e => setIncludeDiagrams(e.target.checked)}
                  className="mt-0.5 text-indigo-600 focus:ring-indigo-500 rounded"
                />
                <div>
                  <span className="text-xs font-bold text-slate-800 dark:text-slate-200 block">
                    📊 Trích xuất và mô tả chi tiết hình vẽ lý thuyết
                  </span>
                  <span className="text-[11px] text-slate-500 dark:text-slate-400 block mt-0.5 leading-relaxed">
                    Chỉ đạo NotebookLM diễn giải trực quan các hình vẽ, đồ thị, sơ đồ có trong tài liệu SGK để video sinh động.
                  </span>
                </div>
              </label>
            </div>

            {/* Độ dài video */}
            <div className="space-y-1.5">
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-200">
                Thời lượng video mong muốn
              </label>
              <div className="grid grid-cols-3 gap-2">
                {[
                  { id: 'short', label: 'Ngắn gọn (1-2p)' },
                  { id: 'medium', label: 'Chuẩn (3-5p)' },
                  { id: 'deep', label: 'Chuyên sâu (5p+)' }
                ].map(d => (
                  <button
                    key={d.id}
                    type="button"
                    onClick={() => setVideoDuration(d.id as any)}
                    className={`py-2 px-1 text-center rounded-xl text-xs font-bold border transition cursor-pointer ${
                      videoDuration === d.id
                        ? 'border-indigo-600 bg-indigo-50 text-indigo-700 dark:bg-indigo-950 dark:text-indigo-300'
                        : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-50'
                    }`}
                  >
                    {d.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Ghi chú thêm */}
            <div className="space-y-1">
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-200">
                Yêu cầu bổ sung thêm cho NotebookLM (Tùy chọn)
              </label>
              <input
                type="text"
                value={notebookExtraPrompt}
                onChange={e => setNotebookExtraPrompt(e.target.value)}
                placeholder="VD: Nhấn mạnh vào ứng dụng vật lý thực tế, nói giọng truyền cảm..."
                className="w-full px-3.5 py-2 rounded-xl text-xs bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 focus:outline-none focus:ring-2 focus:ring-indigo-500 text-slate-800 dark:text-slate-100 placeholder-slate-400"
              />
            </div>

            {notebookError && (
              <div className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 text-xs text-rose-600 dark:text-rose-400 flex items-start gap-2">
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                <span>{notebookError}</span>
              </div>
            )}

            <button
              onClick={handleGenerateNotebookPrompt}
              disabled={isGeneratingNotebook}
              className="w-full py-3 rounded-2xl bg-gradient-to-r from-indigo-600 to-purple-600 hover:from-indigo-700 hover:to-purple-700 text-white font-bold text-xs shadow-md transition flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
            >
              {isGeneratingNotebook ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>{notebookStatus || 'Đang biên soạn prompt video...'}</span>
                </>
              ) : (
                <>
                  <Play className="w-4 h-4 fill-current text-amber-300" />
                  <span>Tạo Prompt Video NotebookLM</span>
                </>
              )}
            </button>
          </div>

          {/* CỘT PHẢI: KẾT QUẢ PROMPT CHỈ ĐẠO CHO NOTEBOOKLM */}
          <div className="lg:col-span-7 space-y-4">
            {generatedNotebookPrompt ? (
              <div className="bg-white dark:bg-slate-800 p-6 rounded-3xl border border-slate-200 dark:border-slate-700 shadow-xs space-y-4">
                <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-700">
                  <div className="flex items-center gap-2">
                    <span className="w-7 h-7 rounded-lg bg-indigo-100 dark:bg-indigo-900/60 text-indigo-600 dark:text-indigo-400 flex items-center justify-center">
                      <Video className="w-4 h-4" />
                    </span>
                    <span className="font-bold text-sm text-slate-800 dark:text-slate-100">
                      Câu Lệnh Chỉ Đạo Video Overview Cho NotebookLM
                    </span>
                  </div>

                  <button
                    onClick={() => copyToClipboard(generatedNotebookPrompt, 'notebook')}
                    className="flex items-center gap-1.5 px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-bold text-xs shadow transition cursor-pointer"
                  >
                    {copiedNotebook ? <Check className="w-4 h-4 text-emerald-300" /> : <Copy className="w-4 h-4" />}
                    <span>{copiedNotebook ? 'Đã sao chép!' : 'Sao chép Câu lệnh'}</span>
                  </button>
                </div>

                <div className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs font-mono text-slate-800 dark:text-slate-200 leading-relaxed whitespace-pre-wrap select-all max-h-[460px] overflow-y-auto">
                  {generatedNotebookPrompt || 'Đang biên soạn câu lệnh...'}
                </div>

                {/* HƯỚNG DẪN 3 BƯỚC & NÚT MỞ NHANH */}
                <div className="p-4 bg-indigo-50/60 dark:bg-indigo-950/30 rounded-2xl border border-indigo-100 dark:border-indigo-900/50 space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-indigo-900 dark:text-indigo-200 flex items-center gap-1.5">
                      <Info className="w-3.5 h-3.5" />
                      3 Bước dán vào NotebookLM:
                    </span>
                    <a
                      href="https://notebooklm.google.com/"
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold transition shadow-xs"
                    >
                      <ExternalLink className="w-3.5 h-3.5" />
                      Mở Google NotebookLM
                    </a>
                  </div>

                  <ol className="text-xs text-indigo-800 dark:text-indigo-300 space-y-1 list-decimal pl-4">
                    <li>Mở cuốn sổ tay bài học của bạn trên <strong>Google NotebookLM</strong> và tải file bài học lên.</li>
                    <li>Bấm nút <strong>"Sao chép Câu lệnh"</strong> ở phía trên.</li>
                    <li>Ở góc trên bên phải NotebookLM, chọn <strong>"Tổng quan bằng video" ➔ "Tùy chỉnh"</strong>, dán câu lệnh này vào và bấm <strong>Tạo</strong>!</li>
                  </ol>
                </div>
              </div>
            ) : (
              <div className="bg-white dark:bg-slate-800 p-8 rounded-3xl border border-dashed border-slate-300 dark:border-slate-700 text-center min-h-[380px] flex flex-col items-center justify-center">
                <div className="w-14 h-14 rounded-2xl bg-indigo-50 dark:bg-indigo-900/30 text-indigo-600 flex items-center justify-center mb-3">
                  <Video className="w-7 h-7" />
                </div>
                <h4 className="font-bold text-slate-700 dark:text-slate-200 text-sm">
                  Chưa có câu lệnh kịch bản video nào
                </h4>
                <p className="text-xs text-slate-400 mt-1 max-w-sm">
                  Tải file bài học SGK ở cột bên trái và bấm <strong>"Tạo Prompt Video NotebookLM"</strong> để AI phân tích và biên soạn câu lệnh chỉ đạo chuẩn xác.
                </p>
              </div>
            )}
          </div>
        </div>
      )}

      {/* =====================================================================
          4. NỘI DUNG CHẾ ĐỘ 3: TẠO PROMPT POSTER THÔNG BÁO
      ====================================================================== */}
      {activeMode === 'poster' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* CỘT TRÁI: FORM CẤU HÌNH THÔNG BÁO POSTER */}
          <div className="lg:col-span-5 bg-white dark:bg-slate-800 p-6 rounded-3xl border border-slate-200 dark:border-slate-700 shadow-xs space-y-5">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-700">
              <span className="font-bold text-sm text-slate-800 dark:text-slate-100 flex items-center gap-2">
                <Megaphone className="w-4 h-4 text-amber-600 dark:text-amber-400" />
                Cấu hình Poster Thông Báo Học Đường
              </span>
            </div>

            {/* Mẫu sự kiện nhanh */}
            <div className="space-y-1.5">
              <span className="text-[11px] font-bold text-slate-500 dark:text-slate-400 block">
                Chọn nhanh mẫu sự kiện phổ biến:
              </span>
              <div className="flex flex-wrap gap-1.5">
                {[
                  { id: 'khaigiang', label: '🔔 Khai giảng' },
                  { id: 'stem', label: '🚀 Hội thi STEM' },
                  { id: '2011', label: '💐 Tri ân 20/11' },
                  { id: 'hsg', label: '🏆 Tuyên dương HSG' },
                  { id: 'rungchuong', label: '🔔 Rung Chuông Vàng' },
                ].map(item => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => applyPosterPreset(item.id as any)}
                    className="text-[11px] px-2.5 py-1 rounded-lg bg-amber-50 dark:bg-amber-950/40 text-amber-800 dark:text-amber-300 hover:bg-amber-100 dark:hover:bg-amber-900/60 border border-amber-200/80 dark:border-amber-800 transition font-medium cursor-pointer"
                  >
                    {item.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Tiêu đề chính */}
            <div className="space-y-1.5">
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-200">
                Tiêu đề chính sự kiện / thông báo <span className="text-rose-500">*</span>
              </label>
              <input
                type="text"
                value={posterTitle}
                onChange={e => setPosterTitle(e.target.value)}
                placeholder="VD: LỄ KHAI GIẢNG NĂM HỌC 2026 - 2027, NGÀY HỘI STEM..."
                className="w-full px-3.5 py-2.5 rounded-xl text-xs bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 focus:outline-none focus:ring-2 focus:ring-amber-500 text-slate-800 dark:text-slate-100 font-bold placeholder-slate-400"
              />
            </div>

            {/* Khẩu hiệu / Tiêu đề phụ */}
            <div className="space-y-1.5">
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-200">
                Khẩu hiệu / Slogan / Tiêu đề phụ (Tùy chọn)
              </label>
              <input
                type="text"
                value={posterSubtitle}
                onChange={e => setPosterSubtitle(e.target.value)}
                placeholder="VD: Vững bước tương lai - Khát vọng vươn xa, Tri ân thầy cô..."
                className="w-full px-3.5 py-2 rounded-xl text-xs bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 focus:outline-none focus:ring-2 focus:ring-amber-500 text-slate-800 dark:text-slate-100 placeholder-slate-400"
              />
            </div>

            {/* Đơn vị tổ chức */}
            <div className="space-y-1.5">
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-200">
                Đơn vị tổ chức
              </label>
              <input
                type="text"
                value={posterOrganizer}
                onChange={e => setPosterOrganizer(e.target.value)}
                placeholder="VD: Trường THPT Lê Hoàng Chiếu, Đoàn Thanh Niên..."
                className="w-full px-3.5 py-2 rounded-xl text-xs bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 focus:outline-none focus:ring-2 focus:ring-amber-500 text-slate-800 dark:text-slate-100 placeholder-slate-400"
              />
            </div>

            {/* Chi tiết thời gian, địa điểm, thành phần */}
            <div className="space-y-1.5">
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-200">
                Chi tiết thời gian, địa điểm & nội dung
              </label>
              <textarea
                value={posterDetails}
                onChange={e => setPosterDetails(e.target.value)}
                placeholder="VD: Thời gian: 07h30 ngày 05/09/2026 tại Sân trường chính. Thành phần tham dự: Toàn thể cán bộ, giáo viên và học sinh..."
                rows={3}
                className="w-full px-3.5 py-2 rounded-xl text-xs bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 focus:outline-none focus:ring-2 focus:ring-amber-500 text-slate-800 dark:text-slate-100 placeholder-slate-400 resize-none"
              />
            </div>

            {/* Phong cách thiết kế Poster */}
            <div className="space-y-1.5">
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-200">
                Phong cách thiết kế Poster
              </label>
              <select
                value={posterStyle}
                onChange={e => setPosterStyle(e.target.value as any)}
                className="w-full px-3 py-2.5 rounded-xl text-xs bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-100 font-medium"
              >
                <option value="dynamic">🎉 Trẻ trung & Năng động (Teen / Hoạt động ngoại khóa)</option>
                <option value="modern">✨ Hiện đại & Tối giản (Minimalist / Clean Typography)</option>
                <option value="ceremonial">👑 Trang trọng & Lễ hội (Vinh danh, Kỷ niệm, Khai giảng)</option>
                <option value="scitech">🔬 Khoa học & Công nghệ (STEM Expo, Robot, Không gian)</option>
                <option value="blackboard">✏️ Phấn bảng & Học đường (Vintage Chalkboard Heritage)</option>
              </select>
            </div>

            {/* Tỉ lệ khung hình & Tone màu */}
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-200">
                  Tỉ lệ khung hình
                </label>
                <select
                  value={posterAspectRatio}
                  onChange={e => setPosterAspectRatio(e.target.value as any)}
                  className="w-full px-3 py-2 rounded-xl text-xs bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-100"
                >
                  <option value="portrait_3_4">📱 Khung dọc 3:4 (In Poster/Standee)</option>
                  <option value="landscape_16_9">🖥️ Khung ngang 16:9 (LED sân khấu)</option>
                  <option value="square_1_1">⏹️ Khung vuông 1:1 (Fanpage Facebook)</option>
                </select>
              </div>

              <div className="space-y-1.5">
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-200">
                  Tone màu chủ đạo
                </label>
                <select
                  value={posterColorTheme}
                  onChange={e => setPosterColorTheme(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl text-xs bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-100"
                >
                  <option value="Xanh navy & Vàng gold (Trang trọng, vinh danh)">Xanh navy & Vàng gold</option>
                  <option value="Đỏ cờ & Vàng rực rỡ (Khai mạc, lễ hội truyền thống)">Đỏ cờ & Vàng rực rỡ</option>
                  <option value="Xanh dương & Cam (Trẻ trung, hiện đại)">Xanh dương & Cam</option>
                  <option value="Xanh Cyan & Tím Neon (Công nghệ STEM, Futuristic)">Xanh Cyan & Tím Neon</option>
                  <option value="Xanh lá cây & Trắng (Thân thiện, Môi trường)">Xanh lá cây & Trắng</option>
                </select>
              </div>
            </div>

            {posterError && (
              <div className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 text-xs text-rose-600 dark:text-rose-400 flex items-start gap-2">
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                <span>{posterError}</span>
              </div>
            )}

            <button
              onClick={handleGeneratePosterPrompt}
              disabled={isGeneratingPoster}
              className="w-full py-3 rounded-2xl bg-gradient-to-r from-amber-600 to-orange-600 hover:from-amber-700 hover:to-orange-700 text-white font-bold text-xs shadow-md transition flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
            >
              {isGeneratingPoster ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>AI đang thiết kế bố cục Poster...</span>
                </>
              ) : (
                <>
                  <Sparkles className="w-4 h-4 text-amber-200" />
                  <span>Tạo Prompt Poster Thông Báo Bằng AI</span>
                </>
              )}
            </button>
          </div>

          {/* CỘT PHẢI: KẾT QUẢ PROMPT POSTER ĐỂ COPY & MỞ NHANH */}
          <div className="lg:col-span-7 space-y-4">
            {posterPromptVi || posterPromptEn ? (
              <div className="space-y-4">
                {/* 1. Ý tưởng bố cục & thị giác */}
                {posterDesignConcept && (
                  <div className="p-4 bg-amber-50/70 dark:bg-amber-950/40 rounded-2xl border border-amber-200/80 dark:border-amber-800/60 space-y-1.5">
                    <span className="text-xs font-extrabold uppercase tracking-wider text-amber-800 dark:text-amber-300 flex items-center gap-1.5">
                      <LayoutTemplate className="w-4 h-4 text-amber-600" />
                      Ý tưởng bố cục & Phân tầng thị giác (Visual Hierarchy):
                    </span>
                    <p className="text-xs text-slate-700 dark:text-slate-300 leading-relaxed whitespace-pre-wrap">
                      {posterDesignConcept}
                    </p>
                  </div>
                )}

                {/* 2. CÂU LỆNH PROMPT TIẾNG VIỆT */}
                <div className="bg-white dark:bg-slate-800 p-5 rounded-3xl border border-slate-200 dark:border-slate-700 shadow-xs space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-slate-800 dark:text-slate-200 flex items-center gap-1.5">
                      🇻🇳 Câu Lệnh Tiếng Việt (Dán vào Gemini / ChatGPT):
                    </span>

                    <button
                      onClick={() => copyToClipboard(posterPromptVi, 'poster_vi')}
                      className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-amber-600 hover:bg-amber-700 text-white font-bold text-xs shadow transition cursor-pointer"
                    >
                      {copiedPosterVi ? <Check className="w-3.5 h-3.5 text-emerald-300" /> : <Copy className="w-3.5 h-3.5" />}
                      <span>{copiedPosterVi ? 'Đã sao chép!' : 'Sao chép Prompt'}</span>
                    </button>
                  </div>

                  <div className="p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs text-slate-700 dark:text-slate-300 leading-relaxed font-mono whitespace-pre-wrap select-all max-h-[250px] overflow-y-auto">
                    {posterPromptVi}
                  </div>
                </div>

                {/* 3. CÂU LỆNH PROMPT TIẾNG ANH (MIDJOURNEY / DALL-E / CANVA AI) */}
                <div className="bg-white dark:bg-slate-800 p-5 rounded-3xl border border-slate-200 dark:border-slate-700 shadow-xs space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-slate-800 dark:text-slate-200 flex items-center gap-1.5">
                      🇬🇧 Câu Lệnh Tiếng Anh (Dán vào Midjourney / Canva AI / DALL-E 3):
                    </span>

                    <button
                      onClick={() => copyToClipboard(posterPromptEn, 'poster_en')}
                      className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-700 hover:bg-slate-800 text-white font-bold text-xs shadow transition cursor-pointer"
                    >
                      {copiedPosterEn ? <Check className="w-3.5 h-3.5 text-emerald-300" /> : <Copy className="w-3.5 h-3.5" />}
                      <span>{copiedPosterEn ? 'Đã sao chép!' : 'Sao chép Prompt'}</span>
                    </button>
                  </div>

                  <div className="p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs text-slate-700 dark:text-slate-300 leading-relaxed font-mono whitespace-pre-wrap select-all max-h-[250px] overflow-y-auto">
                    {posterPromptEn}
                  </div>
                </div>

                {/* 4. CÁC NÚT MỞ NHANH CÔNG CỤ TẠO POSTER */}
                <div className="p-4 bg-slate-50 dark:bg-slate-900/60 rounded-3xl border border-slate-200 dark:border-slate-700 space-y-2.5">
                  <span className="text-xs font-bold text-slate-700 dark:text-slate-300 block">
                    🚀 Mở nhanh các công cụ tạo Poster AI (Dán câu lệnh để vẽ nền & bố cục):
                  </span>

                  <div className="flex flex-wrap gap-2">
                    <a
                      href="https://gemini.google.com/"
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-amber-50 dark:bg-amber-950/50 text-amber-700 dark:text-amber-300 border border-amber-200 dark:border-amber-800 font-bold text-xs hover:bg-amber-100 transition"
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
                      href="https://www.canva.com/"
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-sky-50 dark:bg-sky-950/50 text-sky-700 dark:text-sky-300 border border-sky-200 dark:border-sky-800 font-bold text-xs hover:bg-sky-100 transition"
                    >
                      <ExternalLink className="w-3.5 h-3.5" />
                      Mở Canva Poster
                    </a>

                    <a
                      href="https://www.midjourney.com/"
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-purple-50 dark:bg-purple-950/50 text-purple-700 dark:text-purple-300 border border-purple-200 dark:border-purple-800 font-bold text-xs hover:bg-purple-100 transition"
                    >
                      <ExternalLink className="w-3.5 h-3.5" />
                      Mở Midjourney
                    </a>
                  </div>

                  <p className="text-[11px] text-slate-400 mt-1">
                    💡 Mẹo: AI sẽ vẽ phông nền và bố cục minh họa kèm khoảng trống an toàn. Thầy cô chỉ cần tải ảnh về và mở trên Canva hoặc PowerPoint để chèn chữ thông báo chi tiết rất đẹp mắt!
                  </p>
                </div>
              </div>
            ) : (
              <div className="bg-white dark:bg-slate-800 p-8 rounded-3xl border border-dashed border-slate-300 dark:border-slate-700 text-center min-h-[380px] flex flex-col items-center justify-center">
                <div className="w-14 h-14 rounded-2xl bg-amber-50 dark:bg-amber-900/30 text-amber-600 flex items-center justify-center mb-3">
                  <Megaphone className="w-7 h-7" />
                </div>
                <h4 className="font-bold text-slate-700 dark:text-slate-200 text-sm">
                  Chưa có câu lệnh Prompt Poster nào
                </h4>
                <p className="text-xs text-slate-400 mt-1 max-w-sm">
                  Chọn mẫu sự kiện hoặc nhập thông tin ở cột bên trái và bấm <strong>"Tạo Prompt Poster Thông Báo Bằng AI"</strong> để tạo câu lệnh thiết kế đồ họa chuyên nghiệp.
                </p>
              </div>
            )}
          </div>
        </div>
      )}

    </div>
  );
}
