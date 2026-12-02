import JSZip from 'jszip';
import { xml2js } from 'xml-js';
import type {
  ExtractedDocxParagraph,
  ExtractedDocxTemplate,
  WordAlignment,
  WordPageSetup,
} from './wordTemplateTypes';

const TWIPS_PER_MM = 56.692913;
const TWIPS_PER_CM = 566.92913;
const TWIPS_PER_PT = 20;

function asArray<T>(val: T | T[] | undefined): T[] {
  if (!val) return [];
  return Array.isArray(val) ? val : [val];
}

function getAttr(node: any, key: string): string | undefined {
  return node?._attributes?.[key];
}

function extractTextFromNode(node: any): string {
  if (!node || typeof node !== 'object') return '';
  let out = '';
  if (typeof node._text === 'string') {
    out += node._text;
  }
  for (const key of Object.keys(node)) {
    if (key === '_attributes' || key === '_text') continue;
    const children = asArray(node[key]);
    for (const child of children) {
      if (key === 'w:tab') {
        out += '\t';
      } else if (key === 'w:br') {
        out += ' ';
      } else {
        out += extractTextFromNode(child);
      }
    }
  }
  return out;
}

function mapAlignment(val?: string): WordAlignment | undefined {
  switch (val) {
    case 'center':
      return 'center';
    case 'right':
    case 'end':
      return 'right';
    case 'both':
    case 'distribute':
      return 'justify';
    case 'left':
    case 'start':
      return 'left';
    default:
      return undefined;
  }
}

function parseParagraph(pNode: any, index: number, inTable: boolean): ExtractedDocxParagraph | null {
  const text = extractTextFromNode(pNode).replace(/\s+/g, ' ').trim();
  if (!text) return null;

  const pPr = pNode['w:pPr'];
  const rNodes = asArray(pNode['w:r']);
  const firstRunPr = rNodes.find((r) => r?.['w:rPr'])?.['w:rPr'] || pPr?.['w:rPr'];

  const jcVal = getAttr(pPr?.['w:jc'], 'w:val');
  const alignment = mapAlignment(jcVal);

  const spacing = pPr?.['w:spacing'];
  const lineRaw = Number(getAttr(spacing, 'w:line'));
  const lineRule = getAttr(spacing, 'w:lineRule') || 'auto';
  let lineSpacing: number | undefined;
  if (!Number.isNaN(lineRaw) && lineRaw > 0 && lineRule === 'auto') {
    lineSpacing = Math.round((lineRaw / 240) * 100) / 100;
  }

  const beforeRaw = Number(getAttr(spacing, 'w:before'));
  const afterRaw = Number(getAttr(spacing, 'w:after'));
  const spaceBeforePt = !Number.isNaN(beforeRaw) ? Math.round((beforeRaw / TWIPS_PER_PT) * 10) / 10 : undefined;
  const spaceAfterPt = !Number.isNaN(afterRaw) ? Math.round((afterRaw / TWIPS_PER_PT) * 10) / 10 : undefined;

  const ind = pPr?.['w:ind'];
  const firstLineRaw = Number(getAttr(ind, 'w:firstLine'));
  const firstLineIndentCm = !Number.isNaN(firstLineRaw)
    ? Math.round((firstLineRaw / TWIPS_PER_CM) * 100) / 100
    : undefined;

  const rFonts = firstRunPr?.['w:rFonts'];
  const fontName =
    getAttr(rFonts, 'w:ascii') ||
    getAttr(rFonts, 'w:hAnsi') ||
    getAttr(rFonts, 'w:cs') ||
    undefined;

  const szRaw = Number(getAttr(firstRunPr?.['w:sz'], 'w:val'));
  const fontSizePt = !Number.isNaN(szRaw) && szRaw > 0 ? szRaw / 2 : undefined;

  const bold = Boolean(firstRunPr?.['w:b']) && getAttr(firstRunPr?.['w:b'], 'w:val') !== '0';
  const italic = Boolean(firstRunPr?.['w:i']) && getAttr(firstRunPr?.['w:i'], 'w:val') !== '0';
  const underline =
    Boolean(firstRunPr?.['w:u']) && getAttr(firstRunPr?.['w:u'], 'w:val') !== 'none';

  return {
    index,
    text: text.slice(0, 220),
    inTable,
    fontName,
    fontSizePt,
    bold,
    italic,
    underline,
    alignment,
    lineSpacing,
    spaceBeforePt,
    spaceAfterPt,
    firstLineIndentCm,
  };
}

function collectParagraphsFromContainer(
  container: any,
  inTable: boolean,
  out: ExtractedDocxParagraph[],
  counter: { value: number }
) {
  if (!container || typeof container !== 'object') return;

  for (const pNode of asArray(container['w:p'])) {
    const parsed = parseParagraph(pNode, counter.value, inTable);
    if (parsed) {
      out.push(parsed);
      counter.value += 1;
    }
  }

  for (const tblNode of asArray(container['w:tbl'])) {
    for (const trNode of asArray(tblNode?.['w:tr'])) {
      for (const tcNode of asArray(trNode?.['w:tc'])) {
        collectParagraphsFromContainer(tcNode, true, out, counter);
      }
    }
  }
}

export async function extractDocxTemplateSpecs(docxBase64: string): Promise<ExtractedDocxTemplate> {
  const cleanBase64 = docxBase64.includes(',') ? docxBase64.split(',')[1] : docxBase64;
  const zip = await JSZip.loadAsync(cleanBase64, { base64: true });

  const docXmlFile = zip.file('word/document.xml');
  if (!docXmlFile) {
    throw new Error('File .docx không hợp lệ (thiếu word/document.xml).');
  }

  const docXmlStr = await docXmlFile.async('string');
  const docJson: any = xml2js(docXmlStr, { compact: true });
  const body = docJson?.['w:document']?.['w:body'];
  if (!body) {
    throw new Error('Không đọc được nội dung w:body trong file .docx.');
  }

  // Extract page setup from w:sectPr
  const sectPr = asArray(body['w:sectPr'])[0];
  const pgMar = sectPr?.['w:pgMar'];
  const toMm = (attr: string, fallbackMm: number) => {
    const raw = Number(getAttr(pgMar, attr));
    return !Number.isNaN(raw) && raw > 0 ? Math.round(raw / TWIPS_PER_MM) : fallbackMm;
  };

  const pageSetup: WordPageSetup = {
    pageSize: 'A4',
    marginTopMm: toMm('w:top', 20),
    marginRightMm: toMm('w:right', 15),
    marginBottomMm: toMm('w:bottom', 20),
    marginLeftMm: toMm('w:left', 30),
  };

  const paragraphs: ExtractedDocxParagraph[] = [];
  collectParagraphsFromContainer(body, false, paragraphs, { value: 0 });

  return {
    pageSetup,
    paragraphs: paragraphs.slice(0, 90),
  };
}
