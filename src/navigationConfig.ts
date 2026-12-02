import {
  FileText,
  Scissors,
  BarChart3,
  HelpCircle,
  Files,
  Palette,
  LayoutGrid,
  Sparkles,
  Video,
  ImageIcon,
  Megaphone,
  Brain,
  Compass,
  Box,
  Play,
  Film,
  Volume2,
  ScanLine,
  GitBranch,
  Workflow,
  type LucideIcon,
} from 'lucide-react';

export type TabId =
  | 'word_formatter'
  | 'pdf'
  | 'pdfsplit'
  | 'image_scan'
  | 'prompt_concept'
  | 'prompt_notebook'
  | 'prompt_poster'
  | 'prompt_math'
  | 'prompt_video'
  | 'mindmap'
  | 'prob_tree'
  | 'analysis_tree'
  | 'infographic'
  | 'video_merge'
  | 'tts'
  | 'guide';

export type CategoryId = 'all' | 'docs' | 'prompt' | 'visual' | 'help';

export interface TabConfig {
  id: TabId;
  label: string;
  shortLabel: string;
  sub: string;
  category: 'docs' | 'prompt' | 'visual' | 'help';
  icon: LucideIcon;
  badge: string;
  badgeVariant: 'ai' | 'offline' | 'standard' | 'creative' | 'info';
  keywords: string[];
}

export interface CategoryConfig {
  id: CategoryId;
  label: string;
  shortLabel: string;
  sub: string;
  icon: LucideIcon;
  colorName: 'teal' | 'indigo' | 'amber' | 'slate';
  count: number;
}

export const CATEGORIES: CategoryConfig[] = [
  {
    id: 'docs',
    label: 'Văn Bản & PDF',
    shortLabel: 'Văn Bản & PDF',
    sub: 'Bóc tách LaTeX, OCR công thức & Tách ghép PDF',
    icon: Files,
    colorName: 'teal',
    count: 3,
  },
  {
    id: 'prompt',
    label: 'Trợ Lý Viết Prompt AI',
    shortLabel: 'Prompt AI',
    sub: 'Viết prompt ảnh khái niệm, video AI (Veo/Sora), NotebookLM, poster & toán thực tế',
    icon: Sparkles,
    colorName: 'indigo',
    count: 5,
  },
  {
    id: 'visual',
    label: 'Đồ Họa & Video',
    shortLabel: 'Đồ Họa & Video',
    sub: 'Sơ đồ tư duy Markmap, Infographic bài giảng & Nối Video Offline',
    icon: Palette,
    colorName: 'amber',
    count: 3,
  },
  {
    id: 'help',
    label: 'Hướng Dẫn & Trợ Giúp',
    shortLabel: 'Trợ Giúp',
    sub: 'Tài liệu hướng dẫn & phím tắt sử dụng',
    icon: HelpCircle,
    colorName: 'slate',
    count: 1,
  },
  {
    id: 'all',
    label: 'Tất Cả Công Cụ',
    shortLabel: 'Tất Cả',
    sub: 'Xem toàn bộ 12 công cụ văn bản, prompt, đồ họa, video & 3D',
    icon: LayoutGrid,
    colorName: 'teal',
    count: 13,
  },
];

export const TABS: TabConfig[] = [
  // --- NHÓM 1: VĂN BẢN & PDF ---
  {
    id: 'word_formatter',
    label: 'Học Mẫu & Cân Chỉnh Word AI',
    shortLabel: 'Cân Chỉnh Word',
    sub: 'Tải mẫu .docx cho AI học và tự động cân chỉnh văn bản trực tiếp trong Word',
    category: 'docs',
    icon: Sparkles,
    badge: 'Word AI',
    badgeVariant: 'ai',
    keywords: ['word', 'cân chỉnh', 'mẫu', 'nghị định 30', 'định dạng', 'add-in', 'ai', 'soạn thảo'],
  },
  {
    id: 'pdf',
    label: 'Bóc tách PDF/Word sang LaTeX',
    shortLabel: 'Bóc tách LaTeX',
    sub: 'Chuyển MathType & OMML sang LaTeX chuẩn, OCR AI từ ảnh/PDF',
    category: 'docs',
    icon: FileText,
    badge: 'OCR AI',
    badgeVariant: 'ai',
    keywords: ['pdf', 'word', 'docx', 'latex', 'mathtype', 'omml', 'toán', 'ocr', 'bóc tách', 'công thức'],
  },
  {
    id: 'pdfsplit',
    label: 'Tách & Ghép trang PDF',
    shortLabel: 'Tách/Ghép PDF',
    sub: 'Cắt nhỏ, ghép nối tài liệu học tập & đề thi offline tốc độ cao',
    category: 'docs',
    icon: Scissors,
    badge: 'Offline',
    badgeVariant: 'offline',
    keywords: ['pdf', 'tách', 'ghép', 'cắt trang', 'gộp file', 'xoay trang', 'tài liệu', 'đề thi', 'offline'],
  },
  {
    id: 'image_scan',
    label: 'Biến Ảnh Chụp Thành File Scan',
    shortLabel: 'Scan Ảnh → PDF',
    sub: 'Làm trắng nền, khử bóng, nắn thẳng 4 góc giấy & xuất PDF scan offline',
    category: 'docs',
    icon: ScanLine,
    badge: 'Offline',
    badgeVariant: 'offline',
    keywords: ['scan', 'ảnh chụp', 'tài liệu', 'pdf', 'làm nét', 'khử bóng', 'nắn thẳng', 'camscanner', 'offline'],
  },

  // --- NHÓM 2: TRỢ LÝ VIẾT PROMPT AI ---
  {
    id: 'prompt_concept',
    label: 'Prompt Ảnh Khái Niệm',
    shortLabel: 'Ảnh Khái Niệm',
    sub: 'Viết prompt tạo ảnh chơi chữ, ẩn dụ trực quan để dán vào Gemini / ChatGPT',
    category: 'prompt',
    icon: ImageIcon,
    badge: 'Copy Prompt',
    badgeVariant: 'ai',
    keywords: ['prompt', 'ảnh khái niệm', 'chơi chữ', 'wordplay', 'ẩn dụ', 'gemini', 'chatgpt', 'midjourney', 'dalle', 'tạo ảnh'],
  },
  {
    id: 'prompt_notebook',
    label: 'Prompt Video NotebookLM',
    shortLabel: 'Video NotebookLM',
    sub: 'Tạo prompt chuẩn tùy chỉnh video overview lý thuyết, không bài tập cho NotebookLM',
    category: 'prompt',
    icon: Video,
    badge: 'NotebookLM',
    badgeVariant: 'ai',
    keywords: ['notebooklm', 'video', 'tổng quan', 'lý thuyết', 'định nghĩa', 'định lý', 'google', 'prompt video', 'sách giáo khoa'],
  },
  {
    id: 'prompt_poster',
    label: 'Prompt Poster Thông Báo',
    shortLabel: 'Poster Thông Báo',
    sub: 'Viết prompt tạo ảnh poster thông báo, sự kiện học đường để dán vào Gemini / ChatGPT / Canva',
    category: 'prompt',
    icon: Megaphone,
    badge: 'Copy Prompt',
    badgeVariant: 'ai',
    keywords: ['prompt', 'poster', 'thông báo', 'sự kiện', 'khai giảng', 'vinh danh', 'stem', '20/11', 'học đường', 'canva', 'gemini', 'chatgpt'],
  },
  {
    id: 'prompt_math',
    label: 'Minh Họa Toán Thực Tế',
    shortLabel: 'Ảnh Toán Thực Tế',
    sub: 'Tạo prompt ảnh minh họa bài toán thực tế (bóng nắng, hải đăng, parabol, hình không gian)',
    category: 'prompt',
    icon: Compass,
    badge: 'Toán Thực Tế',
    badgeVariant: 'ai',
    keywords: ['toán thực tế', 'bài toán thực tế', 'minh họa', 'ảnh toán', 'prompt', 'bóng nắng', 'hải đăng', 'parabol', 'hình không gian', 'đạo hàm', 'tích phân', 'lượng giác'],
  },
  {
    id: 'prompt_video',
    label: 'Prompt Tạo Video AI',
    shortLabel: 'Prompt Video AI',
    sub: 'Viết prompt tạo video (Veo, Sora, Kling, Runway) từ nội dung bài học hoặc kịch bản cung cấp',
    category: 'prompt',
    icon: Film,
    badge: 'Video AI',
    badgeVariant: 'ai',
    keywords: ['prompt video', 'tạo video', 'veo', 'sora', 'kling', 'runway', 'nội dung', 'kịch bản', 'clip'],
  },

  // --- NHÓM 3: ĐỒ HỌA & TRỰC QUAN ---
  {
    id: 'mindmap',
    label: 'Sơ đồ Tư duy Bài học',
    shortLabel: 'Sơ đồ Tư duy',
    sub: 'Markmap tóm tắt kiến thức chương, bài học từ PDF hoặc văn bản',
    category: 'visual',
    icon: Brain,
    badge: 'Markmap',
    badgeVariant: 'ai',
    keywords: ['sơ đồ', 'tư duy', 'mindmap', 'markmap', 'bài học', 'tóm tắt', 'kiến thức', 'cấu trúc', 'cây', 'pdf'],
  },
  {
    id: 'prob_tree',
    label: 'Sơ đồ Hình Cây Xác Suất',
    shortLabel: 'Sơ đồ Hình Cây',
    sub: 'Vẽ sơ đồ cây xác suất tùy chỉnh, sửa công thức LaTeX trực tiếp & xuất ảnh PNG',
    category: 'visual',
    icon: GitBranch,
    badge: 'Offline',
    badgeVariant: 'offline',
    keywords: ['sơ đồ cây', 'hình cây', 'xác suất', 'toán', 'latex', 'biến cố', 'nhánh', 'bayes', 'offline'],
  },
  {
    id: 'analysis_tree',
    label: 'Sơ đồ phân tích đi xuống',
    shortLabel: 'Sơ đồ phân tích',
    sub: 'Vẽ sơ đồ phân tích chứng minh đi xuống, sửa văn bản & công thức toán trực tiếp',
    category: 'visual',
    icon: Workflow,
    badge: 'Offline',
    badgeVariant: 'offline',
    keywords: ['sơ đồ phân tích', 'đi xuống', 'chứng minh', 'vuông góc', 'hình học', 'latex', 'lí do', 'offline'],
  },
  {
    id: 'infographic',
    label: 'Tạo Infographic',
    shortLabel: 'Tạo Infographic',
    sub: 'Trực quan hóa bảng biểu, số liệu & tóm tắt sơ đồ quy trình',
    category: 'visual',
    icon: BarChart3,
    badge: 'Đồ họa AI',
    badgeVariant: 'creative',
    keywords: ['infographic', 'đồ họa', 'trực quan', 'sơ đồ', 'biểu đồ', 'tóm tắt', 'bảng biểu', 'quy trình'],
  },
  {
    id: 'video_merge',
    label: 'Nối 2 hoặc Nhiều Video',
    shortLabel: 'Nối Video',
    sub: 'Ghép nối nhiều video MP4/WebM trực tiếp trên trình duyệt, giữ nguyên âm thanh',
    category: 'visual',
    icon: Film,
    badge: 'Offline',
    badgeVariant: 'offline',
    keywords: ['video', 'nối video', 'ghép video', 'mp4', 'webm', 'cắt ghép', 'chuyển cảnh', 'offline'],
  },
  {
    id: 'tts',
    label: 'Chuyển văn bản thành giọng nói',
    shortLabel: 'Giọng nói TTS',
    sub: 'Đọc văn bản tiếng Việt miễn phí trên trình duyệt hoặc tạo file âm thanh AI (.wav)',
    category: 'visual',
    icon: Volume2,
    badge: 'TTS AI',
    badgeVariant: 'ai',
    keywords: ['tts', 'giọng nói', 'đọc văn bản', 'text to speech', 'tiếng việt', 'âm thanh', 'mp3', 'wav'],
  },

  // --- NHÓM 5: TRỢ GIÚP ---
  {
    id: 'guide',
    label: 'Hướng dẫn sử dụng',
    shortLabel: 'Hướng Dẫn',
    sub: 'Tài liệu hướng dẫn, mẹo dùng AI & phím tắt hệ thống',
    category: 'help',
    icon: HelpCircle,
    badge: 'Trợ giúp',
    badgeVariant: 'info',
    keywords: ['hướng dẫn', 'trợ giúp', 'help', 'video', 'phím tắt', 'faq', 'tài liệu', 'cách dùng'],
  },
];
