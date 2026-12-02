import type {
  WordAlignment,
  WordPageSetup,
  WordRoleStyle,
  WordTemplateProfile,
} from './wordTemplateTypes';

declare global {
  interface Window {
    Office?: any;
    Word?: any;
  }
}

export interface WordParagraphItem {
  index: number;
  text: string;
  inTable?: boolean;
}

export interface WordAssignment {
  index: number;
  roleId: string;
}

const PT_PER_CM = 28.3464567;
const PT_PER_MM = 2.83464567;

export function isOfficeAvailable(): boolean {
  return typeof window !== 'undefined' && Boolean(window.Office && window.Word);
}

export function isRunningInWord(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    return Boolean(
      window.Word &&
        window.Office?.context?.host === window.Office?.HostType?.Word
    );
  } catch {
    return Boolean(window.Word);
  }
}

function toWordAlignment(align: WordAlignment): string {
  switch (align) {
    case 'center':
      return 'Centered';
    case 'right':
      return 'Right';
    case 'justify':
      return 'Justified';
    case 'left':
    default:
      return 'Left';
  }
}

export async function readWordDocumentParagraphs(): Promise<WordParagraphItem[]> {
  if (!isOfficeAvailable()) {
    throw new Error('Chưa kết nối được với Microsoft Word (Office.js).');
  }

  return window.Word.run(async (context: any) => {
    const paragraphs = context.document.body.paragraphs;
    paragraphs.load('items/text');
    await context.sync();

    const result: WordParagraphItem[] = [];
    paragraphs.items.forEach((p: any, idx: number) => {
      const text = (p.text || '').trim();
      if (text.length > 0) {
        result.push({ index: idx, text });
      }
    });
    return result;
  });
}

export async function getSelectedWordText(): Promise<string> {
  if (!isOfficeAvailable()) {
    throw new Error('Chưa kết nối được với Microsoft Word (Office.js).');
  }

  return window.Word.run(async (context: any) => {
    const range = context.document.getSelection();
    range.load('text');
    await context.sync();
    return range.text || '';
  });
}

export async function insertTextIntoWord(
  text: string,
  mode: 'replace' | 'end' = 'replace'
): Promise<void> {
  if (!isOfficeAvailable()) {
    throw new Error('Chưa kết nối được với Microsoft Word (Office.js).');
  }

  await window.Word.run(async (context: any) => {
    if (mode === 'end') {
      context.document.body.insertText(text, window.Word.InsertLocation.end);
    } else {
      const range = context.document.getSelection();
      range.insertText(text, window.Word.InsertLocation.replace);
    }
    await context.sync();
  });
}

export async function insertImageIntoWord(base64DataUrl: string): Promise<void> {
  if (!isOfficeAvailable()) {
    throw new Error('Chưa kết nối được với Microsoft Word (Office.js).');
  }

  const cleanBase64 = base64DataUrl.includes(',')
    ? base64DataUrl.split(',')[1]
    : base64DataUrl;

  await window.Word.run(async (context: any) => {
    const range = context.document.getSelection();
    range.insertInlinePictureFromBase64(cleanBase64, window.Word.InsertLocation.replace);
    await context.sync();
  });
}

export async function insertHtmlIntoWord(html: string): Promise<void> {
  if (!isOfficeAvailable()) {
    throw new Error('Chưa kết nối được với Microsoft Word (Office.js).');
  }

  await window.Word.run(async (context: any) => {
    const range = context.document.getSelection();
    range.insertHtml(html, window.Word.InsertLocation.replace);
    await context.sync();
  });
}

export async function insertNd30HeaderIntoWord(
  parentOrg = 'UBND TỈNH / SỞ GD&ĐT ...',
  issuerOrg = 'TRƯỜNG / ĐƠN VỊ ...',
  docNumber = 'Số:      /...',
  placeDate = '..., ngày ... tháng ... năm 2026'
): Promise<void> {
  if (!isOfficeAvailable()) {
    throw new Error('Chưa kết nối được với Microsoft Word (Office.js).');
  }

  const html = `
    <table style="width:100%; border-collapse:collapse; border:none; font-family:'Times New Roman', serif;">
      <tr>
        <td style="width:42%; text-align:center; vertical-align:top; border:none; padding:2pt 4pt;">
          <p style="margin:0; font-size:12pt; text-transform:uppercase;">${parentOrg}</p>
          <p style="margin:0; font-size:12pt; font-weight:bold; text-transform:uppercase;">${issuerOrg}</p>
          <p style="margin:2pt 0 6pt 0; font-size:12pt;">_________</p>
          <p style="margin:0; font-size:13pt;">${docNumber}</p>
        </td>
        <td style="width:58%; text-align:center; vertical-align:top; border:none; padding:2pt 4pt;">
          <p style="margin:0; font-size:12pt; font-weight:bold; text-transform:uppercase;">CỘNG HÒA XÃ HỘI CHỦ NGHĨA VIỆT NAM</p>
          <p style="margin:0; font-size:13pt; font-weight:bold;">Độc lập - Tự do - Hạnh phúc</p>
          <p style="margin:2pt 0 6pt 0; font-size:13pt;">_____________________</p>
          <p style="margin:0; font-size:13pt; font-style:italic; text-align:right;">${placeDate}</p>
        </td>
      </tr>
    </table>
    <p style="font-family:'Times New Roman', serif; font-size:14pt;">&nbsp;</p>
  `;

  await window.Word.run(async (context: any) => {
    context.document.body.insertHtml(html, window.Word.InsertLocation.start);
    await context.sync();
  });
}

export async function applyPageSetupInWord(pageSetup: WordPageSetup): Promise<boolean> {
  if (!isOfficeAvailable()) return false;
  try {
    await window.Word.run(async (context: any) => {
      const sections = context.document.sections;
      sections.load('items');
      await context.sync();

      for (const sec of sections.items) {
        if (sec.pageSetup) {
          sec.pageSetup.topMargin = Math.round(pageSetup.marginTopMm * PT_PER_MM);
          sec.pageSetup.rightMargin = Math.round(pageSetup.marginRightMm * PT_PER_MM);
          sec.pageSetup.bottomMargin = Math.round(pageSetup.marginBottomMm * PT_PER_MM);
          sec.pageSetup.leftMargin = Math.round(pageSetup.marginLeftMm * PT_PER_MM);
        }
      }
      await context.sync();
    });
    return true;
  } catch {
    return false;
  }
}

export async function applyTemplateFormattingInWord(
  profile: WordTemplateProfile,
  assignments: WordAssignment[],
  options: { applyPageSetup?: boolean; applyUppercase?: boolean } = {
    applyPageSetup: true,
    applyUppercase: true,
  }
): Promise<{ formattedCount: number; pageSetupApplied: boolean }> {
  if (!isOfficeAvailable()) {
    throw new Error('Chưa kết nối được với Microsoft Word (Office.js).');
  }

  let pageSetupApplied = false;
  if (options.applyPageSetup !== false && profile.pageSetup) {
    pageSetupApplied = await applyPageSetupInWord(profile.pageSetup);
  }

  const roleMap = new Map<string, WordRoleStyle>();
  for (const r of profile.roles) {
    roleMap.set(r.roleId, r);
  }

  let formattedCount = 0;

  await window.Word.run(async (context: any) => {
    const paragraphs = context.document.body.paragraphs;
    paragraphs.load('items/text');
    await context.sync();

    for (const item of assignments) {
      const p = paragraphs.items[item.index];
      const role = roleMap.get(item.roleId);
      if (!p || !role) continue;

      if (options.applyUppercase && role.uppercase && p.text) {
        const upper = String(p.text).toUpperCase();
        if (upper !== p.text) {
          p.insertText(upper, window.Word.InsertLocation.replace);
        }
      }

      p.font.name = role.fontName || 'Times New Roman';
      if (role.fontSizePt) p.font.size = role.fontSizePt;
      if (typeof role.bold === 'boolean') p.font.bold = role.bold;
      if (typeof role.italic === 'boolean') p.font.italic = role.italic;
      if (typeof role.underline === 'boolean') {
        p.font.underline = role.underline ? 'Single' : 'None';
      }
      if (role.color) {
        p.font.color = role.color;
      }

      if (role.alignment) {
        p.alignment = toWordAlignment(role.alignment);
      }
      if (typeof role.lineSpacing === 'number' && role.lineSpacing > 0) {
        // Word.js lineSpacing is in points when set directly (~12 * multiplier)
        p.lineSpacing = Math.round((role.fontSizePt || 13) * role.lineSpacing * 10) / 10;
      }
      if (typeof role.spaceBeforePt === 'number') {
        p.spaceBefore = role.spaceBeforePt;
      }
      if (typeof role.spaceAfterPt === 'number') {
        p.spaceAfter = role.spaceAfterPt;
      }
      if (typeof role.firstLineIndentCm === 'number') {
        p.firstLineIndent = Math.round(role.firstLineIndentCm * PT_PER_CM * 10) / 10;
      }
      if (typeof role.leftIndentCm === 'number') {
        p.leftIndent = Math.round(role.leftIndentCm * PT_PER_CM * 10) / 10;
      }

      formattedCount += 1;
    }

    await context.sync();
  });

  return { formattedCount, pageSetupApplied };
}
