import React, { useState, useRef, useMemo, useEffect } from 'react';
import katex from 'katex';
import 'katex/dist/katex.min.css';
import { toPng, toBlob } from 'html-to-image';
import {
  GitBranch,
  Plus,
  Trash2,
  Download,
  Copy,
  Check,
  RotateCcw,
  ArrowDown,
  ArrowRight,
  Sliders,
  Sparkles,
  Edit3,
  X,
} from 'lucide-react';

export interface TreeNode {
  id: string;
  label: string;
  edgeLabel: string;
  offsetX?: number;
  offsetY?: number;
  edgeOffsetX?: number;
  edgeOffsetY?: number;
  children: TreeNode[];
}

type TreeOrientation = 'vertical' | 'horizontal';
type ThemeStyle = 'classic' | 'academic';

interface LayoutNode {
  node: TreeNode;
  x: number;
  y: number;
  depth: number;
  parentX?: number;
  parentY?: number;
}

interface EditingTarget {
  nodeId: string;
  field: 'label' | 'edgeLabel';
  x: number;
  y: number;
}

const uid = () => `n_${Math.random().toString(36).slice(2, 9)}`;

const PRESETS: { id: string; name: string; desc: string; tree: () => TreeNode }[] = [
  {
    id: 'standard_2_level',
    name: '2 tầng chuẩn (như hình mẫu)',
    desc: 'A, Ā và B, B̄ với P(A)=, P(B|A)=...',
    tree: () => ({
      id: 'root',
      label: '',
      edgeLabel: '',
      children: [
        {
          id: uid(),
          label: 'A',
          edgeLabel: 'P(A)=',
          children: [
            { id: uid(), label: 'B', edgeLabel: 'P(B|A)=', children: [] },
            { id: uid(), label: '\\overline{B}', edgeLabel: 'P(\\overline{B}|A)=', children: [] },
          ],
        },
        {
          id: uid(),
          label: '\\overline{A}',
          edgeLabel: 'P(\\overline{A})=',
          children: [
            { id: uid(), label: 'B', edgeLabel: 'P(B|\\overline{A})=', children: [] },
            { id: uid(), label: '\\overline{B}', edgeLabel: 'P(\\overline{B}|\\overline{A})=', children: [] },
          ],
        },
      ],
    }),
  },
  {
    id: 'with_fractions',
    name: 'Có sẵn phân số mẫu',
    desc: 'Minh họa bài toán xác suất có điều kiện',
    tree: () => ({
      id: 'root',
      label: '',
      edgeLabel: '',
      children: [
        {
          id: uid(),
          label: 'A',
          edgeLabel: 'P(A)=\\frac{3}{5}',
          children: [
            { id: uid(), label: 'B', edgeLabel: 'P(B|A)=\\frac{1}{4}', children: [] },
            { id: uid(), label: '\\overline{B}', edgeLabel: 'P(\\overline{B}|A)=\\frac{3}{4}', children: [] },
          ],
        },
        {
          id: uid(),
          label: '\\overline{A}',
          edgeLabel: 'P(\\overline{A})=\\frac{2}{5}',
          children: [
            { id: uid(), label: 'B', edgeLabel: 'P(B|\\overline{A})=\\frac{2}{3}', children: [] },
            { id: uid(), label: '\\overline{B}', edgeLabel: 'P(\\overline{B}|\\overline{A})=\\frac{1}{3}', children: [] },
          ],
        },
      ],
    }),
  },
  {
    id: 'bayes_3_branches',
    name: '3 nhánh (Bayes / Toàn phần)',
    desc: 'A₁, A₂, A₃ phân nhánh B, B̄',
    tree: () => ({
      id: 'root',
      label: '',
      edgeLabel: '',
      children: [
        {
          id: uid(),
          label: 'A_1',
          edgeLabel: 'P(A_1)=',
          children: [
            { id: uid(), label: 'B', edgeLabel: 'P(B|A_1)=', children: [] },
            { id: uid(), label: '\\overline{B}', edgeLabel: 'P(\\overline{B}|A_1)=', children: [] },
          ],
        },
        {
          id: uid(),
          label: 'A_2',
          edgeLabel: 'P(A_2)=',
          children: [
            { id: uid(), label: 'B', edgeLabel: 'P(B|A_2)=', children: [] },
            { id: uid(), label: '\\overline{B}', edgeLabel: 'P(\\overline{B}|A_2)=', children: [] },
          ],
        },
        {
          id: uid(),
          label: 'A_3',
          edgeLabel: 'P(A_3)=',
          children: [
            { id: uid(), label: 'B', edgeLabel: 'P(B|A_3)=', children: [] },
            { id: uid(), label: '\\overline{B}', edgeLabel: 'P(\\overline{B}|A_3)=', children: [] },
          ],
        },
      ],
    }),
  },
  {
    id: 'three_levels',
    name: '3 tầng (Tung đồng xu / 3 bước)',
    desc: 'Phép thử lặp 3 lần S, N',
    tree: () => ({
      id: 'root',
      label: '',
      edgeLabel: '',
      children: [
        {
          id: uid(),
          label: 'S',
          edgeLabel: '0.5',
          children: [
            {
              id: uid(),
              label: 'S',
              edgeLabel: '0.5',
              children: [
                { id: uid(), label: 'S', edgeLabel: '0.5', children: [] },
                { id: uid(), label: 'N', edgeLabel: '0.5', children: [] },
              ],
            },
            {
              id: uid(),
              label: 'N',
              edgeLabel: '0.5',
              children: [
                { id: uid(), label: 'S', edgeLabel: '0.5', children: [] },
                { id: uid(), label: 'N', edgeLabel: '0.5', children: [] },
              ],
            },
          ],
        },
        {
          id: uid(),
          label: 'N',
          edgeLabel: '0.5',
          children: [
            {
              id: uid(),
              label: 'S',
              edgeLabel: '0.5',
              children: [
                { id: uid(), label: 'S', edgeLabel: '0.5', children: [] },
                { id: uid(), label: 'N', edgeLabel: '0.5', children: [] },
              ],
            },
            {
              id: uid(),
              label: 'N',
              edgeLabel: '0.5',
              children: [
                { id: uid(), label: 'S', edgeLabel: '0.5', children: [] },
                { id: uid(), label: 'N', edgeLabel: '0.5', children: [] },
              ],
            },
          ],
        },
      ],
    }),
  },
];

const QUICK_MATH_GROUPS: { title: string; items: { label: string; latex: string; title?: string }[] }[] = [
  {
    title: 'Xác suất & Tổ hợp',
    items: [
      { label: 'Ā', latex: '\\overline{A}', title: 'Biến cố đối A' },
      { label: 'B̄', latex: '\\overline{B}', title: 'Biến cố đối B' },
      { label: 'P(A)=', latex: 'P(A)=', title: 'Xác suất A' },
      { label: 'P(Ā)=', latex: 'P(\\overline{A})=', title: 'Xác suất biến cố đối A' },
      { label: 'P(B|A)=', latex: 'P(B|A)=', title: 'Xác suất có điều kiện' },
      { label: 'P(B̄|A)=', latex: 'P(\\overline{B}|A)=', title: 'Xác suất có điều kiện đối' },
      { label: 'Cₙᵏ', latex: 'C_{}^{}', title: 'Tổ hợp' },
      { label: 'Aₙᵏ', latex: 'A_{}^{}', title: 'Chỉnh hợp' },
      { label: 'Ω', latex: '\\Omega', title: 'Không gian mẫu' },
    ],
  },
  {
    title: 'Phân số, Mũ, Căn & Phép toán',
    items: [
      { label: 'a/b', latex: '\\frac{}{}', title: 'Phân số' },
      { label: 'xⁿ', latex: '^{}', title: 'Số mũ / Lũy thừa' },
      { label: 'x²', latex: '^2', title: 'Bình phương' },
      { label: 'xₙ', latex: '_{}', title: 'Chỉ số dưới' },
      { label: '√', latex: '\\sqrt{}', title: 'Căn bậc hai' },
      { label: 'ⁿ√', latex: '\\sqrt[]{}', title: 'Căn bậc n' },
      { label: '|x|', latex: '||', title: 'Giá trị tuyệt đối' },
      { label: '⋅', latex: '\\cdot ', title: 'Nhân' },
      { label: '±', latex: '\\pm ', title: 'Cộng trừ' },
      { label: '≤', latex: '\\le ', title: 'Nhỏ hơn hoặc bằng' },
      { label: '≥', latex: '\\ge ', title: 'Lớn hơn hoặc bằng' },
      { label: '≠', latex: '\\ne ', title: 'Khác' },
      { label: '∩', latex: '\\cap ', title: 'Giao' },
      { label: '∪', latex: '\\cup ', title: 'Hợp' },
      { label: 'π', latex: '\\pi', title: 'Pi' },
      { label: '∞', latex: '\\infty', title: 'Vô cực' },
    ],
  },
];

function renderLatexHtml(latex: string): string {
  const trimmed = (latex || '').trim();
  if (!trimmed) return '';
  try {
    return katex.renderToString(trimmed, {
      throwOnError: false,
      displayMode: false,
      strict: false,
    });
  } catch {
    return trimmed;
  }
}

function countLeaves(node: TreeNode): number {
  if (!node.children || node.children.length === 0) return 1;
  return node.children.reduce((sum, c) => sum + countLeaves(c), 0);
}

function getMaxDepth(node: TreeNode, depth = 0): number {
  if (!node.children || node.children.length === 0) return depth;
  return Math.max(...node.children.map((c) => getMaxDepth(c, depth + 1)));
}

function findNodeById(root: TreeNode, id: string): TreeNode | null {
  if (root.id === id) return root;
  for (const c of root.children) {
    const found = findNodeById(c, id);
    if (found) return found;
  }
  return null;
}

function updateNodeInTree(
  root: TreeNode,
  targetId: string,
  updater: (n: TreeNode) => TreeNode
): TreeNode {
  if (root.id === targetId) return updater(root);
  return {
    ...root,
    children: root.children.map((c) => updateNodeInTree(c, targetId, updater)),
  };
}

function deleteNodeInTree(root: TreeNode, targetId: string): TreeNode {
  return {
    ...root,
    children: root.children
      .filter((c) => c.id !== targetId)
      .map((c) => deleteNodeInTree(c, targetId)),
  };
}

function resetTreeOffsets(root: TreeNode): TreeNode {
  return {
    ...root,
    offsetX: 0,
    offsetY: 0,
    edgeOffsetX: 0,
    edgeOffsetY: 0,
    children: root.children.map(resetTreeOffsets),
  };
}

export default function ProbabilityTreeEditor() {
  const [tree, setTree] = useState<TreeNode>(() => PRESETS[0].tree());
  const [orientation, setOrientation] = useState<TreeOrientation>('vertical');
  const [themeStyle, setThemeStyle] = useState<ThemeStyle>('classic');
  const [showArrows, setShowArrows] = useState<boolean>(true);
  const [nodeSpacing, setNodeSpacing] = useState<number>(130);
  const [levelSpacing, setLevelSpacing] = useState<number>(125);
  const [fontSize, setFontSize] = useState<number>(17);
  const [strokeWidth, setStrokeWidth] = useState<number>(1.8);

  const [selectedNodeId, setSelectedNodeId] = useState<string | null>(null);
  const [editing, setEditing] = useState<EditingTarget | null>(null);
  const [editValue, setEditValue] = useState<string>('');
  const [copiedImg, setCopiedImg] = useState<boolean>(false);
  const [statusMsg, setStatusMsg] = useState<string>('');

  const diagramRef = useRef<HTMLDivElement>(null);
  const editInputRef = useRef<HTMLInputElement>(null);
  const dragRef = useRef<{
    nodeId: string;
    target: 'node' | 'edgeLabel';
    startX: number;
    startY: number;
    origX: number;
    origY: number;
    labelX: number;
    labelY: number;
    currentVal: string;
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
        updateNodeInTree(prev, d.nodeId, (n) =>
          d.target === 'node'
            ? { ...n, offsetX: d.origX + dx, offsetY: d.origY + dy }
            : { ...n, edgeOffsetX: d.origX + dx, edgeOffsetY: d.origY + dy }
        )
      );
    };
    const onMouseUp = () => {
      const d = dragRef.current;
      if (!d) return;
      dragRef.current = null;
      if (!d.moved) {
        startEdit(
          d.nodeId,
          d.target === 'node' ? 'label' : 'edgeLabel',
          d.labelX,
          d.labelY,
          d.currentVal
        );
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

  // Compute tidy tree layout
  const { layoutNodes, width, height } = useMemo(() => {
    const totalLeaves = countLeaves(tree);
    const maxDepth = getMaxDepth(tree);
    const padX = orientation === 'vertical' ? 110 : 95;
    const padY = orientation === 'vertical' ? 50 : 70;

    const nodes: LayoutNode[] = [];
    let leafCursor = 0;

    const assign = (
      node: TreeNode,
      depth: number,
      parentCoord?: { x: number; y: number }
    ): { baseX: number; baseY: number } => {
      let baseX = 0;
      let baseY = 0;

      if (orientation === 'vertical') {
        baseY = padY + depth * levelSpacing;
        if (!node.children || node.children.length === 0) {
          baseX = padX + leafCursor * nodeSpacing;
          leafCursor++;
        } else {
          const childCoords = node.children.map((child) => assign(child, depth + 1));
          baseX = (childCoords[0].baseX + childCoords[childCoords.length - 1].baseX) / 2;
        }
      } else {
        baseX = padX + depth * levelSpacing;
        if (!node.children || node.children.length === 0) {
          baseY = padY + leafCursor * nodeSpacing;
          leafCursor++;
        } else {
          const childCoords = node.children.map((child) => assign(child, depth + 1));
          baseY = (childCoords[0].baseY + childCoords[childCoords.length - 1].baseY) / 2;
        }
      }

      const x = baseX + (node.offsetX || 0);
      const y = baseY + (node.offsetY || 0);

      // Update children's parentX/parentY now that (x, y) is finalized
      for (const child of node.children) {
        const ln = nodes.find((n) => n.node.id === child.id);
        if (ln) {
          ln.parentX = x;
          ln.parentY = y;
        }
      }

      nodes.push({
        node,
        x,
        y,
        depth,
        parentX: parentCoord?.x,
        parentY: parentCoord?.y,
      });

      return { baseX, baseY };
    };

    assign(tree, 0);

    const spanPrimary = Math.max(1, totalLeaves - 1) * nodeSpacing;
    const spanSecondary = Math.max(1, maxDepth) * levelSpacing;

    const w =
      orientation === 'vertical' ? spanPrimary + padX * 2 : spanSecondary + padX * 2 + 60;
    const h =
      orientation === 'vertical' ? spanSecondary + padY * 2 + 20 : spanPrimary + padY * 2;

    return { layoutNodes: nodes, width: Math.max(420, w), height: Math.max(260, h) };
  }, [tree, orientation, nodeSpacing, levelSpacing]);

  const startEdit = (nodeId: string, field: 'label' | 'edgeLabel', x: number, y: number, currentVal: string) => {
    setSelectedNodeId(nodeId);
    setEditing({ nodeId, field, x, y });
    setEditValue(currentVal);
  };

  const commitEdit = () => {
    if (!editing) return;
    setTree((prev) =>
      updateNodeInTree(prev, editing.nodeId, (n) => ({
        ...n,
        [editing.field]: editValue,
      }))
    );
    setEditing(null);
  };

  const handleAddChild = (parentId: string) => {
    const parent = findNodeById(tree, parentId);
    if (!parent) return;
    const idx = parent.children.length + 1;
    const newChild: TreeNode = {
      id: uid(),
      label: `C_${idx}`,
      edgeLabel: `P(C_${idx})=`,
      children: [],
    };
    setTree((prev) =>
      updateNodeInTree(prev, parentId, (n) => ({
        ...n,
        children: [...n.children, newChild],
      }))
    );
    setSelectedNodeId(newChild.id);
  };

  const handleDeleteNode = (nodeId: string) => {
    if (nodeId === tree.id) return;
    setTree((prev) => deleteNodeInTree(prev, nodeId));
    if (selectedNodeId === nodeId) setSelectedNodeId(null);
    if (editing?.nodeId === nodeId) setEditing(null);
  };

  const handleDownloadPng = async () => {
    if (!diagramRef.current) return;
    setEditing(null);
    setSelectedNodeId(null);
    await new Promise((r) => setTimeout(r, 40));
    try {
      const dataUrl = await toPng(diagramRef.current, {
        backgroundColor: '#ffffff',
        pixelRatio: 3,
      });
      const a = document.createElement('a');
      a.href = dataUrl;
      a.download = `so_do_hinh_cay_${Date.now()}.png`;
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
    setSelectedNodeId(null);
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

  const strokeColor = themeStyle === 'classic' ? '#1e293b' : '#0f766e';
  const selectedNode = selectedNodeId ? findNodeById(tree, selectedNodeId) : null;

  return (
    <div className="flex flex-col w-full space-y-4">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3 border-b border-slate-200 dark:border-slate-800">
        <div>
          <h2 className="text-base sm:text-lg font-bold text-slate-800 dark:text-slate-100 flex items-center gap-2">
            <GitBranch size={19} className="text-teal-600 dark:text-teal-400" />
            <span>Thiết kế Sơ đồ Hình Cây (Xác suất & Phân nhánh Toán học)</span>
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Click trực tiếp vào bất kỳ nhãn nhánh hoặc nút nào trên sơ đồ để sửa công thức LaTeX, thêm/xóa nhánh và tải ảnh PNG chất lượng cao.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleCopyPng}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:border-teal-500 hover:text-teal-600 transition cursor-pointer shadow-xs"
          >
            {copiedImg ? <Check size={14} className="text-green-600" /> : <Copy size={14} />}
            {copiedImg ? 'Đã copy ảnh' : 'Copy ảnh vào Word'}
          </button>
          <button
            type="button"
            onClick={handleDownloadPng}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-teal-600 hover:bg-teal-700 text-white text-xs font-bold transition cursor-pointer shadow-xs"
          >
            <Download size={14} />
            Tải ảnh PNG
          </button>
        </div>
      </div>

      {statusMsg && (
        <div className="px-3.5 py-2 rounded-xl bg-teal-50 dark:bg-teal-900/30 border border-teal-200 dark:border-teal-800 text-xs font-medium text-teal-700 dark:text-teal-300">
          {statusMsg}
        </div>
      )}

      {/* Main Grid: Controls on left, Interactive Canvas on right */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        {/* Left Sidebar: Presets & Appearance */}
        <div className="lg:col-span-4 space-y-4">
          {/* Presets */}
          <div className="bg-white dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 rounded-2xl p-4 space-y-2.5">
            <div className="flex items-center justify-between">
              <h3 className="text-xs font-bold uppercase tracking-wide text-slate-500 dark:text-slate-400 flex items-center gap-1.5">
                <Sparkles size={13} className="text-teal-600" />
                Mẫu sơ đồ có sẵn
              </h3>
              <button
                type="button"
                onClick={() => {
                  setTree(PRESETS[0].tree());
                  setSelectedNodeId(null);
                  setEditing(null);
                }}
                className="text-[11px] font-semibold text-slate-500 hover:text-teal-600 inline-flex items-center gap-1 cursor-pointer"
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
                    setSelectedNodeId(null);
                    setEditing(null);
                  }}
                  className="text-left px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 hover:border-teal-500 hover:bg-teal-50/50 dark:hover:bg-teal-900/20 transition cursor-pointer"
                >
                  <div className="text-xs font-bold text-slate-800 dark:text-slate-100">{p.name}</div>
                  <div className="text-[11px] text-slate-500 dark:text-slate-400">{p.desc}</div>
                </button>
              ))}
            </div>
          </div>

          {/* Selected Node Quick Actions */}
          <div className="bg-white dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 rounded-2xl p-4 space-y-2.5">
            <h3 className="text-xs font-bold uppercase tracking-wide text-slate-500 dark:text-slate-400 flex items-center gap-1.5">
              <Edit3 size={13} className="text-teal-600" />
              Chỉnh sửa nhánh & nút
            </h3>
            {selectedNode ? (
              <div className="space-y-2.5 text-xs">
                <div className="px-2.5 py-1.5 rounded-lg bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 flex items-center justify-between">
                  <span className="text-slate-500">Đang chọn:</span>
                  <span className="font-mono font-bold text-teal-700 dark:text-teal-300">
                    {selectedNode.id === tree.id ? 'Nút gốc (đỉnh)' : selectedNode.label || '(trống)'}
                  </span>
                </div>
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => handleAddChild(selectedNode.id)}
                    className="flex-1 inline-flex items-center justify-center gap-1 px-2.5 py-1.5 rounded-xl bg-teal-600 hover:bg-teal-700 text-white font-semibold cursor-pointer"
                  >
                    <Plus size={13} />
                    Thêm nhánh con
                  </button>
                  {selectedNode.id !== tree.id && (
                    <button
                      type="button"
                      onClick={() => handleDeleteNode(selectedNode.id)}
                      className="inline-flex items-center justify-center gap-1 px-2.5 py-1.5 rounded-xl bg-red-50 hover:bg-red-100 text-red-600 border border-red-200 font-semibold cursor-pointer"
                    >
                      <Trash2 size={13} />
                      Xóa nhánh
                    </button>
                  )}
                </div>
              </div>
            ) : (
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Click vào một nút (ví dụ <code className="font-mono">A</code>, <code className="font-mono">B</code>) hoặc nhãn nhánh (<code className="font-mono">P(A)=</code>) trên sơ đồ để sửa công thức trực tiếp hoặc thêm/xóa nhánh con.
              </p>
            )}
          </div>

          {/* Layout & Style Sliders */}
          <div className="bg-white dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 rounded-2xl p-4 space-y-3">
            <h3 className="text-xs font-bold uppercase tracking-wide text-slate-500 dark:text-slate-400 flex items-center gap-1.5">
              <Sliders size={13} className="text-teal-600" />
              Tùy chỉnh bố cục & hiển thị
            </h3>

            <div className="grid grid-cols-2 gap-2 text-xs">
              <button
                type="button"
                onClick={() => setOrientation('vertical')}
                className={`inline-flex items-center justify-center gap-1.5 py-1.5 rounded-xl border font-semibold cursor-pointer ${
                  orientation === 'vertical'
                    ? 'bg-teal-50 border-teal-500 text-teal-700 dark:bg-teal-900/30 dark:text-teal-300'
                    : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300'
                }`}
              >
                <ArrowDown size={13} />
                Từ trên xuống
              </button>
              <button
                type="button"
                onClick={() => setOrientation('horizontal')}
                className={`inline-flex items-center justify-center gap-1.5 py-1.5 rounded-xl border font-semibold cursor-pointer ${
                  orientation === 'horizontal'
                    ? 'bg-teal-50 border-teal-500 text-teal-700 dark:bg-teal-900/30 dark:text-teal-300'
                    : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300'
                }`}
              >
                <ArrowRight size={13} />
                Trái sang phải
              </button>
            </div>

            <div className="grid grid-cols-2 gap-2 text-xs">
              <button
                type="button"
                onClick={() => setThemeStyle('classic')}
                className={`py-1.5 rounded-xl border font-semibold cursor-pointer ${
                  themeStyle === 'classic'
                    ? 'bg-slate-900 text-white border-slate-900'
                    : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300'
                }`}
              >
                Đen trắng (Đề thi)
              </button>
              <button
                type="button"
                onClick={() => setThemeStyle('academic')}
                className={`py-1.5 rounded-xl border font-semibold cursor-pointer ${
                  themeStyle === 'academic'
                    ? 'bg-teal-600 text-white border-teal-600'
                    : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300'
                }`}
              >
                Xanh học thuật
              </button>
            </div>

            <label className="flex items-center justify-between text-xs text-slate-700 dark:text-slate-300 cursor-pointer">
              <span className="font-medium">Hiển thị đầu mũi tên</span>
              <input
                type="checkbox"
                checked={showArrows}
                onChange={(e) => setShowArrows(e.target.checked)}
                className="accent-teal-600 w-4 h-4 cursor-pointer"
              />
            </label>

            <div className="space-y-2 text-xs">
              <div>
                <div className="flex justify-between text-slate-600 dark:text-slate-400 mb-0.5">
                  <span>Khoảng cách nhánh</span>
                  <span className="font-mono font-bold">{nodeSpacing}px</span>
                </div>
                <input
                  type="range"
                  min={80}
                  max={220}
                  value={nodeSpacing}
                  onChange={(e) => setNodeSpacing(Number(e.target.value))}
                  className="w-full accent-teal-600"
                />
              </div>
              <div>
                <div className="flex justify-between text-slate-600 dark:text-slate-400 mb-0.5">
                  <span>Khoảng cách tầng</span>
                  <span className="font-mono font-bold">{levelSpacing}px</span>
                </div>
                <input
                  type="range"
                  min={80}
                  max={200}
                  value={levelSpacing}
                  onChange={(e) => setLevelSpacing(Number(e.target.value))}
                  className="w-full accent-teal-600"
                />
              </div>
              <div>
                <div className="flex justify-between text-slate-600 dark:text-slate-400 mb-0.5">
                  <span>Cỡ chữ công thức</span>
                  <span className="font-mono font-bold">{fontSize}px</span>
                </div>
                <input
                  type="range"
                  min={13}
                  max={24}
                  value={fontSize}
                  onChange={(e) => setFontSize(Number(e.target.value))}
                  className="w-full accent-teal-600"
                />
              </div>
              <div>
                <div className="flex justify-between text-slate-600 dark:text-slate-400 mb-0.5">
                  <span>Độ dày nét vẽ</span>
                  <span className="font-mono font-bold">{strokeWidth}px</span>
                </div>
                <input
                  type="range"
                  min={1}
                  max={3.5}
                  step={0.2}
                  value={strokeWidth}
                  onChange={(e) => setStrokeWidth(Number(e.target.value))}
                  className="w-full accent-teal-600"
                />
              </div>
            </div>
          </div>
        </div>

        {/* Right Area: Interactive Diagram Canvas */}
        <div className="lg:col-span-8 flex flex-col bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-2xl overflow-hidden shadow-xs">
          <div className="px-4 py-2.5 bg-slate-50 dark:bg-slate-800/60 border-b border-slate-200 dark:border-slate-700 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-600 dark:text-slate-300">
            <span className="font-semibold">
              Kéo thả để di chuyển công thức/nút • Click để sửa LaTeX
            </span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setTree((prev) => resetTreeOffsets(prev))}
                className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-600 hover:border-teal-500 text-[11px] font-semibold text-slate-600 dark:text-slate-300 cursor-pointer"
                title="Đưa tất cả nút và công thức về vị trí tự động"
              >
                <RotateCcw size={11} />
                Đặt lại vị trí
              </button>
              <span className="text-[11px] text-slate-400 hidden sm:inline">
                Hỗ trợ KaTeX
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
                setSelectedNodeId(null);
              }}
            >
              {/* SVG Edges */}
              <svg
                width={width}
                height={height}
                className="absolute inset-0 pointer-events-none"
              >
                <defs>
                  <marker
                    id="tree-arrow"
                    viewBox="0 0 10 10"
                    refX="8.5"
                    refY="5"
                    markerWidth="7"
                    markerHeight="7"
                    orient="auto-start-reverse"
                  >
                    <path d="M 0 1.2 L 9.5 5 L 0 8.8 L 2.2 5 z" fill={strokeColor} />
                  </marker>
                </defs>

                {layoutNodes.map((ln) => {
                  if (ln.parentX === undefined || ln.parentY === undefined) return null;
                  const parentLn = layoutNodes.find((p) => p.x === ln.parentX && p.y === ln.parentY);
                  const parentHasLabel = Boolean(parentLn?.node.label.trim());
                  const childHasLabel = Boolean(ln.node.label.trim());

                  let x1 = ln.parentX;
                  let y1 = ln.parentY;
                  let x2 = ln.x;
                  let y2 = ln.y;

                  if (orientation === 'vertical') {
                    y1 += parentHasLabel ? 18 : 0;
                    y2 -= childHasLabel ? 18 : 4;
                  } else {
                    x1 += parentHasLabel ? 22 : 0;
                    x2 -= childHasLabel ? 22 : 4;
                  }

                  return (
                    <line
                      key={`edge-${ln.node.id}`}
                      x1={x1}
                      y1={y1}
                      x2={x2}
                      y2={y2}
                      stroke={strokeColor}
                      strokeWidth={strokeWidth}
                      markerEnd={showArrows ? 'url(#tree-arrow)' : undefined}
                    />
                  );
                })}
              </svg>

              {/* Edge Labels (Interactive Math - Draggable) */}
              {layoutNodes.map((ln) => {
                if (ln.parentX === undefined || ln.parentY === undefined) return null;
                const eOffX = ln.node.edgeOffsetX || 0;
                const eOffY = ln.node.edgeOffsetY || 0;
                const midX = (ln.parentX + ln.x) / 2 + eOffX;
                const midY = (ln.parentY + ln.y) / 2 + eOffY;
                const isLeft = ln.x < ln.parentX - 2;
                const isRight = ln.x > ln.parentX + 2;

                let posStyle: React.CSSProperties = {
                  left: `${midX}px`,
                  top: `${midY}px`,
                  transform: 'translate(-50%, -50%)',
                };

                if (orientation === 'vertical') {
                  if (isLeft) {
                    posStyle = {
                      left: `${midX - 8}px`,
                      top: `${midY - 6}px`,
                      transform: 'translate(-100%, -55%)',
                    };
                  } else if (isRight) {
                    posStyle = {
                      left: `${midX + 8}px`,
                      top: `${midY - 6}px`,
                      transform: 'translate(0%, -55%)',
                    };
                  }
                } else {
                  posStyle = {
                    left: `${midX}px`,
                    top: `${midY - 12}px`,
                    transform: 'translate(-50%, -100%)',
                  };
                }

                const html = renderLatexHtml(ln.node.edgeLabel);
                const isSelected = selectedNodeId === ln.node.id;

                return (
                  <div
                    key={`elabel-${ln.node.id}`}
                    style={{ ...posStyle, fontSize: `${fontSize}px` }}
                    onMouseDown={(e) => {
                      if (e.button !== 0) return;
                      e.stopPropagation();
                      dragRef.current = {
                        nodeId: ln.node.id,
                        target: 'edgeLabel',
                        startX: e.clientX,
                        startY: e.clientY,
                        origX: ln.node.edgeOffsetX || 0,
                        origY: ln.node.edgeOffsetY || 0,
                        labelX: midX,
                        labelY: midY,
                        currentVal: ln.node.edgeLabel,
                        moved: false,
                      };
                    }}
                    onClick={(e) => e.stopPropagation()}
                    title="Kéo để di chuyển • Click để sửa công thức nhánh"
                    className={`absolute px-1.5 py-0.5 rounded-md cursor-grab active:cursor-grabbing transition-shadow whitespace-nowrap ${
                      isSelected
                        ? 'ring-2 ring-teal-500 bg-teal-50/90'
                        : 'hover:bg-amber-50/90 hover:ring-1 hover:ring-amber-400'
                    } ${!ln.node.edgeLabel.trim() ? 'bg-slate-100/80 text-slate-400 text-xs' : 'text-slate-900'}`}
                  >
                    {html ? (
                      <span dangerouslySetInnerHTML={{ __html: html }} />
                    ) : (
                      <span className="text-[11px] italic">+ nhãn</span>
                    )}
                  </div>
                );
              })}

              {/* Tree Nodes (Interactive Math - Draggable) */}
              {layoutNodes.map((ln) => {
                const html = renderLatexHtml(ln.node.label);
                const isRoot = ln.node.id === tree.id;
                const isSelected = selectedNodeId === ln.node.id;

                return (
                  <div
                    key={`node-${ln.node.id}`}
                    style={{
                      left: `${ln.x}px`,
                      top: `${ln.y}px`,
                      transform: 'translate(-50%, -50%)',
                      fontSize: `${fontSize}px`,
                    }}
                    onMouseDown={(e) => {
                      if (e.button !== 0) return;
                      e.stopPropagation();
                      dragRef.current = {
                        nodeId: ln.node.id,
                        target: 'node',
                        startX: e.clientX,
                        startY: e.clientY,
                        origX: ln.node.offsetX || 0,
                        origY: ln.node.offsetY || 0,
                        labelX: ln.x,
                        labelY: ln.y,
                        currentVal: ln.node.label,
                        moved: false,
                      };
                    }}
                    onClick={(e) => e.stopPropagation()}
                    title={isRoot ? 'Kéo để di chuyển • Click để sửa/thêm nhánh' : 'Kéo để di chuyển • Click để sửa tên biến cố'}
                    className={`absolute px-2 py-0.5 rounded-lg cursor-grab active:cursor-grabbing transition-shadow whitespace-nowrap ${
                      isSelected
                        ? 'ring-2 ring-teal-500 bg-teal-50/95'
                        : 'hover:bg-teal-50/80 hover:ring-1 hover:ring-teal-400'
                    } ${themeStyle === 'academic' ? 'text-teal-900 font-semibold' : 'text-slate-900'}`}
                  >
                    {html ? (
                      <span dangerouslySetInnerHTML={{ __html: html }} />
                    ) : (
                      <span
                        className={`inline-block w-2.5 h-2.5 rounded-full transition ${
                          isSelected
                            ? 'bg-teal-600 scale-125'
                            : 'bg-transparent hover:bg-teal-400/60'
                        }`}
                      />
                    )}
                  </div>
                );
              })}

              {/* Floating Inline Math Editor */}
              {editing && (
                <div
                  onClick={(e) => e.stopPropagation()}
                  style={{
                    left: `${Math.min(Math.max(12, editing.x - 180), Math.max(12, width - 372))}px`,
                    top: `${Math.min(Math.max(12, editing.y + 22), Math.max(12, height - 265))}px`,
                  }}
                  className="absolute z-30 w-[360px] bg-white dark:bg-slate-800 border border-teal-500 rounded-2xl shadow-xl p-3 space-y-2"
                >
                  <div className="flex items-center justify-between text-[11px] font-bold text-slate-600 dark:text-slate-300">
                    <span>
                      {editing.field === 'edgeLabel' ? 'Sửa công thức nhánh' : 'Sửa ký hiệu nút'}
                    </span>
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
                      placeholder="VD: P(\overline{A})=\frac{2}{5}"
                      className="flex-1 px-2.5 py-1.5 text-xs font-mono bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-800 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-teal-500"
                    />
                    <button
                      type="button"
                      onClick={commitEdit}
                      className="px-2.5 py-1.5 rounded-lg bg-teal-600 hover:bg-teal-700 text-white text-xs font-bold cursor-pointer"
                    >
                      OK
                    </button>
                  </div>

                  {/* Live KaTeX Preview */}
                  <div className="px-2.5 py-1.5 rounded-lg bg-slate-50 dark:bg-slate-900/70 border border-slate-100 dark:border-slate-700 min-h-[30px] flex items-center justify-center text-sm text-slate-900 dark:text-slate-100">
                    {editValue.trim() ? (
                      <span dangerouslySetInnerHTML={{ __html: renderLatexHtml(editValue) }} />
                    ) : (
                      <span className="text-[11px] text-slate-400 italic">(Trống)</span>
                    )}
                  </div>

                  {/* Grouped Quick Math Symbols */}
                  <div className="space-y-1.5 max-h-[155px] overflow-y-auto pr-0.5">
                    {QUICK_MATH_GROUPS.map((group) => (
                      <div key={group.title} className="space-y-1">
                        <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                          {group.title}
                        </div>
                        <div className="flex flex-wrap gap-1">
                          {group.items.map((chip) => (
                            <button
                              key={chip.label}
                              type="button"
                              title={chip.title || chip.latex}
                              onClick={() => {
                                const input = editInputRef.current;
                                const start = input?.selectionStart ?? editValue.length;
                                const end = input?.selectionEnd ?? editValue.length;
                                const next =
                                  editValue.slice(0, start) + chip.latex + editValue.slice(end);
                                setEditValue(next);
                                const cursorOffset =
                                  chip.latex.endsWith('{}') || chip.latex === '||'
                                    ? chip.latex.indexOf('{') >= 0
                                      ? chip.latex.indexOf('{') + 1
                                      : 1
                                    : chip.latex.length;
                                requestAnimationFrame(() => {
                                  if (editInputRef.current) {
                                    editInputRef.current.focus();
                                    const pos = start + cursorOffset;
                                    editInputRef.current.setSelectionRange(pos, pos);
                                  }
                                });
                              }}
                              className="px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-700 hover:bg-teal-100 dark:hover:bg-teal-900/40 text-[11px] font-medium text-slate-700 dark:text-slate-200 cursor-pointer"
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
