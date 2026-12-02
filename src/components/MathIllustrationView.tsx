import React, { useState } from 'react';
import {
  Compass,
  Sparkles,
  Copy,
  Check,
  Loader2,
  AlertCircle,
  Lightbulb,
  Ruler
} from 'lucide-react';
import { callGeminiAI } from '../utils/gemini';

interface Props {
  apiKey: string;
  model: string;
}

type MathCategory = 'all' | 'oxyz_3d' | 'calculus_2d' | 'infographic_prob';
type MathStyleId =
  | 'realistic_3d'
  | 'technical_blueprint'
  | 'flat_vector'
  | 'pixar_3d'
  | 'dual_panel_exam'
  | 'textbook_diagram_2d';

interface MathPreset {
  title: string;
  icon: string;
  category: Exclude<MathCategory, 'all'>;
  subject: string;
  recommendedStyle?: MathStyleId;
  text: string;
}

const MATH_CATEGORIES: { id: MathCategory; label: string }[] = [
  { id: 'all', label: 'Tất cả mẫu' },
  { id: 'oxyz_3d', label: 'Tọa độ Oxyz & 3D' },
  { id: 'calculus_2d', label: 'Hàm số & Đồ thị Thực tế' },
  { id: 'infographic_prob', label: 'Infographic, Quy trình & Tổ hợp' },
];

const MATH_PRESETS: MathPreset[] = [
  // --- NHÓM 1: TỌA ĐỘ OXYZ & HÌNH KHÔNG GIAN THỰC TẾ ---
  {
    title: 'Tháp quan sát công viên Oxyz (Hộp + Mái chóp)',
    icon: '🗼',
    category: 'oxyz_3d',
    subject: 'Toán 12 - Tọa độ Oxyz & Cực trị khoảng cách',
    recommendedStyle: 'textbook_diagram_2d',
    text: 'Mô hình tháp quan sát trong công viên gắn hệ trục tọa độ Oxyz: phần thân dưới là hình hộp chữ nhật OABC.O\'A\'B\'C\' đáy nằm trên (Oxy), phần mái là hình chóp S.O\'A\'B\'C\' với đỉnh S nằm ngay phía trên tâm mặt trần, tổng chiều cao 7m, B\'(2;3;5), có điểm kẹp M trên thanh xà A\'B\' nối hai sợi cáp đến S và A. Vẽ sơ đồ không gian Oxyz nét mảnh, mặt trần tô xám nhạt, mũi tên trục Ox, Oy, Oz rõ ràng và nhãn các đỉnh.'
  },
  {
    title: 'Drone bay trong Oxyz chịu 3 lực F₁, F₂, F₃',
    icon: '🛸',
    category: 'oxyz_3d',
    subject: 'Toán 12 - Vectơ lực & Công cơ học Oxyz',
    recommendedStyle: 'textbook_diagram_2d',
    text: 'Trong không gian Oxyz (mặt sàn lưới xanh nhạt), một thiết bị bay không người lái (drone) đang bay thẳng từ điểm M(1;2;0) đến N(4,5;3,5;2,8). Tại vị trí drone vẽ 3 mũi tên vectơ lực màu đỏ/cam tỏa ra gồm lực đẩy động cơ F₁, lực gió F₂ và lực điều chỉnh F₃. Thể hiện nét đứt chiếu xuống mặt phẳng (Oxy) và mũi tên quỹ đạo rõ nét.'
  },
  {
    title: 'Chậu nước chóp cụt (Song song 3D + Sơ đồ Oxyz)',
    icon: '🪴',
    category: 'oxyz_3d',
    subject: 'Toán 12 - Hình chóp cụt & Mặt thoáng nước',
    recommendedStyle: 'dual_panel_exam',
    text: 'Một chậu nước hình chóp cụt tứ giác đều có đáy bé AB = 2 dm, miệng chậu A\'B\' = 4 dm, chiều cao 3 dm, bên trong chứa nước có mặt thoáng hình vuông MNPQ. Bố cục 2 khung đặt cạnh nhau: khung trái là sơ đồ hình học không gian gắn trục Oxyz có nét khuất đứt và mặt thoáng MNPQ tô xanh nhạt; khung phải là ảnh 3D chân thực của chậu nước xi măng/gốm chứa làn nước trong.'
  },
  {
    title: 'Đèn sân vườn chóp cụt & Đèn ngủ nón cụt Oxyz',
    icon: '🏮',
    category: 'oxyz_3d',
    subject: 'Toán 12 - Thể tích & Góc vectơ trong Oxyz',
    recommendedStyle: 'dual_panel_exam',
    text: 'Chiếc đèn trang trí vỏ kính vàng ấm có dạng hình chóp cụt tứ giác đều (hoặc đèn ngủ chao đèn hình nón cụt bán kính 10cm và 8cm, cao 44cm). Dựng hệ trục tọa độ Oxyz trực tiếp lên vật thể với O là tâm đáy, tia Oz thẳng đứng hướng lên trên, đánh dấu các đỉnh A, B, C và kích thước khoảng cách rõ ràng.'
  },
  {
    title: 'Lều dã ngoại lăng trụ đứng Oxyz & Lực gió',
    icon: '⛺',
    category: 'oxyz_3d',
    subject: 'Toán 12 - Lăng trụ đứng & Hợp lực Oxyz',
    recommendedStyle: 'textbook_diagram_2d',
    text: 'Chiếc lều dã ngoại cỡ lớn dạng hình lăng trụ đứng tam giác ABC.MNP dựng trên nền đất (Oxy) gắn hệ trục Oxyz: nền chữ nhật BCNP tô xanh lá nhạt, hai mái bạt ABNM và ACMP tô vàng cam nhạt, đỉnh A chịu 3 vectơ lực F₁, F₂, F₃. Vẽ hình chiếu, nhãn điểm E, K và sợi dây điện áp sát hai mặt vải bạt.'
  },
  {
    title: 'Nhà kính trồng hoa S.ABCD trong Oxyz',
    icon: '🏡',
    category: 'oxyz_3d',
    subject: 'Toán 12 - Góc nhị diện & Thể tích Oxyz',
    recommendedStyle: 'textbook_diagram_2d',
    text: 'Nhà kính trồng hoa dạng hình chóp tứ giác đều S.ABCD đặt trên bãi cỏ xanh nhạt, đáy vuông cạnh 12m, chiều cao 8m. Gắn hệ trục tọa độ Oxyz có gốc O trùng đỉnh A, tia Ox qua B, tia Oy qua D, tia Oz hướng thẳng đứng lên đỉnh S, các mặt kính tô xanh dương trong suốt thấy rõ đường cao SI.'
  },
  {
    title: 'Hai máy bay & Vùng phủ sóng Radar Oxyz',
    icon: '✈️',
    category: 'oxyz_3d',
    subject: 'Toán 12 - Chuyển động thẳng & Mặt cầu Radar',
    recommendedStyle: 'textbook_diagram_2d',
    text: 'Trong không gian Oxyz, hai máy bay phản lực xuất phát từ A và B bay theo hai hướng vectơ vận tốc u₁, u₂ khác nhau trên nền lưới không gian. Xung quanh máy bay thứ nhất vẽ hình cầu bán kính R nét đứt màu xanh biểu diễn vùng phủ sóng ra-đa.'
  },
  {
    title: 'Trạm phát sóng & Vùng mất sóng sau bức tường',
    icon: '📡',
    category: 'oxyz_3d',
    subject: 'Toán 12 - Giao tuyến & Hình chiếu Oxyz',
    recommendedStyle: 'textbook_diagram_2d',
    text: 'Trong hệ trục Oxyz, một bức tường chữ nhật ABCD màu cam dựng vuông góc trên mặt đất (Oxy), phía trên có trạm phát sóng S(3;3;6) phát ra các tia sóng hình nón. Tia sóng bị bức tường chắn tạo thành vùng bóng tối mất sóng hình thang tô xám nhạt trên mặt đất phía sau tường.'
  },
  {
    title: 'Bể thủy lực với phao cảm biến & 2 dây cáp neo',
    icon: '🛟',
    category: 'oxyz_3d',
    subject: 'Toán 12 - Vectơ vuông góc trên mặt nước Oxyz',
    recommendedStyle: 'textbook_diagram_2d',
    text: 'Một bể thử nghiệm thủy lực hình hộp chữ nhật chứa nước trong suốt gắn hệ trục Oxyz: mặt phẳng (Oxy) là mặt nước yên tĩnh, tại vị trí C(a;b;c) trên mặt nước có một phao cảm biến màu cam được giữ cố định bởi hai dây cáp căng thẳng nối xuống hai móc neo A, B dưới đáy bể.'
  },
  {
    title: 'Mái nhà kho hình bình hành trong không gian Oxyz',
    icon: '🏠',
    category: 'oxyz_3d',
    subject: 'Toán 12 - Tọa độ Oxyz & Hình học không gian',
    recommendedStyle: 'textbook_diagram_2d',
    text: 'Trong hệ trục tọa độ Oxyz (gốc O trùng A), một mái nhà kho hình bình hành ABCD tô màu xanh dương nhạt nghiêng xuống phía dưới: điểm B hạ vuông góc lên tia Ox tại I (ký hiệu góc vuông tại I), điểm D hạ vuông góc lên tia Oy tại K (ký hiệu góc vuông tại K). Vẽ đầy đủ trục Ox, Oy, Oz có mũi tên, nhãn O ≡ A, I, K, B, C, D và nét liền/đứt chuẩn Oxyz.'
  },

  // --- NHÓM 2: HÀM SỐ & ĐỒ THỊ THỰC TẾ ---
  {
    title: 'Tàu hỏng động cơ trôi dạt trên biển (Song song Ảnh + Đồ thị)',
    icon: '⛵',
    category: 'calculus_2d',
    subject: 'Toán 12 - Tiệm cận xiên & Khoảng cách cực trị',
    recommendedStyle: 'dual_panel_exam',
    text: 'Con tàu bị hỏng động cơ đang trôi dạt trên biển theo nhánh đồ thị (C) trên hệ trục Oxy (trục Ox chỉ hướng Đông, Oy chỉ hướng Bắc). Bố cục 2 khung: bên trái là ảnh chân thực con tàu giữa sóng biển; bên phải là đồ thị Oxy có nhánh đường cong (C), icon con tàu trên đường cong, la bàn Bắc-Nam-Đông-Tây, đường thẳng dải đá ngầm đi qua 2 phao A, B và tàu cứu hộ tại K.'
  },
  {
    title: 'Máng trượt công viên nước / Đường ray tàu lượn bậc ba',
    icon: '🎢',
    category: 'calculus_2d',
    subject: 'Toán 12 - Khảo sát hàm bậc ba thực tế',
    recommendedStyle: 'textbook_diagram_2d',
    text: 'Mặt cắt dọc của một máng trượt công viên nước (hoặc đường ray tàu lượn siêu tốc) gắn hệ trục Oxy: đường cong hàm số bậc ba màu đỏ nối từ sàn xuất phát A(0;5) xuống mặt nước hồ bơi B(10;0), có bậc thang leo lên ở bên trái, trụ đỡ thẳng đứng màu đỏ tại x = 4 và mặt nước xanh nhạt bên dưới.'
  },
  {
    title: 'Lát cắt ngọn núi & Thung lũng có tháp quan sát',
    icon: '⛰️',
    category: 'calculus_2d',
    subject: 'Toán 12 - Cực trị, độ dốc tiếp tuyến & tầm nhìn',
    recommendedStyle: 'textbook_diagram_2d',
    text: 'Lát cắt theo phương thẳng đứng của một ngọn đồi và thung lũng gắn hệ trục Oxy: đường cong địa hình tô màu xanh lá, đỉnh đồi A là cực đại, đáy thung lũng B là cực tiểu, trên sườn đồi tại x = 1 dựng một tháp quan sát thẳng đứng cao 9m và góc trên phải có mặt trời vàng.'
  },
  {
    title: 'Vòng quay Mặt Trời 50m & Tòa nhà xung quanh',
    icon: '🎡',
    category: 'calculus_2d',
    subject: 'Toán 11 & 12 - Hàm số lượng giác thực tế',
    recommendedStyle: 'textbook_diagram_2d',
    text: 'Vòng quay Mặt Trời khổng lồ bán kính R = 50m đặt ở độ cao trục 55m so với mặt đất, hai bên là các tòa nhà cao tầng có độ cao 75m che khuất tầm nhìn phía dưới. Vẽ đường nét đứt ngang mức 75m đánh dấu vùng cabin có thể ngắm trọn vẹn toàn cảnh thành phố và ghi chú "12 phút / vòng".'
  },
  {
    title: 'Bản đồ quy hoạch Bờ sông (C) & Tuyến quốc lộ d',
    icon: '🗺️',
    category: 'calculus_2d',
    subject: 'Toán 12 - Khoảng cách ngắn nhất giữa đồ thị và đường thẳng',
    recommendedStyle: 'textbook_diagram_2d',
    text: 'Bản đồ quy hoạch khu du lịch gắn hệ trục Oxy (1 đơn vị = 1 km): bên trái là dòng sông uốn lượn xanh dương có bờ sông là đồ thị (C) và chiếc thuyền nhỏ; giữa là bãi cỏ xanh có cây cối; bên phải là tuyến đường quốc lộ d chạy thẳng có xe ô tô và các ngôi nhà mái đỏ.'
  },
  {
    title: 'Tháp giải nhiệt nhà máy điện (Ảnh thật + Hypebol)',
    icon: '🏭',
    category: 'calculus_2d',
    subject: 'Toán 12 - Đường Hypebol & Tiệm cận xiên',
    recommendedStyle: 'dual_panel_exam',
    text: 'Tháp giải nhiệt nhà máy điện có mặt cắt dọc dạng Hypebol. Bố cục 2 khung đặt cạnh nhau: bên trái là ảnh chụp thực tế các tháp giải nhiệt bê tông khổng lồ tỏa hơi nước lên bầu trời xanh; bên phải là đồ thị Hypebol (H) trên hệ trục Oxy với nhánh góc phần tư thứ nhất tô đậm.'
  },
  {
    title: 'Cắt 4 góc tấm bìa gấp hộp chữ nhật không nắp',
    icon: '📦',
    category: 'calculus_2d',
    subject: 'Toán 12 - Ứng dụng Đạo hàm tối ưu Thể tích',
    recommendedStyle: 'textbook_diagram_2d',
    text: 'Từ một tấm bìa hình chữ nhật có kích thước 80 cm x 50 cm, cắt bỏ bốn hình vuông cạnh x ở bốn góc rồi gấp lại thành hộp chữ nhật không nắp. Vẽ 2 hình xếp ngang: bên trái là hình trải phẳng ghi kích thước 80 cm, 50 cm, cạnh x và 4 góc gạch chéo; bên phải là hình hộp 3D tô xanh nhạt.'
  },
  {
    title: 'Gấp hộp chóp cụt từ tấm vuông (8 dm → đáy 3 dm)',
    icon: '📐',
    category: 'calculus_2d',
    subject: 'Toán 12 - Cực trị Hình học không gian (Chuẩn đề thi)',
    recommendedStyle: 'textbook_diagram_2d',
    text: 'Từ một tấm tôn hình vuông A\'B\'C\'D\' có cạnh bằng 8 dm, người ta cắt bỏ bốn phần ở bốn góc với độ dài cạnh cắt là x dm để gập lại thành hộp chóp cụt tứ giác đều đáy ABCD cạnh 3 dm. Vẽ 3 hình xếp ngang theo đúng trình tự từ tấm tôn ban đầu -> sau khi cắt -> hình chóp cụt 3D hoàn chỉnh.'
  },

  // --- NHÓM 3: INFOGRAPHIC, QUY TRÌNH & XÁC SUẤT - TỔ HỢP ---
  {
    title: 'Infographic Tăng trưởng dân số 2 thành phố A & B',
    icon: '🏙️',
    category: 'infographic_prob',
    subject: 'Toán 12 - Lãi kép & Bất phương trình mũ',
    recommendedStyle: 'flat_vector',
    text: 'Infographic so sánh 2 khung đặt cạnh nhau: khung xanh dương "Thành phố A" (tòa nhà hiện đại, cây xanh, icon dân số 1,8 triệu người năm 2026, +1,2% mỗi năm); khung cam "Thành phố B" (đô thị đang phát triển, 1,5 triệu người năm 2026, +2,5% mỗi năm). Phía dưới là trục thời gian từ 2026 đến dấu hỏi chấm "?" màu đỏ.'
  },
  {
    title: 'Quy trình 3 bước Phun thuốc trừ sâu & Cách ly an toàn',
    icon: '🥬',
    category: 'infographic_prob',
    subject: 'Toán 12 - Hàm số mũ phân hủy sinh học',
    recommendedStyle: 'flat_vector',
    text: 'Infographic giáo dục gồm 3 khung nối tiếp bằng mũi tên: (1) "Vừa phun thuốc" - người nông dân đeo khẩu trang phun thuốc lên luống rau xanh; (2) "Chờ một thời gian" - biểu tượng lịch và đồng hồ cát; (3) "Thu hoạch an toàn" - rổ rau xanh tươi sạch có dấu tích xanh, phía trên có biểu đồ dư lượng giảm dần.'
  },
  {
    title: 'Quy trình 3 bước Uốn khung kẽm thành Tam giác & Bán nguyệt',
    icon: '✂️',
    category: 'infographic_prob',
    subject: 'Toán 12 - Tối ưu tổng diện tích từ sợi dây',
    recommendedStyle: 'textbook_diagram_2d',
    text: 'Sơ đồ quy trình 3 bước trên nền sạch: Bước 1 là khung kẽm hình chữ nhật và chiếc kéo cắt thành sợi dây thẳng; Bước 2 là uốn một đoạn thành tam giác đều màu xanh nhạt; Bước 3 là uốn đoạn còn lại thành hình bán nguyệt màu vàng nhạt có đường kính khép kín.'
  },
  {
    title: 'Cú đánh bida a băng trên bàn bida phăng',
    icon: '🎱',
    category: 'infographic_prob',
    subject: 'Toán 12 - Hình học phẳng & Phản xạ đối xứng',
    recommendedStyle: 'textbook_diagram_2d',
    text: 'Góc nhìn từ trên cao xuống một bàn bida chữ nhật ABKE: bi chủ màu đỏ tại K lăn thẳng theo mũi tên nét đứt chạm băng AB tại điểm H rồi bật ngược lại tiếp xúc cùng lúc với hai viên bi xanh đứng yên tâm I và J nằm gần cạnh AE. Góc dưới phải vẽ bàn tay cầm cơ bida chuẩn bị đánh.'
  },
  {
    title: 'Lưới ô vuông Robot di chuyển tránh 3 khu trưng bày',
    icon: '🤖',
    category: 'infographic_prob',
    subject: 'Toán 11 & 12 - Đếm lộ trình tổ hợp trên lưới',
    recommendedStyle: 'textbook_diagram_2d',
    text: 'Lưới ô vuông tọa độ từ O(0;0) đến E(7;6) nền trắng đường kẻ mảnh, trên lưới tô màu xám nhạt 3 khu vực chữ nhật liền khối (Khu A 1x2, Khu B 2x1, Khu C 1x3) có đánh dấu gạch chéo đỏ tại 4 đoạn lối đi nội bộ bị khóa e₁, e₂, e₃, e₄. Phía dưới có mũi tên chú thích hướng "Sang phải" và "Đi lên".'
  },
  {
    title: 'Hồ nước 4 lá sen & Con ếch nhảy ngẫu nhiên',
    icon: '🐸',
    category: 'infographic_prob',
    subject: 'Toán 11 & 12 - Xác suất chuyển trạng thái (Markov)',
    recommendedStyle: 'flat_vector',
    text: 'Hình minh họa góc nhìn từ trên xuống một hồ nước hình tròn xanh ngọc có 4 chiếc lá sen xanh đánh số 1, 2, 3, 4 xếp cân đối xung quanh. Trên lá sen số 1 có một chú ếch xanh dễ thương, kèm các mũi tên nét đứt hướng về 3 lá sen còn lại.'
  },
];

export default function MathIllustrationView({ apiKey, model }: Props) {
  const [problemText, setProblemText] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<MathCategory>('all');
  const [mathStyle, setMathStyle] = useState<MathStyleId>('realistic_3d');
  const [aspectRatio, setAspectRatio] = useState<'landscape_16_9' | 'standard_4_3' | 'square_1_1'>('landscape_16_9');
  const [includeDimensionLines, setIncludeDimensionLines] = useState(true);

  // Kết quả Prompt
  const [designConcept, setDesignConcept] = useState('');
  const [promptVi, setPromptVi] = useState('');
  const [promptEn, setPromptEn] = useState('');

  // State quá trình
  const [isGenerating, setIsGenerating] = useState(false);
  const [error, setError] = useState('');
  const [copiedVi, setCopiedVi] = useState(false);
  const [copiedEn, setCopiedEn] = useState(false);

  const filteredPresets =
    selectedCategory === 'all'
      ? MATH_PRESETS
      : MATH_PRESETS.filter((p) => p.category === selectedCategory);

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

    try {
      let styleDesc = '';
      if (mathStyle === 'realistic_3d') {
        styleDesc = 'PHONG CÁCH 3D CHÂN THỰC (Photorealistic / Cinematic Photography): Bối cảnh ngoài đời thực chân thực, ánh sáng ban ngày tự nhiên, sắc nét từng chi tiết vật thể, chiều sâu trường ảnh (depth of field) chuẩn mực.';
      } else if (mathStyle === 'technical_blueprint') {
        styleDesc = 'PHONG CÁCH BẢN VẼ KỸ THUẬT SƯ PHẠM (Architectural / Engineering Blueprint): Tông màu xanh navy kỹ thuật hoặc giấy can kẻ ô ly, có các đường nét phác họa kiến trúc thanh mảnh, mũi tên đo kích thước rõ ràng, khoa học.';
      } else if (mathStyle === 'flat_vector') {
        styleDesc = 'PHONG CÁCH ĐỒ HỌA PHẲNG HIỆN ĐẠI (Modern Flat Vector / Infographic): Màu sắc tươi sáng, bố cục chia khung hoặc các bước trực quan, rất phù hợp chèn vào slide bài giảng PowerPoint hoặc đề kiểm tra.';
      } else if (mathStyle === 'dual_panel_exam') {
        styleDesc = 'PHONG CÁCH SONG SONG 2 KHUNG ĐỀ THI (Split-Screen Real Photo + Mathematical Diagram): Chia ảnh làm 2 phần đặt cạnh nhau cân đối — một bên là hình ảnh/render 3D chân thực của sự vật ngoài đời thực, bên còn lại là sơ đồ hình học không gian Oxyz hoặc đồ thị Oxy nền trắng sạch sẽ, nét vẽ thanh mảnh, có ký hiệu điểm và nét khuất đứt.';
      } else if (mathStyle === 'textbook_diagram_2d') {
        styleDesc = 'PHONG CÁCH SƠ ĐỒ ĐỀ THI TOÁN CHUẨN SÁCH GIÁO KHOA (Clean Educational Exam Diagram): Nền trắng tinh khiết, đường nét vector đen/xanh dương sắc nét, tô mảng màu pastel nhẹ (xanh dương nhạt, vàng nhạt, xanh lá nhạt), hệ trục tọa độ Oxyz/Oxy và các đường dóng nét đứt chuẩn mực như trong bộ đề Tư Duy Toán Thực Tế.';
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
- YẾU TỐ HÌNH HỌC & ĐO ĐẠC: ${includeDimensionLines ? 'BẮT BUỘC chỉ đạo AI mô tả các đường dóng nét đứt (dashed guidelines), hệ trục tọa độ Ox/Oy/Oz (nếu có), các mũi tên đo kích thước khoảng cách, góc nâng/góc hạ hoặc vectơ lực một cách rõ ràng để học sinh dễ dàng liên hệ với công thức toán học.' : 'Tập trung vào cảnh quan thực tế sống động, không hiển thị các đường vẽ đo đạc.'}
- QUY TẮC CHỐNG LỖI AI VẼ TRANH: Hạn chế tối đa các đoạn văn bản dài hay chữ viết phức tạp lên ảnh vì AI dễ bị lỗi chính tả méo chữ. Chỉ tập trung vào phối cảnh, cấu trúc hình học của vật thể (tam giác vuông, parabol, hypebol, hình chóp cụt, lăng trụ, lưới ô vuông...), ánh sáng và bố cục tỷ lệ chuẩn xác.

HÃY XUẤT RA KẾT QUẢ ĐÚNG 3 PHẦN THEO ĐỊNH DẠNG SAU:

[PHẦN 1: Ý TƯỞNG BỐ CỤC TOÁN HỌC & SƯ PHẠM]
(Mô tả ngắn gọn bằng tiếng Việt: Bài toán thuộc chủ đề hình học/giải tích/xác suất nào, đối tượng trung tâm cần làm nổi bật, góc đặt máy ảnh (camera angle: góc nghiêng 3D, mặt cắt đứng 2D, góc nhìn từ trên cao hay bố cục 2 khung song song) và cách thể hiện bản chất toán học).

[PHẦN 2: CÂU LỆNH PROMPT TIẾNG VIỆT] (Dùng để copy dán trực tiếp vào Google Gemini, Canva Magic Media, ChatGPT):
(Một đoạn văn prompt tiếng Việt hoàn chỉnh, miêu tả chi tiết đối tượng, bối cảnh thực tế, ánh sáng, góc nhìn, tỷ lệ tương quan để AI tạo ra bức ảnh minh họa sư phạm tuyệt đẹp).

[PHẦN 3: CÂU LỆNH PROMPT TIẾNG ANH CHUYÊN NGHIỆP] (Dùng để copy dán vào Midjourney, DALL-E 3, Flux, Bing Image Creator):
(Đoạn prompt tiếng Anh tối ưu hóa đỉnh cao với các thuật ngữ chuyên ngành đồ họa: highly detailed mathematical real-world visualization, realistic perspective, architectural engineering precision, educational clarity, clean layout, 8k resolution, award-winning illustration ${arTag} --no distorted text, blurry labels, messy gibberish).`;

      const fullText = await callGeminiAI(promptToAi, model || 'gemini-3.8-flash');

      const part1Match = fullText.match(/\[PHẦN 1:?[^\]]*\]([\s\S]*?)(?=\[PHẦN 2|$)/i);
      const part2Match = fullText.match(/\[PHẦN 2:?[^\]]*\]([\s\S]*?)(?=\[PHẦN 3|$)/i);
      const part3Match = fullText.match(/\[PHẦN 3:?[^\]]*\]([\s\S]*?)$/i);

      setDesignConcept(part1Match ? part1Match[1].trim() : '');
      const vi = part2Match ? part2Match[1].trim() : fullText.trim();
      const en = part3Match ? part3Match[1].trim() : '';

      setPromptVi(vi);
      setPromptEn(en);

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
      <div className="bg-white dark:bg-slate-800 p-5 rounded-3xl border border-slate-200 dark:border-slate-700 shadow-xs space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <span className="text-xs font-bold uppercase tracking-wider text-teal-700 dark:text-teal-400 bg-teal-50 dark:bg-teal-900/40 px-2.5 py-1 rounded-full border border-teal-200 dark:border-teal-800 flex items-center gap-1.5">
              <Compass className="w-3.5 h-3.5" />
              Kho Mẫu Bài Toán Thực Tế ({MATH_PRESETS.length} mẫu chuẩn GDPT 2018)
            </span>
          </div>
          <span className="text-[11px] text-slate-400">Bấm 1-Click để nạp đề bài &amp; phong cách gợi ý</span>
        </div>

        {/* Bộ lọc danh mục */}
        <div className="flex flex-wrap gap-1.5">
          {MATH_CATEGORIES.map((cat) => {
            const count =
              cat.id === 'all'
                ? MATH_PRESETS.length
                : MATH_PRESETS.filter((p) => p.category === cat.id).length;
            const active = selectedCategory === cat.id;
            return (
              <button
                key={cat.id}
                type="button"
                onClick={() => setSelectedCategory(cat.id)}
                className={`px-3 py-1 rounded-full text-[11px] font-semibold border transition cursor-pointer ${
                  active
                    ? 'bg-teal-600 text-white border-teal-600 shadow-xs'
                    : 'bg-slate-50 dark:bg-slate-900 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:border-teal-400'
                }`}
              >
                {cat.label} ({count})
              </button>
            );
          })}
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3 max-h-[420px] overflow-y-auto pr-1">
          {filteredPresets.map((preset, index) => (
            <button
              key={index}
              type="button"
              onClick={() => {
                setProblemText(preset.text);
                if (preset.recommendedStyle) {
                  setMathStyle(preset.recommendedStyle);
                }
                setError('');
              }}
              className="text-left p-3 rounded-2xl bg-slate-50 dark:bg-slate-900/60 border border-slate-200/80 dark:border-slate-700/80 hover:border-teal-400 dark:hover:border-teal-500 hover:bg-teal-50/40 dark:hover:bg-teal-950/20 transition group flex flex-col justify-between cursor-pointer"
            >
              <div>
                <div className="flex items-center gap-2 font-bold text-xs text-slate-800 dark:text-slate-200 group-hover:text-teal-600 dark:group-hover:text-teal-400">
                  <span className="text-base shrink-0">{preset.icon}</span>
                  <span className="line-clamp-1">{preset.title}</span>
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
              Nội Dung Đề Bài &amp; Phong Cách Vẽ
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
                className="text-[11px] text-slate-400 hover:text-slate-600 dark:hover:text-slate-300 cursor-pointer"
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

          {/* Chọn phong cách vẽ */}
          <div className="space-y-1.5">
            <label className="block text-xs font-bold text-slate-700 dark:text-slate-200">
              Phong cách tranh minh họa (6 phong cách)
            </label>
            <div className="grid grid-cols-2 gap-2">
              {[
                { id: 'dual_panel_exam', label: 'Song song 3D + Sơ đồ', sub: 'Ảnh thật kèm hình Oxyz/Oxy' },
                { id: 'textbook_diagram_2d', label: 'Sơ đồ Đề thi Chuẩn', sub: 'Nền trắng, nét mảnh pastel' },
                { id: 'realistic_3d', label: '3D Chân thực', sub: 'Ảnh chụp đời thực sắc nét' },
                { id: 'technical_blueprint', label: 'Bản vẽ Kỹ thuật', sub: 'Blueprint có thước đo & góc' },
                { id: 'flat_vector', label: 'Đồ họa Phẳng', sub: 'Infographic / Slide hiện đại' },
                { id: 'pixar_3d', label: 'Hoạt hình 3D Pixar', sub: 'Sinh động, thân thiện học sinh' },
              ].map(st => (
                <button
                  key={st.id}
                  type="button"
                  onClick={() => setMathStyle(st.id as MathStyleId)}
                  className={`p-2.5 rounded-xl text-left border transition cursor-pointer ${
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
                  className={`p-2 rounded-xl text-center border transition cursor-pointer ${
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
              <span>Vẽ kèm hệ trục Oxyz/Oxy, đường dóng kích thước &amp; góc α</span>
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
                <span>AI đang phân tích bài toán &amp; viết prompt...</span>
              </>
            ) : (
              <>
                <Sparkles className="w-4 h-4" />
                <span>TẠO CÂU LỆNH PROMPT AI MINH HỌA</span>
              </>
            )}
          </button>
        </div>

        {/* CỘT PHẢI: KẾT QUẢ PROMPT */}
        <div className="lg:col-span-7 space-y-5">
          {promptVi || promptEn ? (
            <div className="space-y-5 animate-fade-in">
              
              {/* Phân tích cấu trúc sư phạm */}
              {designConcept && (
                <div className="bg-white dark:bg-slate-800 p-5 rounded-3xl border border-slate-200 dark:border-slate-700 shadow-xs">
                  <div className="flex items-center gap-2 text-teal-600 dark:text-teal-400 font-bold text-xs mb-2">
                    <Lightbulb className="w-4 h-4" />
                    <span>PHÂN TÍCH BỐ CỤC TOÁN HỌC &amp; SƯ PHẠM</span>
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
                <textarea
                  rows={6}
                  value={promptEn}
                  onChange={e => setPromptEn(e.target.value)}
                  className="w-full p-3.5 rounded-xl bg-slate-900 text-slate-100 font-mono text-xs leading-relaxed border border-slate-800 focus:outline-none focus:ring-2 focus:ring-indigo-500 resize-y"
                />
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
                <textarea
                  rows={6}
                  value={promptVi}
                  onChange={e => setPromptVi(e.target.value)}
                  className="w-full p-3.5 rounded-xl bg-slate-50 dark:bg-slate-900 text-slate-700 dark:text-slate-300 text-xs leading-relaxed border border-slate-200 dark:border-slate-700 focus:outline-none focus:ring-2 focus:ring-teal-500 resize-y"
                />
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
