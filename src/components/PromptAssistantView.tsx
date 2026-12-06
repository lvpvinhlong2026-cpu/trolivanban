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
  LayoutTemplate,
  Film,
  Lock,
  ClipboardPaste,
  X
} from 'lucide-react';
import MathIllustrationView from './MathIllustrationView';
import { callGeminiAI, callGeminiWithFiles } from '../utils/gemini';

interface Props {
  apiKey: string;
  model: string;
  initialMode?: 'concept' | 'notebook' | 'poster' | 'math_realworld' | 'video';
}

export default function PromptAssistantView({ apiKey, model, initialMode = 'concept' }: Props) {
  const [activeMode, setActiveMode] = useState<'concept' | 'notebook' | 'poster' | 'math_realworld' | 'video'>(initialMode);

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
  const [conceptDraft, setConceptDraft] = useState('');
  const [conceptPromptVi, setConceptPromptVi] = useState('');
  const [conceptPromptEn, setConceptPromptEn] = useState('');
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
  const [posterRawText, setPosterRawText] = useState('');
  const [posterImages, setPosterImages] = useState<Array<{ id: string; dataUrl: string; mimeType: string; name: string }>>([]);
  const [isAnalyzingPosterInput, setIsAnalyzingPosterInput] = useState(false);
  const posterImageInputRef = useRef<HTMLInputElement>(null);

  // ==========================================
  // STATE CHẾ ĐỘ 5: TẠO PROMPT VIDEO AI TỪ NỘI DUNG
  // ==========================================
  const [videoSourceText, setVideoSourceText] = useState('');
  const [videoCharacterDesc, setVideoCharacterDesc] = useState('');
  const [lockCharacterConsistency, setLockCharacterConsistency] = useState(true);
  const [videoStyle, setVideoStyle] = useState<
    '3d_pixar' | 'cinematic' | 'motion_2d' | 'documentary' | 'anime' | 'claymation' | 'watercolor' | 'whiteboard'
  >('3d_pixar');
  const [videoDurationMode, setVideoDurationMode] = useState<'ai_auto' | 'multi_scene' | 'single_clip'>('ai_auto');
  const [videoSceneCount, setVideoSceneCount] = useState<number>(4);
  const [videoDurationSec, setVideoDurationSec] = useState<number>(30);
  const [videoAspectRatio, setVideoAspectRatio] = useState<'16:9' | '9:16'>('16:9');
  const [videoConcept, setVideoConcept] = useState('');
  const [videoPromptVi, setVideoPromptVi] = useState('');
  const [videoPromptEn, setVideoPromptEn] = useState('');
  const [isGeneratingVideo, setIsGeneratingVideo] = useState(false);
  const [videoError, setVideoError] = useState('');
  const [copiedVideoVi, setCopiedVideoVi] = useState(false);
  const [copiedVideoEn, setCopiedVideoEn] = useState(false);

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

    try {
      let styleInstruction = '';
      if (conceptStyle === 'puns') {
        styleInstruction = `PHONG CÁCH: ĐUỔI HÌNH BẮT CHỮ CHUẨN TIẾNG VIỆT (Visual Wordplay / Rebus Puzzle).
Yêu cầu BẮT BUỘC để người xem nhìn hình ĐOÁN ĐÚNG NGAY lập tức:
1. Tách "${conceptText}" thành từng tiếng/âm tiết, với mỗi tiếng hãy chọn 1 hình ảnh/biểu tượng DỄ NHẬN BIẾT NHẤT theo 2 quy tắc ưu tiên:
   - Ưu tiên 1 (Đồng âm chính xác 100% cả vần lẫn dấu): Chỉ dùng khi có sự vật trùng âm thật (vd: "Bến Tre" = Bến đò + Cây tre; "Đạo hàm" = Đạo sĩ + Hàm răng; "Cần Thơ" = Cái cân + Cuốn thơ).
   - Ưu tiên 2 (Nghĩa Hán-Việt / Biểu tượng trực quan chuẩn xác khi tiếng đó không có danh từ đồng âm): Tuyệt đối KHÔNG gượng ép sai vần/sai dấu (CẤM bịa kiểu "Vĩnh" thành "Vỉ nướng" hay "bình phong" rất vô lý). Thay vào đó, dùng biểu tượng mang đúng nghĩa tiếng đó: vd "Vĩnh" = biểu tượng vô cực (∞) / đồng hồ cát "vĩnh cửu", "Long" = Con rồng, "Sơn" = Ngọn núi, "Hải" = Biển, "Thiên" = Bầu trời, "Minh" = Mặt trời sáng... Ví dụ: "Vĩnh Long" = Biểu tượng vô cực ∞ (Vĩnh) + Con rồng vàng (Long) đặt cạnh nhau rõ ràng!
2. Bố cục ảnh phải tách bạch 2-3 hình ảnh rõ nét (có thể đặt cạnh nhau theo thứ tự từ trái sang phải, nền sạch tối giản) để học sinh ghép chữ từ trái qua phải là đoán ra ngay "${conceptText}".`;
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
Người dùng là giáo viên cần tạo câu lệnh (Prompt) để tạo ảnh minh họa/ảnh đố vui cho Khái niệm: "${conceptText}".

${styleInstruction}

NHIỆM VỤ CỦA BẠN: Đi thẳng vào kết quả, TUYỆT ĐỐI KHÔNG viết lời mở đầu, KHÔNG dùng dấu ### hay ---. Xuất đúng 3 phần ngắn gọn, đủ ý theo format sau:

[PHẦN 1: Ý TƯỞNG SƯ PHẠM]
(Viết ngắn gọn 2-3 câu bằng tiếng Việt về ý tưởng hình ảnh và cách học sinh liên tưởng ra "${conceptText}").

[PHẦN 2: CÂU LỆNH PROMPT TIẾNG VIỆT]
(1 đoạn văn hoàn chỉnh bằng tiếng Việt mô tả chi tiết bố cục, đối tượng, màu sắc, ánh sáng để dán vào Gemini / ChatGPT).

[PHẦN 3: CÂU LỆNH PROMPT TIẾNG ANH]
(1 đoạn prompt tiếng Anh hoàn chỉnh cho Midjourney / DALL-E 3 / Flux, kèm 8k resolution, clean background, vivid colors).`;

      const fullText: string = await callGeminiAI(promptToAi, model || 'gemini-3.8-flash', undefined, 0.4);

      // Tách các phần kết quả và làm sạch dấu ':' hoặc '--- ###' dư thừa
      const cleanSection = (s: string) =>
        s.replace(/^[:\s\-*#]+/, '').replace(/[\s\-*#]+$/, '').trim();

      const part1Match = fullText.match(/\[PHẦN 1:?[^\]]*\]([\s\S]*?)(?=\[PHẦN 2|$)/i);
      const part2Match = fullText.match(/\[PHẦN 2:?[^\]]*\]([\s\S]*?)(?=\[PHẦN 3|$)/i);
      const part3Match = fullText.match(/\[PHẦN 3:?[^\]]*\]([\s\S]*?)$/i);

      const draft = part1Match ? cleanSection(part1Match[1]) : '';
      const promptVi = part2Match ? cleanSection(part2Match[1]) : (part1Match ? '' : cleanSection(fullText));
      const promptEn = part3Match ? cleanSection(part3Match[1]) : '';

      setConceptDraft(draft);
      setConceptPromptVi(promptVi);
      setConceptPromptEn(promptEn);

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

        const fullText = await callGeminiWithFiles(
          customPrompt + (notebookLessonText ? `\n\nNội dung văn bản bổ trợ:\n${notebookLessonText}` : ''),
          [{ base64, mimeType: firstFile.type || 'application/pdf' }],
          { model: model || 'gemini-2.0-flash', apiKey }
        );
        setGeneratedNotebookPrompt(fullText || '');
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

        const fullText = await callGeminiAI(promptToAi, model || 'gemini-2.0-flash');
        setGeneratedNotebookPrompt(fullText || '');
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
  const getPosterStyleAndRatio = () => {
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

    return { styleText, ratioText, arTag };
  };

  const readPosterImageFile = (file: File): Promise<{ id: string; dataUrl: string; mimeType: string; name: string }> => {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => {
        resolve({
          id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
          dataUrl: String(reader.result || ''),
          mimeType: file.type || 'image/png',
          name: file.name || 'pasted-image.png',
        });
      };
      reader.onerror = () => reject(new Error('Không thể đọc tệp ảnh đã chọn.'));
      reader.readAsDataURL(file);
    });
  };

  const handlePosterPaste = async (e: React.ClipboardEvent<HTMLTextAreaElement | HTMLDivElement>) => {
    const items = Array.from(e.clipboardData?.items || []);
    const imageItems = items.filter(item => item.type.startsWith('image/'));
    if (imageItems.length === 0) return;

    e.preventDefault();
    try {
      const files = imageItems
        .map(item => item.getAsFile())
        .filter((f): f is File => Boolean(f));
      if (files.length === 0) return;

      const loaded = await Promise.all(files.map(readPosterImageFile));
      setPosterImages(prev => [...prev, ...loaded].slice(0, 4));
      setPosterError('');
    } catch (err: any) {
      setPosterError(err?.message || 'Không thể dán ảnh từ clipboard.');
    }
  };

  const handlePosterImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []).filter(f => f.type.startsWith('image/'));
    if (files.length === 0) return;

    try {
      const loaded = await Promise.all(files.map(readPosterImageFile));
      setPosterImages(prev => [...prev, ...loaded].slice(0, 4));
      setPosterError('');
    } catch (err: any) {
      setPosterError(err?.message || 'Không thể tải ảnh lên.');
    } finally {
      e.target.value = '';
    }
  };

  const handleAnalyzePosterInput = async () => {
    if (!posterRawText.trim() && posterImages.length === 0) {
      setPosterError('Vui lòng dán nội dung thông báo dạng text hoặc ảnh chụp vào ô phía trên.');
      return;
    }
    if (!apiKey) {
      setPosterError('Vui lòng cấu hình API Key ở góc trên cùng bên phải trước khi sử dụng.');
      return;
    }

    setIsAnalyzingPosterInput(true);
    setPosterError('');
    setPosterDesignConcept('');
    setPosterPromptVi('');
    setPosterPromptEn('');

    try {
      const { styleText, ratioText, arTag } = getPosterStyleAndRatio();
      const filesInput = posterImages.map(img => ({
        base64: img.dataUrl,
        mimeType: img.mimeType,
      }));

      const promptToAi = `Bạn là Giám đốc Nghệ thuật Đồ họa (Graphic Art Director) và Chuyên gia Prompt Engineering hàng đầu về thiết kế Poster thông báo học đường & sự kiện.

NGƯỜI DÙNG VỪA DÁN NỘI DUNG CẦN THÔNG BÁO (${posterImages.length > 0 ? `${posterImages.length} hình ảnh đính kèm` : 'không có ảnh'}${posterRawText.trim() ? ' và văn bản thô' : ''}):
${posterRawText.trim() ? `"""\n${posterRawText.trim()}\n"""` : '(Không có văn bản đi kèm, hãy đọc toàn bộ nội dung chữ & bố cục từ hình ảnh đính kèm)'}

CẤU HÌNH MONG MUỐN HIỆN TẠI:
- ${styleText}
- TONE MÀU CHỦ ĐẠO: "${posterColorTheme}"
- ${ratioText}

NHIỆM VỤ CỦA BẠN:
1. Đọc kỹ toàn bộ nội dung thông báo từ ảnh và/hoặc văn bản (OCR chính xác nếu là ảnh chụp văn bản/tin nhắn/công văn; nếu ảnh là poster mẫu thì phân tích cả bố cục thị giác của mẫu đó để tham khảo/cải tiến).
2. Trích xuất thông tin có cấu trúc để điền vào form.
3. Phân tích bố cục chi tiết (phân vùng Trên / Giữa / Dưới, phân tầng thị giác, khối thông tin, điểm nhấn) và viết hoàn chỉnh 2 câu lệnh Prompt (Tiếng Việt & Tiếng Anh) để tạo Poster chứa ĐẦY ĐỦ, CHÍNH XÁC nội dung chữ cần thông báo.

HÃY XUẤT KẾT QUẢ THEO ĐÚNG 4 PHẦN SAU (giữ nguyên các thẻ tiêu đề trong ngoặc vuông):

[TRÍCH XUẤT THÔNG TIN]:
TIÊU ĐỀ CHÍNH: (Viết tiêu đề sự kiện/thông báo ngắn gọn, súc tích nhất)
TIÊU ĐỀ PHỤ: (Slogan/khẩu hiệu hoặc dòng dẫn, nếu không có thì để trống)
ĐƠN VỊ TỔ CHỨC: (Tên trường/đoàn thể/ban tổ chức, nếu không có thì để trống)
CHI TIẾT: (Tóm tắt đầy đủ thời gian, địa điểm, đối tượng, lưu ý quan trọng từ thông báo)

[PHẦN 1: Ý TƯỞNG THIẾT KẾ & BỐ CỤC THỊ GIÁC]:
(Phân tích chi tiết bố cục Poster: Vùng Header trên cùng đặt gì, Vùng trung tâm đặt tiêu đề & hình minh họa gì, Vùng nội dung chi tiết chia cột/thẻ thông tin ra sao, Vùng Footer dưới cùng đặt thông tin liên hệ/đơn vị tổ chức thế nào, phối màu và Typography để thông báo dễ đọc nhất).

[PHẦN 2: CÂU LỆNH PROMPT TIẾNG VIỆT]:
(Một đoạn prompt tiếng Việt hoàn chỉnh, miêu tả rõ bố cục từng vùng, bối cảnh, hình minh họa, ánh sáng, bảng màu VÀ BẮT BUỘC yêu cầu AI hiển thị chính xác toàn bộ các dòng chữ thông báo tiếng Việt đã trích xuất ở trên lên poster, không sai chính tả, bố cục cân đối).

[PHẦN 3: CÂU LỆNH PROMPT TIẾNG ANH CHUYÊN NGHIỆP]:
(Đoạn prompt tiếng Anh tối ưu cho Midjourney / DALL-E 3 / Flux / Canva AI với mô tả bố cục layout rõ ràng, hierarchy typography, kèm nội dung chữ tiếng Việt cần hiển thị chính xác trong dấu ngoặc kép, lighting, 8k resolution, professional graphic poster design ${arTag}).`;

      const fullText = await callGeminiWithFiles(promptToAi, filesInput, {
        model: model || 'gemini-3.8-flash',
        apiKey,
      });

      const extractMatch = fullText.match(/\[TRÍCH XUẤT THÔNG TIN:?[^\]]*\]([\s\S]*?)(?=\[PHẦN 1|$)/i);
      if (extractMatch) {
        const block = extractMatch[1];
        const titleM = block.match(/TIÊU ĐỀ CHÍNH:\s*(.*)/i);
        const subM = block.match(/TIÊU ĐỀ PHỤ:\s*(.*)/i);
        const orgM = block.match(/ĐƠN VỊ TỔ CHỨC:\s*(.*)/i);
        const detM = block.match(/CHI TIẾT:\s*([\s\S]*?)$/i);

        const cleanVal = (v?: string) => {
          const s = (v || '').trim().replace(/^["']|["']$/g, '');
          return /^(không có|trống|none|n\/a|\(trống\))$/i.test(s) ? '' : s;
        };

        const extractedTitle = cleanVal(titleM?.[1]);
        const extractedSub = cleanVal(subM?.[1]);
        const extractedOrg = cleanVal(orgM?.[1]);
        const extractedDet = cleanVal(detM?.[1]);

        if (extractedTitle) setPosterTitle(extractedTitle);
        setPosterSubtitle(extractedSub);
        setPosterOrganizer(extractedOrg);
        if (extractedDet) setPosterDetails(extractedDet);
      }

      const part1Match = fullText.match(/\[PHẦN 1:?[^\]]*\]([\s\S]*?)(?=\[PHẦN 2|$)/i);
      const part2Match = fullText.match(/\[PHẦN 2:?[^\]]*\]([\s\S]*?)(?=\[PHẦN 3|$)/i);
      const part3Match = fullText.match(/\[PHẦN 3:?[^\]]*\]([\s\S]*?)$/i);

      setPosterDesignConcept(part1Match ? part1Match[1].trim() : '');
      setPosterPromptVi(part2Match ? part2Match[1].trim() : fullText.trim());
      setPosterPromptEn(part3Match ? part3Match[1].trim() : '');
    } catch (err: any) {
      setPosterError(err?.message || 'Có lỗi xảy ra khi phân tích nội dung thông báo.');
    } finally {
      setIsAnalyzingPosterInput(false);
    }
  };

  const handleGeneratePosterPrompt = async () => {
    if (!posterTitle.trim()) {
      if (posterRawText.trim() || posterImages.length > 0) {
        await handleAnalyzePosterInput();
        return;
      }
      setPosterError('Vui lòng nhập Tiêu đề chính hoặc dán nội dung thông báo (ảnh/text) ở phía trên.');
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
      const { styleText, ratioText, arTag } = getPosterStyleAndRatio();

      const promptToAi = `Bạn là Giám đốc Nghệ thuật Đồ họa (Graphic Art Director) và Chuyên gia Prompt Engineering hàng đầu thế giới về thiết kế Poster học đường, biểu trưng sự kiện giáo dục (School Event & Announcement Poster).
Thông tin sự kiện do giáo viên cung cấp:
- TIÊU ĐỀ CHÍNH: "${posterTitle}"
- TIÊU ĐỀ PHỤ / SLOGAN: "${posterSubtitle || 'Không có'}"
- ĐƠN VỊ TỔ CHỨC: "${posterOrganizer || 'Trường học'}"
- THỜI GIAN, ĐỊA ĐIỂM & CHI TIẾT: "${posterDetails || 'Không có'}"
- ${styleText}
- TONE MÀU CHỦ ĐẠO: "${posterColorTheme}"
- ${ratioText}

NHIỆM VỤ CỦA BẠN: Hãy phân tích và sinh ra 3 phần rõ ràng theo đúng format sau (BẮT BUỘC đưa đầy đủ nội dung chữ sự kiện lên poster, KHÔNG tạo ảnh nền trống không có chữ):

[PHẦN 1: Ý TƯỞNG THIẾT KẾ & BỐ CỤC THỊ GIÁC]:
(Mô tả ngắn gọn bằng tiếng Việt: Cấu trúc phân tầng thị giác (Visual Hierarchy), hình ảnh trung tâm minh họa, bảng màu phối hợp, và cách sắp xếp typography cho Tiêu đề chính, Slogan, Đơn vị tổ chức và Chi tiết sự kiện sao cho nổi bật, dễ đọc).

[PHẦN 2: CÂU LỆNH PROMPT TIẾNG VIỆT] (Dùng để copy dán trực tiếp vào Gemini hoặc ChatGPT):
(Một đoạn prompt tiếng Việt hoàn chỉnh, miêu tả chi tiết bối cảnh, đối tượng trung tâm, ánh sáng, bảng màu VÀ BẮT BUỘC yêu cầu AI viết rõ ràng, chính xác các dòng chữ tiếng Việt sau lên poster:
- Tiêu đề lớn nổi bật: "${posterTitle}"${posterSubtitle ? `\n- Khẩu hiệu/Tiêu đề phụ: "${posterSubtitle}"` : ''}${posterOrganizer ? `\n- Đơn vị tổ chức: "${posterOrganizer}"` : ''}${posterDetails ? `\n- Thông tin chi tiết: "${posterDetails}"` : ''}
Sắp xếp chữ hài hòa, font chữ hiện đại, sắc nét, không sai chính tả).

[PHẦN 3: CÂU LỆNH PROMPT TIẾNG ANH CHUYÊN NGHIỆP] (Dùng để copy dán vào Midjourney, DALL-E 3, Flux, Bing Image Creator, Canva AI):
(Đoạn prompt tiếng Anh tối ưu với các thuật ngữ đồ họa cao cấp: professional school event poster design, bold clean typography displaying the exact Vietnamese title "${posterTitle}"${posterSubtitle ? `, subtitle "${posterSubtitle}"` : ''}${posterOrganizer ? `, organizer "${posterOrganizer}"` : ''}, stunning visual elements, cinematic lighting, 8k resolution, graphic design masterpiece, vivid aesthetic ${arTag}).`;

      const fullText: string = await callGeminiAI(promptToAi, model || 'gemini-3.8-flash');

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

  // =========================================================================
  // XỬ LÝ 4: SINH PROMPT TẠO VIDEO AI TỪ NỘI DUNG (GIỮ NGUYÊN NHÂN VẬT)
  // =========================================================================
  const VIDEO_PRESETS = [
    {
      label: '🎓 Giới thiệu bài học',
      character: 'Cô giáo Minh Anh, 28 tuổi, người Việt Nam, tóc đen buộc nửa, đeo kính gọng tròn mảnh, mặc áo dài trắng trang nhã.',
      content: 'Mở đầu tiết học Toán 12 về Ứng dụng Đạo hàm: Cô giáo bước vào lớp học tràn ngập ánh nắng, viết câu hỏi thực tế lên bảng về tối ưu hóa thể tích hộp, sau đó mô hình 3D chiếc hộp bật lên từ mặt bàn để học sinh quan sát trực quan.'
    },
    {
      label: '📐 Bài toán thực tế',
      character: 'Cậu học sinh Nam, 17 tuổi, người Việt Nam, tóc ngắn gọn gàng, mặc áo sơ mi trắng đồng phục và đeo ba lô xanh.',
      content: 'Nam đứng trên sân trường dùng giác kế đo góc nâng 42 độ lên đỉnh cột cờ cao, sau đó hình ảnh chuyển sang mô hình đường nét đứt tam giác vuông phát sáng nối từ mắt Nam đến đỉnh cột cờ và chân cột cờ.'
    },
    {
      label: '📜 Kể chuyện Lịch sử / Văn học',
      character: 'Chú bé liên lạc An, 13 tuổi, mặc áo nâu sồng, đội mũ ca-lô, khuôn mặt lanh lợi, ánh mắt kiên cường.',
      content: 'An chạy băng qua con đường làng rợp bóng tre xanh lúc bình minh mang theo mật thư, dừng lại quan sát từ sau gốc đa rồi tiếp tục vượt qua cánh đồng lúa.'
    },
    {
      label: '🔬 Thí nghiệm Khoa học',
      character: 'Nhà khoa học trẻ Linh, 25 tuổi, tóc buộc đuôi ngựa, mặc áo blouse trắng phòng thí nghiệm và đeo kính bảo hộ trong suốt.',
      content: 'Linh cẩn thận nhỏ từng giọt dung dịch chỉ thị màu vào bình tam giác trong suốt, dung dịch đổi từ không màu sang hồng tím rực rỡ, rồi quay sang mỉm cười giải thích hiện tượng.'
    }
  ];

  const handleGenerateVideoPrompt = async () => {
    if (!videoSourceText.trim()) {
      setVideoError('Vui lòng nhập nội dung bài học hoặc kịch bản cần tạo prompt video.');
      return;
    }
    if (!apiKey) {
      setVideoError('Vui lòng cấu hình API Key ở góc trên cùng bên phải trước khi sử dụng.');
      return;
    }

    setIsGeneratingVideo(true);
    setVideoError('');
    setVideoConcept('');
    setVideoPromptVi('');
    setVideoPromptEn('');

    try {
      const styleMap: Record<string, string> = {
        '3d_pixar': 'Hoạt hình 3D phong cách Pixar / Disney giáo dục (3D Pixar animation style, expressive lighting, clean textures, vibrant colors)',
        'cinematic': 'Điện ảnh người thật 3D chân thực (Photorealistic cinematic 4K, natural daylight, smooth camera movement, shallow depth of field)',
        'motion_2d': 'Đồ họa chuyển động 2D hiện đại (Modern 2D motion graphics, flat vector animation, clean educational icons and smooth transitions)',
        'documentary': 'Phim tài liệu khoa học (National Geographic documentary style, macro & aerial shots, realistic physics and atmosphere)',
        'anime': 'Hoạt hình Anime Nhật Bản cao cấp (High-quality Japanese Anime style, Makoto Shinkai inspired lighting, crisp cel shading, expressive character)',
        'claymation': 'Hoạt hình Đất nặn Stop-Motion (Stop-motion claymation style, handcrafted miniature set, tactile clay texture, soft studio lighting)',
        'watercolor': 'Tranh Màu nước Chuyển động Nghệ thuật (Animated watercolor painting style, gentle ink wash, poetic atmosphere, storybook aesthetic)',
        'whiteboard': 'Video Vẽ tay Bảng trắng / Bảng phấn Sư phạm (Educational whiteboard & chalkboard explainer animation, hand-drawn sketch lines, clear visual storytelling)'
      };

      const safeSec = Math.max(5, Math.min(300, Number(videoDurationSec) || 30));
      const safeScenes = Math.max(2, Math.min(15, Number(videoSceneCount) || 4));
      const durationInstruction = videoDurationMode === 'single_clip'
        ? `1 cảnh quay liên tục dài đúng ${safeSec} giây (Single continuous shot, duration: ${safeSec}s) tối ưu cho Google Veo, Sora, Kling, Runway.`
        : videoDurationMode === 'multi_scene'
          ? `Tổng thời lượng video: ${safeSec} giây. Hãy chia thành ĐÚNG ${safeScenes} phân cảnh nối tiếp nhau, ghi rõ mốc thời gian cụ thể cho từng cảnh (ví dụ: Scene 1 [00:00 - ...], Scene 2...) sao cho tổng thời gian vừa đúng ${safeSec} giây.`
          : `Tổng thời lượng video: ${safeSec} giây. Hãy TỰ PHÂN TÍCH độ dài, số ý/hành động và diễn biến của nội dung để ĐỀ XUẤT SỐ PHÂN CẢNH TỐI ƯU NHẤT (mỗi cảnh khoảng 5-8 giây, thường từ 2 đến 12 cảnh). Ngay đầu [PHẦN 1], bắt buộc ghi rõ: "🎯 ĐỀ XUẤT SỐ PHÂN CẢNH: [Số cảnh] phân cảnh" kèm lý do chia cảnh ngắn gọn, sau đó chia mốc thời gian cụ thể cho từng Scene sao cho tổng thời gian vừa đúng ${safeSec} giây.`;

      const characterRule = lockCharacterConsistency
        ? `QUY TẮC BẮT BUỘC GIỮ NGUYÊN NHÂN VẬT XUYÊN SUỐT CÁC PHÂN CẢNH (CHARACTER CONSISTENCY LOCK):
- Nhân vật do người dùng mô tả: "${videoCharacterDesc.trim() || 'Tự thiết kế 1 nhân vật chính phù hợp nhất với nội dung'}"
- BẮT BUỘC tạo ra một [CHARACTER ANCHOR] cố định cực kỳ chi tiết (giới tính, độ tuổi, quốc tịch/khuôn mặt, kiểu tóc, màu mắt, trang phục cụ thể, phụ kiện) ở đầu prompt.
- TRONG MỖI PHÂN CẢNH (Scene 1, Scene 2, Scene 3...), BẮT BUỘC lặp lại NGUYÊN VĂN cụm mô tả nhân vật cố định đó (giữ nguyên tên/ngoại hình/trang phục 100%, tuyệt đối không thay đổi quần áo hay kiểu tóc giữa các cảnh), chỉ thay đổi hành động, biểu cảm, góc máy và bối cảnh.`
        : 'Thiết kế nhân vật và bối cảnh tự nhiên theo diễn biến nội dung.';

      const promptToAi = `Bạn là Đạo diễn Hình ảnh & Chuyên gia Prompt Video AI (Google Veo 2/3, OpenAI Sora, Kling AI, Runway Gen-3/4).

NỘI DUNG CUNG CẤP:
"""
${videoSourceText}
"""

CẤU HÌNH VIDEO:
- Phong cách: ${styleMap[videoStyle]}
- Cấu trúc thời lượng: ${durationInstruction}
- Tỷ lệ khung hình: ${videoAspectRatio === '16:9' ? '16:9 Ngang (YouTube, PowerPoint, Trình chiếu)' : '9:16 Dọc (TikTok, Reels, YouTube Shorts)'}
- ${characterRule}

HÃY XUẤT RA ĐÚNG 3 PHẦN THEO FORMAT SAU:

[PHẦN 1: TÓM TẮT KỊCH BẢN & HỒ SƠ NHÂN VẬT CỐ ĐỊNH]:
(Ghi rõ bằng tiếng Việt: Hồ sơ nhân vật cố định (Character Anchor) để giữ đồng nhất khuôn mặt/trang phục và tóm tắt nhịp chuyển động, góc máy qua từng phân cảnh).

[PHẦN 2: CÂU LỆNH PROMPT VIDEO TIẾNG VIỆT] (Dùng cho Google Gemini / Veo / CapCut AI):
(Câu lệnh đầy đủ theo từng phân cảnh Scene 1, Scene 2... Có mô tả góc máy, ánh sáng, chuyển động và LẶP LẠI ĐÚNG mô tả nhân vật cố định trong mỗi phân cảnh để AI không đổi nhân vật).

[PHẦN 3: CÂU LỆNH PROMPT VIDEO TIẾNG ANH CHUYÊN NGHIỆP] (Dùng cho Veo, Sora, Kling, Runway, Luma):
(Prompt tiếng Anh chuẩn điện ảnh, ghi rõ [Character Anchor: ...] ở đầu và lặp lại chính xác mô tả nhân vật đó trong từng Scene 1, Scene 2..., kèm camera movement, lighting, style, aspect ratio ${videoAspectRatio}, consistent character appearance across all scenes, 4k, smooth motion).`;

      const fullText = await callGeminiAI(promptToAi, model || 'gemini-3.8-flash');

      const part1Match = fullText.match(/\[PHẦN 1:?[^\]]*\]([\s\S]*?)(?=\[PHẦN 2|$)/i);
      const part2Match = fullText.match(/\[PHẦN 2:?[^\]]*\]([\s\S]*?)(?=\[PHẦN 3|$)/i);
      const part3Match = fullText.match(/\[PHẦN 3:?[^\]]*\]([\s\S]*?)$/i);

      setVideoConcept(part1Match ? part1Match[1].trim() : '');
      setVideoPromptVi(part2Match ? part2Match[1].trim() : fullText.trim());
      setVideoPromptEn(part3Match ? part3Match[1].trim() : '');
    } catch (err: any) {
      setVideoError(err.message || 'Có lỗi xảy ra khi tạo prompt video.');
    } finally {
      setIsGeneratingVideo(false);
    }
  };

  // Sao chép Prompt vào clipboard
  const copyToClipboard = (text: string, type: 'concept_vi' | 'concept_en' | 'notebook' | 'poster_vi' | 'poster_en' | 'video_vi' | 'video_en') => {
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
    } else if (type === 'video_vi') {
      setCopiedVideoVi(true);
      setTimeout(() => setCopiedVideoVi(false), 2000);
    } else if (type === 'video_en') {
      setCopiedVideoEn(true);
      setTimeout(() => setCopiedVideoEn(false), 2000);
    }
  };

  return (
    <div className="flex flex-col w-full space-y-5 animate-fade-in text-slate-800 dark:text-slate-100">
      
      {/* HEADER GỌN GÀNG */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3 border-b border-slate-200 dark:border-slate-800">
        <div>
          <h2 className="text-base sm:text-lg font-bold text-slate-800 dark:text-slate-100 flex items-center gap-2">
            <Sparkles size={19} className="text-[#0F6CBD] dark:text-sky-400" />
            <span>
              {activeMode === 'concept'
                ? 'Biên Soạn Prompt Ảnh Khái Niệm Sư Phạm'
                : activeMode === 'notebook'
                ? 'Biên Soạn Prompt Video Tổng Quan (NotebookLM)'
                : activeMode === 'poster'
                ? 'Biên Soạn Prompt Poster Thông Báo & Sự Kiện'
                : 'Biên Soạn Prompt Ảnh Minh Họa Toán Thực Tế'}
            </span>
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Tự động sinh câu lệnh AI chuẩn mực kèm nút sao chép 1 chạm để dán vào Gemini, ChatGPT, Canva và Google NotebookLM
          </p>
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

                  <textarea
                    rows={6}
                    value={conceptPromptVi}
                    onChange={e => setConceptPromptVi(e.target.value)}
                    className="w-full p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs text-slate-700 dark:text-slate-300 leading-relaxed font-mono focus:outline-none focus:ring-2 focus:ring-teal-500 resize-y"
                  />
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

                  <textarea
                    rows={6}
                    value={conceptPromptEn}
                    onChange={e => setConceptPromptEn(e.target.value)}
                    className="w-full p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs text-slate-700 dark:text-slate-300 leading-relaxed font-mono focus:outline-none focus:ring-2 focus:ring-teal-500 resize-y"
                  />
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

                <textarea
                  rows={14}
                  value={generatedNotebookPrompt}
                  onChange={e => setGeneratedNotebookPrompt(e.target.value)}
                  placeholder="Đang biên soạn câu lệnh..."
                  className="w-full p-4 rounded-2xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs font-mono text-slate-800 dark:text-slate-200 leading-relaxed focus:outline-none focus:ring-2 focus:ring-indigo-500 resize-y"
                />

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

            {/* Dán nhanh nội dung thông báo dạng Ảnh hoặc Text */}
            <div
              onPaste={handlePosterPaste}
              className="p-3.5 rounded-2xl bg-gradient-to-br from-amber-50/90 to-orange-50/70 dark:from-amber-950/30 dark:to-orange-950/20 border border-amber-200/90 dark:border-amber-800/70 space-y-2.5"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-extrabold text-amber-900 dark:text-amber-200 flex items-center gap-1.5">
                  <ClipboardPaste className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400" />
                  Dán nhanh thông báo (Ảnh / Text)
                </span>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => posterImageInputRef.current?.click()}
                    className="text-[11px] px-2.5 py-1 rounded-lg bg-white dark:bg-slate-800 text-amber-700 dark:text-amber-300 hover:bg-amber-100 dark:hover:bg-slate-700 border border-amber-200 dark:border-amber-700 transition font-semibold flex items-center gap-1 cursor-pointer"
                  >
                    <Upload className="w-3 h-3" />
                    <span>Chọn ảnh</span>
                  </button>
                  {(posterRawText || posterImages.length > 0) && (
                    <button
                      type="button"
                      onClick={() => {
                        setPosterRawText('');
                        setPosterImages([]);
                      }}
                      className="text-[11px] px-2 py-1 rounded-lg bg-white/80 dark:bg-slate-800 text-slate-500 hover:text-rose-600 border border-slate-200 dark:border-slate-700 transition cursor-pointer"
                      title="Xóa nội dung đã dán"
                    >
                      Xóa
                    </button>
                  )}
                </div>
                <input
                  ref={posterImageInputRef}
                  type="file"
                  accept="image/*"
                  multiple
                  onChange={handlePosterImageUpload}
                  className="hidden"
                />
              </div>

              <textarea
                value={posterRawText}
                onChange={e => setPosterRawText(e.target.value)}
                onPaste={handlePosterPaste}
                placeholder="Dán (Ctrl+V) ảnh chụp hoặc đoạn văn bản thông báo vào đây... Mẹo: Nhấn Windows + Shift + S để chụp nhanh vùng văn bản/poster mẫu rồi Ctrl+V dán trực tiếp vào ô này!"
                rows={3}
                className="w-full px-3 py-2 rounded-xl text-xs bg-white/90 dark:bg-slate-900 border border-amber-200/80 dark:border-slate-700 focus:outline-none focus:ring-2 focus:ring-amber-500 text-slate-800 dark:text-slate-100 placeholder-slate-400 resize-y"
              />
              <p className="text-[11px] text-amber-800/80 dark:text-amber-300/80 leading-snug">
                💡 Mẹo nhanh: Nhấn <kbd className="px-1 py-0.5 rounded bg-white dark:bg-slate-800 border border-amber-300 dark:border-amber-700 font-semibold text-[10px]">Windows</kbd> + <kbd className="px-1 py-0.5 rounded bg-white dark:bg-slate-800 border border-amber-300 dark:border-amber-700 font-semibold text-[10px]">Shift</kbd> + <kbd className="px-1 py-0.5 rounded bg-white dark:bg-slate-800 border border-amber-300 dark:border-amber-700 font-semibold text-[10px]">S</kbd> để khoanh vùng văn bản/ảnh cần thông báo, sau đó nhấn <kbd className="px-1 py-0.5 rounded bg-white dark:bg-slate-800 border border-amber-300 dark:border-amber-700 font-semibold text-[10px]">Ctrl</kbd> + <kbd className="px-1 py-0.5 rounded bg-white dark:bg-slate-800 border border-amber-300 dark:border-amber-700 font-semibold text-[10px]">V</kbd> dán vào đây.
              </p>

              {posterImages.length > 0 && (
                <div className="flex flex-wrap gap-2 pt-0.5">
                  {posterImages.map(img => (
                    <div key={img.id} className="relative group">
                      <img
                        src={img.dataUrl}
                        alt={img.name}
                        className="h-16 w-auto max-w-[120px] rounded-xl object-cover border border-amber-300 dark:border-amber-700 shadow-xs"
                      />
                      <button
                        type="button"
                        onClick={() => setPosterImages(prev => prev.filter(item => item.id !== img.id))}
                        className="absolute -top-1.5 -right-1.5 w-5 h-5 rounded-full bg-rose-600 hover:bg-rose-700 text-white flex items-center justify-center shadow cursor-pointer"
                        title="Xóa ảnh này"
                      >
                        <X className="w-3 h-3" />
                      </button>
                    </div>
                  ))}
                </div>
              )}

              <button
                type="button"
                onClick={handleAnalyzePosterInput}
                disabled={isAnalyzingPosterInput || isGeneratingPoster || (!posterRawText.trim() && posterImages.length === 0)}
                className="w-full py-2.5 rounded-xl bg-amber-600 hover:bg-amber-700 text-white font-bold text-xs shadow-xs transition flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {isAnalyzingPosterInput ? (
                  <>
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    <span>AI đang đọc nội dung & phân tích bố cục...</span>
                  </>
                ) : (
                  <>
                    <Sparkles className="w-3.5 h-3.5 text-amber-200" />
                    <span>AI Phân Tích Bố Cục & Viết Lệnh Ngay</span>
                  </>
                )}
              </button>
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
              disabled={isGeneratingPoster || isAnalyzingPosterInput}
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

                  <textarea
                    rows={7}
                    value={posterPromptVi}
                    onChange={e => setPosterPromptVi(e.target.value)}
                    className="w-full p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs text-slate-700 dark:text-slate-300 leading-relaxed font-mono focus:outline-none focus:ring-2 focus:ring-amber-500 resize-y"
                  />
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

                  <textarea
                    rows={7}
                    value={posterPromptEn}
                    onChange={e => setPosterPromptEn(e.target.value)}
                    className="w-full p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs text-slate-700 dark:text-slate-300 leading-relaxed font-mono focus:outline-none focus:ring-2 focus:ring-amber-500 resize-y"
                  />
                </div>

                <div className="p-3.5 bg-slate-50 dark:bg-slate-900/60 rounded-2xl border border-slate-200 dark:border-slate-700">
                  <p className="text-[11px] text-slate-500 dark:text-slate-400">
                    💡 Mẹo: Bạn có thể sửa trực tiếp nội dung câu lệnh ngay trong ô phía trên trước khi bấm <strong>"Sao chép Prompt"</strong> để dán sang Gemini / ChatGPT / Canva.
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
                  Dán nội dung thông báo (ảnh/text) hoặc nhập thông tin ở cột bên trái và bấm <strong>"Tạo Prompt Poster Thông Báo Bằng AI"</strong> để tạo câu lệnh thiết kế đồ họa chuyên nghiệp.
                </p>
              </div>
            )}
          </div>
        </div>
      )}

      {/* =====================================================================
          4. NỘI DUNG CHẾ ĐỘ 4: TẠO ẢNH MINH HỌA BÀI TOÁN THỰC TẾ
      ====================================================================== */}
      {activeMode === 'math_realworld' && (
        <MathIllustrationView apiKey={apiKey} model={model} />
      )}

      {/* =====================================================================
          5. NỘI DUNG CHẾ ĐỘ 5: TẠO PROMPT VIDEO AI TỪ NỘI DUNG (GIỮ NHÂN VẬT)
      ====================================================================== */}
      {activeMode === 'video' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* CỘT TRÁI: NHẬP NỘI DUNG & NHÂN VẬT CỐ ĐỊNH */}
          <div className="lg:col-span-5 bg-white dark:bg-slate-800 p-6 rounded-3xl border border-slate-200 dark:border-slate-700 shadow-xs space-y-5">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-700">
              <span className="font-bold text-sm text-slate-800 dark:text-slate-100 flex items-center gap-2">
                <Film className="w-4 h-4 text-rose-600 dark:text-rose-400" />
                Biên Soạn Prompt Tạo Video AI
              </span>
            </div>

            {/* Mẫu gợi ý nhanh */}
            <div className="space-y-1.5">
              <span className="text-[11px] font-bold text-slate-500 dark:text-slate-400 block">
                Chọn nhanh mẫu kịch bản:
              </span>
              <div className="flex flex-wrap gap-1.5">
                {VIDEO_PRESETS.map((p, idx) => (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => {
                      setVideoSourceText(p.content);
                      setVideoCharacterDesc(p.character);
                      setLockCharacterConsistency(true);
                      setVideoError('');
                    }}
                    className="text-[11px] px-2.5 py-1 rounded-lg bg-rose-50 dark:bg-rose-950/40 text-rose-700 dark:text-rose-300 hover:bg-rose-100 dark:hover:bg-rose-900/60 border border-rose-200/80 dark:border-rose-800 transition font-medium cursor-pointer"
                  >
                    {p.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Nội dung cung cấp */}
            <div className="space-y-1.5">
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-200">
                Nội dung cần chuyển thành Video <span className="text-rose-500">*</span>
              </label>
              <textarea
                rows={4}
                value={videoSourceText}
                onChange={e => setVideoSourceText(e.target.value)}
                placeholder="Dán nội dung bài học, câu chuyện, tình huống thực tế hoặc kịch bản muốn AI tạo video..."
                className="w-full px-3.5 py-2.5 rounded-xl text-xs bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 focus:outline-none focus:ring-2 focus:ring-rose-500 text-slate-800 dark:text-slate-100 placeholder-slate-400 leading-relaxed"
              />
            </div>

            {/* Hồ sơ nhân vật cố định */}
            <div className="p-3.5 rounded-2xl bg-rose-50/60 dark:bg-rose-950/20 border border-rose-200/80 dark:border-rose-800/50 space-y-2.5">
              <label className="flex items-center gap-2 cursor-pointer text-xs font-bold text-rose-800 dark:text-rose-300">
                <input
                  type="checkbox"
                  checked={lockCharacterConsistency}
                  onChange={e => setLockCharacterConsistency(e.target.checked)}
                  className="w-4 h-4 text-rose-600 rounded-sm focus:ring-rose-500"
                />
                <Lock className="w-3.5 h-3.5" />
                <span>Giữ nguyên nhân vật xuyên suốt các phân cảnh</span>
              </label>

              {lockCharacterConsistency && (
                <div className="space-y-1">
                  <textarea
                    rows={2}
                    value={videoCharacterDesc}
                    onChange={e => setVideoCharacterDesc(e.target.value)}
                    placeholder="Mô tả nhân vật cố định (vd: Cô giáo trẻ đeo kính, áo dài trắng; hoặc để trống để AI tự tạo hồ sơ nhân vật cố định)..."
                    className="w-full px-3 py-2 rounded-xl text-xs bg-white dark:bg-slate-900 border border-rose-200 dark:border-rose-800 focus:outline-none focus:ring-2 focus:ring-rose-500 text-slate-800 dark:text-slate-100 placeholder-slate-400"
                  />
                  <p className="text-[10px] text-rose-700/80 dark:text-rose-300/80">
                    AI sẽ khóa mô tả ngoại hình, trang phục nhân vật và lặp lại chính xác trong từng phân cảnh.
                  </p>
                </div>
              )}
            </div>

            {/* Phong cách Video */}
            <div className="space-y-1.5">
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-200">
                Phong cách Video (8 phong cách)
              </label>
              <div className="grid grid-cols-2 gap-2">
                {[
                  { id: '3d_pixar', label: '🎬 3D Hoạt hình Pixar', sub: 'Sinh động, giáo dục' },
                  { id: 'cinematic', label: '🎥 Điện ảnh Chân thực', sub: 'Người thật 4K sắc nét' },
                  { id: 'motion_2d', label: '✨ Motion Graphics 2D', sub: 'Đồ họa phẳng hiện đại' },
                  { id: 'documentary', label: '🔬 Tài liệu Khoa học', sub: 'Khám phá trực quan' },
                  { id: 'anime', label: '🌸 Anime Nhật Bản', sub: 'Sắc nét, giàu cảm xúc' },
                  { id: 'claymation', label: '🧸 Đất nặn Stop-Motion', sub: 'Thủ công độc đáo' },
                  { id: 'watercolor', label: '🎨 Màu nước Nghệ thuật', sub: 'Nhẹ nhàng, văn học' },
                  { id: 'whiteboard', label: '✏️ Vẽ tay / Bảng phấn', sub: 'Giảng bài trực quan' }
                ].map(st => (
                  <button
                    key={st.id}
                    type="button"
                    onClick={() => setVideoStyle(st.id as any)}
                    className={`p-2.5 rounded-xl text-left border transition cursor-pointer ${
                      videoStyle === st.id
                        ? 'bg-rose-50 dark:bg-rose-950/40 border-rose-500 text-rose-800 dark:text-rose-200 ring-1 ring-rose-500/30'
                        : 'bg-slate-50 dark:bg-slate-900 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300'
                    }`}
                  >
                    <div className="font-bold text-xs">{st.label}</div>
                    <div className="text-[10px] text-slate-400 mt-0.5">{st.sub}</div>
                  </button>
                ))}
              </div>
            </div>

            {/* Tùy chọn Thời lượng Video */}
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <label className="text-xs font-bold text-slate-700 dark:text-slate-200">
                  Thời lượng Video (giây)
                </label>
                <span className="text-[11px] font-bold text-rose-600 dark:text-rose-400">
                  {videoDurationSec} giây {videoDurationSec >= 60 ? `(${(videoDurationSec / 60).toFixed(1).replace('.0', '')} phút)` : ''}
                </span>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {[8, 15, 30, 45, 60, 90, 120].map(sec => (
                  <button
                    key={sec}
                    type="button"
                    onClick={() => setVideoDurationSec(sec)}
                    className={`px-2.5 py-1 rounded-lg text-[11px] font-bold border transition cursor-pointer ${
                      videoDurationSec === sec
                        ? 'bg-rose-600 text-white border-rose-600 shadow-xs'
                        : 'bg-slate-50 dark:bg-slate-900 border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-rose-50'
                    }`}
                  >
                    {sec < 60 ? `${sec}s` : `${sec / 60} phút (${sec}s)`}
                  </button>
                ))}
                <div className="flex items-center gap-1 ml-auto">
                  <input
                    type="number"
                    min={5}
                    max={300}
                    value={videoDurationSec}
                    onChange={e => setVideoDurationSec(Math.max(5, Math.min(300, Number(e.target.value) || 5)))}
                    className="w-16 px-2 py-1 rounded-lg text-xs text-center bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 font-bold"
                    title="Nhập số giây tùy chỉnh (5 - 300s)"
                  />
                  <span className="text-[11px] text-slate-400">giây</span>
                </div>
              </div>
            </div>

            {/* Cấu trúc cảnh & Tỷ lệ */}
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-200 mb-1">
                  Cấu trúc phân cảnh
                </label>
                <select
                  value={videoDurationMode}
                  onChange={e => setVideoDurationMode(e.target.value as any)}
                  className="w-full px-3 py-2 rounded-xl text-xs bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700"
                >
                  <option value="ai_auto">✨ AI tự gợi ý số cảnh theo nội dung</option>
                  <option value="multi_scene">🎬 Tự chọn số phân cảnh cố định</option>
                  <option value="single_clip">🎞️ 1 cảnh quay liên tục</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-200 mb-1">
                  Tỷ lệ khung hình
                </label>
                <select
                  value={videoAspectRatio}
                  onChange={e => setVideoAspectRatio(e.target.value as any)}
                  className="w-full px-3 py-2 rounded-xl text-xs bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700"
                >
                  <option value="16:9">16:9 Ngang (Slide/YouTube)</option>
                  <option value="9:16">9:16 Dọc (Shorts/TikTok)</option>
                </select>
              </div>
            </div>

            {videoDurationMode === 'multi_scene' && (
              <div className="flex items-center justify-between p-3 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700">
                <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                  Số phân cảnh muốn chia:
                </span>
                <div className="flex items-center gap-2">
                  <input
                    type="number"
                    min={2}
                    max={15}
                    value={videoSceneCount}
                    onChange={e => setVideoSceneCount(Math.max(2, Math.min(15, Number(e.target.value) || 2)))}
                    className="w-16 px-2 py-1 rounded-lg text-xs text-center bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-600 font-bold"
                  />
                  <span className="text-[11px] text-slate-500">cảnh</span>
                </div>
              </div>
            )}

            {videoError && (
              <div className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 text-xs text-rose-600 dark:text-rose-400 flex items-start gap-2">
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                <span>{videoError}</span>
              </div>
            )}

            <button
              type="button"
              onClick={handleGenerateVideoPrompt}
              disabled={isGeneratingVideo}
              className="w-full py-3 rounded-2xl bg-gradient-to-r from-rose-600 to-pink-600 hover:from-rose-700 hover:to-pink-700 text-white font-bold text-xs shadow-md transition flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
            >
              {isGeneratingVideo ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>AI đang phân cảnh & khóa nhân vật...</span>
                </>
              ) : (
                <>
                  <Sparkles className="w-4 h-4 text-rose-200" />
                  <span>Tạo Prompt Video AI</span>
                </>
              )}
            </button>
          </div>

          {/* CỘT PHẢI: KẾT QUẢ PROMPT VIDEO (CHỈNH SỬA TRỰC TIẾP TRƯỚC KHI COPY) */}
          <div className="lg:col-span-7 space-y-4">
            {videoPromptVi || videoPromptEn ? (
              <div className="space-y-4">
                {videoConcept && (
                  <div className="p-4 bg-rose-50/70 dark:bg-rose-950/30 rounded-2xl border border-rose-200/80 dark:border-rose-800/60 space-y-1.5">
                    <span className="text-xs font-extrabold uppercase tracking-wider text-rose-800 dark:text-rose-300 flex items-center gap-1.5">
                      <Lock className="w-4 h-4 text-rose-600" />
                      Hồ Sơ Nhân Vật Cố Định & Kịch Bản Phân Cảnh:
                    </span>
                    <p className="text-xs text-slate-700 dark:text-slate-300 leading-relaxed whitespace-pre-wrap">
                      {videoConcept}
                    </p>
                  </div>
                )}

                <div className="bg-white dark:bg-slate-800 p-5 rounded-3xl border border-slate-200 dark:border-slate-700 shadow-xs space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-slate-800 dark:text-slate-200">
                      🇻🇳 Câu Lệnh Video Tiếng Việt (Sửa trực tiếp trước khi copy):
                    </span>
                    <button
                      type="button"
                      onClick={() => copyToClipboard(videoPromptVi, 'video_vi')}
                      className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white font-bold text-xs shadow transition cursor-pointer"
                    >
                      {copiedVideoVi ? <Check className="w-3.5 h-3.5 text-emerald-300" /> : <Copy className="w-3.5 h-3.5" />}
                      <span>{copiedVideoVi ? 'Đã sao chép!' : 'Sao chép Prompt'}</span>
                    </button>
                  </div>
                  <textarea
                    rows={7}
                    value={videoPromptVi}
                    onChange={e => setVideoPromptVi(e.target.value)}
                    className="w-full p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs text-slate-700 dark:text-slate-300 leading-relaxed font-mono focus:outline-none focus:ring-2 focus:ring-rose-500 resize-y"
                  />
                </div>

                <div className="bg-white dark:bg-slate-800 p-5 rounded-3xl border border-rose-200 dark:border-rose-800/60 shadow-xs space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-xs font-bold text-slate-800 dark:text-slate-200">
                      🇬🇧 Câu Lệnh Video Tiếng Anh (Khuyên dùng cho Google Flow / Veo / Sora / Kling):
                    </span>
                    <div className="flex items-center gap-2">
                      <a
                        href="https://flow.google.com/"
                        target="_blank"
                        rel="noopener noreferrer"
                        className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-rose-50 dark:bg-rose-950/50 text-rose-700 dark:text-rose-300 border border-rose-200 dark:border-rose-800 font-bold text-xs hover:bg-rose-100 transition"
                      >
                        <ExternalLink className="w-3.5 h-3.5" />
                        <span>Mở Google Flow</span>
                      </a>
                      <button
                        type="button"
                        onClick={() => copyToClipboard(videoPromptEn, 'video_en')}
                        className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-700 hover:bg-slate-800 text-white font-bold text-xs shadow transition cursor-pointer"
                      >
                        {copiedVideoEn ? <Check className="w-3.5 h-3.5 text-emerald-300" /> : <Copy className="w-3.5 h-3.5" />}
                        <span>{copiedVideoEn ? 'Đã sao chép!' : 'Sao chép Tiếng Anh'}</span>
                      </button>
                    </div>
                  </div>
                  <p className="text-[11px] text-rose-700 dark:text-rose-300 bg-rose-50/70 dark:bg-rose-950/30 px-3 py-2 rounded-xl border border-rose-100 dark:border-rose-900/50">
                    💡 <strong>Chú thích:</strong> Khi tạo video trên <strong>Google Flow (Veo)</strong>, hãy <strong>copy phần Tiếng Anh này</strong> (từng Scene 1, Scene 2... nếu chia nhiều cảnh) để AI hiểu chính xác góc máy và giữ nguyên nhân vật xuyên suốt.
                  </p>
                  <textarea
                    rows={8}
                    value={videoPromptEn}
                    onChange={e => setVideoPromptEn(e.target.value)}
                    className="w-full p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs text-slate-700 dark:text-slate-300 leading-relaxed font-mono focus:outline-none focus:ring-2 focus:ring-rose-500 resize-y"
                  />
                </div>
              </div>
            ) : (
              <div className="bg-white dark:bg-slate-800 p-8 rounded-3xl border border-dashed border-slate-300 dark:border-slate-700 text-center min-h-[380px] flex flex-col items-center justify-center">
                <div className="w-14 h-14 rounded-2xl bg-rose-50 dark:bg-rose-900/30 text-rose-600 flex items-center justify-center mb-3">
                  <Film className="w-7 h-7" />
                </div>
                <h4 className="font-bold text-slate-700 dark:text-slate-200 text-sm">
                  Chưa có Prompt Tạo Video nào
                </h4>
                <p className="text-xs text-slate-400 mt-1 max-w-sm leading-relaxed">
                  Nhập nội dung bài học hoặc kịch bản ở cột bên trái, bật <strong>"Giữ nguyên nhân vật xuyên suốt các phân cảnh"</strong> rồi bấm <strong>"Tạo Prompt Video AI"</strong>.
                </p>
              </div>
            )}
          </div>
        </div>
      )}

    </div>
  );
}
