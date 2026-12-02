export type WordAlignment = 'left' | 'center' | 'right' | 'justify';

export interface WordRoleStyle {
  roleId: string;
  label: string;
  description?: string;
  fontName: string;
  fontSizePt: number;
  bold?: boolean;
  italic?: boolean;
  underline?: boolean;
  uppercase?: boolean;
  color?: string;
  alignment: WordAlignment;
  lineSpacing?: number; // e.g. 1.15, 1.5
  spaceBeforePt?: number;
  spaceAfterPt?: number;
  firstLineIndentCm?: number;
  leftIndentCm?: number;
}

export interface WordPageSetup {
  pageSize?: 'A4' | 'Letter';
  marginTopMm: number;
  marginRightMm: number;
  marginBottomMm: number;
  marginLeftMm: number;
}

export interface WordTemplateProfile {
  id: string;
  name: string;
  description: string;
  sourceFileName?: string;
  createdAt: string;
  pageSetup: WordPageSetup;
  roles: WordRoleStyle[];
}

export interface ExtractedDocxParagraph {
  index: number;
  text: string;
  inTable: boolean;
  fontName?: string;
  fontSizePt?: number;
  bold?: boolean;
  italic?: boolean;
  underline?: boolean;
  alignment?: WordAlignment;
  lineSpacing?: number;
  spaceBeforePt?: number;
  spaceAfterPt?: number;
  firstLineIndentCm?: number;
}

export interface ExtractedDocxTemplate {
  pageSetup: WordPageSetup;
  paragraphs: ExtractedDocxParagraph[];
}

export const BUILTIN_WORD_TEMPLATES: WordTemplateProfile[] = [
  {
    id: 'preset_nd30_2020',
    name: 'Hành chính chuẩn NĐ 30/2020/NĐ-CP',
    description:
      'Chuẩn văn bản hành chính Việt Nam: Times New Roman, A4 (trên/dưới 20mm, trái 30mm, phải 15mm), Quốc hiệu 12-13pt, nội dung 13-14pt.',
    createdAt: '2026-01-01T00:00:00.000Z',
    pageSetup: {
      pageSize: 'A4',
      marginTopMm: 20,
      marginRightMm: 15,
      marginBottomMm: 20,
      marginLeftMm: 30,
    },
    roles: [
      {
        roleId: 'co_quan_chu_quan',
        label: 'Cơ quan chủ quản',
        description: 'Tên cơ quan cấp trên trực tiếp (in hoa, cỡ 12-13)',
        fontName: 'Times New Roman',
        fontSizePt: 12,
        bold: false,
        uppercase: true,
        alignment: 'center',
        lineSpacing: 1.15,
        spaceBeforePt: 0,
        spaceAfterPt: 0,
      },
      {
        roleId: 'co_quan_ban_hanh',
        label: 'Cơ quan ban hành',
        description: 'Tên cơ quan/trường ban hành văn bản (in hoa, đậm)',
        fontName: 'Times New Roman',
        fontSizePt: 12,
        bold: true,
        uppercase: true,
        alignment: 'center',
        lineSpacing: 1.15,
        spaceBeforePt: 0,
        spaceAfterPt: 2,
      },
      {
        roleId: 'quoc_hieu',
        label: 'Quốc hiệu',
        description: 'CỘNG HÒA XÃ HỘI CHỦ NGHĨA VIỆT NAM',
        fontName: 'Times New Roman',
        fontSizePt: 12,
        bold: true,
        uppercase: true,
        alignment: 'center',
        lineSpacing: 1.15,
        spaceBeforePt: 0,
        spaceAfterPt: 0,
      },
      {
        roleId: 'tieu_ngu',
        label: 'Tiêu ngữ',
        description: 'Độc lập - Tự do - Hạnh phúc',
        fontName: 'Times New Roman',
        fontSizePt: 13,
        bold: true,
        alignment: 'center',
        lineSpacing: 1.15,
        spaceBeforePt: 0,
        spaceAfterPt: 6,
      },
      {
        roleId: 'so_ky_hieu',
        label: 'Số và ký hiệu',
        description: 'Số: .../..., V/v...',
        fontName: 'Times New Roman',
        fontSizePt: 13,
        bold: false,
        alignment: 'center',
        lineSpacing: 1.15,
        spaceBeforePt: 0,
        spaceAfterPt: 6,
      },
      {
        roleId: 'dia_danh_ngay',
        label: 'Địa danh, ngày tháng',
        description: '..., ngày ... tháng ... năm ...',
        fontName: 'Times New Roman',
        fontSizePt: 13,
        italic: true,
        alignment: 'right',
        lineSpacing: 1.15,
        spaceBeforePt: 0,
        spaceAfterPt: 6,
      },
      {
        roleId: 'ten_loai_van_ban',
        label: 'Tên loại văn bản',
        description: 'THÔNG BÁO / TỜ TRÌNH / QUYẾT ĐỊNH / KẾ HOẠCH',
        fontName: 'Times New Roman',
        fontSizePt: 14,
        bold: true,
        uppercase: true,
        alignment: 'center',
        lineSpacing: 1.15,
        spaceBeforePt: 6,
        spaceAfterPt: 2,
      },
      {
        roleId: 'trich_yeu',
        label: 'Trích yếu nội dung',
        description: 'Dòng mô tả ngắn gọn nội dung văn bản ngay dưới tên loại',
        fontName: 'Times New Roman',
        fontSizePt: 14,
        bold: true,
        alignment: 'center',
        lineSpacing: 1.15,
        spaceBeforePt: 0,
        spaceAfterPt: 10,
      },
      {
        roleId: 'muc_lon',
        label: 'Đề mục lớn (I, II, Điều...)',
        description: 'Các mục lớn hoặc Điều 1, Điều 2...',
        fontName: 'Times New Roman',
        fontSizePt: 14,
        bold: true,
        alignment: 'left',
        lineSpacing: 1.15,
        spaceBeforePt: 6,
        spaceAfterPt: 4,
        firstLineIndentCm: 1.0,
      },
      {
        roleId: 'muc_nho',
        label: 'Đề mục nhỏ (1., 2., a), b)...)',
        description: 'Các tiểu mục bên trong',
        fontName: 'Times New Roman',
        fontSizePt: 14,
        bold: true,
        alignment: 'justify',
        lineSpacing: 1.15,
        spaceBeforePt: 4,
        spaceAfterPt: 3,
        firstLineIndentCm: 1.0,
      },
      {
        roleId: 'noi_dung',
        label: 'Nội dung chính',
        description: 'Đoạn văn bản nội dung thông thường',
        fontName: 'Times New Roman',
        fontSizePt: 14,
        bold: false,
        alignment: 'justify',
        lineSpacing: 1.15,
        spaceBeforePt: 0,
        spaceAfterPt: 6,
        firstLineIndentCm: 1.0,
      },
      {
        roleId: 'chuc_vu_ky',
        label: 'Chức vụ người ký',
        description: 'HIỆU TRƯỞNG / GIÁM ĐỐC / TM. ...',
        fontName: 'Times New Roman',
        fontSizePt: 13,
        bold: true,
        uppercase: true,
        alignment: 'center',
        lineSpacing: 1.15,
        spaceBeforePt: 12,
        spaceAfterPt: 36,
      },
      {
        roleId: 'nguoi_ky',
        label: 'Họ tên người ký',
        description: 'Tên người ký ở cuối văn bản',
        fontName: 'Times New Roman',
        fontSizePt: 14,
        bold: true,
        alignment: 'center',
        lineSpacing: 1.15,
        spaceBeforePt: 0,
        spaceAfterPt: 0,
      },
      {
        roleId: 'noi_nhan',
        label: 'Nơi nhận',
        description: 'Nơi nhận và danh sách đơn vị nhận',
        fontName: 'Times New Roman',
        fontSizePt: 11,
        italic: true,
        alignment: 'left',
        lineSpacing: 1.1,
        spaceBeforePt: 0,
        spaceAfterPt: 2,
      },
    ],
  },
  {
    id: 'preset_de_thi_chuan',
    name: 'Đề thi & Kiểm tra chuẩn (Times New Roman 12pt)',
    description:
      'Định dạng đề thi trắc nghiệm/tự luận: A4 lề gọn (15mm), Times New Roman 12pt, câu hỏi đậm đầu dòng.',
    createdAt: '2026-01-01T00:00:00.000Z',
    pageSetup: {
      pageSize: 'A4',
      marginTopMm: 15,
      marginRightMm: 15,
      marginBottomMm: 15,
      marginLeftMm: 20,
    },
    roles: [
      {
        roleId: 'tieu_de_de_thi',
        label: 'Tiêu đề đề thi',
        description: 'ĐỀ KIỂM TRA / KỲ THI...',
        fontName: 'Times New Roman',
        fontSizePt: 13,
        bold: true,
        uppercase: true,
        alignment: 'center',
        lineSpacing: 1.15,
        spaceBeforePt: 0,
        spaceAfterPt: 4,
      },
      {
        roleId: 'phan_muc',
        label: 'Phần / Mục đề thi',
        description: 'PHẦN I. TRẮC NGHIỆM / PHẦN II. TỰ LUẬN...',
        fontName: 'Times New Roman',
        fontSizePt: 12,
        bold: true,
        uppercase: true,
        alignment: 'left',
        lineSpacing: 1.15,
        spaceBeforePt: 8,
        spaceAfterPt: 4,
      },
      {
        roleId: 'cau_hoi',
        label: 'Câu hỏi',
        description: 'Câu 1, Câu 2, Bài 1...',
        fontName: 'Times New Roman',
        fontSizePt: 12,
        bold: false,
        alignment: 'justify',
        lineSpacing: 1.15,
        spaceBeforePt: 4,
        spaceAfterPt: 2,
      },
      {
        roleId: 'dap_an',
        label: 'Các phương án A/B/C/D',
        description: 'Dòng chứa đáp án A. B. C. D.',
        fontName: 'Times New Roman',
        fontSizePt: 12,
        bold: false,
        alignment: 'left',
        lineSpacing: 1.15,
        spaceBeforePt: 0,
        spaceAfterPt: 3,
        leftIndentCm: 0.5,
      },
      {
        roleId: 'ghi_chu_het',
        label: 'Ghi chú / Hết đề',
        description: '--- HẾT --- hoặc lưu ý cho thí sinh',
        fontName: 'Times New Roman',
        fontSizePt: 12,
        bold: true,
        italic: true,
        alignment: 'center',
        lineSpacing: 1.15,
        spaceBeforePt: 8,
        spaceAfterPt: 4,
      },
    ],
  },
];
