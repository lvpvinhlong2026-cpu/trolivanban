/**
 * Tiện ích xử lý, làm sạch và xuất ảnh PNG/SVG cho hình vẽ toán học vector (SVG).
 */

/**
 * Trích xuất đoạn mã <svg>...</svg> hợp lệ từ phản hồi của AI.
 */
export function extractSvgFromText(rawText: string): string {
  if (!rawText) return '';
  // Loại bỏ markdown code fence nếu có
  const cleaned = rawText
    .replace(/```(?:svg|xml|html)?\s*/gi, '')
    .replace(/```/g, '')
    .trim();

  const match = cleaned.match(/<svg[\s\S]*?<\/svg>/i);
  if (!match) return '';

  let svg = match[0];
  // Đảm bảo có xmlns để render được qua Image / Blob
  if (!/xmlns\s*=/i.test(svg)) {
    svg = svg.replace(/<svg/i, '<svg xmlns="http://www.w3.org/2000/svg"');
  }
  return svg;
}

/**
 * Chuyển chuỗi SVG thành Blob PNG độ phân giải cao (mặc định 3x) trên nền trắng.
 */
export async function svgToPngBlob(svgCode: string, scale = 3): Promise<Blob> {
  const parser = new DOMParser();
  const doc = parser.parseFromString(svgCode, 'image/svg+xml');
  const svgEl = doc.querySelector('svg');
  if (!svgEl) {
    throw new Error('Mã SVG không hợp lệ.');
  }

  let width = parseFloat(svgEl.getAttribute('width') || '0');
  let height = parseFloat(svgEl.getAttribute('height') || '0');

  if (!width || !height) {
    const viewBox = svgEl.getAttribute('viewBox');
    if (viewBox) {
      const parts = viewBox.trim().split(/[\s,]+/).map(Number);
      if (parts.length === 4 && parts[2] > 0 && parts[3] > 0) {
        width = parts[2];
        height = parts[3];
      }
    }
  }

  if (!width || !height) {
    width = 900;
    height = 360;
  }

  // Gán width/height rõ ràng để trình duyệt rasterize đúng kích thước
  svgEl.setAttribute('width', String(width));
  svgEl.setAttribute('height', String(height));
  if (!svgEl.getAttribute('xmlns')) {
    svgEl.setAttribute('xmlns', 'http://www.w3.org/2000/svg');
  }

  const serialized = new XMLSerializer().serializeToString(svgEl);
  const svgBlob = new Blob([serialized], { type: 'image/svg+xml;charset=utf-8' });
  const url = URL.createObjectURL(svgBlob);

  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const image = new Image();
      image.onload = () => resolve(image);
      image.onerror = () => reject(new Error('Không thể chuyển SVG sang ảnh PNG.'));
      image.src = url;
    });

    const canvas = document.createElement('canvas');
    canvas.width = Math.round(width * scale);
    canvas.height = Math.round(height * scale);

    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Không khởi tạo được Canvas.');

    // Nền trắng chuẩn in ấn đề thi
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.scale(scale, scale);
    ctx.drawImage(img, 0, 0, width, height);

    const pngBlob = await new Promise<Blob | null>(resolve =>
      canvas.toBlob(resolve, 'image/png', 1.0)
    );
    if (!pngBlob) throw new Error('Lỗi xuất file PNG.');
    return pngBlob;
  } finally {
    URL.revokeObjectURL(url);
  }
}

/**
 * Tải xuống file PNG nét cao từ mã SVG.
 */
export async function downloadPngFromSvg(svgCode: string, filename = 'hinh-toan-de-thi.png'): Promise<void> {
  const blob = await svgToPngBlob(svgCode, 3);
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

/**
 * Tải xuống file SVG vector gốc.
 */
export function downloadSvgFile(svgCode: string, filename = 'hinh-toan-de-thi.svg'): void {
  const blob = new Blob([svgCode], { type: 'image/svg+xml;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

/**
 * Sao chép ảnh PNG vào Clipboard để dán trực tiếp (Ctrl+V) vào Microsoft Word.
 */
export async function copySvgAsPngToClipboard(svgCode: string): Promise<void> {
  if (!navigator.clipboard || typeof ClipboardItem === 'undefined') {
    throw new Error('Trình duyệt không hỗ trợ sao chép ảnh trực tiếp. Vui lòng dùng nút Tải ảnh PNG.');
  }
  const pngBlob = await svgToPngBlob(svgCode, 3);
  await navigator.clipboard.write([
    new ClipboardItem({ 'image/png': pngBlob })
  ]);
}

/**
 * Tạo prompt chuyên sâu để AI vẽ hình học đề thi chuẩn bằng SVG Vector.
 * Tối ưu cho 5 nhóm bài toán thực tế GDPT 2018 (Cắt ghép 2D-3D, Đường đi tối ưu, Oxyz, Vật lý/Vector, Hình không gian có vật thể).
 */
export function buildExamSvgPrompt(problemText: string, hasImage: boolean): string {
  return `Bạn là Chuyên gia Vẽ Hình Đề Thi Toán Học (tương đương LaTeX TikZ / GeoGebra 2D-3D) cho đề thi THPT & THCS Việt Nam (GDPT 2018).

NHIỆM VỤ: Phân tích bài toán thực tế dưới đây${hasImage ? ' (kết hợp quan sát kỹ hình ảnh đính kèm nếu có)' : ''} và vẽ ra MỘT mã SVG Vector hoàn chỉnh, sắc nét, chuẩn mực sách giáo khoa / đề thi.

NỘI DUNG BÀI TOÁN:
"""
${problemText || 'Hãy vẽ lại chính xác hình học trong ảnh đính kèm dưới dạng SVG vector chuẩn đề thi.'}
"""

QUY TẮC KỸ THUẬT SVG BẮT BUỘC (CHUẨN TIKZ / SÁCH GIÁO KHOA):
1. Khung & Nền:
   - Đặt viewBox phù hợp (ví dụ: viewBox="0 0 900 320" nếu bài toán có 2-3 giai đoạn xếp ngang như: hình trải phẳng -> hình gấp -> hình 3D; hoặc viewBox="0 0 620 380" cho 1 hình đơn / bản đồ / Oxyz).
   - Luôn có <rect x="0" y="0" width="100%" height="100%" fill="#ffffff"/> ở đầu để nền trắng sạch.
2. Định nghĩa <defs> chuẩn:
   - Pattern sọc chéo (crosshatch) cho vùng cắt bỏ:
     <pattern id="crosshatch" width="6" height="6" patternUnits="userSpaceOnUse">
       <path d="M 0 0 L 6 6 M 6 0 L 0 6" stroke="#1e293b" stroke-width="0.9"/>
     </pattern>
   - Pattern vân sợi dây / vật liệu (nếu có dây thừng/thanh):
     <pattern id="ropePattern" width="8" height="8" patternUnits="userSpaceOnUse">
       <rect width="8" height="8" fill="#78350f"/>
       <path d="M 0 8 L 8 0" stroke="#451a03" stroke-width="1.5"/>
     </pattern>
   - Marker mũi tên đen (cho trục Oxyz, vector chuyển động, đường đi):
     <marker id="arrowEnd" markerWidth="7" markerHeight="7" refX="6" refY="3.5" orient="auto">
       <path d="M0,1 L6,3.5 L0,6 Z" fill="#0f172a"/>
     </marker>
     <marker id="arrowStart" markerWidth="7" markerHeight="7" refX="1" refY="3.5" orient="auto">
       <path d="M6,1 L0,3.5 L6,6 Z" fill="#0f172a"/>
     </marker>
   - Marker mũi tên đỏ (cho vector lực P, F, vận tốc):
     <marker id="arrowRed" markerWidth="8" markerHeight="8" refX="6" refY="3.5" orient="auto">
       <path d="M0,1 L6,3.5 L0,6 Z" fill="#dc2626"/>
     </marker>
3. Quy chuẩn nét vẽ & màu sắc sư phạm (Pastel TikZ):
   - Nét liền chính: stroke="#0f172a" stroke-width="1.8" stroke-linejoin="round" stroke-linecap="round" fill="none"
   - Nét đứt (cạnh khuất 3D, đường cao, đường dóng vuông góc, quỹ đạo trước đó): stroke="#0f172a" stroke-width="1.5" stroke-dasharray="6,4" fill="none"
   - Nét cắt màu đỏ (vết cắt dây/bìa): stroke="#dc2626" stroke-width="1.6" stroke-dasharray="5,4"
   - Màu tô phân biệt hình (pastel nhẹ, dễ in ấn):
     + Hình tròn / mặt phẳng nghiêng / mái nhà: fill="#e0f2fe" stroke="#1d4ed8" (xanh dương nhạt)
     + Hình vuông / vùng đối chiếu: fill="#ffedd5" stroke="#dc2626" (cam nhạt)
     + Đáy hình khối 3D nổi bật: fill="#b8b8ff" fill-opacity="0.65" (xanh tím nhạt)
     + Mặt đất / bãi cỏ (nếu có): dải mỏng bên dưới fill="#dcfce7" hoặc "#ecfccb"
   - Điểm đỉnh & Ký hiệu hình học:
     + Chấm tròn tại các đỉnh quan trọng: <circle cx="..." cy="..." r="2.8" fill="#0f172a"/> (hoặc #ec4899 nếu là điểm đặc biệt như tổ kiến, mục tiêu).
     + Ký hiệu góc vuông tại chân đường vuông góc: vẽ 2 đoạn nhỏ vuông góc (cỡ 8x8 px).
     + Cung tròn góc (như 30°, 42°): vẽ bằng <path d="M ... A ..."/> mảnh và ghi số đo góc bên cạnh.
     + Nếu có bờ biển/mặt nước: vẽ 2-3 đường nét đứt song song bên dưới đường bờ kèm chữ "Biển" / "Sông".
4. Vật thể thực tế kết hợp hình học (nếu đề bài nhắc đến):
   - Nếu đề có máy bay, con kiến, cầu trượt + thang, ô tô, tàu thủy, người quan sát: hãy vẽ biểu tượng vector 2D gọn gàng, sạch sẽ (dùng <path>, <ellipse>, <rect>, <polygon> đơn giản, màu sắc hài hòa) đặt đúng vị trí toán học (ví dụ: mũi máy bay tại điểm A hướng về B, C; con kiến nhỏ tại đỉnh A' và D; cầu thang + máng trượt tạo góc 30°).
5. Nhãn chữ & Ký hiệu Toán học:
   - Dùng font-family="Times New Roman, Georgia, serif" cỡ 15px - 18px, fill="#0f172a".
   - Tên điểm (A, B, C, D, A', B', C', D', O, x, y, z, S, P...) dùng font-style="italic".
   - Chỉ số dưới (S₁, S₂ hoặc S<tspan dy="4" font-size="11">1</tspan>): dùng <tspan> gọn đẹp.
   - Ký hiệu vector (như P⃗): đặt chữ P nghiêng và vẽ 1 mũi tên nhỏ nằm ngang phía trên chữ P.
   - Số đo và đơn vị (3 dm, 8 dm, 12 dm, 30°, 4 m...): dùng font-style="normal".
   - Đặt nhãn lệch nhẹ ra ngoài đỉnh/cạnh, tuyệt đối KHÔNG đè lên đường thẳng.
6. Tính toán tọa độ chính xác bằng toán học trước khi viết thẻ SVG để các đỉnh, đường vuông góc, cung góc khớp khít 100%.

CHỈ TRẢ VỀ DUY NHẤT KHỐI MÃ SVG BẮT ĐẦU BẰNG <svg ...> VÀ KẾT THÚC BẰNG </svg> (không giải thích dài dòng).`;
}

/**
 * Tạo prompt chỉnh sửa nhanh mã SVG hiện có theo yêu cầu người dùng.
 */
export function buildRefineSvgPrompt(currentSvg: string, editInstruction: string): string {
  return `Bạn là Chuyên gia SVG Toán học. Hãy chỉnh sửa mã SVG dưới đây theo đúng yêu cầu của giáo viên, giữ nguyên cấu trúc và chất lượng chuẩn đề thi.

YÊU CẦU CHỈNH SỬA:
"${editInstruction}"

MÃ SVG HIỆN TẠI:
${currentSvg}

CHỈ TRẢ VỀ DUY NHẤT MÃ SVG ĐÃ CẬP NHẬT (<svg ...>...</svg>).`;
}
