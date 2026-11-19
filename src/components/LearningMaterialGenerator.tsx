import React, { useState, useRef, useEffect } from 'react';
import {
  BookOpenCheck,
  FileSpreadsheet,
  FileText,
  Printer,
  Download,
  Copy,
  Check,
  AlertCircle,
  Loader2,
  Sparkles,
  RotateCcw,
  BookOpen,
  Layout,
  CheckSquare,
  Award,
  Layers,
  GraduationCap,
  Users,
  Eye,
  Edit3,
  Lightbulb,
  Upload,
  FileCode,
  School,
  Calendar,
  User,
  HelpCircle,
  ChevronRight,
  Send,
  Zap
} from 'lucide-react';
import { KNTT_CURRICULUM } from '../utils/curriculumData';
import { callGeminiAI } from '../utils/gemini';
import { downloadDocxFile, DocxFormattingOptions } from '../utils/docxEquationGenerator';
import MathJaxRenderer from './MathJaxRenderer';
import JSZip from 'jszip';

interface Props {
  apiKey: string;
  model: string;
}

export type MaterialType = 'worksheet' | 'rubric' | 'cheat_sheet';

export type WorksheetFormat = 'group_discovery' | 'cornell' | 'kwlh' | 'double_column';

export type RubricTarget = 'presentation' | 'teamwork' | 'stem_project' | 'writing_essay';

export type CheatSheetFocus = 'exam_prep' | 'formula_core' | 'mistake_tips';

export default function LearningMaterialGenerator({ apiKey, model }: Props) {
  // 1. Core Selection States
  const [materialType, setMaterialType] = useState<MaterialType>('worksheet');
  const [worksheetFormat, setWorksheetFormat] = useState<WorksheetFormat>('group_discovery');
  const [rubricTarget, setRubricTarget] = useState<RubricTarget>('teamwork');
  const [cheatSheetFocus, setCheatSheetFocus] = useState<CheatSheetFocus>('exam_prep');

  // 2. Curriculum States
  const [subject, setSubject] = useState<string>('Toán học');
  const [grade, setGrade] = useState<string>('Lớp 12');
  const [lesson, setLesson] = useState<string>('');
  const [customLesson, setCustomLesson] = useState<string>('');

  // 3. School Header Customization
  const [schoolName, setSchoolName] = useState<string>('TRƯỜNG THPT .................................');
  const [departmentName, setDepartmentName] = useState<string>('TỔ CHUYÊN MÔN: .............................');
  const [teacherName, setTeacherName] = useState<string>('');
  const [academicYear, setAcademicYear] = useState<string>('Năm học 2024 - 2025');

  // 4. Pedagogical Context & Reference File
  const [pedagogicalNotes, setPedagogicalNotes] = useState<string>('');
  const [referenceFile, setReferenceFile] = useState<File | null>(null);
  const [referenceBase64, setReferenceBase64] = useState<string>('');
  const [referenceText, setReferenceText] = useState<string>('');
  const fileInputRef = useRef<HTMLInputElement>(null);

  // 5. Processing & Output States
  const [isProcessing, setIsProcessing] = useState<boolean>(false);
  const [progress, setProgress] = useState<number>(0);
  const [statusText, setStatusText] = useState<string>('');
  const [error, setError] = useState<string>('');
  const [success, setSuccess] = useState<string>('');
  const [resultMarkdown, setResultMarkdown] = useState<string>('');
  const [activeViewTab, setActiveViewTab] = useState<'preview' | 'editor'>('preview');
  const [copied, setCopied] = useState<boolean>(false);

  // Quick Refine Prompt State
  const [refinePrompt, setRefinePrompt] = useState<string>('');
  const [isRefining, setIsRefining] = useState<boolean>(false);

  // Update lesson selection when subject or grade changes
  const lessonsList = KNTT_CURRICULUM[subject]?.[grade] || [];

  useEffect(() => {
    if (lessonsList.length > 0) {
      setLesson(lessonsList[0]);
    } else {
      setLesson('');
    }
  }, [subject, grade]);

  const activeLessonName = customLesson.trim() ? customLesson.trim() : lesson;

  // Handle File Upload
  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      const file = e.target.files[0];
      setReferenceFile(file);
      setError('');

      if (file.type.startsWith('image/')) {
        const reader = new FileReader();
        reader.onload = () => {
          setReferenceBase64(reader.result?.toString() || '');
          setReferenceText('');
        };
        reader.readAsDataURL(file);
      } else if (file.name.toLowerCase().endsWith('.docx')) {
        try {
          const zip = await JSZip.loadAsync(file);
          const docXml = await zip.file('word/document.xml')?.async('string');
          if (docXml) {
            const parser = new DOMParser();
            const xmlDoc = parser.parseFromString(docXml, 'text/xml');
            const paragraphs = Array.from(xmlDoc.getElementsByTagName('w:p'));
            const text = paragraphs.map(p => p.textContent || '').filter(t => t.trim().length > 0).join('\n');
            setReferenceText(text.slice(0, 8000));
            setReferenceBase64('');
          }
        } catch (err) {
          console.warn('Cannot parse docx directly, falling back:', err);
        }
      } else {
        // Plain text or fallback
        const reader = new FileReader();
        reader.onload = () => {
          setReferenceText((reader.result?.toString() || '').slice(0, 8000));
          setReferenceBase64('');
        };
        reader.readAsText(file);
      }
    }
  };

  const handleClearFile = () => {
    setReferenceFile(null);
    setReferenceBase64('');
    setReferenceText('');
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  // Build AI Prompt based on Selected Mode & Curriculum
  const buildPrompt = (): string => {
    let typeInstructions = '';

    if (materialType === 'worksheet') {
      if (worksheetFormat === 'group_discovery') {
        typeInstructions = `
BẠN HÃY THIẾT KẾ: "PHIẾU HỌC TẬP HOẠT ĐỘNG NHÓM & KHÁM PHÁ KIẾN THỨC (CHUẨN GDPT 2018)"
Cấu trúc bắt buộc gồm 4 hoạt động sư phạm rõ ràng:
1. HOẠT ĐỘNG 1: KHỞI ĐỘNG (Tình huống thực tiễn / Câu hỏi gợi mở tạo hứng thú học tập).
2. HOẠT ĐỘNG 2: HÌNH THÀNH KIẾN THỨC MỚI (Nhiệm vụ khám phá kiến thức cốt lõi, có các bảng hoặc câu hỏi điền khuyết kèm các dòng chấm .......... để học sinh viết).
3. HOẠT ĐỘNG 3: LUYỆN TẬP (Hệ thống 2-3 bài tập/câu hỏi áp dụng nhanh từ nhận biết đến thông hiểu).
4. HOẠT ĐỘNG 4: VẬN DỤNG & MỞ RỘNG (Bài toán thực tế liên hệ đời sống / phân hóa năng lực sáng tạo).
- Mỗi phần cần chừa khoảng trống dòng chấm (ví dụ: "Trả lời: ....................................................................") hoặc [KHUNG LÀM BÀI / SƠ ĐỒ NHÓM] để học sinh điền trực tiếp vào phiếu in.
`;
      } else if (worksheetFormat === 'cornell') {
        typeInstructions = `
BẠN HÃY THIẾT KẾ: "PHIẾU GHI CHÉP THÔNG MINH CORNELL (CORNELL NOTE-TAKING WORKSHEET)"
Định dạng trình bày theo cấu trúc chuẩn Cornell:
1. PHẦN ĐẦU: Mục tiêu cần đạt của bài học (Phẩm chất & Năng lực theo GDPT 2018).
2. PHẦN THÂN (BẢNG CORNELL 2 CỘT):
Dùng định dạng Markdown Table gồm 2 cột:
| TỪ KHÓA & CÂU HỎI PHẢN TƯ (30% độ rộng) | NỘI DUNG GHI CHÉP & CÔNG THỨC TRỌNG TÂM (70% độ rộng) |
- Cột trái: Các câu hỏi gợi ý, từ khóa mấu chốt, định nghĩa cần nhớ.
- Cột phải: Khung ghi chép chi tiết, công thức toán học/khoa học, ví dụ minh họa và chỗ trống để học sinh tự hoàn thiện.
3. PHẦN CHÂN TRANG:
- "TÓM TẮT BÀI HỌC CÔ ĐỌNG (SUMMARY)": Khung 3-4 dòng để học sinh tự tổng kết lại 1 ý quan trọng nhất đã học trong tiết học.
`;
      } else if (worksheetFormat === 'kwlh') {
        typeInstructions = `
BẠN HÃY THIẾT KẾ: "PHIẾU HỌC TẬP K-W-L-H (PHƯƠNG PHÁP DẠY HỌC TÍCH CỰC)"
Tạo bảng Markdown Table hoàn chỉnh gồm 4 cột dành cho học sinh:
| K (Know - Điều em đã biết) | W (Want to know - Điều em muốn biết) | H (How to learn - Em tìm hiểu bằng cách nào) | L (Learned - Điều em đã học được sau bài) |
- Cung cấp sẵn các câu hỏi gợi mở cho từng cột của bài học "${activeLessonName}".
- Dưới bảng, thiết kế thêm 2 câu hỏi phản tư sâu để học sinh đánh giá mức độ tiếp thu bài học.
`;
      } else {
        typeInstructions = `
BẠN HÃY THIẾT KẾ: "PHIẾU BÀI TẬP A4 CHIA ĐÔI 2 CỘT (TỐI ƯU TRANG IN TIẾT KIỆM GIẤY)"
- Thiết kế danh sách bài tập được phân bố cân đối, có thể in thành 2 cột trên 1 trang A4.
- Bài tập chia theo 3 mức độ: Nhận biết - Thông hiểu - Vận dụng.
- Dưới mỗi câu hỏi có chừa 3-4 dòng chấm .......... để học sinh ghi vắn tắt lời giải hoặc đáp án.
`;
      }
    } else if (materialType === 'rubric') {
      let rubricTitle = '';
      if (rubricTarget === 'presentation') rubricTitle = 'BÁO CÁO & THUYẾT TRÌNH (CÁ NHÂN / NHÓM)';
      else if (rubricTarget === 'teamwork') rubricTitle = 'HOẠT ĐỘNG HỢP TÁC & THẢO LUẬN NHÓM';
      else if (rubricTarget === 'stem_project') rubricTitle = 'DỰ ÁN HỌC TẬP / SẢN PHẨM STEM / BÀI THỰC HÀNH';
      else rubricTitle = 'BÀI VIẾT THU HOẠCH / BÀI TỰ LUẬN CHUYÊN SÂU';

      typeInstructions = `
BẠN HÃY THIẾT KẾ: "BẢNG RUBRIC ĐÁNH GIÁ NĂNG LỰC HỌC SINH (THEO THÔNG TƯ 22 & GDPT 2018)"
Chủ đề đánh giá: ${rubricTitle} cho bài học "${activeLessonName}".
Yêu cầu bắt buộc:
1. Thể hiện dưới dạng một Bảng Markdown Table gồm các cột:
| Tiêu chí đánh giá | Trọng số (Điểm) | Mức 1: Cần cố gắng (0 - 4.9đ) | Mức 2: Đạt (5.0 - 6.4đ) | Mức 3: Khá (6.5 - 8.4đ) | Mức 4: Tốt / Xuất sắc (8.5 - 10đ) |
2. Tiêu chí đánh giá phải có từ 4 đến 5 tiêu chí rõ ràng (Ví dụ: Nội dung khoa học, Kỹ năng trình bày/hợp tác, Năng lực tư duy phản biện, Sản phẩm hoàn thiện...).
3. Mỗi ô mô tả chi tiết các chỉ báo hành vi có thể lượng hóa và quan sát được của học sinh THPT, tránh viết chung chung.
4. Tổng điểm toàn bộ rubric là 10.0 điểm.
5. Cuối bảng có phần: "NHẬN XÉT CỦA GIÁO VIÊN / ĐÁNH GIÁ CHÉO CỦA NHÓM BẠN".
`;
    } else {
      // Cheat sheet
      let cheatFocus = '';
      if (cheatSheetFocus === 'exam_prep') cheatFocus = 'TRỌNG TÂM ÔN THI TỐT NGHIỆP THPT (CÁC DẠNG BÀI 7+ 8+ 9+)';
      else if (cheatSheetFocus === 'formula_core') cheatFocus = 'BẢN ĐỒ CÔNG THỨC & ĐỊNH LÝ CỐT LÕI (FORMULA CORE)';
      else cheatFocus = 'TỔNG HỢP BẪY ĐỀ THI & MẸO GIẢI NHANH (MISTAKE TIPS & TRICKS)';

      typeInstructions = `
BẠN HÃY THIẾT KẾ: "SỔ TAY ÔN TẬP 1 TRANG (ONE-PAGE CHEAT SHEET / STUDY GUIDE)"
Định hướng: ${cheatFocus} cho bài học/chuyên đề "${activeLessonName}".
Yêu cầu bố cục súc tích, cô đọng chuẩn 1 trang in A4:
1. PHẦN 1: KHÁI NIỆM & ĐỊNH NGHĨA THEN CHỐT (Tối đa 4-5 gạch đầu dòng ngắn gọn, in đậm từ khóa mấu chốt).
2. PHẦN 2: CÔNG THỨC VÀNG & ĐỊNH LÝ CẦN THUỘC (Toàn bộ công thức toán học/khoa học trình bày chuẩn đẹp bằng LaTeX $...$ hoặc $$...$$, kèm điều kiện áp dụng).
3. PHẦN 3: CÁC DẠNG TOÁN ĐIỂN HÌNH & BẪY ĐỀ THI HAY GẶP (Liệt kê 2-3 bẫy đề thi học sinh hay sai lầm và phương pháp phản xạ nhanh).
`;
    }

    return `Bạn là một Chuyên gia Giáo dục THPT hàng đầu Việt Nam, am hiểu sâu sắc Chương trình Giáo dục Phổ thông 2018 (sách Kết nối tri thức với cuộc sống), phương pháp dạy học tích cực và các kĩ thuật khảo thí - đánh giá năng lực học sinh.

NHIỆM VỤ CỦA BẠN:
Biên soạn tài liệu học tập chuẩn mực sư phạm cho:
- Môn học: ${subject}
- Khối lớp: ${grade}
- Tên bài học / Chuyên đề: ${activeLessonName}
${schoolName ? `- Đơn vị: ${schoolName}` : ''}
${teacherName ? `- Giáo viên: ${teacherName}` : ''}
${academicYear ? `- Năm học: ${academicYear}` : ''}

${typeInstructions}

${pedagogicalNotes ? `YÊU CẦU ĐẶC BIỆT TỪ GIÁO VIÊN:
"${pedagogicalNotes}"` : ''}

${referenceText ? `TÀI LIỆU NGUỒN THAM KHẢO TỪ GIÁO VIÊN:
"""
${referenceText}
"""` : ''}

[QUY TẮC BẮT BUỘC VỀ ĐỊNH DẠNG]:
1. Sử dụng định dạng Markdown chuẩn (tiêu đề #, ##, ###, danh sách -, bảng biểu | ... | ... |).
2. Về CÔNG THỨC TOÁN HỌC / KHOA HỌC: BẮT BUỘC bọc 100% trong cặp dấu $...$ cho công thức nội dòng (kể cả biến số như $x$, $y$, $f(x)$, khoảng $(a; b)$, đạo hàm $f'(x) > 0$, số mũ $x^3$, $x^2$, $P(x)$) và $$...$$ cho công thức khối độc lập. TUYỆT ĐỐI KHÔNG viết văn bản thô như y=x3-3x2+2, f′(x)>0 hay dùng ký tự Unicode thô (√x, x², ±).
3. Về BẢNG BIẾN THIÊN & BẢNG XÉT DẤU (NẾU CÓ):
   - BẮT BUỘC dùng cấu trúc bảng Markdown chuẩn với số lượng ô/cột ở tất cả các dòng hoàn toàn bằng nhau:
   | x | -\\infty | | x_1 | | x_2 | | +\\infty |
   |:---:|:---:|:---:|:---:|:---:|:---:|:---:|:---:|
   | f'(x) | | + | 0 | - | 0 | + | |
   | f(x) | -\\infty | \\nearrow | f(x_1) | \\searrow | f(x_2) | \\nearrow | +\\infty |
   hoặc sử dụng khối LaTeX $$ \\begin{array}{c|ccccccc} ... \\end{array} $$. TUYỆT ĐỐI KHÔNG dùng bảng lệch cột hay mũi tên rời rạc làm vỡ khung Word.
4. NGUYÊN TẮC SƯ PHẠM DÀNH CHO PHIẾU HỌC TẬP HỌC SINH:
   - Các bài tập luyện tập và vận dụng PHẢI chừa dòng chấm .................... hoặc [KHUNG LÀM BÀI] để học sinh tự làm.
   - TUYỆT ĐỐI KHÔNG in sẵn kết quả, đáp án giải chi tiết ngay bên dưới bài tập của học sinh.
   - Toàn bộ lời giải và đáp số chi tiết phải đặt ở phần cuối cùng: "### HƯỚNG DẪN GIẢI & ĐÁP ÁN (DÀNH CHO GIÁO VIÊN)".
5. Đặt HEADER HỌC ĐƯỜNG Ở ĐẦU TRANG:
**${schoolName || 'TRƯỜNG THPT .................................'}**  
*${departmentName || 'TỔ CHUYÊN MÔN .............................'}*  
# [TIÊU ĐỀ HỌC LIỆU TO RÕ]  
*Họ và tên học sinh: .................................................... Lớp: ............. Điểm: ......... Lời phê: ........................*  
---
6. BẮT ĐẦU NGAY VÀO NỘI DUNG TÀI LIỆU. KHÔNG có bất kỳ lời chào hay câu giao tiếp mở đầu nào như "Dưới đây là...", "Chào thầy cô...", "Tôi xin trình bày...". CHỈ XUẤT RAW TEXT TÀI LIỆU.
`;
  };

  // Generate with AI
  const handleGenerate = async () => {
    if (!activeLessonName.trim()) {
      setError('Vui lòng chọn hoặc nhập tên bài học cần thiết kế học liệu.');
      return;
    }

    setIsProcessing(true);
    setProgress(15);
    setStatusText('Đang phân tích cấu trúc bài học & chương trình GDPT 2018...');
    setError('');
    setSuccess('');
    setResultMarkdown('');

    try {
      const prompt = buildPrompt();
      setProgress(40);
      setStatusText('AI đang biên soạn nội dung học liệu & chuẩn hóa công thức...');

      const responseText = await callGeminiAI(
        prompt,
        model || 'gemini-2.5-flash',
        referenceBase64 || undefined
      );

      setProgress(85);
      setStatusText('Đang hoàn thiện bố cục và định dạng học đường...');

      if (!responseText || !responseText.trim()) {
        throw new Error('Mô hình AI trả về nội dung rỗng. Vui lòng thử lại.');
      }

      setResultMarkdown(responseText.trim());
      setProgress(100);
      setSuccess('Thiết kế học liệu thành công! Bạn có thể xem trước, in ấn hoặc tải file Word.');
    } catch (err: any) {
      console.error('Generation Error:', err);
      setError(err.message || 'Đã xảy ra lỗi khi tạo học liệu. Vui lòng kiểm tra lại API Key hoặc đường truyền.');
    } finally {
      setIsProcessing(false);
    }
  };

  // Quick Refine Handler
  const handleRefine = async (quickInstruction?: string) => {
    const instruction = quickInstruction || refinePrompt;
    if (!instruction.trim() || !resultMarkdown.trim()) return;

    setIsRefining(true);
    setError('');

    try {
      const refinePromptText = `Dưới đây là bản học liệu đã tạo trước đó:
"""
${resultMarkdown}
"""

YÊU CẦU ĐIỀU CHỈNH / NÂNG CẤP TỪ GIÁO VIÊN:
"${instruction}"

HÃY CẬP NHẬT LẠI TOÀN BỘ TÀI LIỆU TRÊN DỰA THEO YÊU CẦU ĐIỀU CHỈNH.
Vẫn giữ nguyên Header học đường, cấu trúc Markdown.
BẮT BUỘC:
1. Chuyển toàn bộ công thức toán học/khoa học sang LaTeX ($...$ hoặc $$...$$), kể cả biến số, số mũ, khoảng xác định.
2. Nếu có Bảng biến thiên / Bảng xét dấu: phải dùng bảng Markdown chuẩn các cột cân đối hoặc khối LaTeX array.
3. Không in sẵn đáp án trong các câu hỏi luyện tập/vận dụng của học sinh, tách lời giải vào mục cuối: "### HƯỚNG DẪN GIẢI & ĐÁP ÁN (DÀNH CHO GIÁO VIÊN)".
KHÔNG giải thích thừa, CHỈ trả về tài liệu mới đã hoàn thiện.`;

      const updatedText = await callGeminiAI(refinePromptText, model || 'gemini-2.5-flash');
      if (updatedText && updatedText.trim()) {
        setResultMarkdown(updatedText.trim());
        setSuccess('Đã cập nhật học liệu theo yêu cầu thành công!');
        setRefinePrompt('');
      }
    } catch (err: any) {
      setError('Lỗi khi tinh chỉnh: ' + (err.message || err));
    } finally {
      setIsRefining(false);
    }
  };

  // Copy to Clipboard
  const handleCopy = async () => {
    if (!resultMarkdown) return;
    try {
      await navigator.clipboard.writeText(resultMarkdown);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch (err) {
      console.error('Copy failed:', err);
    }
  };

  // Download Word (.docx) with Equations & Standard Tables
  const handleDownloadDocx = async () => {
    if (!resultMarkdown) return;
    try {
      setStatusText('Đang khởi tạo tài liệu Word chuẩn font Times New Roman & Equation...');
      const cleanTitle = activeLessonName.replace(/[^a-zA-Z0-9\u00C0-\u1EF9]/g, '_');
      const filename = `${materialType === 'worksheet' ? 'Phieu_Hoc_Tap' : materialType === 'rubric' ? 'Rubric_Danh_Gia' : 'So_Tay_On_Tap'}_${cleanTitle}.docx`;

      const options: DocxFormattingOptions = {
        fontFamily: 'Times New Roman',
        fontSizePt: 13,
        lineSpacingMultiplier: 1.15,
        marginPreset: 'nd30', // Nghị định 30 chuẩn học đường
      };

      await downloadDocxFile(resultMarkdown, filename, undefined, undefined, options);
      setSuccess(`Đã xuất và tải file Word "${filename}" thành công!`);
    } catch (err: any) {
      console.error('Word export error:', err);
      setError('Lỗi khi xuất file Word: ' + (err.message || err));
    }
  };

  // Print Preview / Instant Print
  const handlePrint = () => {
    const printWindow = window.open('', '_blank');
    if (!printWindow) {
      window.print();
      return;
    }

    const htmlContent = `
<!DOCTYPE html>
<html lang="vi">
<head>
  <meta charset="utf-8">
  <title>${activeLessonName || 'Học liệu GDPT 2018'}</title>
  <link rel="stylesheet" href="https://cdn.jsdelivr.net/npm/katex@0.16.8/dist/katex.min.css">
  <style>
    @page {
      size: A4;
      margin: 15mm 20mm 15mm 25mm;
    }
    body {
      font-family: "Times New Roman", Times, serif;
      font-size: 13pt;
      line-height: 1.4;
      color: #000;
      background: #fff;
      padding: 0;
      margin: 0;
    }
    h1 { font-size: 17pt; font-weight: bold; text-align: center; margin: 15px 0 10px 0; text-transform: uppercase; }
    h2 { font-size: 14pt; font-weight: bold; margin: 16px 0 8px 0; color: #1e3a8a; }
    h3 { font-size: 13pt; font-weight: bold; margin: 12px 0 6px 0; }
    p { margin: 6px 0; }
    table {
      width: 100%;
      border-collapse: collapse;
      margin: 12px 0;
      font-size: 12pt;
    }
    th, td {
      border: 1px solid #333;
      padding: 6px 8px;
      vertical-align: top;
    }
    th {
      background-color: #f1f5f9;
      font-weight: bold;
      text-align: center;
    }
    hr {
      border: 0;
      border-top: 1px dashed #94a3b8;
      margin: 14px 0;
    }
    .header-table {
      width: 100%;
      border: none;
      margin-bottom: 15px;
    }
    .header-table td {
      border: none;
      padding: 2px 4px;
    }
    @media print {
      body { -webkit-print-color-adjust: exact; print-color-adjust: exact; }
    }
  </style>
</head>
<body>
  <div id="print-content">
    ${document.getElementById('printable-material-preview')?.innerHTML || ''}
  </div>
  <script>
    window.onload = function() {
      setTimeout(function() {
        window.print();
        window.close();
      }, 400);
    };
  </script>
</body>
</html>
`;
    printWindow.document.write(htmlContent);
    printWindow.document.close();
  };

  return (
    <div className="flex flex-col gap-6 max-w-7xl mx-auto pb-16">
      {/* =====================================================================
          1. HERO HEADER
          ===================================================================== */}
      <div className="bg-gradient-to-r from-teal-700 via-teal-800 to-indigo-900 text-white rounded-3xl p-6 md:p-8 shadow-xl relative overflow-hidden">
        <div className="absolute right-0 top-0 w-96 h-96 bg-white/5 rounded-full blur-3xl pointer-events-none" />
        <div className="relative z-10 flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div className="space-y-2">
            <div className="inline-flex items-center gap-2 px-3 py-1 bg-teal-500/30 backdrop-blur-md rounded-full text-xs font-semibold tracking-wide border border-teal-300/30 text-teal-200">
              <Sparkles size={14} className="text-yellow-300 animate-pulse" />
              Chương trình GDPT 2018 & Thông tư 22
            </div>
            <h1 className="text-2xl md:text-3xl font-extrabold tracking-tight flex items-center gap-3">
              <BookOpenCheck className="w-8 h-8 text-teal-300" />
              Thiết Kế Học Liệu Giảng Dạy THPT
            </h1>
            <p className="text-teal-100/90 text-sm max-w-2xl leading-relaxed">
              Tự động hóa biên soạn <strong>Phiếu học tập tích cực</strong> (Cornell, Nhóm, KWLH), <strong>Ma trận Rubric đánh giá năng lực</strong> và <strong>Sổ tay ôn tập 1 trang</strong> bám sát SGK Kết nối tri thức. Xuất Word chuẩn Times New Roman & Formula.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <div className="bg-white/10 backdrop-blur-md border border-white/15 rounded-2xl px-4 py-3 flex items-center gap-3 text-xs">
              <GraduationCap size={20} className="text-teal-300" />
              <div>
                <div className="font-bold text-white">Chuẩn GDPT 2018</div>
                <div className="text-teal-200/80">Bộ sách KNTT & Đổi mới</div>
              </div>
            </div>
          </div>
        </div>

        {/* 3 Material Type Tabs */}
        <div className="mt-8 grid grid-cols-1 md:grid-cols-3 gap-3">
          <button
            onClick={() => setMaterialType('worksheet')}
            className={`p-4 rounded-2xl text-left transition-all flex items-start gap-3.5 cursor-pointer border ${
              materialType === 'worksheet'
                ? 'bg-white text-slate-800 shadow-lg border-white font-bold scale-[1.02]'
                : 'bg-white/10 text-white/90 hover:bg-white/15 border-white/10'
            }`}
          >
            <div className={`p-2.5 rounded-xl ${materialType === 'worksheet' ? 'bg-teal-100 text-teal-700' : 'bg-white/10 text-white'}`}>
              <BookOpen size={20} />
            </div>
            <div>
              <div className="font-bold text-sm">1. Phiếu Học Tập (Worksheet)</div>
              <div className={`text-xs mt-0.5 ${materialType === 'worksheet' ? 'text-slate-500' : 'text-teal-200/80'}`}>
                Khám phá nhóm, Cornell & KWLH
              </div>
            </div>
          </button>

          <button
            onClick={() => setMaterialType('rubric')}
            className={`p-4 rounded-2xl text-left transition-all flex items-start gap-3.5 cursor-pointer border ${
              materialType === 'rubric'
                ? 'bg-white text-slate-800 shadow-lg border-white font-bold scale-[1.02]'
                : 'bg-white/10 text-white/90 hover:bg-white/15 border-white/10'
            }`}
          >
            <div className={`p-2.5 rounded-xl ${materialType === 'rubric' ? 'bg-purple-100 text-purple-700' : 'bg-white/10 text-white'}`}>
              <FileSpreadsheet size={20} />
            </div>
            <div>
              <div className="font-bold text-sm">2. Bảng Rubric Đánh Giá</div>
              <div className={`text-xs mt-0.5 ${materialType === 'rubric' ? 'text-slate-500' : 'text-teal-200/80'}`}>
                Thuyết trình, Nhóm, Dự án STEM (TT 22)
              </div>
            </div>
          </button>

          <button
            onClick={() => setMaterialType('cheat_sheet')}
            className={`p-4 rounded-2xl text-left transition-all flex items-start gap-3.5 cursor-pointer border ${
              materialType === 'cheat_sheet'
                ? 'bg-white text-slate-800 shadow-lg border-white font-bold scale-[1.02]'
                : 'bg-white/10 text-white/90 hover:bg-white/15 border-white/10'
            }`}
          >
            <div className={`p-2.5 rounded-xl ${materialType === 'cheat_sheet' ? 'bg-amber-100 text-amber-700' : 'bg-white/10 text-white'}`}>
              <Award size={20} />
            </div>
            <div>
              <div className="font-bold text-sm">3. Sổ Tay Ôn Tập 1 Trang</div>
              <div className={`text-xs mt-0.5 ${materialType === 'cheat_sheet' ? 'text-slate-500' : 'text-teal-200/80'}`}>
                Công thức vàng, bẫy thi Tốt nghiệp THPT
              </div>
            </div>
          </button>
        </div>
      </div>

      {/* =====================================================================
          2. MAIN WORKSPACE (2 COLUMNS: CONFIG & OUTPUT)
          ===================================================================== */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* LEFT COLUMN: CONFIGURATION PANEL (5 COLS) */}
        <div className="lg:col-span-5 space-y-5">
          <div className="bg-white dark:bg-slate-800 rounded-3xl p-5 md:p-6 shadow-sm border border-slate-200 dark:border-slate-700 space-y-5">
            {/* Form Title & Format Sub-Selector */}
            <div className="border-b border-slate-100 dark:border-slate-700 pb-4">
              <h2 className="text-base font-extrabold text-slate-800 dark:text-slate-100 flex items-center gap-2">
                <Layout size={18} className="text-teal-600 dark:text-teal-400" />
                Cấu hình định dạng {materialType === 'worksheet' ? 'Phiếu học tập' : materialType === 'rubric' ? 'Rubric ma trận' : 'Sổ tay 1 trang'}
              </h2>

              {/* Sub-formats based on Material Type */}
              {materialType === 'worksheet' && (
                <div className="mt-3 grid grid-cols-2 gap-2 text-xs">
                  <button
                    onClick={() => setWorksheetFormat('group_discovery')}
                    className={`p-2.5 rounded-xl border text-left transition-all ${
                      worksheetFormat === 'group_discovery'
                        ? 'border-teal-500 bg-teal-50 dark:bg-teal-950/40 text-teal-800 dark:text-teal-300 font-bold'
                        : 'border-slate-200 dark:border-slate-700 hover:bg-slate-50 text-slate-600 dark:text-slate-400'
                    }`}
                  >
                    🎯 Khám phá & Nhóm (4 bước)
                  </button>
                  <button
                    onClick={() => setWorksheetFormat('cornell')}
                    className={`p-2.5 rounded-xl border text-left transition-all ${
                      worksheetFormat === 'cornell'
                        ? 'border-teal-500 bg-teal-50 dark:bg-teal-950/40 text-teal-800 dark:text-teal-300 font-bold'
                        : 'border-slate-200 dark:border-slate-700 hover:bg-slate-50 text-slate-600 dark:text-slate-400'
                    }`}
                  >
                    📝 Khung ghi chú Cornell
                  </button>
                  <button
                    onClick={() => setWorksheetFormat('kwlh')}
                    className={`p-2.5 rounded-xl border text-left transition-all ${
                      worksheetFormat === 'kwlh'
                        ? 'border-teal-500 bg-teal-50 dark:bg-teal-950/40 text-teal-800 dark:text-teal-300 font-bold'
                        : 'border-slate-200 dark:border-slate-700 hover:bg-slate-50 text-slate-600 dark:text-slate-400'
                    }`}
                  >
                    💡 Bảng K-W-L-H tích cực
                  </button>
                  <button
                    onClick={() => setWorksheetFormat('double_column')}
                    className={`p-2.5 rounded-xl border text-left transition-all ${
                      worksheetFormat === 'double_column'
                        ? 'border-teal-500 bg-teal-50 dark:bg-teal-950/40 text-teal-800 dark:text-teal-300 font-bold'
                        : 'border-slate-200 dark:border-slate-700 hover:bg-slate-50 text-slate-600 dark:text-slate-400'
                    }`}
                  >
                    📄 Bài tập A4 2 cột (Tiết kiệm in)
                  </button>
                </div>
              )}

              {materialType === 'rubric' && (
                <div className="mt-3 grid grid-cols-2 gap-2 text-xs">
                  <button
                    onClick={() => setRubricTarget('presentation')}
                    className={`p-2.5 rounded-xl border text-left transition-all ${
                      rubricTarget === 'presentation'
                        ? 'border-purple-500 bg-purple-50 dark:bg-purple-950/40 text-purple-800 dark:text-purple-300 font-bold'
                        : 'border-slate-200 dark:border-slate-700 hover:bg-slate-50 text-slate-600 dark:text-slate-400'
                    }`}
                  >
                    🎤 Báo cáo & Thuyết trình
                  </button>
                  <button
                    onClick={() => setRubricTarget('teamwork')}
                    className={`p-2.5 rounded-xl border text-left transition-all ${
                      rubricTarget === 'teamwork'
                        ? 'border-purple-500 bg-purple-50 dark:bg-purple-950/40 text-purple-800 dark:text-purple-300 font-bold'
                        : 'border-slate-200 dark:border-slate-700 hover:bg-slate-50 text-slate-600 dark:text-slate-400'
                    }`}
                  >
                    👥 Hoạt động Hợp tác nhóm
                  </button>
                  <button
                    onClick={() => setRubricTarget('stem_project')}
                    className={`p-2.5 rounded-xl border text-left transition-all ${
                      rubricTarget === 'stem_project'
                        ? 'border-purple-500 bg-purple-50 dark:bg-purple-950/40 text-purple-800 dark:text-purple-300 font-bold'
                        : 'border-slate-200 dark:border-slate-700 hover:bg-slate-50 text-slate-600 dark:text-slate-400'
                    }`}
                  >
                    🔬 Dự án STEM / Thí nghiệm
                  </button>
                  <button
                    onClick={() => setRubricTarget('writing_essay')}
                    className={`p-2.5 rounded-xl border text-left transition-all ${
                      rubricTarget === 'writing_essay'
                        ? 'border-purple-500 bg-purple-50 dark:bg-purple-950/40 text-purple-800 dark:text-purple-300 font-bold'
                        : 'border-slate-200 dark:border-slate-700 hover:bg-slate-50 text-slate-600 dark:text-slate-400'
                    }`}
                  >
                    ✍️ Bài viết / Tự luận sâu
                  </button>
                </div>
              )}

              {materialType === 'cheat_sheet' && (
                <div className="mt-3 grid grid-cols-1 gap-2 text-xs">
                  <button
                    onClick={() => setCheatSheetFocus('exam_prep')}
                    className={`p-2.5 rounded-xl border text-left transition-all flex items-center justify-between ${
                      cheatSheetFocus === 'exam_prep'
                        ? 'border-amber-500 bg-amber-50 dark:bg-amber-950/40 text-amber-800 dark:text-amber-300 font-bold'
                        : 'border-slate-200 dark:border-slate-700 hover:bg-slate-50 text-slate-600 dark:text-slate-400'
                    }`}
                  >
                    <span>🎯 Trọng tâm Ôn thi Tốt nghiệp THPT (Các dạng phân loại 7+ 8+ 9+)</span>
                    <ChevronRight size={14} />
                  </button>
                  <button
                    onClick={() => setCheatSheetFocus('formula_core')}
                    className={`p-2.5 rounded-xl border text-left transition-all flex items-center justify-between ${
                      cheatSheetFocus === 'formula_core'
                        ? 'border-amber-500 bg-amber-50 dark:bg-amber-950/40 text-amber-800 dark:text-amber-300 font-bold'
                        : 'border-slate-200 dark:border-slate-700 hover:bg-slate-50 text-slate-600 dark:text-slate-400'
                    }`}
                  >
                    <span>📐 Bản đồ Công thức & Định lý Cốt lõi (Formula Map)</span>
                    <ChevronRight size={14} />
                  </button>
                  <button
                    onClick={() => setCheatSheetFocus('mistake_tips')}
                    className={`p-2.5 rounded-xl border text-left transition-all flex items-center justify-between ${
                      cheatSheetFocus === 'mistake_tips'
                        ? 'border-amber-500 bg-amber-50 dark:bg-amber-950/40 text-amber-800 dark:text-amber-300 font-bold'
                        : 'border-slate-200 dark:border-slate-700 hover:bg-slate-50 text-slate-600 dark:text-slate-400'
                    }`}
                  >
                    <span>⚠️ Tổng hợp Bẫy đề thi & Mẹo tránh mất điểm oan</span>
                    <ChevronRight size={14} />
                  </button>
                </div>
              )}
            </div>

            {/* Curriculum Selection (Subject, Grade, Lesson) */}
            <div className="space-y-3.5">
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 uppercase tracking-wider">
                1. Chọn Bài học theo CT GDPT 2018 (Kết nối tri thức)
              </label>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] font-semibold text-slate-500 dark:text-slate-400 mb-1">Môn học</label>
                  <select
                    value={subject}
                    onChange={(e) => setSubject(e.target.value)}
                    className="w-full bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl px-3 py-2 text-xs font-semibold text-slate-800 dark:text-slate-200 focus:outline-none focus:ring-2 focus:ring-teal-500"
                  >
                    {Object.keys(KNTT_CURRICULUM).map((sub) => (
                      <option key={sub} value={sub}>{sub}</option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-[11px] font-semibold text-slate-500 dark:text-slate-400 mb-1">Khối lớp</label>
                  <select
                    value={grade}
                    onChange={(e) => setGrade(e.target.value)}
                    className="w-full bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl px-3 py-2 text-xs font-semibold text-slate-800 dark:text-slate-200 focus:outline-none focus:ring-2 focus:ring-teal-500"
                  >
                    <option value="Lớp 12">Lớp 12 (Trọng tâm tốt nghiệp)</option>
                    <option value="Lớp 11">Lớp 11</option>
                    <option value="Lớp 10">Lớp 10</option>
                    <option value="Lớp 9">Lớp 9</option>
                    <option value="Lớp 8">Lớp 8</option>
                    <option value="Lớp 7">Lớp 7</option>
                    <option value="Lớp 6">Lớp 6</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-slate-500 dark:text-slate-400 mb-1">
                  Tên bài học có sẵn trong chương trình
                </label>
                <select
                  value={lesson}
                  onChange={(e) => {
                    setLesson(e.target.value);
                    setCustomLesson('');
                  }}
                  className="w-full bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl px-3 py-2 text-xs font-semibold text-slate-800 dark:text-slate-200 focus:outline-none focus:ring-2 focus:ring-teal-500"
                >
                  {lessonsList.map((les) => (
                    <option key={les} value={les}>{les}</option>
                  ))}
                </select>
              </div>

              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                    Hoặc nhập bài học / chuyên đề tùy chỉnh
                  </label>
                  {customLesson && (
                    <span className="text-[10px] text-teal-600 font-bold bg-teal-50 dark:bg-teal-950/50 px-1.5 py-0.5 rounded">
                      Đang dùng tên tùy chỉnh
                    </span>
                  )}
                </div>
                <input
                  type="text"
                  placeholder="Ví dụ: Chuyên đề khảo sát hàm số bậc 3 có chứa tham số m..."
                  value={customLesson}
                  onChange={(e) => setCustomLesson(e.target.value)}
                  className="w-full bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl px-3 py-2 text-xs text-slate-800 dark:text-slate-200 focus:outline-none focus:ring-2 focus:ring-teal-500"
                />
              </div>
            </div>

            {/* School Header Information */}
            <div className="space-y-3 pt-2 border-t border-slate-100 dark:border-slate-700">
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 uppercase tracking-wider">
                2. Thông tin Tiêu đề In & Thể thức (Header)
              </label>

              <div className="grid grid-cols-2 gap-2 text-xs">
                <div>
                  <span className="text-[10px] text-slate-400">Tên trường THPT:</span>
                  <input
                    type="text"
                    value={schoolName}
                    onChange={(e) => setSchoolName(e.target.value)}
                    className="w-full mt-1 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg px-2.5 py-1.5 text-xs text-slate-700 dark:text-slate-300"
                  />
                </div>
                <div>
                  <span className="text-[10px] text-slate-400">Tổ chuyên môn:</span>
                  <input
                    type="text"
                    value={departmentName}
                    onChange={(e) => setDepartmentName(e.target.value)}
                    className="w-full mt-1 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg px-2.5 py-1.5 text-xs text-slate-700 dark:text-slate-300"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2 text-xs">
                <div>
                  <span className="text-[10px] text-slate-400">Giáo viên biên soạn:</span>
                  <input
                    type="text"
                    placeholder="Thầy/Cô..."
                    value={teacherName}
                    onChange={(e) => setTeacherName(e.target.value)}
                    className="w-full mt-1 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg px-2.5 py-1.5 text-xs text-slate-700 dark:text-slate-300"
                  />
                </div>
                <div>
                  <span className="text-[10px] text-slate-400">Năm học:</span>
                  <input
                    type="text"
                    value={academicYear}
                    onChange={(e) => setAcademicYear(e.target.value)}
                    className="w-full mt-1 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg px-2.5 py-1.5 text-xs text-slate-700 dark:text-slate-300"
                  />
                </div>
              </div>
            </div>

            {/* Pedagogical Notes & Reference Attachment */}
            <div className="space-y-3 pt-2 border-t border-slate-100 dark:border-slate-700">
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 uppercase tracking-wider">
                3. Yêu cầu Sư phạm & Tài liệu đính kèm (Tùy chọn)
              </label>

              <textarea
                rows={2}
                placeholder="Ví dụ: Thiết kế dành cho hoạt động nhóm 15 phút, tăng cường 1 bài toán thực tế về kinh tế/môi trường..."
                value={pedagogicalNotes}
                onChange={(e) => setPedagogicalNotes(e.target.value)}
                className="w-full bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl p-2.5 text-xs text-slate-800 dark:text-slate-200 focus:outline-none focus:ring-2 focus:ring-teal-500 resize-none"
              />

              {/* Upload file trigger */}
              <div>
                <input
                  type="file"
                  ref={fileInputRef}
                  onChange={handleFileChange}
                  accept=".docx,.pdf,.txt,image/*"
                  className="hidden"
                />
                {!referenceFile ? (
                  <button
                    onClick={() => fileInputRef.current?.click()}
                    type="button"
                    className="w-full border border-dashed border-slate-300 dark:border-slate-700 hover:border-teal-500 rounded-xl p-3 flex items-center justify-center gap-2 text-xs font-semibold text-slate-600 dark:text-slate-400 hover:text-teal-600 dark:hover:text-teal-400 bg-slate-50/50 dark:bg-slate-900/50 transition-all cursor-pointer"
                  >
                    <Upload size={15} />
                    <span>Đính kèm file Word / PDF / Ảnh bài học (nếu có)</span>
                  </button>
                ) : (
                  <div className="flex items-center justify-between p-2.5 bg-teal-50 dark:bg-teal-950/40 border border-teal-200 dark:border-teal-800 rounded-xl text-xs">
                    <span className="font-semibold text-teal-800 dark:text-teal-300 truncate max-w-[260px]">
                      📎 {referenceFile.name}
                    </span>
                    <button
                      onClick={handleClearFile}
                      className="text-red-500 hover:text-red-700 text-xs font-bold px-2 py-0.5 rounded cursor-pointer"
                    >
                      Xóa
                    </button>
                  </div>
                )}
              </div>
            </div>

            {/* ACTION BUTTON: GENERATE */}
            <button
              onClick={handleGenerate}
              disabled={isProcessing}
              className="w-full py-3.5 px-6 rounded-2xl bg-gradient-to-r from-teal-600 to-indigo-600 hover:from-teal-700 hover:to-indigo-700 text-white font-extrabold text-sm shadow-lg shadow-teal-600/25 flex items-center justify-center gap-2 transition-all cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed"
            >
              {isProcessing ? (
                <>
                  <Loader2 size={18} className="animate-spin" />
                  <span>Đang thiết kế học liệu GDPT 2018 ({progress}%)...</span>
                </>
              ) : (
                <>
                  <Sparkles size={18} className="text-yellow-300" />
                  <span>Tạo {materialType === 'worksheet' ? 'Phiếu Học Tập' : materialType === 'rubric' ? 'Rubric Đánh Giá' : 'Sổ Tay Ôn Tập'} Bằng AI</span>
                </>
              )}
            </button>

            {/* Progress & Error Feedback */}
            {isProcessing && (
              <div className="space-y-1.5">
                <div className="w-full bg-slate-100 dark:bg-slate-700 rounded-full h-2 overflow-hidden">
                  <div
                    className="bg-gradient-to-r from-teal-500 to-indigo-500 h-2 rounded-full transition-all duration-300"
                    style={{ width: `${progress}%` }}
                  />
                </div>
                <div className="text-[11px] text-center text-slate-500 dark:text-slate-400 italic">
                  {statusText}
                </div>
              </div>
            )}

            {error && (
              <div className="p-3 bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-800 rounded-xl flex items-start gap-2.5 text-xs text-red-600 dark:text-red-400">
                <AlertCircle size={16} className="shrink-0 mt-0.5" />
                <span>{error}</span>
              </div>
            )}

            {success && (
              <div className="p-3 bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 rounded-xl flex items-center gap-2 text-xs text-emerald-700 dark:text-emerald-300">
                <Check size={16} className="shrink-0" />
                <span>{success}</span>
              </div>
            )}
          </div>
        </div>

        {/* RIGHT COLUMN: PREVIEW, EXPORT & EDITOR (7 COLS) */}
        <div className="lg:col-span-7 space-y-4">
          <div className="bg-white dark:bg-slate-800 rounded-3xl shadow-sm border border-slate-200 dark:border-slate-700 overflow-hidden flex flex-col min-h-[640px]">
            {/* Top Toolbar */}
            <div className="px-5 py-3.5 bg-slate-50 dark:bg-slate-800/90 border-b border-slate-200 dark:border-slate-700 flex flex-wrap items-center justify-between gap-3">
              {/* Tab Switcher */}
              <div className="flex items-center gap-1.5 bg-slate-200/80 dark:bg-slate-700/80 p-1 rounded-xl">
                <button
                  onClick={() => setActiveViewTab('preview')}
                  className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                    activeViewTab === 'preview'
                      ? 'bg-white dark:bg-slate-800 text-teal-700 dark:text-teal-300 shadow-sm'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-900'
                  }`}
                >
                  <Eye size={14} />
                  <span>Xem trước In A4</span>
                </button>
                <button
                  onClick={() => setActiveViewTab('editor')}
                  className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                    activeViewTab === 'editor'
                      ? 'bg-white dark:bg-slate-800 text-teal-700 dark:text-teal-300 shadow-sm'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-900'
                  }`}
                >
                  <Edit3 size={14} />
                  <span>Soạn thảo Markdown</span>
                </button>
              </div>

              {/* Action Buttons: Docx, Print, Copy */}
              <div className="flex items-center gap-2">
                <button
                  onClick={handleCopy}
                  disabled={!resultMarkdown}
                  className="flex items-center gap-1.5 px-3 py-1.5 bg-white dark:bg-slate-700 border border-slate-200 dark:border-slate-600 rounded-xl text-xs font-bold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-600 transition-colors shadow-sm cursor-pointer disabled:opacity-40"
                  title="Sao chép toàn bộ nội dung"
                >
                  {copied ? <Check size={14} className="text-emerald-500" /> : <Copy size={14} />}
                  <span>{copied ? 'Đã chép' : 'Sao chép'}</span>
                </button>

                <button
                  onClick={handlePrint}
                  disabled={!resultMarkdown}
                  className="flex items-center gap-1.5 px-3 py-1.5 bg-white dark:bg-slate-700 border border-slate-200 dark:border-slate-600 rounded-xl text-xs font-bold text-indigo-700 dark:text-indigo-300 hover:bg-indigo-50 dark:hover:bg-indigo-950/30 transition-colors shadow-sm cursor-pointer disabled:opacity-40"
                  title="In trực tiếp trang A4 (Ctrl + P)"
                >
                  <Printer size={14} />
                  <span>In nhanh</span>
                </button>

                <button
                  onClick={handleDownloadDocx}
                  disabled={!resultMarkdown}
                  className="flex items-center gap-1.5 px-3.5 py-1.5 bg-teal-600 hover:bg-teal-700 text-white rounded-xl text-xs font-extrabold transition-colors shadow-sm cursor-pointer disabled:opacity-40"
                  title="Tải file Word (.docx) chuẩn Font Times New Roman & Formula"
                >
                  <Download size={14} />
                  <span>Tải Word (.docx)</span>
                </button>
              </div>
            </div>

            {/* Document Content Area */}
            <div className="flex-1 p-6 overflow-y-auto max-h-[750px] bg-slate-100/60 dark:bg-slate-900/60">
              {!resultMarkdown ? (
                <div className="h-full flex flex-col items-center justify-center text-center p-8 text-slate-400 space-y-4 my-auto">
                  <div className="w-16 h-16 rounded-3xl bg-slate-200/60 dark:bg-slate-800/80 flex items-center justify-center text-slate-400 dark:text-slate-500">
                    <BookOpenCheck size={32} />
                  </div>
                  <div className="space-y-1 max-w-sm">
                    <h3 className="font-bold text-slate-700 dark:text-slate-300 text-sm">
                      Chưa có nội dung học liệu
                    </h3>
                    <p className="text-xs text-slate-500 leading-relaxed">
                      Chọn bài học bên trái và bấm <strong>"Tạo Học Liệu Bằng AI"</strong> để tự động xuất phiếu học tập, rubric hoặc sổ tay ôn tập.
                    </p>
                  </div>
                </div>
              ) : activeViewTab === 'preview' ? (
                /* LIVE A4 PRINT-READY PREVIEW */
                <div
                  id="printable-material-preview"
                  className="bg-white dark:bg-slate-800 rounded-2xl shadow-md border border-slate-200 dark:border-slate-700 p-8 md:p-10 max-w-3xl mx-auto font-serif text-slate-900 dark:text-slate-100"
                  style={{ minHeight: '800px' }}
                >
                  <MathJaxRenderer
                    content={resultMarkdown}
                    inline={false}
                    className="prose prose-slate dark:prose-invert max-w-none text-slate-900 dark:text-slate-100"
                  />
                </div>
              ) : (
                /* MARKDOWN EDITOR FOR TEACHERS TO TWEAK */
                <div className="bg-white dark:bg-slate-800 rounded-2xl shadow-sm border border-slate-200 dark:border-slate-700 p-4 h-full">
                  <textarea
                    value={resultMarkdown}
                    onChange={(e) => setResultMarkdown(e.target.value)}
                    className="w-full h-[620px] bg-transparent text-slate-800 dark:text-slate-200 font-mono text-xs leading-relaxed outline-none resize-none p-2"
                    spellCheck={false}
                  />
                </div>
              )}
            </div>

            {/* Bottom Quick-Refine Bar */}
            {resultMarkdown && (
              <div className="p-4 bg-white dark:bg-slate-800 border-t border-slate-200 dark:border-slate-700 space-y-3">
                <div className="flex items-center gap-2">
                  <Zap size={14} className="text-amber-500 shrink-0" />
                  <span className="text-xs font-bold text-slate-700 dark:text-slate-300">
                    Gợi ý tinh chỉnh nhanh bằng AI:
                  </span>
                  <div className="flex flex-wrap gap-1.5 ml-auto">
                    <button
                      onClick={() => handleRefine('Rút gọn nội dung để vừa vặn đúng 1 trang A4')}
                      disabled={isRefining}
                      className="px-2.5 py-1 bg-slate-100 dark:bg-slate-700 hover:bg-slate-200 text-slate-700 dark:text-slate-300 rounded-lg text-[11px] font-semibold transition-colors cursor-pointer"
                    >
                      ✂️ Vừa vặn 1 trang A4
                    </button>
                    <button
                      onClick={() => handleRefine('Thêm 1 câu hỏi liên hệ thực tiễn đời sống gắn với bộ môn')}
                      disabled={isRefining}
                      className="px-2.5 py-1 bg-slate-100 dark:bg-slate-700 hover:bg-slate-200 text-slate-700 dark:text-slate-300 rounded-lg text-[11px] font-semibold transition-colors cursor-pointer"
                    >
                      🌱 Thêm liên hệ thực tế
                    </button>
                    <button
                      onClick={() => handleRefine('Bổ sung thêm 1 câu hỏi vận dụng cao phân hóa học sinh giỏi')}
                      disabled={isRefining}
                      className="px-2.5 py-1 bg-slate-100 dark:bg-slate-700 hover:bg-slate-200 text-slate-700 dark:text-slate-300 rounded-lg text-[11px] font-semibold transition-colors cursor-pointer"
                    >
                      ⭐ Thêm bài phân hóa
                    </button>
                    <button
                      onClick={() => handleRefine('Chuẩn hóa 100% công thức toán sang LaTeX ($...$, $$...$$), định dạng lại Bảng biến thiên cân đối đủ cột, tách đáp án sang mục Hướng dẫn giải')}
                      disabled={isRefining}
                      className="px-2.5 py-1 bg-teal-50 dark:bg-teal-900/40 hover:bg-teal-100 dark:hover:bg-teal-900/60 text-teal-700 dark:text-teal-300 rounded-lg text-[11px] font-semibold transition-colors cursor-pointer border border-teal-200 dark:border-teal-700/50"
                    >
                      📐 Chuẩn hóa Công thức & BBT
                    </button>
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  <input
                    type="text"
                    placeholder="Gõ yêu cầu sửa đổi riêng (ví dụ: 'Thêm hướng dẫn chấm điểm chi tiết'...)..."
                    value={refinePrompt}
                    onChange={(e) => setRefinePrompt(e.target.value)}
                    onKeyDown={(e) => e.key === 'Enter' && handleRefine()}
                    className="flex-1 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl px-3.5 py-2 text-xs text-slate-800 dark:text-slate-200 focus:outline-none focus:ring-2 focus:ring-teal-500"
                  />
                  <button
                    onClick={() => handleRefine()}
                    disabled={isRefining || !refinePrompt.trim()}
                    className="px-4 py-2 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl text-xs font-bold flex items-center gap-1.5 transition-colors cursor-pointer disabled:opacity-50"
                  >
                    {isRefining ? <Loader2 size={13} className="animate-spin" /> : <Send size={13} />}
                    <span>Sửa</span>
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
