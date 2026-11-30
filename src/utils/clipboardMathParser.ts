/**
 * Bộ chuyển đổi nội dung Clipboard (HTML / Word OMML / MathML / KaTeX) sang văn bản kèm LaTeX ($...$).
 * Bản self-contained không phụ thuộc thư viện ngoài.
 */

function getTag(el: Element): string {
  const raw = el.localName || el.nodeName || '';
  return (raw.split(':').pop() || '').toLowerCase();
}

function getElementChildren(el: Element): Element[] {
  const res: Element[] = [];
  for (let i = 0; i < el.childNodes.length; i++) {
    if (el.childNodes[i].nodeType === 1) {
      res.push(el.childNodes[i] as Element);
    }
  }
  return res;
}

function getChildByTag(node: Element, localName: string): Element | null {
  const target = localName.toLowerCase();
  for (let i = 0; i < node.childNodes.length; i++) {
    const child = node.childNodes[i];
    if (child.nodeType === 1) {
      const el = child as Element;
      if (getTag(el) === target) return el;
    }
  }
  return null;
}

function getOmmlVal(el: Element | null, fallback = ''): string {
  if (!el) return fallback;
  return el.getAttribute('m:val') || el.getAttribute('val') || fallback;
}

function replaceMathUnicode(text: string): string {
  return text
    .replace(/∞/g, '\\infty ')
    .replace(/π/g, '\\pi ')
    .replace(/α/g, '\\alpha ')
    .replace(/β/g, '\\beta ')
    .replace(/γ/g, '\\gamma ')
    .replace(/δ/g, '\\delta ')
    .replace(/θ/g, '\\theta ')
    .replace(/λ/g, '\\lambda ')
    .replace(/Δ/g, '\\Delta ')
    .replace(/±/g, '\\pm ')
    .replace(/≤/g, '\\le ')
    .replace(/≥/g, '\\ge ')
    .replace(/≠/g, '\\neq ')
    .replace(/×/g, '\\times ')
    .replace(/·/g, '\\cdot ')
    .replace(/÷/g, '\\div ')
    .replace(/∈/g, '\\in ')
    .replace(/∉/g, '\\notin ')
    .replace(/⊂/g, '\\subset ')
    .replace(/∪/g, '\\cup ')
    .replace(/∩/g, '\\cap ')
    .replace(/→/g, '\\to ')
    .replace(/⇒/g, '\\Rightarrow ')
    .replace(/⇔/g, '\\Leftrightarrow ')
    .replace(/∀/g, '\\forall ')
    .replace(/∃/g, '\\exists ')
    .replace(/ℝ/g, '\\mathbb{R}')
    .replace(/ℤ/g, '\\mathbb{Z}')
    .replace(/ℕ/g, '\\mathbb{N}')
    .replace(/ℚ/g, '\\mathbb{Q}');
}

function ommlChildrenToLatex(node: Element): string {
  let result = '';
  for (let i = 0; i < node.childNodes.length; i++) {
    const child = node.childNodes[i];
    if (child.nodeType === 1) {
      result += ommlNodeToLatex(child as Element);
    } else if (child.nodeType === 3) {
      result += child.textContent || '';
    }
  }
  return result;
}

/**
 * Chuyển đổi phần tử OMML (Office Math Markup Language) của Word sang LaTeX.
 */
export function ommlNodeToLatex(node: Element): string {
  const tag = getTag(node);

  if (tag === 'f') {
    const num = getChildByTag(node, 'num');
    const den = getChildByTag(node, 'den');
    return `\\frac{${num ? ommlChildrenToLatex(num).trim() : ''}}{${den ? ommlChildrenToLatex(den).trim() : ''}}`;
  }

  if (tag === 'ssup') {
    const base = getChildByTag(node, 'e');
    const sup = getChildByTag(node, 'sup');
    return `{${base ? ommlChildrenToLatex(base).trim() : ''}}^{${sup ? ommlChildrenToLatex(sup).trim() : ''}}`;
  }

  if (tag === 'ssub') {
    const base = getChildByTag(node, 'e');
    const sub = getChildByTag(node, 'sub');
    return `{${base ? ommlChildrenToLatex(base).trim() : ''}}_{${sub ? ommlChildrenToLatex(sub).trim() : ''}}`;
  }

  if (tag === 'ssubsup') {
    const base = getChildByTag(node, 'e');
    const sub = getChildByTag(node, 'sub');
    const sup = getChildByTag(node, 'sup');
    return `{${base ? ommlChildrenToLatex(base).trim() : ''}}_{${sub ? ommlChildrenToLatex(sub).trim() : ''}}^{${sup ? ommlChildrenToLatex(sup).trim() : ''}}`;
  }

  if (tag === 'rad') {
    const degEl = getChildByTag(node, 'deg');
    const eEl = getChildByTag(node, 'e');
    const deg = degEl ? ommlChildrenToLatex(degEl).trim() : '';
    const e = eEl ? ommlChildrenToLatex(eEl).trim() : '';
    return deg ? `\\sqrt[${deg}]{${e}}` : `\\sqrt{${e}}`;
  }

  if (tag === 'd') {
    const dPr = getChildByTag(node, 'dpr');
    let begChr = '(';
    let endChr = ')';
    if (dPr) {
      begChr = getOmmlVal(getChildByTag(dPr, 'begchr'), '(');
      endChr = getOmmlVal(getChildByTag(dPr, 'endchr'), ')');
    }
    const eEl = getChildByTag(node, 'e');
    const content = eEl ? ommlChildrenToLatex(eEl).trim() : '';
    const openMap: Record<string, string> = { '(': '\\left(', '[': '\\left[', '{': '\\left\\{', '|': '\\left|', '': '\\left.' };
    const closeMap: Record<string, string> = { ')': '\\right)', ']': '\\right]', '}': '\\right\\}', '|': '\\right|', '': '\\right.' };
    const openP = openMap[begChr] ?? `\\left${begChr}`;
    const closeP = closeMap[endChr] ?? `\\right${endChr}`;
    return `${openP} ${content} ${closeP}`;
  }

  if (tag === 'nary') {
    const naryPr = getChildByTag(node, 'narypr');
    const chr = getOmmlVal(naryPr ? getChildByTag(naryPr, 'chr') : null, '∫');
    const subEl = getChildByTag(node, 'sub');
    const supEl = getChildByTag(node, 'sup');
    const eEl = getChildByTag(node, 'e');
    const sub = subEl ? ommlChildrenToLatex(subEl).trim() : '';
    const sup = supEl ? ommlChildrenToLatex(supEl).trim() : '';
    const body = eEl ? ommlChildrenToLatex(eEl).trim() : '';
    const opMap: Record<string, string> = { '∫': '\\int', '∬': '\\iint', '∭': '\\iiint', '∮': '\\oint', '∑': '\\sum', '∏': '\\prod', '⋃': '\\bigcup', '⋂': '\\bigcap' };
    const op = opMap[chr] || '\\int';
    return `${op}${sub ? `_{${sub}}` : ''}${sup ? `^{${sup}}` : ''} ${body}`;
  }

  if (tag === 'func') {
    const fNameEl = getChildByTag(node, 'fname');
    const eEl = getChildByTag(node, 'e');
    const fName = fNameEl ? ommlChildrenToLatex(fNameEl).trim() : '';
    const body = eEl ? ommlChildrenToLatex(eEl).trim() : '';
    const stdFuncs = ['sin', 'cos', 'tan', 'cot', 'sec', 'csc', 'arcsin', 'arccos', 'arctan', 'ln', 'log', 'exp', 'lim', 'max', 'min', 'sup', 'inf'];
    const formattedName = stdFuncs.includes(fName.toLowerCase()) ? `\\${fName.toLowerCase()}` : fName;
    return `${formattedName} ${body}`;
  }

  if (tag === 'limlow' || tag === 'limupp') {
    const eEl = getChildByTag(node, 'e');
    const limEl = getChildByTag(node, 'lim');
    const base = eEl ? ommlChildrenToLatex(eEl).trim() : '';
    const lim = limEl ? ommlChildrenToLatex(limEl).trim() : '';
    const formattedBase = base.toLowerCase() === 'lim' ? '\\lim' : base;
    return tag === 'limlow' ? `${formattedBase}_{${lim}}` : `${formattedBase}^{${lim}}`;
  }

  if (tag === 'bar') {
    const eEl = getChildByTag(node, 'e');
    return `\\overline{${eEl ? ommlChildrenToLatex(eEl).trim() : ''}}`;
  }

  if (tag === 'acc') {
    const accPr = getChildByTag(node, 'accpr');
    const chr = getOmmlVal(accPr ? getChildByTag(accPr, 'chr') : null, '^');
    const eEl = getChildByTag(node, 'e');
    const body = eEl ? ommlChildrenToLatex(eEl).trim() : '';
    if (chr === '⃗' || chr === '→') return `\\vec{${body}}`;
    if (chr === '¯' || chr === '̅') return `\\bar{${body}}`;
    if (chr === '~' || chr === '̃') return `\\tilde{${body}}`;
    return `\\hat{${body}}`;
  }

  if (tag === 'm') {
    const rows: string[] = [];
    for (let i = 0; i < node.childNodes.length; i++) {
      const child = node.childNodes[i];
      if (child.nodeType === 1 && getTag(child as Element) === 'mr') {
        const cols: string[] = [];
        const mrEl = child as Element;
        for (let j = 0; j < mrEl.childNodes.length; j++) {
          const cell = mrEl.childNodes[j];
          if (cell.nodeType === 1 && getTag(cell as Element) === 'e') {
            cols.push(ommlChildrenToLatex(cell as Element).trim());
          }
        }
        if (cols.length > 0) rows.push(cols.join(' & '));
      }
    }
    return `\\begin{matrix} ${rows.join(' \\\\ ')} \\end{matrix}`;
  }

  if (tag === 'eqarr') {
    const eqs: string[] = [];
    for (let i = 0; i < node.childNodes.length; i++) {
      const child = node.childNodes[i];
      if (child.nodeType === 1 && getTag(child as Element) === 'e') {
        const line = ommlChildrenToLatex(child as Element).trim();
        if (line) eqs.push(line);
      }
    }
    return eqs.join(' \\\\ ');
  }

  if (tag.endsWith('pr') && tag !== 'expr') {
    return '';
  }

  if (tag === 't') {
    return replaceMathUnicode(node.textContent || '');
  }

  return ommlChildrenToLatex(node);
}

/**
 * Chuyển đổi một phần tử MathML (<math> / <mml:math>) sang chuỗi LaTeX.
 */
export function mathmlNodeToLatex(node: Element): string {
  const tag = getTag(node);

  if (tag === 'math' || tag === 'semantics') {
    const annotations = node.getElementsByTagName('annotation');
    for (let i = 0; i < annotations.length; i++) {
      const enc = annotations[i].getAttribute('encoding') || '';
      if (enc.includes('tex') || enc.includes('latex')) {
        const tex = (annotations[i].textContent || '').trim();
        if (tex) return tex;
      }
    }
  }

  if (tag === 'annotation' || tag === 'annotation-xml') {
    return '';
  }

  const children = getElementChildren(node);

  if (tag === 'mfrac') {
    const num = children[0] ? mathmlNodeToLatex(children[0]).trim() : '';
    const den = children[1] ? mathmlNodeToLatex(children[1]).trim() : '';
    return `\\frac{${num}}{${den}}`;
  }

  if (tag === 'msup') {
    const base = children[0] ? mathmlNodeToLatex(children[0]).trim() : '';
    const sup = children[1] ? mathmlNodeToLatex(children[1]).trim() : '';
    return `{${base}}^{${sup}}`;
  }

  if (tag === 'msub') {
    const base = children[0] ? mathmlNodeToLatex(children[0]).trim() : '';
    const sub = children[1] ? mathmlNodeToLatex(children[1]).trim() : '';
    return `{${base}}_{${sub}}`;
  }

  if (tag === 'msubsup') {
    const base = children[0] ? mathmlNodeToLatex(children[0]).trim() : '';
    const sub = children[1] ? mathmlNodeToLatex(children[1]).trim() : '';
    const sup = children[2] ? mathmlNodeToLatex(children[2]).trim() : '';
    return `{${base}}_{${sub}}^{${sup}}`;
  }

  if (tag === 'msqrt') {
    const body = children.map(mathmlNodeToLatex).join('').trim();
    return `\\sqrt{${body}}`;
  }

  if (tag === 'mroot') {
    const body = children[0] ? mathmlNodeToLatex(children[0]).trim() : '';
    const deg = children[1] ? mathmlNodeToLatex(children[1]).trim() : '';
    return deg ? `\\sqrt[${deg}]{${body}}` : `\\sqrt{${body}}`;
  }

  if (tag === 'mfenced') {
    const open = node.getAttribute('open') ?? '(';
    const close = node.getAttribute('close') ?? ')';
    const sep = node.getAttribute('separators') ?? ',';
    const inner = children.map(mathmlNodeToLatex).join(`${sep} `);
    return `${open}${inner}${close}`;
  }

  if (tag === 'mover') {
    const base = children[0] ? mathmlNodeToLatex(children[0]).trim() : '';
    const over = children[1] ? mathmlNodeToLatex(children[1]).trim() : '';
    if (over === '¯' || over === '‾' || over === '\\bar') return `\\overline{${base}}`;
    if (over === '\\to ' || over === '→' || over === '⃗') return `\\vec{${base}}`;
    if (over === '^' || over === 'ˆ') return `\\hat{${base}}`;
    return `\\overset{${over}}{${base}}`;
  }

  if (tag === 'munder') {
    const base = children[0] ? mathmlNodeToLatex(children[0]).trim() : '';
    const under = children[1] ? mathmlNodeToLatex(children[1]).trim() : '';
    if (base === 'lim') return `\\lim_{${under}}`;
    return `\\underset{${under}}{${base}}`;
  }

  if (tag === 'munderover') {
    const base = children[0] ? mathmlNodeToLatex(children[0]).trim() : '';
    const under = children[1] ? mathmlNodeToLatex(children[1]).trim() : '';
    const over = children[2] ? mathmlNodeToLatex(children[2]).trim() : '';
    return `${base}_{${under}}^{${over}}`;
  }

  if (tag === 'mtable') {
    const rows = children.map(mathmlNodeToLatex).filter(Boolean);
    return `\\begin{matrix} ${rows.join(' \\\\ ')} \\end{matrix}`;
  }

  if (tag === 'mtr') {
    return children.map(mathmlNodeToLatex).join(' & ');
  }

  if (tag === 'mtd') {
    return children.map(mathmlNodeToLatex).join('');
  }

  if (tag === 'mspace') {
    return ' ';
  }

  if (tag === 'mtext') {
    const txt = (node.textContent || '').trim();
    return txt ? `\\text{${txt}}` : '';
  }

  if (tag === 'mi' || tag === 'mn' || tag === 'mo') {
    const raw = (node.textContent || '').replace(/\u2061/g, '').trim();
    if (!raw) return '';
    return replaceMathUnicode(raw);
  }

  if (children.length > 0) {
    return children.map(mathmlNodeToLatex).join('');
  }
  return replaceMathUnicode((node.textContent || '').trim());
}

function preprocessWordClipboardHtml(html: string): string {
  return html
    .replace(/<!--\[if\s+!msEquation\]-->[\s\S]*?<!--\[endif\]-->/gi, '')
    .replace(/<!\[if\s+!msEquation\]>[\s\S]*?<!\[endif\]>/gi, '')
    .replace(/<!--\[if\s+gte\s+msEquation[^\]]*\]>([\s\S]*?)<!\[endif\]-->/gi, '$1')
    .replace(/<!\[if\s+gte\s+msEquation[^\]]*\]>([\s\S]*?)<!\[endif\]>/gi, '$1');
}

const BLOCK_TAGS = new Set([
  'p', 'div', 'li', 'tr', 'h1', 'h2', 'h3', 'h4', 'h5', 'h6', 'blockquote', 'pre',
]);

const IGNORED_TAGS = new Set([
  'style', 'script', 'head', 'meta', 'link', 'title', 'xml', 'shapetype', 'shape',
]);

/**
 * Chuyển đổi nội dung HTML từ clipboard (Word, Google Docs, Web) thành văn bản thuần kèm công thức LaTeX $...$.
 */
export function convertClipboardHtmlToLatexText(html: string): { text: string; formulaCount: number } {
  if (!html || typeof DOMParser === 'undefined') {
    return { text: '', formulaCount: 0 };
  }

  const cleanedHtml = preprocessWordClipboardHtml(html);
  const parser = new DOMParser();
  const doc = parser.parseFromString(cleanedHtml, 'text/html');
  const root = doc.body || doc.documentElement;
  if (!root) return { text: '', formulaCount: 0 };

  let formulaCount = 0;

  const walk = (node: Node): string => {
    if (node.nodeType === 3) {
      return (node.textContent || '').replace(/\u00A0/g, ' ').replace(/[\r\n]+/g, ' ');
    }
    if (node.nodeType !== 1) return '';

    const el = node as Element;
    const tag = getTag(el);

    if (IGNORED_TAGS.has(tag)) {
      return '';
    }

    if (tag === 'br') {
      return '\n';
    }

    if (tag === 'omathpara') {
      const childOmaths: Element[] = [];
      for (let i = 0; i < el.childNodes.length; i++) {
        const ch = el.childNodes[i];
        if (ch.nodeType === 1 && getTag(ch as Element) === 'omath') {
          childOmaths.push(ch as Element);
        }
      }
      if (childOmaths.length > 0) {
        const parts = childOmaths
          .map((m) => ommlNodeToLatex(m).trim())
          .filter(Boolean)
          .map((latex) => {
            formulaCount++;
            return ` $${latex}$ `;
          });
        return parts.join(' ');
      }
      const latex = ommlNodeToLatex(el).trim();
      if (latex) {
        formulaCount++;
        return ` $${latex}$ `;
      }
      return '';
    }

    if (tag === 'omath') {
      const latex = ommlNodeToLatex(el).trim();
      if (latex) {
        formulaCount++;
        return ` $${latex}$ `;
      }
      return '';
    }

    if (tag === 'math') {
      const latex = mathmlNodeToLatex(el).trim();
      if (latex) {
        formulaCount++;
        return ` $${latex}$ `;
      }
      return '';
    }

    if (tag === 'sup') {
      const inner = Array.from(el.childNodes).map(walk).join('').trim();
      if (inner) {
        formulaCount++;
        return `$^{${inner}}$`;
      }
      return '';
    }
    if (tag === 'sub') {
      const inner = Array.from(el.childNodes).map(walk).join('').trim();
      if (inner) {
        formulaCount++;
        return `$_{${inner}}$`;
      }
      return '';
    }

    let inner = '';
    for (let i = 0; i < el.childNodes.length; i++) {
      inner += walk(el.childNodes[i]);
    }

    if (tag === 'td' || tag === 'th') {
      return inner.trim() ? `${inner.trim()} ` : '';
    }

    if (BLOCK_TAGS.has(tag)) {
      const trimmed = inner.trim();
      return trimmed ? `${trimmed}\n` : '\n';
    }

    return inner;
  };

  const rawText = walk(root);
  const normalized = rawText
    .split('\n')
    .map((line) =>
      line
        .replace(/[ \t]{2,}/g, ' ')
        .replace(/\s+([.,;:?!)])/g, '$1')
        .trim()
    )
    .join('\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();

  return { text: normalized, formulaCount };
}

/**
 * Trích xuất nội dung từ sự kiện dán (ClipboardEvent) ưu tiên giữ công thức toán học dưới dạng LaTeX.
 */
export function extractClipboardContent(clipboardData: Pick<DataTransfer, 'getData'>): {
  text: string;
  formulaCount: number;
  source: 'html-math' | 'plain';
} {
  const plainText = clipboardData.getData('text/plain') || '';
  const html = clipboardData.getData('text/html') || '';

  const hasPotentialMath =
    /msEquation|oMath|<math|<mml:math|<sup|<sub/i.test(html);

  if (html && hasPotentialMath) {
    const converted = convertClipboardHtmlToLatexText(html);
    if (converted.formulaCount > 0 && converted.text.trim().length > 0) {
      return {
        text: converted.text,
        formulaCount: converted.formulaCount,
        source: 'html-math',
      };
    }
  }

  return {
    text: plainText,
    formulaCount: 0,
    source: 'plain',
  };
}

let isGlobalPasteInstalled = false;

/**
 * Cài đặt bộ lắng nghe dán (paste) toàn cục cho mọi ô nhập liệu (<textarea>, <input type="text">).
 * Khi người dùng dán từ Word / Web có công thức OMML, MathML hoặc <sup>/<sub>,
 * hệ thống tự động chuyển sang LaTeX ($...$) và cập nhật chuẩn cho React controlled inputs.
 */
export function installGlobalMathPasteHandler(): void {
  if (typeof document === 'undefined' || isGlobalPasteInstalled) return;
  isGlobalPasteInstalled = true;

  document.addEventListener('paste', (e: ClipboardEvent) => {
    if (e.defaultPrevented || !e.clipboardData) return;

    const target = e.target as HTMLElement | null;
    if (!target) return;

    const isTextArea = target instanceof HTMLTextAreaElement;
    const isTextInput =
      target instanceof HTMLInputElement &&
      (!target.type || target.type === 'text' || target.type === 'search');

    if (!isTextArea && !isTextInput) return;
    if (target.readOnly || target.disabled) return;
    if (target.getAttribute('data-no-math-paste') === 'true') return;

    const extracted = extractClipboardContent(e.clipboardData);
    if (extracted.source !== 'html-math') return;

    e.preventDefault();

    const start = target.selectionStart ?? target.value.length;
    const end = target.selectionEnd ?? target.value.length;
    const nextValue = target.value.slice(0, start) + extracted.text + target.value.slice(end);

    const proto = isTextArea ? HTMLTextAreaElement.prototype : HTMLInputElement.prototype;
    const nativeSetter = Object.getOwnPropertyDescriptor(proto, 'value')?.set;
    if (nativeSetter) {
      nativeSetter.call(target, nextValue);
    } else {
      target.value = nextValue;
    }

    target.dispatchEvent(new Event('input', { bubbles: true }));

    requestAnimationFrame(() => {
      const cursorPos = start + extracted.text.length;
      target.selectionStart = cursorPos;
      target.selectionEnd = cursorPos;
    });
  });
}
