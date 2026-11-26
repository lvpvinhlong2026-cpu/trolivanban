import React, { useState } from 'react';
import { 
  FileText, 
  Scissors, 
  BarChart3, 
  HelpCircle, 
  Sparkles, 
  ImageIcon, 
  Video, 
  Copy, 
  Lightbulb, 
  ExternalLink,
  ShieldCheck,
  CheckCircle2,
  Megaphone,
  Brain,
  Compass
} from 'lucide-react';

interface GuideSection {
  id: string;
  title: string;
  icon: React.ReactNode;
  content: React.ReactNode;
}

export default function UserGuide() {
  const [activeGuide, setActiveGuide] = useState<string>('intro');

  const guides: GuideSection[] = [
    {
      id: 'intro',
      title: 'Giới thiệu chung',
      icon: <HelpCircle size={18} />,
      content: (
        <div className="space-y-6">
          <div className="border-b border-slate-200 dark:border-slate-800 pb-3">
            <h2 className="text-2xl font-black text-slate-900 dark:text-slate-100">
              Chào mừng đến với Trợ Lý Văn Bản & Số Hóa Tài Liệu
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
              Hệ thống tinh gọn, chuyên sâu cho giáo viên: Bóc tách LaTeX, Tách ghép PDF, Tạo Infographic và Trợ lý viết Prompt AI
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="p-4 bg-teal-50 dark:bg-teal-950/30 border border-teal-200 dark:border-teal-800 rounded-2xl space-y-1.5">
              <span className="text-xs font-bold text-teal-800 dark:text-teal-300 uppercase tracking-wider block">Trụ cột 1</span>
              <h4 className="font-bold text-sm text-teal-900 dark:text-teal-100">Văn Bản & Số Hóa PDF</h4>
              <p className="text-xs text-teal-700 dark:text-teal-300/80 leading-relaxed">
                Bóc tách tài liệu Word/PDF sang LaTeX chuẩn, nhận diện công thức toán học và tách ghép trang PDF offline an toàn.
              </p>
            </div>

            <div className="p-4 bg-indigo-50 dark:bg-indigo-950/30 border border-indigo-200 dark:border-indigo-800 rounded-2xl space-y-1.5">
              <span className="text-xs font-bold text-indigo-800 dark:text-indigo-300 uppercase tracking-wider block">Trụ cột 2</span>
              <h4 className="font-bold text-sm text-indigo-900 dark:text-indigo-100">Trợ Lý Viết Prompt AI</h4>
              <p className="text-xs text-indigo-700 dark:text-indigo-300/80 leading-relaxed">
                Kỹ thuật Prompt Engineering sư phạm: Tạo ảnh khái niệm (chơi chữ tiếng Việt) và video overview cho Google NotebookLM kèm nút Copy 1 chạm.
              </p>
            </div>

            <div className="p-4 bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800 rounded-2xl space-y-1.5">
              <span className="text-xs font-bold text-amber-800 dark:text-amber-300 uppercase tracking-wider block">Trụ cột 3</span>
              <h4 className="font-bold text-sm text-amber-900 dark:text-amber-100">Đồ Họa & Trực Quan</h4>
              <p className="text-xs text-amber-700 dark:text-amber-300/80 leading-relaxed">
                Biến bảng biểu, số liệu phức tạp thành Infographic trực quan, hỗ trợ trình bày bài giảng và tài liệu học tập sinh động.
              </p>
            </div>
          </div>

          <div className="bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 space-y-3">
            <h3 className="font-bold text-slate-800 dark:text-slate-100 flex items-center gap-2 text-sm">
              <Lightbulb size={18} className="text-amber-500" /> Hướng dẫn khởi tạo API Key Gemini
            </h3>
            <ol className="list-decimal pl-5 text-xs text-slate-600 dark:text-slate-300 space-y-2 leading-relaxed">
              <li>Truy cập <a href="https://aistudio.google.com/app/apikey" target="_blank" rel="noopener noreferrer" className="text-teal-600 dark:text-teal-400 font-bold underline inline-flex items-center gap-1">Google AI Studio <ExternalLink size={12} /></a> để lấy API Key miễn phí.</li>
              <li>Bấm nút biểu tượng <strong>Bánh răng (Cài đặt)</strong> ở thanh tiêu đề góc trên bên phải của ứng dụng.</li>
              <li>Dán mã khóa API vào ô và bấm <strong>Lưu cấu hình</strong>. Hệ thống sẽ lưu trữ cục bộ trên trình duyệt của bạn an toàn.</li>
              <li>Khuyên dùng mô hình <strong>Gemini 2.5 Flash</strong> để đạt tốc độ xử lý nhanh nhất với độ chính xác cao.</li>
            </ol>
          </div>
        </div>
      )
    },

    {
      id: 'prompt_concept',
      title: 'Prompt Ảnh Khái Niệm (Chơi chữ & Ẩn dụ)',
      icon: <ImageIcon size={18} />,
      content: (
        <div className="space-y-5">
          <div className="border-b border-slate-200 dark:border-slate-800 pb-3">
            <h2 className="text-2xl font-black text-slate-900 dark:text-slate-100">
              Trợ Lý Viết Prompt Tạo Ảnh Khái Niệm Sư Phạm
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
              Tạo câu lệnh prompt hình ảnh thông minh giúp học sinh dễ nhớ bài thông qua thủ pháp đố vui chơi chữ (Visual Puns) và ẩn dụ trực quan.
            </p>
          </div>

          <div className="space-y-4 text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
            <div className="p-4 bg-indigo-50 dark:bg-indigo-950/20 border border-indigo-200 dark:border-indigo-800 rounded-2xl space-y-2">
              <h4 className="font-bold text-indigo-900 dark:text-indigo-200 text-sm">Quy trình sử dụng:</h4>
              <ul className="list-disc pl-5 space-y-1.5">
                <li><strong>Bước 1:</strong> Nhập từ khóa hoặc tên khái niệm (ví dụ: <em>Đạo hàm, Tích phân, Tiệm cận, Khúc xạ ánh sáng, Liên kết ion...</em>).</li>
                <li><strong>Bước 2:</strong> Chọn phong cách hình ảnh mong muốn:
                  <ul className="list-circle pl-5 mt-1 space-y-1">
                    <li><strong>Đố vui Chơi chữ (Visual Wordplay):</strong> Tách ghép từ đồng âm tiếng Việt (Ví dụ: <em>Đạo hàm = Đạo sĩ + Chiếc hàm răng</em>; <em>Tiệm cận = Tiệm bánh + Chiếc cân</em>).</li>
                    <li><strong>3D Hoạt hình Pixar:</strong> Nhân vật sống động, thân thiện cho lứa tuổi học sinh.</li>
                    <li><strong>Vector Infographic:</strong> Phong cách tối giản, hiện đại chuẩn đồ họa giáo dục.</li>
                    <li><strong>Bảng phấn học đường:</strong> Nét phấn vẽ tay mộc mạc trên nền bảng đen lớp học.</li>
                  </ul>
                </li>
                <li><strong>Bước 3:</strong> Bấm <strong>Tạo Prompt AI</strong>. Hệ thống sẽ sinh ra ý tưởng sư phạm, câu lệnh tiếng Việt và câu lệnh tiếng Anh chuẩn SEO cho AI vẽ ảnh.</li>
                <li><strong>Bước 4:</strong> Sử dụng nút <strong>Sao chép câu lệnh</strong> (1-click copy) và bấm nút liên kết nhanh để mở <strong>Gemini</strong>, <strong>ChatGPT</strong> hoặc <strong>Midjourney</strong> để tạo ảnh ngay lập tức!</li>
              </ul>
            </div>
          </div>
        </div>
      )
    },

    {
      id: 'prompt_notebook',
      title: 'Prompt Video NotebookLM (Lý thuyết cốt lõi)',
      icon: <Video size={18} />,
      content: (
        <div className="space-y-5">
          <div className="border-b border-slate-200 dark:border-slate-800 pb-3">
            <h2 className="text-2xl font-black text-slate-900 dark:text-slate-100">
              Trợ Lý Viết Prompt Tùy Chỉnh Video Cho Google NotebookLM
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
              Tạo câu lệnh chỉ đạo chuẩn mực để Google NotebookLM sinh video tổng quan bài học tập trung 100% vào lý thuyết cốt lõi và hình vẽ minh họa.
            </p>
          </div>

          <div className="space-y-4 text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
            <div className="p-4 bg-teal-50 dark:bg-teal-950/20 border border-teal-200 dark:border-teal-800 rounded-2xl space-y-2">
              <h4 className="font-bold text-teal-900 dark:text-teal-200 text-sm">Đặc điểm nổi bật của Prompt được tạo:</h4>
              <ul className="list-disc pl-5 space-y-1.5">
                <li><strong>Chỉ tập trung lý thuyết:</strong> AI tự động lọc bỏ các bài tập mẫu, câu hỏi thực hành để video súc tích, cô đọng nhất.</li>
                <li><strong>Mô tả chi tiết hình vẽ lý thuyết:</strong> Nếu tài liệu có hình minh họa lý thuyết (đồ thị, hình học không gian, sơ đồ mạch điện...), AI sẽ trích xuất và chỉ đạo NotebookLM diễn giải trực quan hình vẽ đó trong video.</li>
                <li><strong>Đúng cấu trúc NotebookLM:</strong> Định dạng được tối ưu hóa riêng cho hộp thoại <em>"Tuỳ chỉnh bản Tổng quan bằng video" (Customize Video Overview)</em> của Google NotebookLM.</li>
                <li><strong>1-Click Copy & Mở NotebookLM:</strong> Bấm sao chép prompt và chuyển thẳng đến NotebookLM để dán vào nguồn học liệu.</li>
              </ul>
            </div>
          </div>
        </div>
      )
    },

    {
      id: 'prompt_poster',
      title: 'Prompt Poster Thông Báo Học Đường',
      icon: <Megaphone size={18} />,
      content: (
        <div className="space-y-5">
          <div className="border-b border-slate-200 dark:border-slate-800 pb-3">
            <h2 className="text-2xl font-black text-slate-900 dark:text-slate-100">
              Trợ Lý Viết Prompt Poster Thông Báo & Sự Kiện
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
              Biên soạn câu lệnh thiết kế đồ họa chất lượng cao cho Poster thông báo học đường, sự kiện, khai giảng, ngày hội STEM hoặc vinh danh học sinh.
            </p>
          </div>

          <div className="space-y-4 text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
            <div className="p-4 bg-amber-50 dark:bg-amber-950/20 border border-amber-200 dark:border-amber-800 rounded-2xl space-y-2">
              <h4 className="font-bold text-amber-900 dark:text-amber-200 text-sm">Điểm mạnh của Prompt Poster được tạo:</h4>
              <ul className="list-disc pl-5 space-y-1.5">
                <li><strong>Chừa sẵn khoảng trống cho chữ (Negative Space):</strong> AI chỉ đạo bố cục chừa sẵn các vùng an toàn để thầy cô dễ dàng chèn tiêu đề, thông tin vào bằng Canva hoặc PowerPoint.</li>
                <li><strong>Đa dạng phong cách & Tỉ lệ:</strong> Hỗ trợ khung dọc (in ấn A3/A4, standee), khung ngang (LED sân khấu, backdrop) và khung vuông (bài đăng fanpage).</li>
                <li><strong>Tích hợp liên kết mở nhanh:</strong> Sao chép prompt và mở trực tiếp Gemini, ChatGPT, Canva hoặc Midjourney chỉ với một cú nhấp chuột.</li>
              </ul>
            </div>
          </div>
        </div>
      )
    },

    {
      id: 'prompt_math',
      title: 'Minh Họa Bài Toán Thực Tế',
      icon: <Compass size={18} />,
      content: (
        <div className="space-y-5">
          <div className="border-b border-slate-200 dark:border-slate-800 pb-3">
            <h2 className="text-2xl font-black text-slate-900 dark:text-slate-100">
              Tạo Ảnh & Prompt Minh Họa Bài Toán Thực Tế
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
              Biên soạn câu lệnh tạo hình ảnh trực quan cho các bài toán ứng dụng thực tế theo chuẩn chương trình GDPT 2018 (lượng giác bóng nắng, hải đăng, vòm parabol, hình chóp lều bạt, tích phân, đạo hàm).
            </p>
          </div>

          <div className="space-y-4 text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
            <div className="p-4 bg-teal-50 dark:bg-teal-950/20 border border-teal-200 dark:border-teal-800 rounded-2xl space-y-2">
              <h4 className="font-bold text-teal-900 dark:text-teal-200 text-sm">Tính năng nổi bật:</h4>
              <ul className="list-disc pl-5 space-y-1.5">
                <li><strong>Kho bài toán mẫu 1-Click:</strong> Cung cấp sẵn các dạng bài thực tế điển hình (bóng nắng tháp cao, góc hạ hải đăng, cổng vòm parabol, lều bạt hình chóp, hoa viên elip).</li>
                <li><strong>Đọc đề từ ảnh (OCR AI):</strong> Thầy cô có thể chụp ảnh đề bài trong sách giáo khoa hoặc đề thi tải lên để AI tự động trích xuất nội dung đề bài.</li>
                <li><strong>Đường dóng kích thước & Góc toán học:</strong> Tùy chọn chỉ đạo AI vẽ đường nét đứt, mũi tên đo khoảng cách và góc nâng/hạ giúp học sinh dễ dàng liên hệ với công thức toán.</li>
                <li><strong>Xem trước ảnh trực tiếp & Phím tắt tiện ích:</strong> Tự động vẽ tranh xem trước bằng Flux AI, tải ảnh về máy hoặc mở trực tiếp Canva, Google Gemini, ChatGPT, Bing Creator.</li>
              </ul>
            </div>
          </div>
        </div>
      )
    },

    {
      id: 'pdf',
      title: 'Bóc tách PDF/Word sang LaTeX',
      icon: <FileText size={18} />,
      content: (
        <div className="space-y-5">
          <div className="border-b border-slate-200 dark:border-slate-800 pb-3">
            <h2 className="text-2xl font-black text-slate-900 dark:text-slate-100">
              Bóc Tách & Chuyển Đổi LaTeX Chuẩn Toán Học
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
              Chuyển đổi các công thức MathType và OMML trong Word (.docx) hoặc nhận diện chữ viết/công thức từ ảnh/PDF bằng AI.
            </p>
          </div>

          <div className="space-y-3 text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
            <div className="p-4 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl space-y-2">
              <h4 className="font-bold text-slate-800 dark:text-slate-100 text-sm">Các tính năng chính:</h4>
              <ul className="list-disc pl-5 space-y-1.5">
                <li><strong>Hỗ trợ file Word (.docx):</strong> Tự động phân tích cây XML nội tại, chuyển đổi MathType và OMML sang định dạng LaTeX inline <code>$...$</code> hoặc display <code>$$...$$</code>.</li>
                <li><strong>Hỗ trợ Ảnh &amp; PDF:</strong> Áp dụng công nghệ Gemini Multimodal Vision để OCR công thức phức tạp, tích phân, ma trận, căn bậc và phân số chuẩn xác.</li>
                <li><strong>Trình xem trước kép (Dual Preview):</strong> Xem mã nguồn LaTeX thô song song với bản hiển thị kết xuất đồ họa MathJax sắc nét.</li>
                <li><strong>Xuất file linh hoạt:</strong> Tải xuống mã nguồn TeX (.tex), văn bản thuần (.txt) hoặc sao chép nhanh vào khay nhớ tạm.</li>
              </ul>
            </div>
          </div>
        </div>
      )
    },

    {
      id: 'pdfsplit',
      title: 'Tách & Ghép Trang PDF (Offline)',
      icon: <Scissors size={18} />,
      content: (
        <div className="space-y-5">
          <div className="border-b border-slate-200 dark:border-slate-800 pb-3">
            <h2 className="text-2xl font-black text-slate-900 dark:text-slate-100">
              Tách & Ghép Nối File PDF Offline An Toàn
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
              Xử lý cắt nhỏ, ghép file, đảo vị trí hoặc xoay trang PDF hoàn toàn trên trình duyệt, không tải dữ liệu lên máy chủ ngoài.
            </p>
          </div>

          <div className="space-y-3 text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
            <div className="p-4 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl space-y-2">
              <h4 className="font-bold text-slate-800 dark:text-slate-100 text-sm">Hướng dẫn các thao tác thường dùng:</h4>
              <ul className="list-disc pl-5 space-y-1.5">
                <li><strong>Tách theo trang chỉ định:</strong> Nhập cú pháp phạm vi (ví dụ: <code>1-3, 5, 8-10</code>) để trích xuất nhanh các trang cần dùng cho đề thi hoặc bài tập.</li>
                <li><strong>Tách riêng từng trang:</strong> Tự động phân tách một file tài liệu lớn thành các trang đơn lẻ tải về dưới dạng file ZIP.</li>
                <li><strong>Ghép nhiều file:</strong> Kéo thả nhiều file PDF khác nhau, kéo sắp xếp lại thứ tự ưu tiên và bấm nút gộp thành 1 file duy nhất.</li>
                <li><strong>Bảo mật 100%:</strong> Tài liệu của bạn không bao giờ rời khỏi máy tính, hoạt động ngay cả khi ngắt kết nối mạng Internet.</li>
              </ul>
            </div>
          </div>
        </div>
      )
    },

    {
      id: 'mindmap',
      title: 'Sơ đồ Tư duy Bài học (Markmap)',
      icon: <Brain size={18} />,
      content: (
        <div className="space-y-5">
          <div className="border-b border-slate-200 dark:border-slate-800 pb-3">
            <h2 className="text-2xl font-black text-slate-900 dark:text-slate-100">
              Trích Xuất Sơ Đồ Tư Duy Bài Học Bằng AI (Markmap)
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
              Phân tích cấu trúc phân cấp bài học từ tệp SGK (PDF/Word/Ảnh) hoặc nội dung văn bản và kết xuất thành sơ đồ tư duy tương tác đa chiều.
            </p>
          </div>

          <div className="space-y-3 text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
            <div className="p-4 bg-emerald-50 dark:bg-emerald-950/20 border border-emerald-200 dark:border-emerald-800 rounded-2xl space-y-2">
              <h4 className="font-bold text-emerald-900 dark:text-emerald-200 text-sm">Các tính năng nổi bật:</h4>
              <ul className="list-disc pl-5 space-y-1.5">
                <li><strong>Trích xuất bám sát chuẩn SGK:</strong> AI tự động phân nhóm các phần Khái niệm, Định lý, Tính chất, Dạng toán một cách logic, mạch lạc.</li>
                <li><strong>Bộ lọc làm sạch (Hard Sanitizer):</strong> Tự động loại bỏ các nhánh mục phụ ngoài chương trình, góc đọc thêm, giúp sơ đồ cô đọng và trọng tâm.</li>
                <li><strong>Tương tác thu phóng & Đổi màu:</strong> Nhấp vào các nút tròn để thu gọn hoặc mở rộng từng nhánh bài học, tùy chỉnh bảng màu đa dạng.</li>
                <li><strong>Xuất file tương tác (.html) & Sao chép mã:</strong> Tải về file HTML độc lập có thể mở trên mọi trình duyệt mà không cần cài đặt phần mềm.</li>
              </ul>
            </div>
          </div>
        </div>
      )
    },

    {
      id: 'infographic',
      title: 'Tạo Infographic Trực Quan',
      icon: <BarChart3 size={18} />,
      content: (
        <div className="space-y-5">
          <div className="border-b border-slate-200 dark:border-slate-800 pb-3">
            <h2 className="text-2xl font-black text-slate-900 dark:text-slate-100">
              Thiết Kế Infographic Giáo Dục Bằng AI
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
              Biến các đoạn văn bản dài, số liệu khô khan thành sơ đồ trực quan hóa bảng biểu, lộ trình hoặc tóm tắt kiến thức.
            </p>
          </div>

          <div className="space-y-3 text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
            <div className="p-4 bg-amber-50 dark:bg-amber-950/20 border border-amber-200 dark:border-amber-800 rounded-2xl space-y-2">
              <h4 className="font-bold text-amber-900 dark:text-amber-200 text-sm">Các dạng biểu diễn hỗ trợ:</h4>
              <ul className="list-disc pl-5 space-y-1.5">
                <li><strong>Quy trình &amp; Lộ trình (Timeline / Process):</strong> Thể hiện các bước giải toán, tiến trình lịch sử, chu trình sinh học theo trục dọc hoặc ngang.</li>
                <li><strong>Bảng so sánh đối chiếu:</strong> So sánh hai hoặc nhiều khái niệm, phương pháp song song một cách dễ hiểu.</li>
                <li><strong>Tóm tắt trọng tâm (Summary Card):</strong> Đóng gói các ý chính của bài học dưới dạng các thẻ màu phân cấp bắt mắt.</li>
                <li><strong>Xuất file chất lượng cao:</strong> Tải xuống định dạng ảnh PNG sắc nét phục vụ chèn vào tài liệu in ấn hoặc trình chiếu.</li>
              </ul>
            </div>
          </div>
        </div>
      )
    }
  ];

  const currentSection = guides.find(g => g.id === activeGuide) || guides[0];

  React.useEffect(() => {
    const onRibbonAction = (e: Event) => {
      const action = (e as CustomEvent).detail;
      if (action?.type === 'guide_section' && action.section) {
        setActiveGuide(action.section);
      }
    };
    window.addEventListener('lvp_vanban_ribbon_action', onRibbonAction);
    return () => window.removeEventListener('lvp_vanban_ribbon_action', onRibbonAction);
  });

  return (
    <div className="w-full">
      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 overflow-hidden flex flex-col md:flex-row min-h-[680px]">
        {/* Sidebar Danh mục hướng dẫn */}
        <div className="w-full md:w-64 bg-slate-50/70 dark:bg-slate-800/40 border-r border-slate-200 dark:border-slate-800 p-4 shrink-0">
          <div className="flex items-center gap-2 mb-4 px-2">
            <div className="w-7 h-7 rounded-lg bg-teal-600 text-white flex items-center justify-center">
              <HelpCircle size={16} />
            </div>
            <h3 className="font-bold text-xs uppercase tracking-wider text-slate-700 dark:text-slate-200">
              Danh Mục Hướng Dẫn
            </h3>
          </div>

          <nav className="space-y-1">
            {guides.map(guide => {
              const isActive = activeGuide === guide.id;
              return (
                <button
                  key={guide.id}
                  onClick={() => setActiveGuide(guide.id)}
                  className={`w-full flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-xs font-bold transition-all text-left cursor-pointer ${
                    isActive
                      ? 'bg-teal-600 text-white shadow-xs'
                      : 'text-slate-600 dark:text-slate-300 hover:bg-slate-200/60 dark:hover:bg-slate-700/60'
                  }`}
                >
                  <span className={isActive ? 'text-white' : 'text-slate-400'}>{guide.icon}</span>
                  <span className="truncate">{guide.title}</span>
                </button>
              );
            })}
          </nav>
        </div>

        {/* Nội dung chi tiết */}
        <div className="flex-1 p-6 md:p-8 overflow-y-auto">
          {currentSection.content}
        </div>
      </div>
    </div>
  );
}
