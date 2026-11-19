import React, { useState, useRef } from 'react';
import {
  Upload,
  FileText,
  Sparkles,
  Download,
  Copy,
  Check,
  AlertCircle,
  Loader2,
  X,
  Maximize2,
  Palette,
  Edit3,
  Layers,
  Printer,
  Calendar,
  Clock,
  MapPin,
  Users,
  Megaphone,
  CheckCircle2,
  Star,
  Info,
  Laptop,
  GraduationCap,
  Sparkle,
  Eye,
  Calculator,
  RotateCcw
} from 'lucide-react';
import { toPng, toBlob } from 'html-to-image';
import MathJaxRenderer from './MathJaxRenderer';
import { formatPastedMath, autoConvertMathToLatex, extractMathFromHtml } from '../utils/mathAutoDetector';

interface Props {
  apiKey: string;
  model: string;
}

export type PosterTheme =
  | 'school-bright-3d'    // Phong cách như mẫu: Loa đỏ 3D, trời xanh, học sinh hoạt hình
  | 'cyber-digital'       // Chuyển đổi số công nghệ: Glassmorphism neon tím-xanh
  | 'clean-minimalist'    // Tối giản Hàn Quốc: Gam kem pastel, cam đào, hiện đại
  | 'academic-royal'      // Trang trọng hội nghị: Xanh navy hoàng gia viền vàng gold
  | 'festival-youth';     // Hội thao năng động: Cam rực rỡ, đỏ tươi, cờ phướn

export interface NoticeCard {
  icon: 'audience' | 'time' | 'location' | 'target' | 'format';
  label: string;
  value: string;
  subValue?: string;
}

export interface NoticeNote {
  content: string;
  highlight?: string;
}

export interface NoticePosterData {
  department: string;          // SỞ GIÁO DỤC VÀ ĐÀO TẠO VĨNH LONG
  schoolName: string;          // TRƯỜNG THPT LÊ HOÀNG CHIẾU
  schoolCodeOrShort: string;   // LHC
  badgeText: string;           // THÔNG BÁO
  mainTitlePrefix: string;     // TẬP HUẤN
  mainTitleHighlight: string;  // CHUYỂN ĐỔI SỐ
  subtitle: string;            // Nhằm nâng cao năng lực ứng dụng công nghệ số...
  cards: NoticeCard[];
  noteTag: string;             // Lưu ý:
  notes: NoticeNote[];
  studentIllustration: boolean;
  footerMessage: string;       // Đề nghị các thầy/cô bố trí thời gian tham dự đầy đủ!
  signatoryRole: string;       // BAN GIÁM HIỆU
  signatoryUnit: string;       // TRƯỜNG THPT LÊ HOÀNG CHIẾU
}

// MẪU MẶC ĐỊNH THEO ẢNH CỦA NGƯỜI DÙNG
const DEFAULT_POSTER_DATA: NoticePosterData = {
  department: 'SỞ GIÁO DỤC VÀ ĐÀO TẠO VĨNH LONG',
  schoolName: 'TRƯỜNG THPT LÊ HOÀNG CHIẾU',
  schoolCodeOrShort: 'LHC',
  badgeText: 'THÔNG BÁO',
  mainTitlePrefix: 'TẬP HUẤN',
  mainTitleHighlight: 'CHUYỂN ĐỔI SỐ',
  subtitle: 'Nhằm nâng cao năng lực ứng dụng công nghệ số trong công tác giảng dạy và quản lý giáo dục.',
  cards: [
    {
      icon: 'audience',
      label: 'Thành phần:',
      value: 'GVBM, GVQN'
    },
    {
      icon: 'time',
      label: 'Thời gian:',
      value: '10h15 ngày 17/10/2026'
    },
    {
      icon: 'location',
      label: 'Địa điểm:',
      value: 'Trường THPT Lê Hoàng Chiếu',
      subValue: 'Hội trường A - Trường THPT Lê Hoàng Chiếu, Vĩnh Long'
    }
  ],
  noteTag: 'Lưu ý:',
  notes: [
    {
      content: 'Học sinh toàn trường ra về lúc 10h00.',
      highlight: '10h00.'
    },
    {
      content: 'Chiều khối 12 được nghỉ.',
      highlight: 'khối 12'
    }
  ],
  studentIllustration: true,
  footerMessage: 'Đề nghị các thầy/cô bố trí thời gian tham dự đầy đủ!',
  signatoryRole: 'BAN GIÁM HIỆU',
  signatoryUnit: 'TRƯỜNG THPT LÊ HOÀNG CHIẾU'
};

// KHO MẪU ĐIỂN HÌNH KHÁC
const PRESET_TEMPLATES: { name: string; desc: string; theme: PosterTheme; data: NoticePosterData }[] = [
  {
    name: '1. Tập huấn chuyển đổi số (Mẫu chuẩn theo ảnh)',
    desc: 'Phong cách 3D học đường tươi sáng với loa phát thanh và học sinh',
    theme: 'school-bright-3d',
    data: DEFAULT_POSTER_DATA
  },
  {
    name: '2. Ngày hội STEM & Sáng tạo Công nghệ',
    desc: 'Phong cách Cyber Digital hiện đại, hiệu ứng neon và kính mờ',
    theme: 'cyber-digital',
    data: {
      department: 'SỞ GIÁO DỤC VÀ ĐÀO TẠO',
      schoolName: 'TRƯỜNG THPT CHUYÊN LÊ HỒNG PHONG',
      schoolCodeOrShort: 'STEM 2026',
      badgeText: 'KẾ HOẠCH',
      mainTitlePrefix: 'NGÀY HỘI',
      mainTitleHighlight: 'STEM & AI TECH',
      subtitle: 'Khơi nguồn đam mê sáng tạo khoa học kỹ thuật và công nghệ trí tuệ nhân tạo.',
      cards: [
        {
          icon: 'audience',
          label: 'Đối tượng:',
          value: 'Học sinh toàn trường & CLB Robot'
        },
        {
          icon: 'time',
          label: 'Thời gian:',
          value: '07h30 - 16h30, Thứ Bảy 24/10/2026'
        },
        {
          icon: 'location',
          label: 'Địa điểm:',
          value: 'Nhà Đa Năng & Sân Trung Tâm',
          subValue: 'Khu trải nghiệm Robot, AI và Sản phẩm STEM sáng tạo'
        }
      ],
      noteTag: 'Quy định:',
      notes: [
        {
          content: 'Mỗi lớp nộp 02 sản phẩm dự thi trước ngày 20/10.',
          highlight: 'trước ngày 20/10.'
        },
        {
          content: 'Trang phục: Áo đồng phục trường hoặc áo câu lạc bộ.',
          highlight: 'Áo đồng phục trường'
        }
      ],
      studentIllustration: true,
      footerMessage: 'Hân hạnh chào đón quý thầy cô và các bạn học sinh tham gia trải nghiệm!',
      signatoryRole: 'BAN TỔ CHỨC NGÀY HỘI',
      signatoryUnit: 'ĐOÀN TRƯỜNG THPT'
    }
  },
  {
    name: '3. Thông báo Nghỉ lễ / Hoãn học do thời tiết',
    desc: 'Phong cách tối giản Pastel trang nhã, thông tin rõ ràng',
    theme: 'clean-minimalist',
    data: {
      department: 'SỞ GIÁO DỤC VÀ ĐÀO TẠO',
      schoolName: 'TRƯỜNG THCS & THPT NGUYỄN TẤT THÀNH',
      schoolCodeOrShort: 'NTT',
      badgeText: 'THÔNG BÁO KHẨN',
      mainTitlePrefix: 'LỊCH NGHỈ HỌC',
      mainTitleHighlight: 'PHÒNG CHỐNG BÃO',
      subtitle: 'Đảm bảo an toàn tuyệt đối cho cán bộ giáo viên và học sinh toàn trường.',
      cards: [
        {
          icon: 'audience',
          label: 'Áp dụng cho:',
          value: 'Toàn thể CBGV, NV và Học sinh'
        },
        {
          icon: 'time',
          label: 'Thời gian nghỉ:',
          value: 'Từ Thứ Hai đến hết Thứ Tư (19 - 21/10)'
        },
        {
          icon: 'format',
          label: 'Hình thức:',
          value: 'Học trực tuyến qua LMS (tùy môn)',
          subValue: 'Giáo viên chủ nhiệm cập nhật thông tin qua nhóm Zalo lớp'
        }
      ],
      noteTag: 'Khuyến cáo an toàn:',
      notes: [
        {
          content: 'Phụ huynh nhắc nhở con em hạn chế ra ngoài khi trời mưa to, gió lốc.',
          highlight: 'hạn chế ra ngoài'
        },
        {
          content: 'Thường xuyên theo dõi thông báo mới nhất trên website của nhà trường.',
          highlight: 'website của nhà trường.'
        }
      ],
      studentIllustration: false,
      footerMessage: 'Kính chúc quý phụ huynh và các em học sinh bình an!',
      signatoryRole: 'HIỆU TRƯỞNG',
      signatoryUnit: 'BAN GIÁM HIỆU NHÀ TRƯỜNG'
    }
  },
  {
    name: '4. Thư mời Họp Phụ Huynh Học Sinh',
    desc: 'Phong cách trang trọng Academic Royal viền vàng Gold',
    theme: 'academic-royal',
    data: {
      department: 'SỞ GIÁO DỤC VÀ ĐÀO TẠO',
      schoolName: 'TRƯỜNG THPT CHU VĂN AN',
      schoolCodeOrShort: 'CVA',
      badgeText: 'GIẤY MỜI',
      mainTitlePrefix: 'PHIÊN HỌP',
      mainTitleHighlight: 'CHA MẸ HỌC SINH',
      subtitle: 'Tăng cường phối hợp giữa gia đình và nhà trường trong công tác giáo dục học sinh.',
      cards: [
        {
          icon: 'audience',
          label: 'Kính mời:',
          value: 'Đại diện Phụ huynh học sinh các lớp'
        },
        {
          icon: 'time',
          label: 'Thời gian:',
          value: '08h00, Chủ Nhật ngày 25/10/2026'
        },
        {
          icon: 'location',
          label: 'Địa điểm:',
          value: 'Phòng học các lớp tương ứng',
          subValue: 'Họp chung toàn trường tại Hội trường lúc 08h00 - 08h45'
        }
      ],
      noteTag: 'Lưu ý khi tham dự:',
      notes: [
        {
          content: 'Quý phụ huynh vui lòng gửi xe tại cổng số 2 và có mặt trước 15 phút.',
          highlight: 'trước 15 phút.'
        },
        {
          content: 'Trường hợp vắng mặt, xin vui lòng liên hệ trước với GVCN.',
          highlight: 'liên hệ trước với GVCN.'
        }
      ],
      studentIllustration: true,
      footerMessage: 'Sự hiện diện của Quý phụ huynh là niềm vinh hạnh của Nhà trường!',
      signatoryRole: 'BAN GIÁM HIỆU',
      signatoryUnit: 'TRƯỜNG THPT CHU VĂN AN'
    }
  },
  {
    name: '5. Hội thao Học sinh & Giải bóng đá truyền thống',
    desc: 'Phong cách lễ hội năng động, màu sắc tươi vui, nhiệt huyết',
    theme: 'festival-youth',
    data: {
      department: 'ĐOÀN THANH NIÊN - CÔNG ĐOÀN',
      schoolName: 'TRƯỜNG THPT LÊ HOÀNG CHIẾU',
      schoolCodeOrShort: 'SPORTS',
      badgeText: 'KHAI MẠC',
      mainTitlePrefix: 'HỘI THAO',
      mainTitleHighlight: 'SỨC TRẺ HỌC ĐƯỜNG',
      subtitle: 'Thi đua rèn luyện thân thể theo gương Bác Hồ vĩ đại - Chào mừng ngày Nhà giáo Việt Nam.',
      cards: [
        {
          icon: 'audience',
          label: 'Vận động viên:',
          value: 'Học sinh các khối 10, 11 và 12'
        },
        {
          icon: 'time',
          label: 'Khai mạc:',
          value: '07h00 ngày 01/11/2026'
        },
        {
          icon: 'location',
          label: 'Địa điểm:',
          value: 'Sân vận động trường THPT Lê Hoàng Chiếu',
          subValue: 'Các môn thi đấu: Bóng đá mini, Bóng chuyền, Cầu lông, Kéo co'
        }
      ],
      noteTag: 'Quy định hội thao:',
      notes: [
        {
          content: 'Các đội nộp danh sách thi đấu kèm giấy khám sức khỏe cho Ban Tổ Chức.',
          highlight: 'Ban Tổ Chức.'
        },
        {
          content: 'Cổ động viên mang theo cờ lớp, cổ vũ văn minh, giữ gìn vệ sinh chung.',
          highlight: 'cổ vũ văn minh.'
        }
      ],
      studentIllustration: true,
      footerMessage: 'Nhiệt liệt chúc các đội thi đấu hết mình, trung thực và đoàn kết!',
      signatoryRole: 'TRƯỞNG BAN TỔ CHỨC',
      signatoryUnit: 'ĐOÀN TRƯỜNG THPT LÊ HOÀNG CHIẾU'
    }
  },
  {
    name: '6. Chuyên đề Ôn thi Toán & Khoa học (Mẫu chuẩn Toán học)',
    desc: 'Hỗ trợ công thức Toán học chuẩn LaTeX: Hàm số, Tích phân, Hình học Oxyz...',
    theme: 'cyber-digital',
    data: {
      department: 'TỔ TOÁN - TIN HỌC',
      schoolName: 'TRƯỜNG THPT CHUYÊN LÊ HỒNG PHONG',
      schoolCodeOrShort: 'TOÁN 12',
      badgeText: 'CHUYÊN ĐỀ ÔN TẬP',
      mainTitlePrefix: 'BÍ QUYẾT CHINH PHỤC',
      mainTitleHighlight: 'HÀM SỐ & TÍCH PHÂN $y = f(x)$',
      subtitle: 'Hệ thống hóa kiến thức trọng tâm, công thức $V = \\frac{1}{3}Bh$ và kỹ năng giải toán 12.',
      cards: [
        {
          icon: 'audience',
          label: 'Đối tượng tham gia:',
          value: 'Học sinh khối 12 & Đội tuyển HSG'
        },
        {
          icon: 'time',
          label: 'Thời gian:',
          value: '08h00 - 10h30, Chủ Nhật ngày 25/10/2026'
        },
        {
          icon: 'location',
          label: 'Nội dung cốt lõi:',
          value: 'Đạo hàm $f\'(x)$, Tích phân $\\int_{a}^{b} f(x)dx$',
          subValue: 'Khảo sát đồ thị hàm phân thức $y = \\frac{ax+b}{cx+d}$ và cực trị'
        }
      ],
      noteTag: 'Yêu cầu chuẩn bị:',
      notes: [
        {
          content: 'Mang theo máy tính Casio FX-580VNX, ôn tập kỹ công thức $\\Delta = b^2 - 4ac$.',
          highlight: 'Casio FX-580VNX'
        },
        {
          content: 'Nắm vững phương trình mặt phẳng $(\\alpha): Ax + By + Cz + D = 0$ và vectơ pháp tuyến $\\vec{n}$.',
          highlight: 'vectơ pháp tuyến $\\vec{n}$'
        }
      ],
      studentIllustration: true,
      footerMessage: 'Chúc các em ôn luyện tự tin và đạt điểm 10 tuyệt đối môn Toán!',
      signatoryRole: 'TỔ TRƯỞNG CHUYÊN MÔN',
      signatoryUnit: 'TỔ TOÁN - TIN HỌC'
    }
  }
];

export default function NoticePosterGenerator({ apiKey, model }: Props) {
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [fileBase64, setFileBase64] = useState<string>('');
  const [textInput, setTextInput] = useState<string>('');
  const [showMathPreview, setShowMathPreview] = useState<boolean>(false);
  const [currentTheme, setCurrentTheme] = useState<PosterTheme>('school-bright-3d');
  const [posterData, setPosterData] = useState<NoticePosterData>(DEFAULT_POSTER_DATA);
  const [viewMode, setViewMode] = useState<'visual' | 'edit'>('visual');

  const [isProcessing, setIsProcessing] = useState<boolean>(false);
  const [statusMessage, setStatusMessage] = useState<string>('');
  const [error, setError] = useState<string>('');
  const [copiedImage, setCopiedImage] = useState<boolean>(false);
  const [isExporting, setIsExporting] = useState<boolean>(false);
  const [isModalOpen, setIsModalOpen] = useState<boolean>(false);
  const [mathToast, setMathToast] = useState<string>('');

  const fileInputRef = useRef<HTMLInputElement>(null);
  const posterRef = useRef<HTMLDivElement>(null);
  const modalPosterRef = useRef<HTMLDivElement>(null);
  const exportPosterRef = useRef<HTMLDivElement>(null);

  // Xử lý nạp file
  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      const file = e.target.files[0];
      await processSelectedFile(file);
    }
  };

  const processSelectedFile = async (file: File) => {
    const validExtensions = ['.pdf', '.docx', '.png', '.jpg', '.jpeg', '.txt'];
    const lowerName = file.name.toLowerCase();
    const isValid = validExtensions.some(ext => lowerName.endsWith(ext));

    if (!isValid) {
      setError('Vui lòng chọn file PDF, Word (.docx), Ảnh (.png/.jpg) hoặc File văn bản (.txt).');
      return;
    }

    try {
      setError('');
      setSelectedFile(file);

      const reader = new FileReader();
      reader.onload = () => {
        const result = reader.result?.toString().split(',')[1] || '';
        setFileBase64(result);
      };
      reader.readAsDataURL(file);
    } catch (err: any) {
      setError('Không thể đọc file: ' + err.message);
    }
  };

  const handleRemoveFile = () => {
    setSelectedFile(null);
    setFileBase64('');
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  // Áp dụng template có sẵn
  const handleApplyPreset = (index: number) => {
    const preset = PRESET_TEMPLATES[index];
    if (preset) {
      setPosterData(preset.data);
      setCurrentTheme(preset.theme);
      setError('');
    }
  };

  // Xóa làm lại toàn bộ
  const handleReset = () => {
    setSelectedFile(null);
    setFileBase64('');
    setTextInput('');
    setShowMathPreview(false);
    setPosterData(DEFAULT_POSTER_DATA);
    setCurrentTheme('school-bright-3d');
    setError('');
    setStatusMessage('');
    setMathToast('');
    setViewMode('visual');
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  // Xử lý sự kiện dán: tự động nhận diện và chuyển đổi công thức Toán học
  const handlePaste = (e: React.ClipboardEvent<HTMLTextAreaElement>) => {
    const clipboardData = e.clipboardData;
    if (!clipboardData) return;

    // 1. Thử trích xuất từ HTML (nếu copy từ Word Equation / MathML / Web)
    const htmlData = clipboardData.getData('text/html');
    let extractedText = '';
    if (htmlData) {
      extractedText = extractMathFromHtml(htmlData);
    }

    // 2. Dùng nội dung HTML đã bóc tách hoặc text/plain thông thường
    const rawText = extractedText || clipboardData.getData('text/plain') || '';
    if (!rawText) return;

    // 3. Tự động nhận diện công thức toán học và chuẩn hóa sang LaTeX ($...$)
    const { convertedText, mathCount, changed } = formatPastedMath(rawText);

    if (changed || mathCount > 0) {
      e.preventDefault();
      const target = e.currentTarget;
      const start = target.selectionStart || 0;
      const end = target.selectionEnd || 0;
      const prevVal = textInput;
      const nextVal = prevVal.substring(0, start) + convertedText + prevVal.substring(end);
      setTextInput(nextVal);

      setTimeout(() => {
        target.selectionStart = target.selectionEnd = start + convertedText.length;
      }, 0);

      setMathToast(`✨ Đã tự động nhận diện & chuẩn hóa ${mathCount} công thức Toán sang LaTeX ($...$)!`);
      setTimeout(() => setMathToast(''), 5000);
    }
  };

  // Nút chuẩn hóa công thức thủ công cho nội dung hiện có
  const handleManualConvertMath = () => {
    if (!textInput.trim()) return;
    const { convertedText, mathCount, changed } = formatPastedMath(textInput);
    if (changed || mathCount > 0) {
      setTextInput(convertedText);
      setMathToast(`✨ Đã nhận diện & chuẩn hóa ${mathCount} công thức Toán sang LaTeX ($...$)!`);
    } else {
      setMathToast('✓ Nội dung đã ở định dạng chuẩn công thức Toán ($...$)!');
    }
    setTimeout(() => setMathToast(''), 4500);
  };

  // Phân tích AI tự động từ tài liệu hoặc văn bản
  const handleAnalyzeAndGenerate = async () => {
    if (!selectedFile && !textInput.trim()) {
      setError('Vui lòng tải lên file thông báo/công văn (PDF/Ảnh/Word) hoặc nhập nội dung vào ô bên dưới.');
      return;
    }

    // Tự động chuẩn hóa công thức toán học nếu còn sót biểu thức thô
    const normalizedTextInput = autoConvertMathToLatex(textInput);
    if (normalizedTextInput !== textInput) {
      setTextInput(normalizedTextInput);
    }

    setIsProcessing(true);
    setError('');
    setStatusMessage('AI đang đọc tài liệu và trích xuất cấu trúc poster...');

    try {
      const systemPrompt = `Bạn là Chuyên gia Thiết kế Đồ họa Thông tin và Truyền thông Học đường (School Infographic & Poster Designer).
Nhiệm vụ của bạn: Hãy phân tích kỹ tài liệu công văn/thông báo được cung cấp và bóc tách thành cấu trúc JSON chuẩn xác để điền vào Poster Thông Báo Học Đường.

[QUY TẮC BẮT BUỘC]:
1. Bóc tách trung thực, đầy đủ và phân loại chính xác các mục:
   - department: Tên cơ quan chủ quản (Ví dụ: "SỞ GIÁO DỤC VÀ ĐÀO TẠO VĨNH LONG" hoặc "PHÒNG GD&ĐT", "ĐOÀN TRƯỜNG"... Nếu không có ghi rõ tên phòng/sở thì để "SỞ GIÁO DỤC VÀ ĐÀO TẠO VĨNH LONG").
   - schoolName: Tên trường học hoặc đơn vị ban hành (Ví dụ: "TRƯỜNG THPT LÊ HOÀNG CHIẾU").
   - schoolCodeOrShort: Viết tắt ngắn 2-4 chữ (Ví dụ: "LHC" hoặc "THPT LHC").
   - badgeText: Từ khóa nhãn dán nổi bật (Ví dụ: "THÔNG BÁO", "KẾ HOẠCH", "THƯ MỜI", "LỊCH HOẠT ĐỘNG", "THÔNG BÁO KHẨN").
   - mainTitlePrefix: Cụm từ tiêu đề phụ/loại hình (Ví dụ: "TẬP HUẤN", "LỄ KHAI GIẢNG", "HỘI THAO", "PHIÊN HỌP").
   - mainTitleHighlight: Tên trọng tâm sự kiện viết HOA (Ví dụ: "CHUYỂN ĐỔI SỐ", "NĂM HỌC 2026 - 2027", "CHA MẸ HỌC SINH").
   - subtitle: 1 câu tóm tắt mục đích/ý nghĩa sự kiện súc tích (Dưới 25 chữ).
   - cards: Mảng các thẻ thông tin (tối thiểu 3 thẻ):
     + icon: chọn 1 trong ["audience", "time", "location", "target", "format"]
     + label: "Thành phần:", "Thời gian:", "Địa điểm:", "Hình thức:", v.v.
     + value: Nội dung chính ngắn gọn, làm nổi bật thời gian, đối tượng, địa điểm.
     + subValue: Địa chỉ chi tiết hoặc lưu ý bổ sung (nếu có).
   - noteTag: Tên nhãn lưu ý (Ví dụ: "Lưu ý:", "Quy định:", "Khuyến cáo:").
   - notes: Mảng 1-3 lưu ý đặc biệt dành cho học sinh/giáo viên (Ví dụ: "Học sinh toàn trường ra về lúc 10h00", "Chiều khối 12 được nghỉ").
     + content: Toàn bộ câu lưu ý
     + highlight: Cụm từ cần in đậm nổi bật (ví dụ: "10h00", "khối 12")
   - studentIllustration: boolean (true nếu sự kiện liên quan đến học sinh hoặc tập huấn).
   - footerMessage: 1 câu dặn dò hoặc động viên (Ví dụ: "Đề nghị các thầy/cô bố trí thời gian tham dự đầy đủ!").
   - signatoryRole: Chức danh ký (Ví dụ: "BAN GIÁM HIỆU", "BAN TỔ CHỨC", "HIỆU TRƯỞNG").
   - signatoryUnit: Tên trường viết hoa (Ví dụ: "TRƯỜNG THPT LÊ HOÀNG CHIẾU").

2. QUY TẮC CÔNG THỨC TOÁN HỌC & KÝ HIỆU KHOA HỌC:
   - Khi tài liệu hoặc văn bản chứa công thức Toán học, Vật lý, Hóa học:
     + Hàm phân thức & phân số: "y = (ax + b)/(cx + d)" -> BẮT BUỘC viết dạng "$y = \\frac{ax + b}{cx + d}$"
     + Hàm đa thức bậc 2 / bậc 1: "y = (ax^2 + bx + c)/(px + q)" -> BẮT BUỘC viết dạng "$y = \\frac{ax^2 + bx + c}{px + q}$"
     + Tiệm cận, đạo hàm, đa thức: "$x = -\\frac{d}{c}$", "$y = \\frac{a}{c}$", "$y' = 3x^2 - 3$", "$f(x) = x^3 - 3x$", "$\\Delta = b^2 - 4ac$"
     + Lũy thừa, căn số, tích phân, vectơ: $x^2$, $\\sqrt{x+1}$, $\\int_{a}^{b} f(x)dx$, $\\vec{u}$, $\\vec{AB}$
   - BẮT BUỘC giữ nguyên 100% công thức Toán học và luôn bọc trong cặp dấu đô la "$...$" (nội dòng) hoặc "$$...$$" (khối nổi bật).
   - Tuyệt đối KHÔNG xóa, KHÔNG bỏ qua, KHÔNG làm biến dạng các biểu thức toán học.

[ĐỊNH DẠNG ĐẦU RA BẮT BUỘC]:
Chỉ trả về DUY NHẤT một chuỗi JSON hợp lệ bọc trong khối \`\`\`json ... \`\`\`. Tuyệt đối không thêm lời dẫn giải hay chào hỏi.`;

      let rawResponse = '';
      const candidateModels = Array.from(new Set([
        model || 'gemini-2.5-flash',
        'gemini-2.5-flash',
        'gemini-2.0-flash',
        'gemini-1.5-flash',
        'gemini-3-flash-preview',
        'gemini-3-pro-preview'
      ])).filter(Boolean);

      // Trường hợp 1: Có file đính kèm
      if (selectedFile && fileBase64) {
        setStatusMessage('AI đang quét và bóc tách nội dung từ file...');
        if (apiKey && apiKey.trim()) {
          const mimeType = selectedFile.type || (selectedFile.name.toLowerCase().endsWith('.pdf') ? 'application/pdf' : 'image/jpeg');
          let lastErr: any = null;

          for (let i = 0; i < candidateModels.length; i++) {
            const currentModel = candidateModels[i];
            try {
              if (i > 0) {
                setStatusMessage(`Đang chuyển sang mô hình dự phòng ${currentModel}...`);
              }
              const url = `https://generativelanguage.googleapis.com/v1beta/models/${currentModel}:generateContent?key=${apiKey.trim()}`;
              const response = await fetch(url, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                  contents: [{
                    parts: [
                      { text: systemPrompt + (normalizedTextInput.trim() ? `\n\nGhi chú thêm từ người dùng:\n${normalizedTextInput}` : '') },
                      { inlineData: { mimeType, data: fileBase64 } }
                    ]
                  }],
                  generationConfig: { temperature: 0.2 }
                })
              });

              if (!response.ok) {
                const errJson = await response.json().catch(() => ({}));
                throw new Error(errJson.error?.message || `Lỗi API: HTTP ${response.status}`);
              }
              const data = await response.json();
              rawResponse = data.candidates?.[0]?.content?.parts?.[0]?.text || '';
              if (rawResponse) break;
            } catch (err: any) {
              lastErr = err;
              if (i < candidateModels.length - 1) {
                await new Promise(r => setTimeout(r, 600));
                continue;
              }
            }
          }

          if (!rawResponse && lastErr) {
            throw new Error(lastErr.message || 'Lỗi khi gọi API AI.');
          }
        } else {
          // Gọi qua proxy máy chủ
          const mimeType = selectedFile.type || (selectedFile.name.toLowerCase().endsWith('.pdf') ? 'application/pdf' : 'image/jpeg');
          const res = await fetch('/api/convert-pdf', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              files: [{ base64: fileBase64, mimeType }],
              customPrompt: systemPrompt + (normalizedTextInput.trim() ? `\n\nGhi chú thêm:\n${normalizedTextInput}` : ''),
              model: model || 'gemini-2.5-flash',
              apiKey: apiKey
            })
          });

          if (!res.ok) {
            const errData = await res.json().catch(() => ({}));
            throw new Error(errData.error || `Lỗi máy chủ: HTTP ${res.status}`);
          }
          const data = await res.json();
          rawResponse = data.text || '';
        }
      } else {
        // Trường hợp 2: Nhập văn bản trực tiếp
        setStatusMessage('AI đang phân tích văn bản thông báo...');
        let lastErr: any = null;

        for (let i = 0; i < candidateModels.length; i++) {
          const currentModel = candidateModels[i];
          try {
            if (i > 0) {
              setStatusMessage(`Đang chuyển sang mô hình dự phòng ${currentModel}...`);
            }
            const res = await fetch('/api/gemini', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({
                prompt: systemPrompt + `\n\nNội dung văn bản cung cấp:\n"""\n${normalizedTextInput}\n"""`,
                model: currentModel,
                apiKey: apiKey
              })
            });

            if (!res.ok) {
              const errData = await res.json().catch(() => ({}));
              throw new Error(errData.error || `Lỗi máy chủ: HTTP ${res.status}`);
            }
            const data = await res.json();
            rawResponse = data.text || '';
            if (rawResponse) break;
          } catch (err: any) {
            lastErr = err;
            if (i < candidateModels.length - 1) {
              await new Promise(r => setTimeout(r, 600));
              continue;
            }
          }
        }

        if (!rawResponse && lastErr) {
          throw new Error(lastErr.message || 'Lỗi khi kết nối đến AI.');
        }
      }

      if (!rawResponse.trim()) {
        throw new Error('AI không phản hồi nội dung. Vui lòng thử lại.');
      }

      // Bóc tách JSON
      const jsonMatch = rawResponse.match(/```(?:json)?\s*([\s\S]*?)\s*```/) || [null, rawResponse];
      const jsonString = (jsonMatch[1] || rawResponse).trim();
      const parsed: NoticePosterData = JSON.parse(jsonString);

      // Đảm bảo dữ liệu tối thiểu
      setPosterData({
        ...DEFAULT_POSTER_DATA,
        ...parsed,
        cards: parsed.cards?.length ? parsed.cards : DEFAULT_POSTER_DATA.cards,
        notes: parsed.notes?.length ? parsed.notes : DEFAULT_POSTER_DATA.notes
      });

      setViewMode('visual');

    } catch (err: any) {
      console.error('Error generating notice poster:', err);
      setError(err.message || 'Đã có lỗi xảy ra khi phân tích thông báo.');
    } finally {
      setIsProcessing(false);
      setStatusMessage('');
    }
  };

  // Xuất ảnh PNG độ nét cao (2.5x DPI)
  const handleDownloadImage = async () => {
    // Luôn ưu tiên xuất từ container chuẩn export (540px hoàn chỉnh không bị co cắt bởi giao diện thiết bị)
    const targetElement = exportPosterRef.current || (isModalOpen ? modalPosterRef.current : posterRef.current);
    if (!targetElement) return;

    try {
      setIsExporting(true);
      // Đợi DOM render ổn định
      await new Promise(resolve => setTimeout(resolve, 80));

      const width = targetElement.offsetWidth || 540;
      const height = targetElement.offsetHeight || 800;

      const dataUrl = await toPng(targetElement, {
        quality: 0.98,
        pixelRatio: 2.5,
        cacheBust: true,
        backgroundColor: '#ffffff',
        width: width,
        height: height
      });

      const link = document.createElement('a');
      const safeTitle = (posterData.mainTitleHighlight || 'Hoc_Duong')
        .replace(/[^a-zA-Z0-9\u00C0-\u1EF9]/g, '_')
        .toLowerCase()
        .slice(0, 40);
      link.download = `Poster_Thong_Bao_${safeTitle || 'Hoc_Duong'}.png`;
      link.href = dataUrl;
      link.click();
    } catch (err: any) {
      console.error('Lỗi khi tải ảnh:', err);
      alert('Không thể tạo file ảnh. Vui lòng thử lại: ' + err.message);
    } finally {
      setIsExporting(false);
    }
  };

  // Sao chép ảnh vào Clipboard để dán thẳng vào Zalo/Facebook
  const handleCopyImage = async () => {
    const targetElement = exportPosterRef.current || (isModalOpen ? modalPosterRef.current : posterRef.current);
    if (!targetElement) return;

    try {
      setIsExporting(true);
      await new Promise(resolve => setTimeout(resolve, 80));

      const width = targetElement.offsetWidth || 540;
      const height = targetElement.offsetHeight || 800;

      const blob = await toBlob(targetElement, {
        pixelRatio: 2,
        backgroundColor: '#ffffff',
        width: width,
        height: height
      });

      if (blob && navigator.clipboard && (window as any).ClipboardItem) {
        await navigator.clipboard.write([
          new (window as any).ClipboardItem({ 'image/png': blob })
        ]);
        setCopiedImage(true);
        setTimeout(() => setCopiedImage(false), 3000);
      } else {
        alert('Trình duyệt hiện tại chưa hỗ trợ sao chép ảnh trực tiếp. Vui lòng bấm "Tải Ảnh PNG".');
      }
    } catch (err: any) {
      console.error('Lỗi khi sao chép ảnh:', err);
      alert('Không thể sao chép ảnh: ' + err.message);
    } finally {
      setIsExporting(false);
    }
  };

  // Helper render Icon của Card
  const renderCardIcon = (iconType: string, theme: PosterTheme) => {
    switch (iconType) {
      case 'audience':
        return <Users size={20} />;
      case 'time':
        return <Clock size={20} />;
      case 'location':
        return <MapPin size={20} />;
      case 'target':
        return <CheckCircle2 size={20} />;
      case 'format':
        return <Laptop size={20} />;
      default:
        return <Info size={20} />;
    }
  };

  // RENDER POSTER PHÙ HỢP TỪNG PHONG CÁCH
  const renderPosterContent = (mode: 'preview' | 'modal' | 'export' = 'preview') => {
    const isExport = mode === 'export';
    const targetRef = mode === 'export' ? exportPosterRef : (mode === 'modal' ? modalPosterRef : posterRef);

    // Tính toán kích cỡ chữ tự thích ứng chống tràn viền
    const highlightLen = (posterData.mainTitleHighlight || '').length;
    const highlightSize =
      highlightLen > 30 ? 'text-lg sm:text-xl md:text-2xl' :
      highlightLen > 20 ? 'text-xl sm:text-2xl md:text-3xl' :
      'text-2xl sm:text-3xl md:text-4xl';

    const prefixLen = (posterData.mainTitlePrefix || '').length;
    const prefixSize =
      prefixLen > 25 ? 'text-lg sm:text-xl md:text-2xl' :
      prefixLen > 15 ? 'text-xl sm:text-2xl md:text-3xl' :
      'text-2xl sm:text-3xl md:text-4xl';

    return (
      <div
        ref={targetRef}
        style={isExport ? { width: '540px', minWidth: '540px', maxWidth: '540px' } : undefined}
        className={`w-full max-w-[540px] mx-auto rounded-[36px] overflow-hidden shadow-2xl relative select-none transition-all duration-300 ${
          isExport ? 'p-7' : 'p-5 sm:p-7'
        } ${
          currentTheme === 'school-bright-3d'
            ? 'bg-gradient-to-b from-[#e0f4ff] via-[#f8fcff] to-[#e6f4fe] border-4 border-white text-slate-800'
            : currentTheme === 'cyber-digital'
            ? 'bg-gradient-to-br from-[#0b0f19] via-[#111827] to-[#1e1b4b] border-2 border-cyan-500/40 text-slate-100'
            : currentTheme === 'clean-minimalist'
            ? 'bg-[#faf8f5] border-4 border-white text-slate-800'
            : currentTheme === 'academic-royal'
            ? 'bg-gradient-to-b from-[#0f172a] via-[#1e293b] to-[#0f172a] border-4 border-amber-400/80 text-amber-50'
            : 'bg-gradient-to-br from-[#fff7ed] via-[#ffedd5] to-[#fef2f2] border-4 border-orange-300 text-slate-800'
        }`}
      >
        {/* HÀO QUANG NỀN / DECORATIONS */}
        {currentTheme === 'school-bright-3d' && (
          <>
            <div className="absolute -top-12 -left-12 w-48 h-48 bg-yellow-200/50 rounded-full blur-2xl pointer-events-none" />
            <div className="absolute -top-12 -right-12 w-48 h-48 bg-sky-200/60 rounded-full blur-2xl pointer-events-none" />
            <div className="absolute top-8 left-1 text-emerald-500 opacity-25 pointer-events-none">
              <svg width="40" height="80" viewBox="0 0 40 80" fill="currentColor">
                <path d="M0,0 Q30,20 15,45 Q0,70 10,80 Q5,60 10,40 Q15,20 0,0 Z" />
              </svg>
            </div>
            <div className="absolute top-8 right-1 text-emerald-500 opacity-25 scale-x-[-1] pointer-events-none">
              <svg width="40" height="80" viewBox="0 0 40 80" fill="currentColor">
                <path d="M0,0 Q30,20 15,45 Q0,70 10,80 Q5,60 10,40 Q15,20 0,0 Z" />
              </svg>
            </div>
          </>
        )}

        {currentTheme === 'cyber-digital' && (
          <>
            <div className="absolute -top-16 -left-16 w-56 h-56 bg-cyan-500/20 rounded-full blur-3xl pointer-events-none" />
            <div className="absolute -bottom-16 -right-16 w-56 h-56 bg-purple-600/30 rounded-full blur-3xl pointer-events-none" />
            <div className="absolute inset-0 bg-[radial-gradient(#06b6d4_1px,transparent_1px)] [background-size:24px_24px] opacity-10 pointer-events-none" />
          </>
        )}

        {currentTheme === 'academic-royal' && (
          <>
            <div className="absolute top-0 left-0 right-0 h-2 bg-gradient-to-r from-amber-300 via-yellow-400 to-amber-500" />
            <div className="absolute -top-10 left-1/2 -translate-x-1/2 w-72 h-32 bg-amber-400/10 rounded-full blur-2xl pointer-events-none" />
          </>
        )}

        {/* 1. HEADER: CƠ QUAN CHỦ QUẢN & TÊN TRƯỜNG */}
        <div className="flex items-center justify-center gap-3 mb-3 relative z-10 text-left max-w-full">
          {/* Logo biểu trưng */}
          <div className={`w-12 h-12 sm:w-13 sm:h-13 rounded-full p-1 shadow-md flex items-center justify-center shrink-0 ${
            currentTheme === 'cyber-digital'
              ? 'bg-slate-900 border-2 border-cyan-400 shadow-[0_0_12px_rgba(6,182,212,0.5)]'
              : currentTheme === 'academic-royal'
              ? 'bg-slate-900 border-2 border-amber-400 shadow-[0_0_12px_rgba(251,191,36,0.4)]'
              : 'bg-white border-2 border-red-500'
          }`}>
            <div className={`w-10 h-10 sm:w-11 sm:h-11 rounded-full border border-dashed flex flex-col items-center justify-center ${
              currentTheme === 'cyber-digital'
                ? 'border-cyan-400 bg-cyan-950/40 text-cyan-300'
                : currentTheme === 'academic-royal'
                ? 'border-amber-400 bg-amber-950/40 text-amber-300'
                : 'border-sky-600 bg-sky-50 text-sky-800'
            }`}>
              <span className="text-[9px] font-extrabold leading-none">THPT</span>
              <span className="text-[11px] font-black leading-none mt-0.5 truncate max-w-[42px] text-center">
                {posterData.schoolCodeOrShort ? posterData.schoolCodeOrShort.replace(/^THPT\s*/i, '') : 'LHC'}
              </span>
            </div>
          </div>

          <div className="min-w-0 flex-1">
            <p className={`text-[10px] sm:text-[11px] font-bold uppercase tracking-wider leading-tight truncate ${
              currentTheme === 'cyber-digital' ? 'text-cyan-400' :
              currentTheme === 'academic-royal' ? 'text-amber-300' :
              currentTheme === 'clean-minimalist' ? 'text-slate-500' :
              'text-sky-900'
            }`}>
              {posterData.department}
            </p>
            <h3 className={`text-xs sm:text-sm md:text-base font-extrabold uppercase tracking-wide leading-tight mt-0.5 break-words ${
              currentTheme === 'cyber-digital' ? 'text-white' :
              currentTheme === 'academic-royal' ? 'text-amber-100' :
              currentTheme === 'clean-minimalist' ? 'text-slate-900' :
              'text-[#034ea2]'
            }`}>
              {posterData.schoolName}
            </h3>
            <div className="flex items-center gap-2 mt-0.5">
              <div className={`h-[1px] w-6 ${currentTheme === 'cyber-digital' ? 'bg-cyan-500/50' : 'bg-slate-300'}`} />
              <span className="text-[10px]">📖</span>
              <div className={`h-[1px] w-6 ${currentTheme === 'cyber-digital' ? 'bg-cyan-500/50' : 'bg-slate-300'}`} />
            </div>
          </div>
        </div>

        {/* 2. BANNER RIBBON "THÔNG BÁO" */}
        <div className="relative my-4 z-10 flex items-center justify-center">
          {/* Loa phát thanh 3D (Đặc trưng cho school-bright-3d) */}
          {currentTheme === 'school-bright-3d' && (
            <div className="absolute left-1 sm:left-3 -top-5 z-20 transform -rotate-12 hover:rotate-0 transition-transform duration-300 pointer-events-none">
              <svg width="64" height="64" viewBox="0 0 64 64" fill="none">
                <circle cx="32" cy="32" r="30" fill="white" filter="drop-shadow(0 4px 6px rgba(0,0,0,0.15))"/>
                <path d="M18 26L28 20V44L18 38H14C12.8954 38 12 37.1046 12 36V28C12 26.8954 12.8954 26 14 26H18Z" fill="#dc2626"/>
                <path d="M28 20L44 14V50L28 44V20Z" fill="#ef4444"/>
                <ellipse cx="44" cy="32" rx="4" ry="18" fill="#f87171"/>
                <path d="M24 41L28 54H23L19 41H24Z" fill="#991b1b"/>
                <path d="M49 24C51 26 52 29 52 32C52 35 51 38 49 40" stroke="#f59e0b" strokeWidth="3" strokeLinecap="round"/>
                <path d="M54 20C57 23 58 27 58 32C58 37 57 41 54 44" stroke="#f59e0b" strokeWidth="3" strokeLinecap="round"/>
              </svg>
            </div>
          )}

          {/* Dải Banner Badge */}
          <div className={`px-6 sm:px-10 py-1.5 sm:py-2 rounded-3xl font-black text-xl sm:text-2xl tracking-wider shadow-lg text-center max-w-[85%] break-words transform hover:scale-105 transition-transform duration-300 ${
            currentTheme === 'school-bright-3d'
              ? 'bg-gradient-to-r from-[#ef4444] to-[#b91c1c] text-white border-2 border-white shadow-red-500/30'
              : currentTheme === 'cyber-digital'
              ? 'bg-gradient-to-r from-cyan-500 to-blue-600 text-white border border-cyan-300 shadow-cyan-500/50'
              : currentTheme === 'clean-minimalist'
              ? 'bg-orange-500 text-white border-2 border-white shadow-orange-500/20'
              : currentTheme === 'academic-royal'
              ? 'bg-gradient-to-r from-amber-600 via-amber-500 to-amber-600 text-slate-950 border border-amber-300 shadow-amber-500/30 font-serif'
              : 'bg-gradient-to-r from-red-600 to-orange-500 text-white border-2 border-white shadow-red-500/30'
          }`}>
            {posterData.badgeText}
          </div>
        </div>

        {/* 3. TIÊU ĐỀ SỰ KIỆN NỔI BẬT */}
        <div className="my-2 relative z-10 text-center px-1">
          <div className="inline-flex items-center justify-center gap-2 max-w-full">
            <span className="text-amber-500 text-base sm:text-lg shrink-0">✨</span>
            <h2 className={`font-extrabold tracking-wide uppercase break-words text-center ${prefixSize} ${
              currentTheme === 'cyber-digital' ? 'text-cyan-300 drop-shadow-[0_0_8px_rgba(6,182,212,0.8)]' :
              currentTheme === 'academic-royal' ? 'text-amber-300 font-serif' :
              currentTheme === 'clean-minimalist' ? 'text-slate-800' :
              'text-[#f59e0b] drop-shadow-sm'
            }`}>
              <MathJaxRenderer content={posterData.mainTitlePrefix} inline={true} />
            </h2>
            <span className="text-amber-500 text-base sm:text-lg shrink-0">✨</span>
          </div>

          <h1 className={`font-black tracking-tight uppercase mt-0.5 break-words text-center px-2 leading-tight ${highlightSize} ${
            currentTheme === 'cyber-digital' ? 'text-white drop-shadow-[0_0_12px_rgba(255,255,255,0.7)]' :
            currentTheme === 'academic-royal' ? 'text-amber-100 font-serif' :
            currentTheme === 'clean-minimalist' ? 'text-orange-600' :
            'text-[#dc2626] drop-shadow-md'
          }`}>
            <MathJaxRenderer content={posterData.mainTitleHighlight} inline={true} />
          </h1>

          <div className={`text-xs sm:text-[13px] italic font-semibold max-w-md mx-auto mt-2 leading-relaxed px-2 break-words ${
            currentTheme === 'cyber-digital' ? 'text-cyan-200/90' :
            currentTheme === 'academic-royal' ? 'text-slate-300' :
            'text-sky-900'
          }`}>
            <MathJaxRenderer content={posterData.subtitle} inline={true} />
          </div>

          <div className={`w-12 h-1 mx-auto rounded-full mt-2.5 mb-3 ${
            currentTheme === 'cyber-digital' ? 'bg-cyan-400 shadow-[0_0_8px_rgba(6,182,212,0.9)]' :
            currentTheme === 'academic-royal' ? 'bg-amber-400' :
            'bg-amber-400'
          }`} />
        </div>

        {/* 4. DANH SÁCH THẺ THÔNG TIN (PILL CARDS) */}
        <div className="space-y-2.5 relative z-10 text-left my-3">
          {posterData.cards.map((card, idx) => {
            const cardBgColors = [
              'from-sky-600 to-sky-400',
              'from-amber-500 to-amber-300',
              'from-emerald-600 to-emerald-400',
              'from-purple-600 to-purple-400',
              'from-rose-600 to-rose-400'
            ];
            const iconBg = cardBgColors[idx % cardBgColors.length];

            return (
              <div
                key={idx}
                className={`p-2.5 sm:p-3 pr-3.5 sm:pr-4 rounded-2xl sm:rounded-3xl border shadow-sm flex items-start gap-2.5 sm:gap-3 hover:shadow-md transition-all ${
                  currentTheme === 'cyber-digital'
                    ? 'bg-slate-900/80 backdrop-blur-md border-cyan-500/30 hover:border-cyan-400'
                    : currentTheme === 'academic-royal'
                    ? 'bg-slate-800/90 backdrop-blur-md border-amber-500/30 hover:border-amber-400'
                    : currentTheme === 'clean-minimalist'
                    ? 'bg-white border-slate-200'
                    : 'bg-white/95 backdrop-blur-sm border-sky-200'
                }`}
              >
                <div className={`w-9 h-9 sm:w-10 sm:h-10 rounded-full bg-gradient-to-tr ${iconBg} text-white flex items-center justify-center shrink-0 shadow-sm mt-0.5`}>
                  {renderCardIcon(card.icon, currentTheme)}
                </div>

                <div className="flex-1 min-w-0 text-xs sm:text-[13px] leading-snug">
                  <div className="flex flex-wrap items-baseline gap-x-1.5 gap-y-0.5">
                    <span className={`font-bold shrink-0 ${
                      currentTheme === 'cyber-digital' ? 'text-cyan-200' :
                      currentTheme === 'academic-royal' ? 'text-amber-200' :
                      'text-slate-700'
                    }`}>
                      <MathJaxRenderer content={card.label} inline={true} />
                    </span>
                    <span className={`font-black tracking-wide break-words min-w-0 ${
                      currentTheme === 'cyber-digital' ? 'text-cyan-400' :
                      currentTheme === 'academic-royal' ? 'text-amber-400' :
                      'text-red-600'
                    }`}>
                      <MathJaxRenderer content={card.value} inline={true} />
                    </span>
                  </div>

                  {card.subValue && (
                    <div className={`font-medium text-[11px] sm:text-xs mt-0.5 break-words ${
                      currentTheme === 'cyber-digital' ? 'text-slate-400' :
                      currentTheme === 'academic-royal' ? 'text-slate-300' :
                      'text-slate-600'
                    }`}>
                      <MathJaxRenderer content={card.subValue} inline={true} />
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>

        {/* 5. KHUNG LƯU Ý ĐẶC BIỆT KÈM MINH HỌA HỌC SINH */}
        {posterData.notes && posterData.notes.length > 0 && (
          <div className={`my-3.5 p-3.5 sm:p-4 rounded-2xl sm:rounded-3xl border-2 border-dashed relative z-10 text-left flex items-center justify-between gap-2.5 sm:gap-3.5 shadow-inner ${
            currentTheme === 'cyber-digital'
              ? 'bg-slate-900/60 border-cyan-500/40 text-cyan-100'
              : currentTheme === 'academic-royal'
              ? 'bg-amber-950/20 border-amber-500/40 text-amber-100'
              : currentTheme === 'clean-minimalist'
              ? 'bg-orange-50/70 border-orange-300 text-slate-800'
              : 'bg-amber-50/90 border-amber-300 text-slate-800'
          }`}>
            <div className="space-y-1.5 flex-1 min-w-0">
              <div className="inline-flex items-center gap-1 px-2.5 sm:px-3 py-0.5 sm:py-1 bg-red-600 text-white rounded-full text-[10.5px] sm:text-[11px] font-extrabold uppercase shadow-sm shrink-0">
                <span>📢</span>
                <span>{posterData.noteTag || 'Lưu ý:'}</span>
              </div>

              {posterData.notes.map((n, i) => {
                const formattedNote = n.highlight && n.content.includes(n.highlight)
                  ? n.content.replace(n.highlight, `**${n.highlight}**`)
                  : n.content;

                return (
                  <div key={i} className="flex items-start gap-1.5 sm:gap-2 pt-1 text-xs sm:text-sm">
                    <span className="text-emerald-500 font-bold shrink-0 mt-0.5">✔</span>
                    <div className="font-medium leading-snug break-words min-w-0 flex-1 [&_strong]:text-red-600 [&_strong]:font-black">
                      <MathJaxRenderer content={formattedNote} inline={true} />
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Minh họa 2 bạn học sinh hoạt hình */}
            {posterData.studentIllustration && (
              <div className="w-20 sm:w-26 shrink-0 flex items-center justify-center">
                <svg viewBox="0 0 120 120" className="w-full h-auto drop-shadow-md">
                  {/* Học sinh nam */}
                  <circle cx="45" cy="40" r="22" fill="#fed7aa"/>
                  <path d="M25 35 Q45 15 65 30 Q55 20 35 22 Z" fill="#1e293b"/>
                  <circle cx="38" cy="38" r="2.5" fill="#1e293b"/>
                  <circle cx="52" cy="38" r="2.5" fill="#1e293b"/>
                  <path d="M40 47 Q45 52 50 47" stroke="#dc2626" strokeWidth="2" fill="none" strokeLinecap="round"/>
                  <path d="M22 62 C22 55 68 55 68 62 L65 95 L25 95 Z" fill="#1e3a8a"/>
                  <rect x="36" y="60" width="18" height="35" fill="white"/>
                  <path d="M43 62 L45 75 L47 62 Z" fill="#dc2626"/>

                  {/* Học sinh nữ */}
                  <circle cx="80" cy="45" r="20" fill="#fed7aa"/>
                  <path d="M62 45 Q80 20 98 42 Q85 25 65 30 Z" fill="#451a03"/>
                  <path d="M60 48 Q55 70 65 75" stroke="#451a03" strokeWidth="4" fill="none" strokeLinecap="round"/>
                  <path d="M100 48 Q105 70 95 75" stroke="#451a03" strokeWidth="4" fill="none" strokeLinecap="round"/>
                  <circle cx="74" cy="44" r="2.5" fill="#1e293b"/>
                  <circle cx="86" cy="44" r="2.5" fill="#1e293b"/>
                  <path d="M76 52 Q80 56 84 52" stroke="#dc2626" strokeWidth="2" fill="none" strokeLinecap="round"/>
                  <path d="M62 65 C62 58 98 58 98 65 L95 95 L65 95 Z" fill="#1e3a8a"/>
                  <rect x="73" y="64" width="14" height="31" fill="white"/>
                  <circle cx="80" cy="67" r="3" fill="#dc2626"/>
                </svg>
              </div>
            )}
          </div>
        )}

        {/* 6. CHÂN TRANG: LỜI DẶN & BAN GIÁM HIỆU */}
        <div className="relative z-10 pt-2 pb-6 text-center">
          <div className={`text-xs sm:text-[13px] font-bold italic leading-relaxed max-w-md mx-auto break-words px-2 ${
            currentTheme === 'cyber-digital' ? 'text-cyan-300' :
            currentTheme === 'academic-royal' ? 'text-amber-200' :
            'text-sky-900'
          }`}>
            <MathJaxRenderer content={posterData.footerMessage} inline={true} />
          </div>

          <div className="my-2 flex items-center justify-center gap-1 text-red-500 text-xs">
            <span>❤</span>
          </div>

          <div className={`text-[11px] sm:text-xs font-black uppercase tracking-wider break-words px-2 ${
            currentTheme === 'cyber-digital' ? 'text-white' :
            currentTheme === 'academic-royal' ? 'text-amber-300' :
            'text-sky-950'
          }`}>
            {posterData.signatoryRole}
          </div>
          <div className={`text-[10px] sm:text-[11px] font-extrabold uppercase break-words px-2 ${
            currentTheme === 'cyber-digital' ? 'text-cyan-400' :
            currentTheme === 'academic-royal' ? 'text-amber-400' :
            'text-sky-800'
          }`}>
            {posterData.signatoryUnit}
          </div>
        </div>

        {/* 7. HỌA TIẾT CHUYỂN ĐỔI SỐ CHÂN TRANG */}
        <div className="absolute bottom-0 left-0 right-0 h-16 pointer-events-none overflow-hidden">
          {currentTheme === 'school-bright-3d' && (
            <>
              <svg className="absolute bottom-0 w-full h-12" viewBox="0 0 500 80" preserveAspectRatio="none">
                <path d="M0,30 C150,60 350,0 500,30 L500,80 L0,80 Z" fill="#facc15" opacity="0.6"/>
                <path d="M0,45 C200,20 300,60 500,40 L500,80 L0,80 Z" fill="#0284c7"/>
              </svg>
              <div className="absolute bottom-1.5 left-4 text-sky-100 flex items-center gap-1 opacity-95">
                <span className="text-xl">💻</span>
                <span className="text-xs font-black text-white tracking-widest">DIGITAL</span>
              </div>
              <div className="absolute bottom-1.5 right-4 text-white flex items-center gap-1 opacity-95">
                <span className="text-xs font-black tracking-widest">2026</span>
                <span className="text-xl">🎓</span>
              </div>
            </>
          )}

          {currentTheme === 'cyber-digital' && (
            <div className="absolute bottom-0 w-full h-2 bg-gradient-to-r from-cyan-500 via-blue-500 to-purple-600 shadow-[0_0_15px_rgba(6,182,212,0.8)]" />
          )}

          {currentTheme === 'academic-royal' && (
            <div className="absolute bottom-0 w-full h-2 bg-gradient-to-r from-amber-500 via-yellow-400 to-amber-600 shadow-[0_0_15px_rgba(251,191,36,0.5)]" />
          )}

          {currentTheme === 'festival-youth' && (
            <div className="absolute bottom-0 w-full h-2 bg-gradient-to-r from-orange-500 via-rose-500 to-red-600 shadow-[0_0_15px_rgba(244,63,94,0.5)]" />
          )}
        </div>

      </div>
    );
  };

  return (
    <div className="w-full max-w-[1600px] mx-auto space-y-6 pb-16 animate-fade-in">

      {/* KHUNG XUẤT ẢNH CHUẨN 540PX NGOÀI MÀN HÌNH (ĐẢM BẢO XUẤT ẢNH PNG/COPY KHÔNG BAO GIỜ BỊ CO CẮT) */}
      <div
        aria-hidden="true"
        style={{
          position: 'fixed',
          left: '-9999px',
          top: '0',
          width: '540px',
          minWidth: '540px',
          maxWidth: '540px',
          zIndex: -9999,
          pointerEvents: 'none',
          opacity: 1
        }}
      >
        <div ref={exportPosterRef} style={{ width: '540px', minWidth: '540px', maxWidth: '540px' }}>
          {renderPosterContent('export')}
        </div>
      </div>

      {/* HEADER SECTION */}
      <div className="text-center space-y-2">
        <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-teal-50 dark:bg-teal-900/30 border border-teal-200 dark:border-teal-800 text-teal-700 dark:text-teal-300 font-bold text-sm shadow-sm">
          <span>📢</span>
          <span>Poster Thông Báo Học Đường Tự Động (AI School Poster)</span>
        </div>
        <h2 className="text-2xl sm:text-3xl font-extrabold text-slate-800 dark:text-slate-100">
          Tạo Ảnh Poster Thông Báo Từ Tài Liệu
        </h2>
        <p className="text-sm text-slate-500 dark:text-slate-400 max-w-2xl mx-auto">
          Tải file công văn, thông báo (PDF/Ảnh/Word) hoặc dán nội dung. AI sẽ tự động phân tích và xuất ra ảnh poster thông báo tuyệt đẹp với nhiều phong cách xu hướng hiện nay.
        </p>
      </div>

      {/* TOP CONTROLS: TẢI FILE / NHẬP LIỆU / MẪU CÓ SẴN */}
      <div className="bg-white dark:bg-slate-800 rounded-3xl p-6 border border-slate-200 dark:border-slate-700 shadow-sm space-y-5">

        <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-slate-100 dark:border-slate-700">
          <label className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 flex items-center gap-2">
            <span>1. Nạp Tài Liệu Hoặc Chọn Mẫu Sẵn</span>
          </label>

          {/* Preset dropdown */}
          <div className="flex items-center gap-2">
            <span className="text-xs text-slate-400 font-medium">Kho mẫu sẵn:</span>
            <select
              onChange={(e) => handleApplyPreset(Number(e.target.value))}
              className="px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-xs font-bold text-teal-700 dark:text-teal-300 focus:outline-none focus:ring-2 focus:ring-teal-500 cursor-pointer"
            >
              {PRESET_TEMPLATES.map((p, idx) => (
                <option key={idx} value={idx}>{p.name}</option>
              ))}
            </select>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {/* Dropzone nạp file */}
          <div>
            <input
              type="file"
              ref={fileInputRef}
              onChange={handleFileChange}
              accept=".pdf,.docx,.png,.jpg,.jpeg,.txt"
              className="hidden"
            />

            {!selectedFile ? (
              <div
                onClick={() => fileInputRef.current?.click()}
                className="border-2 border-dashed border-teal-300 dark:border-teal-700/60 hover:border-teal-500 rounded-2xl p-6 text-center cursor-pointer bg-teal-50/20 dark:bg-teal-950/20 hover:bg-teal-50/50 transition flex flex-col items-center justify-center gap-2 h-36"
              >
                <div className="w-10 h-10 rounded-xl bg-teal-100 dark:bg-teal-900/50 text-teal-600 dark:text-teal-300 flex items-center justify-center">
                  <Upload size={22} />
                </div>
                <div>
                  <p className="text-xs font-bold text-slate-700 dark:text-slate-200">
                    Bấm để tải file công văn, thông báo lên
                  </p>
                  <p className="text-[11px] text-slate-400 mt-0.5">
                    Hỗ trợ: PDF, Word (.docx), Ảnh (.png/.jpg)
                  </p>
                </div>
              </div>
            ) : (
              <div className="bg-teal-50/70 dark:bg-teal-950/40 border border-teal-200 dark:border-teal-800 rounded-2xl p-4 flex items-center justify-between h-36">
                <div className="flex items-center gap-3 overflow-hidden">
                  <div className="w-12 h-12 rounded-xl bg-teal-600 text-white flex items-center justify-center shrink-0 shadow-sm overflow-hidden">
                    {selectedFile.type.startsWith('image/') && fileBase64 ? (
                      <img src={`data:${selectedFile.type};base64,${fileBase64}`} alt="Thumb" className="w-full h-full object-cover" />
                    ) : (
                      <FileText size={24} />
                    )}
                  </div>
                  <div className="overflow-hidden">
                    <p className="text-xs font-bold text-slate-800 dark:text-slate-100 truncate max-w-[200px]">
                      {selectedFile.name}
                    </p>
                    <p className="text-[11px] text-teal-700 dark:text-teal-300 font-medium">
                      {(selectedFile.size / 1024 / 1024).toFixed(2)} MB • Sẵn sàng phân tích
                    </p>
                  </div>
                </div>
                <button
                  onClick={handleRemoveFile}
                  className="p-1.5 text-slate-400 hover:text-red-500 rounded-lg hover:bg-white dark:hover:bg-slate-800 cursor-pointer"
                  title="Gỡ file"
                >
                  <X size={18} />
                </button>
              </div>
            )}
          </div>

          {/* Nhập text trực tiếp hoặc ghi chú */}
          <div className="flex flex-col justify-between space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-bold text-slate-600 dark:text-slate-300 flex items-center gap-1.5">
                <Calculator size={13} className="text-teal-600" />
                <span>Nội dung dán (Hỗ trợ công thức Toán):</span>
              </span>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={handleManualConvertMath}
                  className="px-2.5 py-1 rounded-lg text-[10.5px] font-bold transition flex items-center gap-1 cursor-pointer bg-sky-50 dark:bg-sky-900/40 text-sky-700 dark:text-sky-300 hover:bg-sky-100 dark:hover:bg-sky-900/60 border border-sky-200 dark:border-sky-800"
                  title="Tự động nhận diện công thức toán (phân số, số mũ, căn...) và chuẩn hóa sang LaTeX ($...$)"
                >
                  <Sparkles size={11} className="text-sky-600 dark:text-sky-400" />
                  <span>Tự nhận diện Toán</span>
                </button>
                <button
                  type="button"
                  onClick={() => setShowMathPreview(!showMathPreview)}
                  className={`px-2.5 py-1 rounded-lg text-[10.5px] font-bold transition flex items-center gap-1 cursor-pointer ${
                    showMathPreview
                      ? 'bg-teal-600 text-white shadow-xs'
                      : 'bg-slate-100 dark:bg-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-200'
                  }`}
                  title="Bấm để xem công thức Toán được hiển thị trực quan"
                >
                  <Eye size={12} />
                  <span>{showMathPreview ? 'Quay lại soạn thảo' : 'Xem công thức ($...$)'}</span>
                </button>
              </div>
            </div>

            {mathToast && (
              <div className="px-3 py-1.5 bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 rounded-xl text-xs text-emerald-700 dark:text-emerald-300 flex items-center justify-between">
                <div className="flex items-center gap-1.5">
                  <Sparkles size={13} className="text-emerald-500 shrink-0" />
                  <span className="font-semibold text-[11px]">{mathToast}</span>
                </div>
                <button onClick={() => setMathToast('')} className="text-emerald-500 hover:text-emerald-700 cursor-pointer">
                  <X size={13} />
                </button>
              </div>
            )}

            {showMathPreview ? (
              <div className="w-full h-28 p-3 rounded-2xl border border-teal-300 dark:border-teal-700 bg-teal-50/20 dark:bg-slate-900 text-xs text-slate-800 dark:text-slate-100 overflow-y-auto leading-relaxed">
                {textInput.trim() ? (
                  <MathJaxRenderer content={textInput} inline={false} />
                ) : (
                  <p className="text-slate-400 italic">
                    Chưa có nội dung. Chuyển sang "Quay lại soạn thảo" để dán văn bản có công thức toán (ví dụ: $y = ax^2 + bx + c$, $V = \frac{1}{3}Bh$, $\Delta = b^2 - 4ac$)...
                  </p>
                )}
              </div>
            ) : (
              <textarea
                value={textInput}
                onChange={(e) => setTextInput(e.target.value)}
                onPaste={handlePaste}
                placeholder="Dán nội dung công văn, thông báo hoặc chuyên đề môn Toán tại đây. Hệ thống TỰ ĐỘNG nhận diện phân số (ax+b)/(cx+d), số mũ x², căn số... sang chuẩn LaTeX $y = \frac{ax+b}{cx+d}$..."
                className="w-full h-28 p-3 rounded-2xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-xs focus:outline-none focus:ring-2 focus:ring-teal-500 text-slate-800 dark:text-slate-100 resize-none leading-relaxed"
              />
            )}

            {/* Thanh chèn nhanh ký hiệu Toán học */}
            <div className="flex flex-wrap items-center gap-1">
              <span className="text-[10px] text-slate-400 font-semibold mr-1">Chèn nhanh:</span>
              {[
                { label: '$x^2$', code: '$x^2$' },
                { label: '$\\frac{a}{b}$', code: '$\\frac{a}{b}$' },
                { label: '$\\sqrt{x}$', code: '$\\sqrt{x}$' },
                { label: '$\\int$', code: '$\\int_{a}^{b} f(x)dx$' },
                { label: '$\\vec{u}$', code: '$\\vec{u}$' },
                { label: '$\\Delta$', code: '$\\Delta = b^2 - 4ac$' },
                { label: '$\\pi$', code: '$\\pi$' },
                { label: '$\\le$', code: '$\\le$' }
              ].map((item, idx) => (
                <button
                  key={idx}
                  type="button"
                  onClick={() => {
                    setTextInput((prev) => (prev ? `${prev} ${item.code}` : item.code));
                  }}
                  className="px-1.5 py-0.5 text-[10.5px] rounded bg-slate-100 dark:bg-slate-800 hover:bg-teal-50 dark:hover:bg-teal-900/40 text-slate-700 dark:text-slate-300 hover:text-teal-700 font-mono transition border border-slate-200 dark:border-slate-700 cursor-pointer"
                  title={`Chèn ${item.code}`}
                >
                  {item.label}
                </button>
              ))}
            </div>
          </div>
        </div>

        {error && (
          <div className="p-3 bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900 rounded-xl text-xs text-red-600 dark:text-red-400 flex items-center gap-2">
            <AlertCircle size={16} className="shrink-0" />
            <span>{error}</span>
          </div>
        )}

        {/* NÚT AI PHÂN TÍCH VÀ NÚT XÓA LÀM LẠI */}
        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={handleReset}
            className="flex items-center justify-center gap-1.5 px-4 py-3.5 bg-slate-100 hover:bg-slate-200 text-slate-700 dark:bg-slate-800 dark:hover:bg-slate-700 dark:text-slate-300 font-bold rounded-2xl border border-slate-200 dark:border-slate-700 transition cursor-pointer active:scale-95 shrink-0 shadow-xs"
            title="Xóa làm lại - Bắt đầu lại từ đầu"
          >
            <RotateCcw size={16} />
            <span className="hidden sm:inline text-xs">Xóa làm lại</span>
          </button>
          <button
            onClick={handleAnalyzeAndGenerate}
            disabled={isProcessing || (!selectedFile && !textInput.trim())}
            className="flex-1 py-3.5 bg-teal-600 hover:bg-teal-700 active:scale-[0.99] text-white font-extrabold rounded-2xl shadow-md transition-all flex items-center justify-center gap-2 text-sm disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
          >
            {isProcessing ? (
              <>
                <Loader2 size={18} className="animate-spin" />
                <span>{statusMessage || 'AI đang phân tích và thiết kế poster...'}</span>
              </>
            ) : (
              <>
                <Sparkles size={18} />
                <span>AI Tự Động Tạo Poster Thông Báo</span>
              </>
            )}
          </button>
        </div>

      </div>

      {/* THANH CHỌN PHONG CÁCH XU HƯỚNG HIỆN ĐẠI */}
      <div className="bg-white dark:bg-slate-800 rounded-3xl p-5 border border-slate-200 dark:border-slate-700 shadow-sm space-y-3">
        <div className="flex items-center justify-between">
          <label className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 flex items-center gap-2">
            <Palette size={16} className="text-teal-600" />
            <span>2. Chọn Phong Cách Poster (5 Xu Hướng Mới Nhất)</span>
          </label>
          <span className="text-xs text-teal-600 dark:text-teal-400 font-semibold">1-Click đổi giao diện ngay lập tức</span>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5">
          {/* Style 1: School Bright 3D */}
          <button
            type="button"
            onClick={() => setCurrentTheme('school-bright-3d')}
            className={`p-3 rounded-2xl border text-left transition flex flex-col gap-1.5 cursor-pointer ${
              currentTheme === 'school-bright-3d'
                ? 'border-red-500 bg-red-50/80 dark:bg-red-950/40 text-red-900 dark:text-red-100 ring-2 ring-red-400'
                : 'border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-900'
            }`}
          >
            <div className="flex items-center justify-between">
              <span className="text-base">📢</span>
              <span className="text-[10px] font-black uppercase px-1.5 py-0.5 rounded bg-red-600 text-white">Mẫu Chuẩn</span>
            </div>
            <div className="text-xs font-bold">Học Đường 3D</div>
            <p className="text-[10px] text-slate-500 dark:text-slate-400 leading-tight">Loa 3D, trời xanh, học sinh hoạt hình</p>
          </button>

          {/* Style 2: Cyber Digital */}
          <button
            type="button"
            onClick={() => setCurrentTheme('cyber-digital')}
            className={`p-3 rounded-2xl border text-left transition flex flex-col gap-1.5 cursor-pointer ${
              currentTheme === 'cyber-digital'
                ? 'border-cyan-500 bg-cyan-950/40 text-cyan-200 ring-2 ring-cyan-400'
                : 'border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-900'
            }`}
          >
            <div className="flex items-center justify-between">
              <span className="text-base">⚡</span>
              <span className="text-[10px] font-black uppercase px-1.5 py-0.5 rounded bg-cyan-600 text-white">Cyber</span>
            </div>
            <div className="text-xs font-bold">Chuyển Đổi Số</div>
            <p className="text-[10px] text-slate-500 dark:text-slate-400 leading-tight">Glassmorphism, neon cyan & violet</p>
          </button>

          {/* Style 3: Clean Minimalist */}
          <button
            type="button"
            onClick={() => setCurrentTheme('clean-minimalist')}
            className={`p-3 rounded-2xl border text-left transition flex flex-col gap-1.5 cursor-pointer ${
              currentTheme === 'clean-minimalist'
                ? 'border-orange-500 bg-orange-50/80 dark:bg-orange-950/40 text-orange-900 dark:text-orange-100 ring-2 ring-orange-400'
                : 'border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-900'
            }`}
          >
            <div className="flex items-center justify-between">
              <span className="text-base">🌿</span>
              <span className="text-[10px] font-black uppercase px-1.5 py-0.5 rounded bg-orange-500 text-white">Pastel</span>
            </div>
            <div className="text-xs font-bold">Tối Giản Hiện Đại</div>
            <p className="text-[10px] text-slate-500 dark:text-slate-400 leading-tight">Phong cách Hàn Quốc, cam đào trang nhã</p>
          </button>

          {/* Style 4: Academic Royal */}
          <button
            type="button"
            onClick={() => setCurrentTheme('academic-royal')}
            className={`p-3 rounded-2xl border text-left transition flex flex-col gap-1.5 cursor-pointer ${
              currentTheme === 'academic-royal'
                ? 'border-amber-500 bg-amber-950/40 text-amber-200 ring-2 ring-amber-400'
                : 'border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-900'
            }`}
          >
            <div className="flex items-center justify-between">
              <span className="text-base">🏛️</span>
              <span className="text-[10px] font-black uppercase px-1.5 py-0.5 rounded bg-amber-600 text-white">Royal</span>
            </div>
            <div className="text-xs font-bold">Trang Trọng Hội Nghị</div>
            <p className="text-[10px] text-slate-500 dark:text-slate-400 leading-tight">Navy & Gold, nghiêm trang, hội thảo</p>
          </button>

          {/* Style 5: Festival Youth */}
          <button
            type="button"
            onClick={() => setCurrentTheme('festival-youth')}
            className={`p-3 rounded-2xl border text-left transition flex flex-col gap-1.5 cursor-pointer ${
              currentTheme === 'festival-youth'
                ? 'border-rose-500 bg-rose-50/80 dark:bg-rose-950/40 text-rose-900 dark:text-rose-100 ring-2 ring-rose-400'
                : 'border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-900'
            }`}
          >
            <div className="flex items-center justify-between">
              <span className="text-base">🏆</span>
              <span className="text-[10px] font-black uppercase px-1.5 py-0.5 rounded bg-rose-600 text-white">Youth</span>
            </div>
            <div className="text-xs font-bold">Hội Thao & Đoàn Đội</div>
            <p className="text-[10px] text-slate-500 dark:text-slate-400 leading-tight">Màu sắc rực rỡ, năng động, nhiệt huyết</p>
          </button>
        </div>
      </div>

      {/* THANH ĐIỀU KHIỂN XUẤT ẢNH & CHẾ ĐỘ XEM */}
      <div className="flex flex-wrap items-center justify-between gap-3 p-4 bg-white dark:bg-slate-800 rounded-2xl border border-slate-200 dark:border-slate-700 shadow-sm">

        {/* Toggle Chế độ xem */}
        <div className="flex items-center gap-1.5 bg-slate-100 dark:bg-slate-900 p-1 rounded-xl">
          <button
            onClick={() => setViewMode('visual')}
            className={`px-3 py-1.5 rounded-lg text-xs font-bold transition flex items-center gap-1.5 cursor-pointer ${
              viewMode === 'visual'
                ? 'bg-white dark:bg-slate-800 text-teal-700 dark:text-teal-300 shadow-sm'
                : 'text-slate-500 hover:text-slate-800'
            }`}
          >
            <Layers size={14} />
            <span>Xem Trực Quan</span>
          </button>
          <button
            onClick={() => setViewMode('edit')}
            className={`px-3 py-1.5 rounded-lg text-xs font-bold transition flex items-center gap-1.5 cursor-pointer ${
              viewMode === 'edit'
                ? 'bg-white dark:bg-slate-800 text-teal-700 dark:text-teal-300 shadow-sm'
                : 'text-slate-500 hover:text-slate-800'
            }`}
          >
            <Edit3 size={14} />
            <span>Sửa Từng Chữ</span>
          </button>
        </div>

        {/* Nút hành động */}
        <div className="flex flex-wrap items-center gap-2">
          <button
            onClick={handleDownloadImage}
            disabled={isExporting}
            className="px-4 py-2 bg-teal-600 hover:bg-teal-700 text-white text-xs font-extrabold rounded-xl shadow transition flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
          >
            {isExporting ? <Loader2 size={15} className="animate-spin" /> : <Download size={15} />}
            <span>Tải Ảnh PNG (Độ nét cao 2.5x)</span>
          </button>

          <button
            onClick={handleCopyImage}
            disabled={isExporting}
            className={`px-3.5 py-2 rounded-xl text-xs font-bold transition flex items-center gap-1.5 cursor-pointer shadow-sm ${
              copiedImage
                ? 'bg-emerald-600 text-white'
                : 'bg-slate-100 hover:bg-slate-200 dark:bg-slate-700 text-slate-700 dark:text-slate-200'
            }`}
          >
            {copiedImage ? <Check size={15} /> : <Copy size={15} />}
            <span>{copiedImage ? 'Đã chép vào bộ nhớ!' : 'Chép ảnh (Zalo/FB)'}</span>
          </button>

          <button
            onClick={() => window.print()}
            className="px-3 py-2 bg-slate-100 hover:bg-slate-200 dark:bg-slate-700 text-slate-700 dark:text-slate-200 rounded-xl text-xs font-bold transition flex items-center gap-1.5 cursor-pointer"
            title="In ấn"
          >
            <Printer size={15} />
            <span>In</span>
          </button>

          <button
            onClick={() => setIsModalOpen(true)}
            className="px-3 py-2 bg-slate-100 hover:bg-slate-200 dark:bg-slate-700 text-slate-700 dark:text-slate-200 rounded-xl text-xs font-bold transition flex items-center gap-1.5 cursor-pointer"
            title="Phóng to toàn màn hình"
          >
            <Maximize2 size={15} />
            <span>Toàn màn hình</span>
          </button>

          <button
            onClick={handleReset}
            className="px-3 py-2 bg-slate-100 hover:bg-slate-200 dark:bg-slate-700 text-slate-700 dark:text-slate-200 rounded-xl text-xs font-bold transition flex items-center gap-1.5 cursor-pointer text-red-600 dark:text-red-400"
            title="Xóa làm lại - Bắt đầu lại từ đầu"
          >
            <RotateCcw size={15} />
            <span>Làm lại</span>
          </button>
        </div>

      </div>

      {/* MAIN VIEW: XEM TRỰC QUAN HOẶC FORM CHỈNH SỬA */}
      {viewMode === 'visual' ? (
        <div className="flex justify-center py-6 px-2 sm:px-4 bg-slate-200/50 dark:bg-slate-900/50 rounded-3xl border border-slate-200 dark:border-slate-800 overflow-x-auto">
          <div className="w-full max-w-[540px] shrink-0">
            {renderPosterContent('preview')}
          </div>
        </div>
      ) : (
        /* FORM CHỈNH SỬA TỪNG MỤC */
        <div className="bg-white dark:bg-slate-800 rounded-3xl p-6 border border-slate-200 dark:border-slate-700 shadow-sm space-y-6">
          <h3 className="text-base font-bold text-slate-800 dark:text-slate-100 pb-3 border-b border-slate-100 dark:border-slate-700">
            Chỉnh Sửa Chi Tiết Nội Dung Poster:
          </h3>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-bold text-slate-600 dark:text-slate-300 mb-1">Cơ quan chủ quản:</label>
              <input
                type="text"
                value={posterData.department}
                onChange={(e) => setPosterData({ ...posterData, department: e.target.value })}
                className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-600 dark:text-slate-300 mb-1">Tên trường:</label>
              <input
                type="text"
                value={posterData.schoolName}
                onChange={(e) => setPosterData({ ...posterData, schoolName: e.target.value })}
                className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-600 dark:text-slate-300 mb-1">Viết tắt logo (Huy hiệu tròn):</label>
              <input
                type="text"
                value={posterData.schoolCodeOrShort || ''}
                onChange={(e) => setPosterData({ ...posterData, schoolCodeOrShort: e.target.value })}
                placeholder="VD: LHC"
                className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 font-bold text-sky-800 dark:text-sky-400"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-600 dark:text-slate-300 mb-1">Loại thông báo (Huy hiệu):</label>
              <input
                type="text"
                value={posterData.badgeText}
                onChange={(e) => setPosterData({ ...posterData, badgeText: e.target.value })}
                className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 font-bold text-red-600"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-600 dark:text-slate-300 mb-1">Tiêu đề tiền tố (Vàng):</label>
              <input
                type="text"
                value={posterData.mainTitlePrefix}
                onChange={(e) => setPosterData({ ...posterData, mainTitlePrefix: e.target.value })}
                className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900"
              />
            </div>

            <div className="sm:col-span-2">
              <label className="block text-xs font-bold text-slate-600 dark:text-slate-300 mb-1">Tên trọng tâm sự kiện (Đỏ to - Hỗ trợ công thức $...$):</label>
              <input
                type="text"
                value={posterData.mainTitleHighlight}
                onChange={(e) => setPosterData({ ...posterData, mainTitleHighlight: e.target.value })}
                className="w-full px-3 py-2 text-sm rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 font-extrabold text-red-600"
              />
              {posterData.mainTitleHighlight.includes('$') && (
                <div className="mt-1.5 px-3 py-1.5 bg-red-50 dark:bg-red-950/30 rounded-xl border border-red-200 dark:border-red-800 text-xs flex items-center gap-2">
                  <span className="font-bold text-[10.5px] text-red-600 shrink-0">Xem trước:</span>
                  <span className="font-black text-red-600">
                    <MathJaxRenderer content={posterData.mainTitleHighlight} inline={true} />
                  </span>
                </div>
              )}
            </div>

            <div className="sm:col-span-2">
              <label className="block text-xs font-bold text-slate-600 dark:text-slate-300 mb-1">Mục đích / Khẩu hiệu phụ (Hỗ trợ công thức $...$):</label>
              <input
                type="text"
                value={posterData.subtitle}
                onChange={(e) => setPosterData({ ...posterData, subtitle: e.target.value })}
                className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 italic"
              />
              {posterData.subtitle.includes('$') && (
                <div className="mt-1.5 px-3 py-1.5 bg-slate-100 dark:bg-slate-700/50 rounded-xl text-xs flex items-center gap-2">
                  <span className="font-bold text-[10.5px] text-slate-500 shrink-0">Xem trước:</span>
                  <MathJaxRenderer content={posterData.subtitle} inline={true} />
                </div>
              )}
            </div>
          </div>

          {/* Danh sách thẻ thông tin */}
          <div className="space-y-3 pt-3 border-t border-slate-100 dark:border-slate-700">
            <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500">Các mục thông tin (Thành phần, Thời gian, Địa điểm):</h4>
            {posterData.cards.map((c, idx) => (
              <div key={idx} className="p-3 bg-slate-50 dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-700 grid grid-cols-1 sm:grid-cols-3 gap-2">
                <input
                  type="text"
                  value={c.label}
                  onChange={(e) => {
                    const next = [...posterData.cards];
                    next[idx].label = e.target.value;
                    setPosterData({ ...posterData, cards: next });
                  }}
                  className="px-2.5 py-1.5 text-xs font-bold rounded-lg border bg-white dark:bg-slate-800"
                />
                <input
                  type="text"
                  value={c.value}
                  onChange={(e) => {
                    const next = [...posterData.cards];
                    next[idx].value = e.target.value;
                    setPosterData({ ...posterData, cards: next });
                  }}
                  className="px-2.5 py-1.5 text-xs font-bold text-red-600 rounded-lg border bg-white dark:bg-slate-800"
                />
                <input
                  type="text"
                  placeholder="Địa chỉ cụ thể / chú thích phụ..."
                  value={c.subValue || ''}
                  onChange={(e) => {
                    const next = [...posterData.cards];
                    next[idx].subValue = e.target.value;
                    setPosterData({ ...posterData, cards: next });
                  }}
                  className="px-2.5 py-1.5 text-xs rounded-lg border bg-white dark:bg-slate-800"
                />
                {(c.value.includes('$') || (c.subValue && c.subValue.includes('$'))) && (
                  <div className="col-span-full px-2.5 py-1 bg-teal-50 dark:bg-teal-950/30 rounded-lg text-xs flex items-center gap-2">
                    <span className="font-bold text-[10px] text-teal-600 shrink-0">Hiển thị công thức:</span>
                    <span className="font-semibold text-slate-800 dark:text-slate-100">
                      <MathJaxRenderer content={`${c.value} ${c.subValue ? `(${c.subValue})` : ''}`} inline={true} />
                    </span>
                  </div>
                )}
              </div>
            ))}
          </div>

          {/* Lưu ý & Học sinh */}
          <div className="space-y-3 pt-3 border-t border-slate-100 dark:border-slate-700">
            <div className="flex items-center justify-between">
              <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500">Khung Lưu ý & Minh Họa:</h4>
              <label className="flex items-center gap-2 cursor-pointer text-xs font-bold text-slate-700 dark:text-slate-300">
                <input
                  type="checkbox"
                  checked={posterData.studentIllustration}
                  onChange={(e) => setPosterData({ ...posterData, studentIllustration: e.target.checked })}
                  className="rounded text-teal-600"
                />
                <span>Kèm hình vẽ 2 bạn học sinh</span>
              </label>
            </div>

            {posterData.notes.map((n, idx) => (
              <div key={idx} className="p-3 bg-amber-50/60 dark:bg-amber-950/20 rounded-xl border border-amber-200 dark:border-amber-900/50 flex flex-col gap-2">
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={n.content}
                    onChange={(e) => {
                      const next = [...posterData.notes];
                      next[idx].content = e.target.value;
                      setPosterData({ ...posterData, notes: next });
                    }}
                    className="flex-1 px-2.5 py-1.5 text-xs rounded-lg border bg-white dark:bg-slate-800"
                  />
                  <input
                    type="text"
                    placeholder="Chữ in đậm..."
                    value={n.highlight || ''}
                    onChange={(e) => {
                      const next = [...posterData.notes];
                      next[idx].highlight = e.target.value;
                      setPosterData({ ...posterData, notes: next });
                    }}
                    className="w-32 px-2.5 py-1.5 text-xs font-bold text-red-600 rounded-lg border bg-white dark:bg-slate-800"
                  />
                </div>
                {n.content.includes('$') && (
                  <div className="px-2.5 py-1 bg-amber-100/60 dark:bg-amber-900/40 rounded text-xs flex items-center gap-2">
                    <span className="font-bold text-[10px] text-amber-700 dark:text-amber-300 shrink-0">Hiển thị công thức:</span>
                    <MathJaxRenderer content={n.content} inline={true} />
                  </div>
                )}
              </div>
            ))}
          </div>

          {/* Chức vụ & Đơn vị ký */}
          <div className="space-y-3 pt-3 border-t border-slate-100 dark:border-slate-700">
            <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500">Chức vụ & Đơn vị ký:</h4>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-1">Chức vụ ký:</label>
                <input
                  type="text"
                  value={posterData.signatoryRole || ''}
                  onChange={(e) => setPosterData({ ...posterData, signatoryRole: e.target.value })}
                  placeholder="VD: BAN GIÁM HIỆU"
                  className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 font-bold"
                />
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-1">Đơn vị ký:</label>
                <input
                  type="text"
                  value={posterData.signatoryUnit || ''}
                  onChange={(e) => setPosterData({ ...posterData, signatoryUnit: e.target.value })}
                  placeholder="VD: TRƯỜNG THPT LÊ HOÀNG CHIẾU"
                  className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 font-bold"
                />
              </div>
            </div>
          </div>

          <div className="pt-2 flex justify-end">
            <button
              onClick={() => setViewMode('visual')}
              className="px-5 py-2.5 bg-teal-600 hover:bg-teal-700 text-white font-bold text-xs rounded-xl shadow cursor-pointer"
            >
              Xem Kết Quả Poster
            </button>
          </div>
        </div>
      )}

      {/* MODAL PHÓNG TO TOÀN MÀN HÌNH */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/80 backdrop-blur-md flex items-center justify-center p-4 overflow-y-auto">
          <div className="relative max-w-2xl w-full my-8 bg-transparent flex flex-col items-center">
            <div className="w-full flex items-center justify-between pb-3 text-white">
              <span className="text-sm font-bold">Xem trước Poster toàn màn hình</span>
              <button
                onClick={() => setIsModalOpen(false)}
                className="p-1.5 rounded-full bg-white/20 hover:bg-white/40 text-white transition cursor-pointer"
              >
                <X size={20} />
              </button>
            </div>

            <div className="w-full flex justify-center max-w-[540px]">
              {renderPosterContent('modal')}
            </div>

            <div className="mt-4 flex gap-3">
              <button
                onClick={handleDownloadImage}
                disabled={isExporting}
                className="px-5 py-2.5 bg-teal-600 hover:bg-teal-700 text-white text-xs font-extrabold rounded-xl shadow-lg transition flex items-center gap-2 cursor-pointer"
              >
                <Download size={16} />
                <span>Tải Ảnh PNG</span>
              </button>
              <button
                onClick={handleCopyImage}
                disabled={isExporting}
                className="px-5 py-2.5 bg-white text-slate-800 text-xs font-extrabold rounded-xl shadow-lg hover:bg-slate-100 transition flex items-center gap-2 cursor-pointer"
              >
                {copiedImage ? <Check size={16} className="text-emerald-600" /> : <Copy size={16} />}
                <span>{copiedImage ? 'Đã sao chép!' : 'Chép ảnh'}</span>
              </button>
            </div>
          </div>
        </div>
      )}

    </div>
  );
}
