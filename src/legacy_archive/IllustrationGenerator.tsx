import React, { useState } from 'react';
import { Image as ImageIcon, Loader2, Download, AlertCircle, Play, Lightbulb, Grid, Palette, Box, Upload, X } from 'lucide-react';

interface Props {
  apiKey: string;
  model: string;
}

export default function IllustrationGenerator({ apiKey, model }: Props) {
  const [problemText, setProblemText] = useState('');
  const [draftPrompt, setDraftPrompt] = useState('');
  
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [isDrawing, setIsDrawing] = useState(false);
  
  const [imageUrls, setImageUrls] = useState<string[]>([]);
  const [imageRetries, setImageRetries] = useState<number[]>([]); 
  const [imageLoadErrors, setImageLoadErrors] = useState<boolean[]>([]);
  const [error, setError] = useState('');
  const [finalAiPrompt, setFinalAiPrompt] = useState(''); 
  
  const [imageMode, setImageMode] = useState<'multi_images' | '2d_blend' | '3d_blend'>('multi_images');
  const [referenceImageBase64, setReferenceImageBase64] = useState<string | null>(null);

  const handleImageUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      const reader = new FileReader();
      reader.onloadend = () => {
        setReferenceImageBase64(reader.result as string);
      };
      reader.readAsDataURL(file);
    }
  };

  // Bước 1: Phân tích bối cảnh và đưa ra bản nháp (Tiếng Việt)
  const handleAnalyze = async () => {
    if (!problemText.trim()) {
      setError('Vui lòng nhập nội dung đề bài/từ khoá.');
      return;
    }
    if (!apiKey) {
      setError('Vui lòng cấu hình API Key ở góc trên cùng bên phải trước khi sử dụng.');
      return;
    }

    setIsAnalyzing(true);
    setError('');
    setImageUrls([]);
    setImageRetries([]);
    setImageLoadErrors([]);
    setDraftPrompt('');
    setFinalAiPrompt('');

    try {
      let systemPrompt = '';
      
      if (imageMode === 'multi_images') {
        systemPrompt = `Người dùng muốn tạo ảnh đố vui/minh họa cho khái niệm: "${problemText}".
Yêu cầu:
- Tuyệt đối tuân thủ nghiêm ngặt lấy kiến thức theo chương trình mới 2018 của bộ sách Kết nối tri thức và cuộc sống.
- Hãy nghĩ ra một ý tưởng dùng 2-3 hình ảnh/biểu tượng ĐƠN GIẢN xếp cạnh nhau sao cho khi ghép tên các hình ảnh đó lại thì tạo thành chữ đồng âm ĐÚNG TỪNG ÂM TIẾT trong tiếng Việt với khái niệm (ví dụ: "đạo hàm" -> đạo sĩ + hàm răng).
- Tuyệt đối KHÔNG dùng những từ sai dấu hoặc chệch âm (ví dụ: cấm dùng "quả đào + chiếc hòm" cho "đạo hàm"). KHÔNG dùng từ tiếng Anh.
- Hình ảnh cần sinh động, gần gũi với học sinh để dễ đoán chữ.
- BẮT BUỘC liệt kê thành từng dòng rõ ràng ĐÚNG ĐỊNH DẠNG SAU (không dùng tóm tắt tắt): 
"Biểu tượng 1: [Mô tả chi tiết hình ảnh 1]"
"Biểu tượng 2: [Mô tả chi tiết hình ảnh 2]"
- KHÔNG gộp chung các biểu tượng. Mỗi biểu tượng phải là một đối tượng độc lập.

LUẬT THÉP VỀ KẾT QUẢ ĐẦU RA:
Bạn phải TRỰC DIỆN MIÊU TẢ HÌNH ẢNH bằng câu văn TỐI GIẢN NHẤT. Chỉ kể tên đối tượng chính. KHÔNG tả chi tiết quần áo hay cảnh nền (ví dụ: chỉ ghi "Một chiếc hàm răng khổng lồ").
TUYỆT ĐỐI KHÔNG giải thích ý nghĩa.

Khái niệm: "${problemText}"`;
      } else if (imageMode === '2d_blend') {
        systemPrompt = `Người dùng muốn tạo ảnh đố vui/minh họa cho khái niệm: "${problemText}".
Yêu cầu:
- Tuyệt đối tuân thủ nghiêm ngặt lấy kiến thức theo chương trình mới 2018 của bộ sách Kết nối tri thức và cuộc sống.
- Hãy nghĩ ra một ý tưởng sáng tạo MỘT BỨC ẢNH 2D DUY NHẤT sao cho học sinh có thể liên tưởng và đọc ra khái niệm.
- Bức ảnh phải kết hợp các sự vật đồng âm trong TIẾNG VIỆT ĐÚNG TỪNG ÂM TIẾT (ví dụ: "đạo hàm" -> đạo sĩ + hàm răng). Tuyệt đối KHÔNG dùng từ tiếng Anh (như ham = giăm bông) và KHÔNG dùng từ sai dấu (như quả đào + chiếc hòm).
- BỐ CỤC ĐƠN GIẢN: Chọn tối đa 2 đối tượng chính, đặt chúng cạnh nhau hoặc tương tác rất đơn giản (ví dụ: đạo sĩ đứng cạnh cái hàm răng khổng lồ). KHÔNG tạo các không gian lồng nhau phức tạp (như ngồi bên trong, bay lơ lửng, v.v) vì AI đồ họa sẽ vẽ sai.

LUẬT THÉP VỀ KẾT QUẢ ĐẦU RA:
Bạn phải mô tả TỐI GIẢN CHỈ BẰNG 1-2 CÂU. Chỉ kể tên đối tượng và hành động đơn giản nhất (ví dụ: "Một đạo sĩ đứng cạnh một chiếc hàm răng khổng lồ"). KHÔNG tả chi tiết quần áo, không tả cảnh nền, không tả mây trời. 
TUYỆT ĐỐI KHÔNG giải thích ý nghĩa. Chỉ được miêu tả CẢNH VẬT VẬT LÝ cơ bản nhất.

Khái niệm: "${problemText}"`;
      } else if (imageMode === '3d_blend') {
        systemPrompt = `Người dùng muốn tạo ảnh đố vui/minh họa cho khái niệm: "${problemText}".
Yêu cầu:
- Tuyệt đối tuân thủ nghiêm ngặt lấy kiến thức theo chương trình mới 2018 của bộ sách Kết nối tri thức và cuộc sống.
- Hãy nghĩ ra một ý tưởng sáng tạo MỘT BỨC ẢNH 3D DUY NHẤT (Pixar-style) sao cho học sinh có thể liên tưởng và đọc ra khái niệm.
- Bức ảnh phải kết hợp các sự vật đồng âm trong TIẾNG VIỆT ĐÚNG TỪNG ÂM TIẾT (ví dụ: "đạo hàm" -> đạo sĩ + hàm răng). Tuyệt đối KHÔNG dùng từ tiếng Anh (như ham = giăm bông) và KHÔNG dùng từ sai dấu (như quả đào + chiếc hòm).
- BỐ CỤC ĐƠN GIẢN: Chọn tối đa 2 đối tượng chính, đặt chúng cạnh nhau hoặc tương tác rất đơn giản (ví dụ: đạo sĩ đứng cạnh cái hàm răng khổng lồ). KHÔNG tạo các không gian lồng nhau phức tạp (như ngồi bên trong, bay lơ lửng, v.v) vì AI đồ họa sẽ vẽ sai.

LUẬT THÉP VỀ KẾT QUẢ ĐẦU RA:
Bạn phải mô tả TỐI GIẢN CHỈ BẰNG 1-2 CÂU. Chỉ kể tên đối tượng và hành động đơn giản nhất (ví dụ: "Một đạo sĩ đứng cạnh một chiếc hàm răng khổng lồ"). KHÔNG tả chi tiết quần áo, không tả cảnh nền, không tả mây trời. 
TUYỆT ĐỐI KHÔNG giải thích ý nghĩa. Chỉ được miêu tả CẢNH VẬT VẬT LÝ cơ bản nhất.

Khái niệm: "${problemText}"`;
      }

      const response = await fetch('/api/gemini', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          prompt: systemPrompt,
          model: model || 'gemini-3-pro-preview',
          apiKey: apiKey,
          imageBase64: referenceImageBase64
        })
      });

      if (!response.ok) {
         let errMsg = 'Lỗi khi gọi API Gemini để phân tích.';
         try { const errData = await response.json(); if (errData?.error) errMsg += ` Chi tiết: ${errData.error}`; } catch(e) {}
         throw new Error(errMsg);
      }

      const data = await response.json();
      setDraftPrompt(data.text.trim());

    } catch (err: any) {
      setError(err.message || 'Có lỗi xảy ra khi phân tích.');
    } finally {
      setIsAnalyzing(false);
    }
  };

  // Bước 2: Tiến hành vẽ
  const handleDraw = async () => {
    if (!draftPrompt.trim()) {
      setError('Bản nháp trống. Vui lòng ấn Phân tích trước hoặc tự nhập bản nháp.');
      return;
    }
    
    setIsDrawing(true);
    setError('');
    setImageUrls([]);
    setImageRetries([]);
    setImageLoadErrors([]);
    setFinalAiPrompt('');

    try {
      if (imageMode === 'multi_images') {
          const systemPrompt = `Bạn là chuyên gia chuyển đổi tiếng Việt sang Prompt AI vẽ tranh.
NHIỆM VỤ: Hãy đọc bản nháp thiết kế và phân tách thành các biểu tượng ĐỘC LẬP.
YÊU CẦU BẮT BUỘC (LUẬT THÉP):
1. Viết cho MỖI biểu tượng một câu lệnh (prompt) TIẾNG ANH độc lập, ngắn gọn, đi thẳng vào vật thể chính. Lược bỏ các từ ngữ thừa thãi.
2. NHẤN MẠNH ĐỒ VẬT (QUAN TRỌNG): BẮT BUỘC bọc biểu tượng chính vào trong dấu ngoặc kép ((...)) để AI không bỏ sót hoặc vẽ sai. (Ví dụ: "((A yellow lightning bolt))").
3. CẤM NHÂN HÓA ĐỒ VẬT: CHỈ KHI NÀO biểu tượng là NHÂN VẬT (con người, con vật có sự sống), bạn mới được chèn từ "cute" hoặc "friendly" vào. TUYỆT ĐỐI KHÔNG thêm từ "cute", "cartoon", hay "character" cho các ĐỒ VẬT VÔ TRI (như tia sét, con dấu, cái ấm...) vì AI sẽ tự động vẽ thêm mắt mũi miệng/mặt mèo lên đồ vật đó.
4. VƯỢT TƯỜNG LỬA KIỂM DUYỆT: AI vẽ tranh tự động xóa các "bộ phận cơ thể người rời rạc" (răng, mắt, tim). Nếu có các vật này, BẮT BUỘC dịch thành đồ vật nhân tạo (ví dụ: "((A giant tooth-shaped prop))").
5. LỖI VĂN HÓA KHI IN CHỮ: Nếu bản nháp có yêu cầu in chữ lên đồ vật, BẮT BUỘC bỏ dấu tiếng Việt (Ví dụ: "PHÂN" -> "PHAN").
6. DỊCH ĐÚNG NGHĨA ĐEN 100%. Không tự ý thay đổi đồ vật thành thứ khác.
7. PHONG CÁCH HÌNH ẢNH: Tự động nối thêm cụm từ "high quality 3D game asset, Pixar style, vivid colors, isolated on solid white background, masterpiece" vào cuối mỗi câu lệnh. NẾU BIỂU TƯỢNG LÀ ĐỒ VẬT VÔ TRI, BẮT BUỘC chèn thêm chữ ", no characters, no humans" vào cuối cùng để cấm AI vẽ thêm nhân vật phụ.
8. TRẢ VỀ DUY NHẤT MỘT MẢNG JSON CÁC CHUỖI. KHÔNG có văn bản nào khác.
Ví dụ: ["((A cute monk)), beautiful flat vector illustration...", "((A green sack with the word 'PHAN' printed on it)), beautiful flat vector illustration..."]

Bản nháp thiết kế: "${draftPrompt}"`;

          const response = await fetch('/api/gemini', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              prompt: systemPrompt,
              model: model || 'gemini-3-pro-preview',
              apiKey: apiKey
            })
          });
    
          if (!response.ok) {
             let errMsg = 'Lỗi khi gọi API Gemini để lấy danh sách Icon.';
             try { const errData = await response.json(); if (errData?.error) errMsg += ` Chi tiết: ${errData.error}`; } catch(e) {}
             throw new Error(errMsg);
          }
    
          const data = await response.json();
          let rawJson = data.text.trim();
          
          const jsonMatch = rawJson.match(/\[[\s\S]*\]/);
          if (jsonMatch) {
             rawJson = jsonMatch[0];
          }

          try {
             const promptArray = JSON.parse(rawJson);
             if (!Array.isArray(promptArray)) throw new Error('Kết quả trả về không phải là mảng.');
             
             const validPrompts = promptArray.filter(p => p && typeof p === 'string' && p.trim().length > 0);
             if (validPrompts.length === 0) throw new Error('Không tìm thấy icon nào để vẽ.');

             setFinalAiPrompt(validPrompts.join('\n\n'));

             const urls = validPrompts.map(prompt => {
               const encodedPrompt = encodeURIComponent(prompt);
               const seed = Math.floor(Math.random() * 1000000); 
               return `https://image.pollinations.ai/prompt/${encodedPrompt}?nologo=true&seed=${seed}&width=400&height=400&model=flux&enhance=false`;
             });

             setImageUrls(urls);
             setImageRetries(new Array(urls.length).fill(0));
             setImageLoadErrors(new Array(urls.length).fill(false));
          } catch (e) {
             throw new Error('AI không thể xử lý định dạng danh sách (JSON parsing error). Bản nháp có thể không hợp lệ.');
          }
      } else if (imageMode === '2d_blend' || imageMode === '3d_blend') {
          const styleRules = imageMode === '2d_blend'
            ? 'NẾU CÓ nhân vật: nối thêm ", high quality 2D game asset, Studio Ghibli style anime, vibrant colors, isolated on solid white background, masterpiece". NẾU CHỈ CÓ đồ vật vô tri: nối thêm ", high quality 2D game asset, Studio Ghibli style, vibrant colors, isolated on solid white background, masterpiece, no characters, no humans".'
            : 'NẾU CÓ nhân vật: nối thêm ", high quality 3D game asset, Pixar style, vivid colors, isolated on solid white background, masterpiece". NẾU CHỈ CÓ đồ vật vô tri: nối thêm ", high quality 3D game asset, Pixar style, vivid colors, isolated on solid white background, masterpiece, no characters, no humans".';

          const systemPrompt = `Bạn là chuyên gia viết Prompt tiếng Anh cho AI vẽ tranh. Hãy dịch đoạn văn miêu tả sau.
LUẬT THÉP:
1. DIỄN ĐẠT TỰ NHIÊN & ĐƠN GIẢN HÓA BỐ CỤC: Dịch thành một câu tiếng Anh miêu tả CẢNH CHÍNH. NẾU CÓ 2 SỰ VẬT, BẮT BUỘC mô tả chúng đặt cạnh nhau (ví dụ: "placed side-by-side"). TUYỆT ĐỐI KHÔNG dùng các động từ tương tác phức tạp (như "focusing on", "looking at", "hitting") vì AI vẽ tranh sẽ bị lỗi góc máy (như zoom quá to làm mất hình, hoặc che khuất vật thể).
2. NHẤN MẠNH ĐỒ VẬT (QUAN TRỌNG): BẮT BUỘC bọc TẤT CẢ các đối tượng chính vào trong dấu ngoặc kép ((...)) để AI không bỏ sót. (Ví dụ: "((A magnifying glass)) and ((a test tube)) placed side-by-side").
3. CẤM NHÂN HÓA ĐỒ VẬT: CHỈ KHI NÀO bản nháp có NHÂN VẬT, bạn mới được dùng từ "cute/friendly". TUYỆT ĐỐI KHÔNG thêm "cute/cartoon" cho các ĐỒ VẬT VÔ TRI vì AI sẽ vẽ mặt mũi lên đó.
4. VƯỢT TƯỜNG LỬA: Nếu có các "bộ phận cơ thể rời rạc" (răng, mắt, tim), BẮT BUỘC dịch thành đồ vật nhân tạo (ví dụ: "((A giant tooth-shaped prop))").
5. LỖI VĂN HÓA KHI IN CHỮ: Nếu bản nháp yêu cầu in chữ, BẮT BUỘC bỏ dấu tiếng Việt (Ví dụ: in chữ "PHÂN" -> "printed with the word 'PHAN'").
6. DỊCH ĐÚNG NGHĨA ĐEN 100%. Không tự ý thay đổi vật thể thành thứ khác.
6. PHONG CÁCH HÌNH ẢNH (BẮT BUỘC): Trả về DUY NHẤT câu tiếng Anh, sau đó tự động nối thêm phong cách vào cuối câu theo quy tắc: ${styleRules}

Đoạn văn cần dịch: "${draftPrompt}"`;
    
          const response = await fetch('/api/gemini', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              prompt: systemPrompt,
              model: model || 'gemini-3-pro-preview',
              apiKey: apiKey
            })
          });
    
          if (!response.ok) {
             let errMsg = 'Lỗi khi gọi API Gemini để tạo prompt tiếng Anh.';
             try { const errData = await response.json(); if (errData?.error) errMsg += ` Chi tiết: ${errData.error}`; } catch(e) {}
             throw new Error(errMsg);
          }
    
          const data = await response.json();
          let englishPrompt = data.text.trim();
          if (englishPrompt.startsWith('"') && englishPrompt.endsWith('"')) {
            englishPrompt = englishPrompt.substring(1, englishPrompt.length - 1);
          }
          
          setFinalAiPrompt(englishPrompt);
    
          const encodedPrompt = encodeURIComponent(englishPrompt);
          const seed = Math.floor(Math.random() * 1000000); 
          const finalImageUrl = `https://image.pollinations.ai/prompt/${encodedPrompt}?nologo=true&seed=${seed}&width=800&height=600&model=flux&enhance=false`;
          
          setImageUrls([finalImageUrl]);
          setImageRetries([0]);
          setImageLoadErrors([false]);
      }

    } catch (err: any) {
      setError(err.message || 'Có lỗi xảy ra khi vẽ hình.');
    } finally {
      setIsDrawing(false);
    }
  };

  const handleImageError = (index: number) => {
    if (imageRetries[index] >= 3) {
      setImageLoadErrors(prev => {
        const newErrors = [...prev];
        newErrors[index] = true;
        return newErrors;
      });
      if (index === imageUrls.length - 1) setIsDrawing(false);
      return;
    }
    
    setImageRetries(prev => {
      const newRetries = [...prev];
      newRetries[index] += 1;
      return newRetries;
    });

    setImageUrls(prev => {
      const newUrls = [...prev];
      const currentUrl = new URL(newUrls[index]);
      currentUrl.searchParams.set('seed', Math.floor(Math.random() * 1000000).toString());
      newUrls[index] = currentUrl.toString();
      return newUrls;
    });
  };

  const handleDownload = async () => {
    if ((imageMode === '2d_blend' || imageMode === '3d_blend') && imageUrls.length > 0) {
      try {
        const response = await fetch(imageUrls[0]);
        const blob = await response.blob();
        const url = window.URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `minh-hoa-${Date.now()}.jpg`;
        document.body.appendChild(a);
        a.click();
        window.URL.revokeObjectURL(url);
        document.body.removeChild(a);
      } catch (error) {
        alert("Không thể tải ảnh trực tiếp, bạn có thể Click chuột phải vào ảnh và chọn 'Lưu hình ảnh thành...'");
      }
    } else if (imageMode === 'multi_images' && imageUrls.length > 0) {
       const canvas = document.createElement('canvas');
       const ctx = canvas.getContext('2d');
       if (!ctx) return;

       const images = await Promise.all(imageUrls.map(url => {
          return new Promise((resolve, reject) => {
             const img = new Image();
             img.crossOrigin = "anonymous";
             img.onload = () => resolve(img);
             img.onerror = () => reject(new Error('Lỗi load ảnh để gộp.'));
             img.src = url;
          });
       })).catch(() => null);

       if (!images) {
          alert("Trình duyệt chặn gộp ảnh (CORS). Vui lòng chuột phải từng ảnh để lưu.");
          return;
       }
       
       const imgWidth = 400;
       const imgHeight = 400;
       const spacing = 0; 
       
       canvas.width = (imgWidth * images.length) + (spacing * (images.length - 1));
       canvas.height = imgHeight;
       
       ctx.fillStyle = "#ffffff";
       ctx.fillRect(0, 0, canvas.width, canvas.height);

       images.forEach((img, index) => {
          const x = index * (imgWidth + spacing);
          ctx.drawImage(img, x, 0, imgWidth, imgHeight);
       });

       const dataUrl = canvas.toDataURL("image/jpeg");
       const a = document.createElement('a');
       a.href = dataUrl;
       a.download = `minh-hoa-ghep-${Date.now()}.jpg`;
       document.body.appendChild(a);
       a.click();
       document.body.removeChild(a);
    }
  };

  return (
    <div className="max-w-5xl mx-auto p-6 bg-white dark:bg-slate-800 rounded-3xl shadow-xl border border-slate-100 dark:border-slate-700">
      <div className="mb-8 text-center">
        <h2 className="text-2xl font-bold text-slate-800 dark:text-slate-100 flex items-center justify-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-pink-100 dark:bg-pink-900/50 flex items-center justify-center text-pink-600 dark:text-pink-400">
            <ImageIcon size={20} />
          </div>
          Tạo Ảnh Từ Khái Niệm
        </h2>
        <p className="text-slate-500 dark:text-slate-400 mt-2 text-sm max-w-2xl mx-auto">
          Quy trình 2 bước: Bạn nhập khái niệm $\rightarrow$ AI phân tích và gợi ý thiết kế để học sinh nhìn hình đoán chữ $\rightarrow$ Bạn chỉnh sửa gợi ý $\rightarrow$ AI vẽ ra bức tranh.
        </p>
      </div>

      {error && (
        <div className="mb-6 p-4 bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 rounded-2xl flex items-start gap-3 text-red-600 dark:text-red-400 text-sm animate-fade-in">
          <AlertCircle size={18} className="shrink-0 mt-0.5" />
          <div className="font-medium">{error}</div>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-8 mb-8 items-stretch">
        <div className="flex flex-col h-full space-y-4">
          <div className="flex flex-col gap-2">
             <label className="font-bold text-slate-700 dark:text-slate-200">Tùy chọn tạo ảnh:</label>
             <div className="flex flex-col bg-slate-100 dark:bg-slate-700 rounded-xl p-1.5 gap-1 w-full">
                <button
                   onClick={() => { setImageMode('multi_images'); setDraftPrompt(''); }}
                   className={`flex items-center gap-2 px-4 py-2.5 rounded-lg text-sm font-semibold transition-all ${imageMode === 'multi_images' ? 'bg-white dark:bg-slate-800 shadow-sm text-emerald-600' : 'text-slate-500 hover:text-slate-700 hover:bg-slate-200/50 dark:hover:bg-slate-600/50'}`}
                >
                   <Grid size={16} /> Nhiều hình
                </button>
                <button
                   onClick={() => { setImageMode('2d_blend'); setDraftPrompt(''); }}
                   className={`flex items-center gap-2 px-4 py-2.5 rounded-lg text-sm font-semibold transition-all ${imageMode === '2d_blend' ? 'bg-white dark:bg-slate-800 shadow-sm text-blue-600' : 'text-slate-500 hover:text-slate-700 hover:bg-slate-200/50 dark:hover:bg-slate-600/50'}`}
                >
                   <Palette size={16} /> Một hình 2D
                </button>
                <button
                   onClick={() => { setImageMode('3d_blend'); setDraftPrompt(''); }}
                   className={`flex items-center gap-2 px-4 py-2.5 rounded-lg text-sm font-semibold transition-all ${imageMode === '3d_blend' ? 'bg-white dark:bg-slate-800 shadow-sm text-pink-600' : 'text-slate-500 hover:text-slate-700 hover:bg-slate-200/50 dark:hover:bg-slate-600/50'}`}
                >
                   <Box size={16} /> Một hình 3D
                </button>
             </div>
          </div>
          
          <div className="flex flex-col">
             <label className="block font-bold text-slate-700 dark:text-slate-200 mb-2">1. Nhập khái niệm / Từ khóa:</label>
             <textarea
               value={problemText}
               onChange={(e) => setProblemText(e.target.value)}
               placeholder={
                  "Ví dụ: Đạo hàm, Trọng lực, Tích phân..."
               }
               className="w-full bg-slate-50 dark:bg-slate-900/50 border border-slate-200 dark:border-slate-700 rounded-2xl p-4 text-sm focus:outline-none focus:ring-2 focus:ring-pink-500 h-28 resize-none"
             ></textarea>
             
             <div className="mt-3 flex items-center justify-between bg-slate-50 dark:bg-slate-800/50 p-2.5 rounded-xl border border-slate-200 dark:border-slate-700 border-dashed">
                <div className="flex items-center gap-3 overflow-hidden">
                   <div className="bg-slate-200 dark:bg-slate-700 p-2 rounded-lg text-slate-500 dark:text-slate-400 shrink-0">
                      <ImageIcon size={18} />
                   </div>
                   <div className="flex flex-col truncate">
                      <span className="text-sm font-semibold text-slate-700 dark:text-slate-200">Ảnh tham khảo (Tùy chọn)</span>
                      <span className="text-xs text-slate-500 truncate">
                         {referenceImageBase64 ? "Đã tải lên 1 ảnh" : "Giúp AI hiểu rõ phong cách bạn muốn"}
                      </span>
                   </div>
                </div>
                {referenceImageBase64 ? (
                   <button 
                     onClick={() => setReferenceImageBase64(null)}
                     className="p-2 bg-red-100 text-red-600 rounded-lg hover:bg-red-200 transition-colors shrink-0"
                     title="Xóa ảnh"
                   >
                     <X size={16} />
                   </button>
                ) : (
                   <label className="cursor-pointer shrink-0">
                      <input 
                        type="file" 
                        accept="image/*" 
                        className="hidden" 
                        onChange={handleImageUpload} 
                      />
                      <div className="px-3 py-1.5 bg-white dark:bg-slate-700 border border-slate-200 dark:border-slate-600 rounded-lg text-xs font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-600 transition-colors flex items-center gap-1.5">
                         <Upload size={14} /> Tải ảnh lên
                      </div>
                   </label>
                )}
             </div>

             <button
               onClick={handleAnalyze}
               disabled={!problemText.trim() || isAnalyzing || isDrawing}
               className="w-full mt-3 flex items-center justify-center gap-2 px-6 py-2.5 rounded-xl font-bold text-sm bg-slate-800 text-white hover:bg-slate-900 dark:bg-slate-700 dark:hover:bg-slate-600 transition-all disabled:opacity-50"
             >
               {isAnalyzing ? <><Loader2 size={16} className="animate-spin" /> Đang phân tích...</> : <><Lightbulb size={16} /> Bước 1: Phân tích & Gợi ý thiết kế</>}
             </button>
          </div>

          <div className="flex flex-col flex-1 mt-2">
             <label className="block font-bold text-slate-700 dark:text-slate-200 mb-2 flex items-center justify-between">
                <span>2. Bản nháp thiết kế (Có thể chỉnh sửa):</span>
             </label>
             <textarea
               value={draftPrompt}
               onChange={(e) => setDraftPrompt(e.target.value)}
               placeholder={isAnalyzing ? "AI đang lập bản nháp..." : "Bấm nút [Phân tích] ở trên hoặc tự tay viết hướng dẫn vẽ vào đây..."}
               className="w-full flex-1 bg-amber-50 dark:bg-amber-900/10 border border-amber-200 dark:border-amber-800/50 rounded-2xl p-4 text-sm focus:outline-none focus:ring-2 focus:ring-amber-500 resize-none min-h-[140px]"
             ></textarea>
             
             <button
               onClick={handleDraw}
               disabled={!draftPrompt.trim() || isAnalyzing || isDrawing}
               className={`w-full mt-3 flex items-center justify-center gap-2 px-6 py-3.5 rounded-2xl font-bold text-sm transition-all shadow-lg ${
                 !draftPrompt.trim() || isAnalyzing || isDrawing
                   ? 'bg-slate-200 text-slate-400 cursor-not-allowed shadow-none dark:bg-slate-700 dark:text-slate-500'
                   : imageMode === 'multi_images' ? 'bg-emerald-600 text-white hover:bg-emerald-700 hover:-translate-y-0.5 shadow-emerald-500/30'
                   : imageMode === '2d_blend' ? 'bg-blue-600 text-white hover:bg-blue-700 hover:-translate-y-0.5 shadow-blue-500/30'
                   : 'bg-pink-600 text-white hover:bg-pink-700 hover:-translate-y-0.5 shadow-pink-500/30'
               }`}
             >
               {isDrawing ? (
                 <><Loader2 size={18} className="animate-spin" /> Đang thực thi bản nháp...</>
               ) : (
                 <><Play size={18} fill="currentColor" /> Bước 2: Tiến Hành Vẽ Hình!</>
               )}
             </button>
          </div>
        </div>
        
        <div className="flex flex-col bg-slate-50 dark:bg-slate-900/50 rounded-3xl border border-slate-100 dark:border-slate-700 p-4 overflow-hidden h-full min-h-[450px]">
          {isDrawing ? (
             <div className={`flex-1 flex flex-col items-center justify-center gap-4 ${imageMode === 'multi_images' ? 'text-emerald-500' : imageMode === '2d_blend' ? 'text-blue-500' : 'text-pink-500'}`}>
                <Loader2 size={40} className="animate-spin opacity-80" />
                <p className="text-sm font-medium animate-pulse">
                  Đang gửi yêu cầu lên máy chủ đồ họa...
                </p>
             </div>
          ) : (imageMode === 'multi_images' && imageUrls.length > 0) ? (
              <div className="flex-1 flex flex-col relative group items-center justify-center w-full h-full p-4 overflow-x-auto">
                 <div className="flex items-center justify-center gap-4 min-h-[300px]">
                    {imageUrls.map((url, idx) => (
                       <img 
                          key={idx}
                          src={url} 
                          alt={`Minh họa ${idx + 1}`} 
                          className="w-48 h-48 md:w-64 md:h-64 object-contain rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 shadow-sm"
                          onLoad={() => { if (idx === imageUrls.length - 1) setIsDrawing(false); }}
                          onError={() => handleImageError(idx)}
                       />
                    ))}
                 </div>
                 <button
                   onClick={handleDownload}
                   className="absolute bottom-4 right-4 bg-white/90 dark:bg-slate-800/90 hover:bg-white text-slate-800 dark:text-slate-100 backdrop-blur shadow-lg rounded-xl px-4 py-2 text-sm font-bold flex items-center gap-2 transition-all opacity-0 group-hover:opacity-100 transform translate-y-2 group-hover:translate-y-0 border border-slate-200 dark:border-slate-700"
                 >
                   <Download size={16} /> Tải ảnh gộp xuống
                 </button>
              </div>
           ) : ((imageMode === '2d_blend' || imageMode === '3d_blend') && imageUrls.length > 0) ? (
              <div className="flex-1 flex flex-col relative group items-center justify-center">
                 <img 
                    src={imageUrls[0]} 
                    alt="Minh họa" 
                    className="w-full max-h-[450px] object-contain rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 shadow-sm"
                    onLoad={() => setIsDrawing(false)}
                    onError={() => handleImageError(0)}
                 />
                 <button
                   onClick={handleDownload}
                   className="absolute bottom-4 right-4 bg-white/90 dark:bg-slate-800/90 hover:bg-white text-slate-800 dark:text-slate-100 backdrop-blur shadow-lg rounded-xl px-4 py-2 text-sm font-bold flex items-center gap-2 transition-all opacity-0 group-hover:opacity-100 transform translate-y-2 group-hover:translate-y-0 border border-slate-200 dark:border-slate-700"
                 >
                   <Download size={16} /> Tải ảnh xuống
                 </button>
              </div>
           ) : (
              <div className="flex-1 flex flex-col items-center justify-center text-slate-400 gap-3">
                 <ImageIcon size={48} className="opacity-30" />
                 <p className="text-sm font-medium">Bức tranh / Bản vẽ sẽ xuất hiện tại đây</p>
              </div>
          )}
        </div>
      </div>
      
      {finalAiPrompt && !isDrawing && (
         <div className="mt-4 p-4 bg-purple-50 dark:bg-purple-900/20 border border-purple-100 dark:border-purple-800 rounded-2xl">
            <h4 className="text-xs font-bold text-purple-800 dark:text-purple-300 mb-1 uppercase">
               Lệnh prompt AI đang thực thi:
            </h4>
            <p className="text-sm text-purple-600 dark:text-purple-400 font-mono italic whitespace-pre-wrap">{finalAiPrompt}</p>
         </div>
      )}
    </div>
  );
}
