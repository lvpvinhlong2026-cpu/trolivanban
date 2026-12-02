import React, { useState, useRef, useMemo, useEffect } from 'react';
import katex from 'katex';
import 'katex/dist/katex.min.css';
import { toPng, toBlob } from 'html-to-image';
import {
  Workflow,
  Plus,
  Trash2,
  Download,
  Copy,
  Check,
  RotateCcw,
  Sliders,
  Sparkles,
  Edit3,
  X,
} from 'lucide-react';

export interface AnalysisNode {
  id: string;
  content: string;
  italic?: boolean;
  offsetX?: number;
  offsetY?: number;
  children: AnalysisNode[];
}

type ConnectorStyle = 'straight' | 'orthogonal';
type BoxStyle = 'sharp' | 'rounded' | 'tinted';

interface LayoutBox {
  node: AnalysisNode;
  x: number;
  y: number;
  w: number;
  h: number;
  parentX?: number;
  parentY?: number;
  parentH?: number;
}

interface EditingBox {
  nodeId: string;
  x: number;
  y: number;
}

const uid = () => `an_${Math.random().toString(36).slice(2, 9)}`;

const PRESETS: { id: string; name: string; desc: string; tree: () => AnalysisNode }[] = [
  {
    id: 'perp_template',
    name: 'Chứng minh vuông góc (như hình mẫu)',
    desc: 'BC ⊥ (SAM) → BC ⊥ ... → Lí do',
    tree: () => ({
      id: 'root',
      content: '$BC \\perp (SAM)$',
      children: [
        {
          id: uid(),
          content: '$BC \\perp \\dots$',
          children: [{ id: uid(), content: 'Lí do', italic: true, children: [] }],
        },
        {
          id: uid(),
          content: '$BC \\perp \\dots$',
          children: [{ id: uid(), content: 'Lí do', italic: true, children: [] }],
        },
      ],
    }),
  },
  {
    id: 'perp_filled',
    name: 'Mẫu hoàn chỉnh: BC ⊥ (SAM)',
    desc: 'Điền sẵn 2 điều kiện và lí do cụ thể',
    tree: () => ({
      id: 'root',
      content: '$BC \\perp (SAM)$',
      children: [
        {
          id: uid(),
          content: '$BC \\perp AM$',
          children: [
            {
              id: uid(),
              content: 'Do $AM$ là đường cao $\\triangle ABC$',
              italic: true,
              children: [],
            },
          ],
        },
        {
          id: uid(),
          content: '$BC \\perp SA$',
          children: [
            {
              id: uid(),
              content: 'Do $SA \\perp (ABC)$',
              italic: true,
              children: [],
            },
          ],
        },
      ],
    }),
  },
  {
    id: 'parallel_plane',
    name: 'Chứng minh 2 mặt phẳng song song',
    desc: '(P) // (Q) với 2 đường cắt nhau',
    tree: () => ({
      id: 'root',
      content: '$(P) \\parallel (Q)$',
      children: [
        {
          id: uid(),
          content: '$a \\parallel (Q)$',
          children: [{ id: uid(), content: 'Do $a \\parallel a\' \\subset (Q)$', italic: true, children: [] }],
        },
        {
          id: uid(),
          content: '$b \\parallel (Q)$',
          children: [{ id: uid(), content: 'Do $b \\parallel b\' \\subset (Q)$', italic: true, children: [] }],
        },
        {
          id: uid(),
          content: '$a \\cap b = \\{I\\} \\subset (P)$',
          children: [{ id: uid(), content: 'Hai đường thẳng cắt nhau', italic: true, children: [] }],
        },
      ],
    }),
  },
  {
    id: 'algebra_analysis',
    name: 'Phân tích bài toán Đại số / Giải tích',
    desc: 'Tìm điều kiện → Biến đổi → Kết luận',
    tree: () => ({
      id: 'root',
      content: 'Hàm số đồng biến trên $\\mathbb{R}$',
      children: [
        {
          id: uid(),
          content: '$y\' \\ge 0, \\forall x \\in \\mathbb{R}$',
          children: [{ id: uid(), content: '$a > 0$ và $\\Delta\' \\le 0$', italic: true, children: [] }],
        },
        {
          id: uid(),
          content: 'Dấu $=$ xảy ra tại hữu hạn điểm',
          children: [{ id: uid(), content: 'Kiểm tra lại nghiệm của $m$', italic: true, children: [] }],
        },
      ],
    }),
  },
];

const QUICK_CHIP_GROUPS: { title: string; items: { label: string; insert: string; title?: string }[] }[] = [
  {
    title: 'Phân số, Mũ, Căn',
    items: [
      { label: 'a/b', insert: '\\frac{}{}', title: 'Phân số' },
      { label: 'xⁿ', insert: '^{}', title: 'Số mũ / Lũy thừa' },
      { label: 'x²', insert: '^2', title: 'Bình phương' },
      { label: 'xₙ', insert: '_{}', title: 'Chỉ số dưới' },
      { label: '√', insert: '\\sqrt{}', title: 'Căn bậc hai' },
      { label: 'ⁿ√', insert: '\\sqrt[]{}', title: 'Căn bậc n' },
      { label: '|x|', insert: '||', title: 'Giá trị tuyệt đối' },
      { label: 'x̄', insert: '\\overline{}', title: 'Gạch ngang trên' },
      { label: 'v⃗', insert: '\\vec{}', title: 'Vectơ' },
      { label: '$...$', insert: '$$', title: 'Bọc công thức toán' },
    ],
  },
  {
    title: 'Hình học & Hy Lạp',
    items: [
      { label: '⊥', insert: '\\perp ', title: 'Vuông góc' },
      { label: '∥', insert: '\\parallel ', title: 'Song song' },
      { label: '△', insert: '\\triangle ', title: 'Tam giác' },
      { label: '∠', insert: '\\widehat{}', title: 'Góc' },
      { label: '°', insert: '^\\circ', title: 'Độ' },
      { label: 'π', insert: '\\pi', title: 'Pi' },
      { label: 'Δ', insert: '\\Delta', title: 'Delta' },
      { label: 'α', insert: '\\alpha', title: 'Alpha' },
      { label: 'β', insert: '\\beta', title: 'Beta' },
      { label: 'φ', insert: '\\varphi', title: 'Phi' },
    ],
  },
  {
    title: 'So sánh, Tập hợp & Suy luận',
    items: [
      { label: '≤', insert: '\\le ', title: 'Nhỏ hơn hoặc bằng' },
      { label: '≥', insert: '\\ge ', title: 'Lớn hơn hoặc bằng' },
      { label: '≠', insert: '\\ne ', title: 'Khác' },
      { label: '≈', insert: '\\approx ', title: 'Xấp xỉ' },
      { label: '±', insert: '\\pm ', title: 'Cộng trừ' },
      { label: '⋅', insert: '\\cdot ', title: 'Nhân' },
      { label: '⇒', insert: '\\Rightarrow ', title: 'Suy ra' },
      { label: '⇔', insert: '\\Leftrightarrow ', title: 'Tương đương' },
      { label: '∈', insert: '\\in ', title: 'Thuộc' },
      { label: '∉', insert: '\\notin ', title: 'Không thuộc' },
      { label: '⊂', insert: '\\subset ', title: 'Tập con' },
      { label: '∩', insert: '\\cap ', title: 'Giao' },
      { label: '∪', insert: '\\cup ', title: 'Hợp' },
      { label: '∅', insert: '\\emptyset', title: 'Tập rỗng' },
      { label: 'ℝ', insert: '\\mathbb{R}', title: 'Tập số thực' },
      { label: '∀', insert: '\\forall ', title: 'Với mọi' },
      { label: '∃', insert: '\\exists ', title: 'Tồn tại' },
      { label: '∞', insert: '\\infty', title: 'Vô cực' },
    ],
  },
];

function escapeHtml(s: string): string {
  return s
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

/**
 * Renders mixed Vietnamese text and inline LaTeX ($...$).
 * If the string has no `$` but looks like pure math (contains `\` or `^` or `_`), renders as KaTeX.
 */
function renderMixedHtml(raw: string): string {
  const text = (raw || '').trim();
  if (!text) return '';

  if (text.includes('$')) {
    const parts = text.split(/(\$[^$]+\$)/g);
    return parts
      .map((part) => {
        if (part.startsWith('$') && part.endsWith('$') && part.length >= 2) {
          const math = part.slice(1, -1).trim();
          if (!math) return '';
          try {
            return katex.renderToString(math, {
              throwOnError: false,
              displayMode: false,
              strict: false,
            });
          } catch {
            return escapeHtml(part);
          }
        }
        return escapeHtml(part);
      })
      .join('');
  }

  // Fallback: pure LaTeX without $ delimiters
  if (/\\[a-zA-Z]+|[_^{}]/.test(text)) {
    try {
      return katex.renderToString(text, {
        throwOnError: false,
        displayMode: false,
        strict: false,
      });
    } catch {
      return escapeHtml(text);
    }
  }

  return escapeHtml(text);
}

function countLeaves(node: AnalysisNode): number {
  if (!node.children || node.children.length === 0) return 1;
  return node.children.reduce((sum, c) => sum + countLeaves(c), 0);
}

function getMaxDepth(node: AnalysisNode, depth = 0): number {
  if (!node.children || node.children.length === 0) return depth;
  return Math.max(...node.children.map((c) => getMaxDepth(c, depth + 1)));
}

function findNode(root: AnalysisNode, id: string): AnalysisNode | null {
  if (root.id === id) return root;
  for (const c of root.children) {
    const found = findNode(c, id);
    if (found) return found;
  }
  return null;
}

function updateNode(
  root: AnalysisNode,
  targetId: string,
  updater: (n: AnalysisNode) => AnalysisNode
): AnalysisNode {
  if (root.id === targetId) return updater(root);
  return {
    ...root,
    children: root.children.map((c) => updateNode(c, targetId, updater)),
  };
}

function deleteNode(root: AnalysisNode, targetId: string): AnalysisNode {
  return {
    ...root,
    children: root.children
      .filter((c) => c.id !== targetId)
      .map((c) => deleteNode(c, targetId)),
  };
}

function resetAnalysisOffsets(root: AnalysisNode): AnalysisNode {
  return {
    ...root,
    offsetX: 0,
    offsetY: 0,
    children: root.children.map(resetAnalysisOffsets),
  };
}

export default function AnalysisTreeEditor() {
  const [tree, setTree] = useState<AnalysisNode>(() => PRESETS[0].tree());
  const [connectorStyle, setConnectorStyle] = useState<ConnectorStyle>('straight');
  const [boxStyle, setBoxStyle] = useState<BoxStyle>('rounded');
  const [borderRadius, setBorderRadius] = useState<number>(12);
  const [showArrows, setShowArrows] = useState<boolean>(false);
  const [boxWidth, setBoxWidth] = useState<number>(210);
  const [boxHeight, setBoxHeight] = useState<number>(54);
  const [colGap, setColGap] = useState<number>(56);
  const [rowGap, setRowGap] = useState<number>(48);
  const [fontSize, setFontSize] = useState<number>(16);
  const [strokeWidth, setStrokeWidth] = useState<number>(1.3);

  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [editing, setEditing] = useState<EditingBox | null>(null);
  const [editValue, setEditValue] = useState<string>('');
  const [editItalic, setEditItalic] = useState<boolean>(false);
  const [copiedImg, setCopiedImg] = useState<boolean>(false);
  const [statusMsg, setStatusMsg] = useState<string>('');

  const diagramRef = useRef<HTMLDivElement>(null);
  const editInputRef = useRef<HTMLInputElement>(null);
  const dragRef = useRef<{
    lb: LayoutBox;
    startX: number;
    startY: number;
    origX: number;
    origY: number;
    moved: boolean;
  } | null>(null);

  useEffect(() => {
    const onMouseMove = (e: MouseEvent) => {
      const d = dragRef.current;
      if (!d) return;
      const dx = e.clientX - d.startX;
      const dy = e.clientY - d.startY;
      if (!d.moved && Math.hypot(dx, dy) < 4) return;
      d.moved = true;
      setTree((prev) =>
        updateNode(prev, d.lb.node.id, (n) => ({
          ...n,
          offsetX: d.origX + dx,
          offsetY: d.origY + dy,
        }))
      );
    };
    const onMouseUp = () => {
      const d = dragRef.current;
      if (!d) return;
      dragRef.current = null;
      if (!d.moved) {
        startEdit(d.lb);
      }
    };
    window.addEventListener('mousemove', onMouseMove);
    window.addEventListener('mouseup', onMouseUp);
    return () => {
      window.removeEventListener('mousemove', onMouseMove);
      window.removeEventListener('mouseup', onMouseUp);
    };
  }, []);

  useEffect(() => {
    if (editing && editInputRef.current) {
      editInputRef.current.focus();
      editInputRef.current.select();
    }
  }, [editing]);

  const { layoutBoxes, width, height } = useMemo(() => {
    const totalLeaves = countLeaves(tree);
    const maxDepth = getMaxDepth(tree);
    const padX = 36;
    const padY = 28;
    const slotW = boxWidth + colGap;
    const slotH = boxHeight + rowGap;

    const boxes: LayoutBox[] = [];
    let leafCursor = 0;

    const assign = (node: AnalysisNode, depth: number): { baseX: number; baseY: number } => {
      let baseCenterX = 0;
      const baseTopY = padY + depth * slotH;

      if (!node.children || node.children.length === 0) {
        baseCenterX = padX + leafCursor * slotW + boxWidth / 2;
        leafCursor++;
      } else {
        const childCoords = node.children.map((c) => assign(c, depth + 1));
        baseCenterX = (childCoords[0].baseX + childCoords[childCoords.length - 1].baseX) / 2;
      }

      const centerX = baseCenterX + (node.offsetX || 0);
      const topY = baseTopY + (node.offsetY || 0);

      for (const child of node.children) {
        const lb = boxes.find((b) => b.node.id === child.id);
        if (lb) {
          lb.parentX = centerX;
          lb.parentY = topY;
          lb.parentH = boxHeight;
        }
      }

      boxes.push({
        node,
        x: centerX,
        y: topY,
        w: boxWidth,
        h: boxHeight,
      });

      return { baseX: baseCenterX, baseY: baseTopY };
    };

    assign(tree, 0);

    const w = padX * 2 + totalLeaves * boxWidth + Math.max(0, totalLeaves - 1) * colGap;
    const h = padY * 2 + (maxDepth + 1) * boxHeight + maxDepth * rowGap;

    return { layoutBoxes: boxes, width: Math.max(460, w), height: Math.max(260, h) };
  }, [tree, boxWidth, boxHeight, colGap, rowGap]);

  const startEdit = (lb: LayoutBox) => {
    setSelectedId(lb.node.id);
    setEditing({ nodeId: lb.node.id, x: lb.x, y: lb.y + lb.h });
    setEditValue(lb.node.content);
    setEditItalic(Boolean(lb.node.italic));
  };

  const commitEdit = () => {
    if (!editing) return;
    setTree((prev) =>
      updateNode(prev, editing.nodeId, (n) => ({
        ...n,
        content: editValue,
        italic: editItalic,
      }))
    );
    setEditing(null);
  };

  const handleAddChild = (parentId: string) => {
    const newChild: AnalysisNode = {
      id: uid(),
      content: 'Điều kiện / Lí do',
      children: [],
    };
    setTree((prev) =>
      updateNode(prev, parentId, (n) => ({
        ...n,
        children: [...n.children, newChild],
      }))
    );
    setSelectedId(newChild.id);
  };

  const handleDeleteNode = (nodeId: string) => {
    if (nodeId === tree.id) return;
    setTree((prev) => deleteNode(prev, nodeId));
    if (selectedId === nodeId) setSelectedId(null);
    if (editing?.nodeId === nodeId) setEditing(null);
  };

  const handleDownloadPng = async () => {
    if (!diagramRef.current) return;
    setEditing(null);
    setSelectedId(null);
    await new Promise((r) => setTimeout(r, 40));
    try {
      const dataUrl = await toPng(diagramRef.current, {
        backgroundColor: '#ffffff',
        pixelRatio: 3,
      });
      const a = document.createElement('a');
      a.href = dataUrl;
      a.download = `so_do_phan_tich_${Date.now()}.png`;
      a.click();
      setStatusMsg('Đã tải ảnh PNG sắc nét!');
      setTimeout(() => setStatusMsg(''), 2500);
    } catch {
      setStatusMsg('Không thể xuất ảnh PNG.');
    }
  };

  const handleCopyPng = async () => {
    if (!diagramRef.current) return;
    setEditing(null);
    setSelectedId(null);
    await new Promise((r) => setTimeout(r, 40));
    try {
      const blob = await toBlob(diagramRef.current, {
        backgroundColor: '#ffffff',
        pixelRatio: 3,
      });
      if (!blob) throw new Error('Empty blob');
      await navigator.clipboard.write([new ClipboardItem({ 'image/png': blob })]);
      setCopiedImg(true);
      setStatusMsg('Đã copy ảnh sơ đồ! Bạn có thể dán (Ctrl+V) thẳng vào Word / PowerPoint.');
      setTimeout(() => {
        setCopiedImg(false);
        setStatusMsg('');
      }, 3000);
    } catch {
      setStatusMsg('Trình duyệt không cho phép copy ảnh trực tiếp. Hãy dùng nút Tải PNG.');
    }
  };

  const selectedNode = selectedId ? findNode(tree, selectedId) : null;

  return (
    <div className="flex flex-col w-full space-y-4">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3 border-b border-slate-200 dark:border-slate-800">
        <div>
          <h2 className="text-base sm:text-lg font-bold text-slate-800 dark:text-slate-100 flex items-center gap-2">
            <Workflow size={19} className="text-sky-600 dark:text-sky-400" />
            <span>Sơ đồ Phân Tích Đi Xuống (Chứng minh & Suy luận Toán học)</span>
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Click trực tiếp vào bất kỳ ô nào trên sơ đồ để sửa chữ và công thức toán ($...$), thêm/xóa ô nhánh và xuất ảnh vào Word.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleCopyPng}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:border-sky-500 hover:text-sky-600 transition cursor-pointer shadow-xs"
          >
            {copiedImg ? <Check size={14} className="text-green-600" /> : <Copy size={14} />}
            {copiedImg ? 'Đã copy ảnh' : 'Copy ảnh vào Word'}
          </button>
          <button
            type="button"
            onClick={handleDownloadPng}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-sky-600 hover:bg-sky-700 text-white text-xs font-bold transition cursor-pointer shadow-xs"
          >
            <Download size={14} />
            Tải ảnh PNG
          </button>
        </div>
      </div>

      {statusMsg && (
        <div className="px-3.5 py-2 rounded-xl bg-sky-50 dark:bg-sky-900/30 border border-sky-200 dark:border-sky-800 text-xs font-medium text-sky-700 dark:text-sky-300">
          {statusMsg}
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        {/* Left Sidebar */}
        <div className="lg:col-span-4 space-y-4">
          {/* Presets */}
          <div className="bg-white dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 rounded-2xl p-4 space-y-2.5">
            <div className="flex items-center justify-between">
              <h3 className="text-xs font-bold uppercase tracking-wide text-slate-500 dark:text-slate-400 flex items-center gap-1.5">
                <Sparkles size={13} className="text-sky-600" />
                Mẫu sơ đồ phân tích
              </h3>
              <button
                type="button"
                onClick={() => {
                  setTree(PRESETS[0].tree());
                  setSelectedId(null);
                  setEditing(null);
                }}
                className="text-[11px] font-semibold text-slate-500 hover:text-sky-600 inline-flex items-center gap-1 cursor-pointer"
              >
                <RotateCcw size={11} />
                Mặc định
              </button>
            </div>
            <div className="grid grid-cols-1 gap-1.5">
              {PRESETS.map((p) => (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => {
                    setTree(p.tree());
                    setSelectedId(null);
                    setEditing(null);
                  }}
                  className="text-left px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 hover:border-sky-500 hover:bg-sky-50/50 dark:hover:bg-sky-900/20 transition cursor-pointer"
                >
                  <div className="text-xs font-bold text-slate-800 dark:text-slate-100">{p.name}</div>
                  <div className="text-[11px] text-slate-500 dark:text-slate-400">{p.desc}</div>
                </button>
              ))}
            </div>
          </div>

          {/* Node Actions */}
          <div className="bg-white dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 rounded-2xl p-4 space-y-2.5">
            <h3 className="text-xs font-bold uppercase tracking-wide text-slate-500 dark:text-slate-400 flex items-center gap-1.5">
              <Edit3 size={13} className="text-sky-600" />
              Thêm / Xóa ô nhánh
            </h3>
            {selectedNode ? (
              <div className="space-y-2.5 text-xs">
                <div className="px-2.5 py-1.5 rounded-lg bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 truncate">
                  <span className="text-slate-500 mr-1">Đang chọn:</span>
                  <span className="font-mono font-bold text-sky-700 dark:text-sky-300">
                    {selectedNode.content}
                  </span>
                </div>
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => handleAddChild(selectedNode.id)}
                    className="flex-1 inline-flex items-center justify-center gap-1 px-2.5 py-1.5 rounded-xl bg-sky-600 hover:bg-sky-700 text-white font-semibold cursor-pointer"
                  >
                    <Plus size={13} />
                    Thêm ô bên dưới
                  </button>
                  {selectedNode.id !== tree.id && (
                    <button
                      type="button"
                      onClick={() => handleDeleteNode(selectedNode.id)}
                      className="inline-flex items-center justify-center gap-1 px-2.5 py-1.5 rounded-xl bg-red-50 hover:bg-red-100 text-red-600 border border-red-200 font-semibold cursor-pointer"
                    >
                      <Trash2 size={13} />
                      Xóa ô
                    </button>
                  )}
                </div>
              </div>
            ) : (
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Click vào bất kỳ ô chữ nhật nào trên sơ đồ để sửa nội dung, công thức toán hoặc thêm ô phân tích bên dưới.
              </p>
            )}
          </div>

          {/* Appearance */}
          <div className="bg-white dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 rounded-2xl p-4 space-y-3">
            <h3 className="text-xs font-bold uppercase tracking-wide text-slate-500 dark:text-slate-400 flex items-center gap-1.5">
              <Sliders size={13} className="text-sky-600" />
              Tùy chỉnh khung & đường nối
            </h3>

            <div className="grid grid-cols-2 gap-2 text-xs">
              <button
                type="button"
                onClick={() => setConnectorStyle('straight')}
                className={`py-1.5 rounded-xl border font-semibold cursor-pointer ${
                  connectorStyle === 'straight'
                    ? 'bg-sky-50 border-sky-500 text-sky-700 dark:bg-sky-900/30 dark:text-sky-300'
                    : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300'
                }`}
              >
                Nối thẳng chéo
              </button>
              <button
                type="button"
                onClick={() => setConnectorStyle('orthogonal')}
                className={`py-1.5 rounded-xl border font-semibold cursor-pointer ${
                  connectorStyle === 'orthogonal'
                    ? 'bg-sky-50 border-sky-500 text-sky-700 dark:bg-sky-900/30 dark:text-sky-300'
                    : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300'
                }`}
              >
                Gấp khúc vuông
              </button>
            </div>

            <div className="grid grid-cols-3 gap-1.5 text-xs">
              {(
                [
                  { id: 'sharp', label: 'Vuông (Mẫu)' },
                  { id: 'rounded', label: 'Bo góc' },
                  { id: 'tinted', label: 'Tô nền' },
                ] as const
              ).map((b) => (
                <button
                  key={b.id}
                  type="button"
                  onClick={() => setBoxStyle(b.id)}
                  className={`py-1.5 rounded-xl border font-semibold cursor-pointer ${
                    boxStyle === b.id
                      ? 'bg-slate-900 text-white border-slate-900 dark:bg-sky-600 dark:border-sky-600'
                      : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300'
                  }`}
                >
                  {b.label}
                </button>
              ))}
            </div>

            <label className="flex items-center justify-between text-xs text-slate-700 dark:text-slate-300 cursor-pointer">
              <span className="font-medium">Hiển thị mũi tên đi xuống</span>
              <input
                type="checkbox"
                checked={showArrows}
                onChange={(e) => setShowArrows(e.target.checked)}
                className="accent-sky-600 w-4 h-4 cursor-pointer"
              />
            </label>

            <div className="space-y-2 text-xs">
              <div>
                <div className="flex justify-between text-slate-600 dark:text-slate-400 mb-0.5">
                  <span>Chiều rộng ô</span>
                  <span className="font-mono font-bold">{boxWidth}px</span>
                </div>
                <input
                  type="range"
                  min={140}
                  max={320}
                  value={boxWidth}
                  onChange={(e) => setBoxWidth(Number(e.target.value))}
                  className="w-full accent-sky-600"
                />
              </div>
              <div>
                <div className="flex justify-between text-slate-600 dark:text-slate-400 mb-0.5">
                  <span>Khoảng cách ngang</span>
                  <span className="font-mono font-bold">{colGap}px</span>
                </div>
                <input
                  type="range"
                  min={20}
                  max={120}
                  value={colGap}
                  onChange={(e) => setColGap(Number(e.target.value))}
                  className="w-full accent-sky-600"
                />
              </div>
              <div>
                <div className="flex justify-between text-slate-600 dark:text-slate-400 mb-0.5">
                  <span>Khoảng cách tầng</span>
                  <span className="font-mono font-bold">{rowGap}px</span>
                </div>
                <input
                  type="range"
                  min={24}
                  max={100}
                  value={rowGap}
                  onChange={(e) => setRowGap(Number(e.target.value))}
                  className="w-full accent-sky-600"
                />
              </div>
              <div>
                <div className="flex justify-between text-slate-600 dark:text-slate-400 mb-0.5">
                  <span>Độ bo góc ô</span>
                  <span className="font-mono font-bold">
                    {boxStyle === 'sharp' ? '0px' : `${borderRadius}px`}
                  </span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={24}
                  value={boxStyle === 'sharp' ? 0 : borderRadius}
                  onChange={(e) => {
                    const val = Number(e.target.value);
                    setBorderRadius(val);
                    if (val === 0) {
                      setBoxStyle('sharp');
                    } else if (boxStyle === 'sharp') {
                      setBoxStyle('rounded');
                    }
                  }}
                  className="w-full accent-sky-600"
                />
              </div>
              <div>
                <div className="flex justify-between text-slate-600 dark:text-slate-400 mb-0.5">
                  <span>Cỡ chữ & công thức</span>
                  <span className="font-mono font-bold">{fontSize}px</span>
                </div>
                <input
                  type="range"
                  min={12}
                  max={22}
                  value={fontSize}
                  onChange={(e) => setFontSize(Number(e.target.value))}
                  className="w-full accent-sky-600"
                />
              </div>
            </div>
          </div>
        </div>

        {/* Right Area: Interactive Canvas */}
        <div className="lg:col-span-8 flex flex-col bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-2xl overflow-hidden shadow-xs">
          <div className="px-4 py-2.5 bg-slate-50 dark:bg-slate-800/60 border-b border-slate-200 dark:border-slate-700 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-600 dark:text-slate-300">
            <span className="font-semibold">
              Kéo thả ô để di chuyển • Click để sửa văn bản & công thức ($...$)
            </span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setTree((prev) => resetAnalysisOffsets(prev))}
                className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-600 hover:border-sky-500 text-[11px] font-semibold text-slate-600 dark:text-slate-300 cursor-pointer"
                title="Đưa tất cả các ô về vị trí tự động"
              >
                <RotateCcw size={11} />
                Đặt lại vị trí
              </button>
              <span className="text-[11px] text-slate-400 hidden sm:inline">
                VD: $BC \perp (SAM)$
              </span>
            </div>
          </div>

          <div className="flex-1 overflow-auto p-4 sm:p-6 flex bg-slate-50/40 dark:bg-slate-950/40 min-h-[420px]">
            <div
              ref={diagramRef}
              className="relative bg-white rounded-xl shadow-xs border border-slate-100 select-none shrink-0 m-auto"
              style={{ width: `${width}px`, height: `${height}px` }}
              onClick={() => {
                if (editing) commitEdit();
                setSelectedId(null);
              }}
            >
              {/* SVG Connectors */}
              <svg width={width} height={height} className="absolute inset-0 pointer-events-none">
                <defs>
                  <marker
                    id="analysis-arrow"
                    viewBox="0 0 10 10"
                    refX="8.5"
                    refY="5"
                    markerWidth="6.5"
                    markerHeight="6.5"
                    orient="auto-start-reverse"
                  >
                    <path d="M 0 1.2 L 9.5 5 L 0 8.8 L 2.2 5 z" fill="#1e293b" />
                  </marker>
                </defs>

                {layoutBoxes.map((lb) => {
                  if (lb.parentX === undefined || lb.parentY === undefined || lb.parentH === undefined) {
                    return null;
                  }
                  const x1 = lb.parentX;
                  const y1 = lb.parentY + lb.parentH;
                  const x2 = lb.x;
                  const y2 = lb.y;
                  const midY = (y1 + y2) / 2;

                  if (connectorStyle === 'orthogonal' && Math.abs(x1 - x2) > 2) {
                    return (
                      <path
                        key={`conn-${lb.node.id}`}
                        d={`M ${x1} ${y1} L ${x1} ${midY} L ${x2} ${midY} L ${x2} ${y2}`}
                        fill="none"
                        stroke="#1e293b"
                        strokeWidth={strokeWidth}
                        markerEnd={showArrows ? 'url(#analysis-arrow)' : undefined}
                      />
                    );
                  }

                  return (
                    <line
                      key={`conn-${lb.node.id}`}
                      x1={x1}
                      y1={y1}
                      x2={x2}
                      y2={y2}
                      stroke="#1e293b"
                      strokeWidth={strokeWidth}
                      markerEnd={showArrows ? 'url(#analysis-arrow)' : undefined}
                    />
                  );
                })}
              </svg>

              {/* Boxes */}
              {layoutBoxes.map((lb) => {
                const isSelected = selectedId === lb.node.id;
                const html = renderMixedHtml(lb.node.content);

                const boxClasses =
                  boxStyle === 'sharp'
                    ? 'bg-white border-slate-800'
                    : boxStyle === 'rounded'
                    ? 'bg-white border-slate-800'
                    : 'bg-sky-50/70 border-sky-700';

                return (
                  <div
                    key={lb.node.id}
                    onMouseDown={(e) => {
                      if (e.button !== 0) return;
                      e.stopPropagation();
                      dragRef.current = {
                        lb,
                        startX: e.clientX,
                        startY: e.clientY,
                        origX: lb.node.offsetX || 0,
                        origY: lb.node.offsetY || 0,
                        moved: false,
                      };
                    }}
                    onClick={(e) => e.stopPropagation()}
                    style={{
                      left: `${lb.x - lb.w / 2}px`,
                      top: `${lb.y}px`,
                      width: `${lb.w}px`,
                      minHeight: `${lb.h}px`,
                      borderWidth: `${strokeWidth}px`,
                      borderRadius: boxStyle === 'sharp' ? '0px' : `${borderRadius}px`,
                      fontSize: `${fontSize}px`,
                    }}
                    title="Kéo để di chuyển • Click để sửa nội dung & công thức"
                    className={`absolute flex items-center justify-center text-center px-3 py-1.5 cursor-grab active:cursor-grabbing transition-shadow text-slate-900 ${boxClasses} ${
                      lb.node.italic ? 'italic' : ''
                    } ${isSelected ? 'ring-2 ring-sky-500 ring-offset-1' : 'hover:bg-amber-50/50'}`}
                  >
                    {html ? (
                      <span
                        className="leading-snug break-words"
                        dangerouslySetInnerHTML={{ __html: html }}
                      />
                    ) : (
                      <span className="text-xs text-slate-400 italic">(Trống - click để nhập)</span>
                    )}
                  </div>
                );
              })}

              {/* Floating Inline Editor */}
              {editing && (
                <div
                  onClick={(e) => e.stopPropagation()}
                  style={{
                    left: `${Math.min(Math.max(12, editing.x - 180), Math.max(12, width - 372))}px`,
                    top: `${Math.min(Math.max(12, editing.y + 8), Math.max(12, height - 290))}px`,
                  }}
                  className="absolute z-30 w-[360px] bg-white dark:bg-slate-800 border border-sky-500 rounded-2xl shadow-xl p-3 space-y-2"
                >
                  <div className="flex items-center justify-between text-[11px] font-bold text-slate-600 dark:text-slate-300">
                    <span>Sửa nội dung & công thức ($...$)</span>
                    <button
                      type="button"
                      onClick={() => setEditing(null)}
                      className="text-slate-400 hover:text-slate-600 cursor-pointer"
                    >
                      <X size={13} />
                    </button>
                  </div>

                  <div className="flex gap-1.5">
                    <input
                      ref={editInputRef}
                      type="text"
                      value={editValue}
                      onChange={(e) => setEditValue(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') {
                          e.preventDefault();
                          commitEdit();
                        } else if (e.key === 'Escape') {
                          e.preventDefault();
                          setEditing(null);
                        }
                      }}
                      placeholder="VD: $BC \perp (SAM)$ hoặc Lí do"
                      className="flex-1 px-2.5 py-1.5 text-xs font-mono bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-800 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-sky-500"
                    />
                    <button
                      type="button"
                      onClick={commitEdit}
                      className="px-2.5 py-1.5 rounded-lg bg-sky-600 hover:bg-sky-700 text-white text-xs font-bold cursor-pointer"
                    >
                      OK
                    </button>
                  </div>

                  <label className="inline-flex items-center gap-1.5 text-[11px] text-slate-600 dark:text-slate-300 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={editItalic}
                      onChange={(e) => setEditItalic(e.target.checked)}
                      className="accent-sky-600 cursor-pointer"
                    />
                    <span>In nghiêng (như chữ <em>Lí do</em>)</span>
                  </label>

                  {/* Live Preview */}
                  <div
                    className={`px-2.5 py-1.5 rounded-lg bg-slate-50 dark:bg-slate-900/70 border border-slate-100 dark:border-slate-700 min-h-[30px] flex items-center justify-center text-sm text-slate-900 dark:text-slate-100 ${
                      editItalic ? 'italic' : ''
                    }`}
                  >
                    {editValue.trim() ? (
                      <span dangerouslySetInnerHTML={{ __html: renderMixedHtml(editValue) }} />
                    ) : (
                      <span className="text-[11px] text-slate-400 italic">(Trống)</span>
                    )}
                  </div>

                  {/* Grouped Quick Math Chips */}
                  <div className="space-y-1.5 max-h-[165px] overflow-y-auto pr-0.5">
                    {QUICK_CHIP_GROUPS.map((group) => (
                      <div key={group.title} className="space-y-1">
                        <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                          {group.title}
                        </div>
                        <div className="flex flex-wrap gap-1">
                          {group.items.map((chip) => (
                            <button
                              key={chip.label}
                              type="button"
                              title={chip.title || chip.insert}
                              onClick={() => {
                                const input = editInputRef.current;
                                const start = input?.selectionStart ?? editValue.length;
                                const end = input?.selectionEnd ?? editValue.length;
                                const next =
                                  editValue.slice(0, start) + chip.insert + editValue.slice(end);
                                setEditValue(next);
                                const cursorOffset =
                                  chip.insert.endsWith('{}') || chip.insert === '$$' || chip.insert === '||'
                                    ? chip.insert.indexOf('{') >= 0
                                      ? chip.insert.indexOf('{') + 1
                                      : 1
                                    : chip.insert.length;
                                requestAnimationFrame(() => {
                                  if (editInputRef.current) {
                                    editInputRef.current.focus();
                                    const pos = start + cursorOffset;
                                    editInputRef.current.setSelectionRange(pos, pos);
                                  }
                                });
                              }}
                              className="px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-700 hover:bg-sky-100 dark:hover:bg-sky-900/40 text-[11px] font-medium text-slate-700 dark:text-slate-200 cursor-pointer"
                            >
                              {chip.label}
                            </button>
                          ))}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
