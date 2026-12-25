import { useEffect, useState, useRef, useCallback, useMemo } from 'react';
import {
  ReactFlow,
  Background,
  Controls,
  MiniMap,
  useNodesState,
  useEdgesState,
  ReactFlowProvider,
  useReactFlow,
} from '@xyflow/react';
import '@xyflow/react/dist/style.css';
import {
  Sparkles,
  Maximize2,
  Minimize2,
  Download,
  FileDown,
  Save,
  ChevronsDownUp,
  ChevronsUpDown,
  Plus,
  X,
  Trash2,
  Network,
} from 'lucide-react';
import { api } from '../lib/api';
import {
  layoutMindMapTree,
  toggleNodeCollapse,
  updateTreeNode,
  addChildNode,
  deleteTreeNode,
  setAllCollapsed,
} from '../lib/mindMapLayout';
import { exportElementAsPng, exportElementAsPdf } from '../lib/exportUtils';
import MindMapNode from './MindMapNode';
import { SimulationBadge, ProcessingOverlay } from './StatusBadge';
import ConfirmModal from './ConfirmModal';
import { useToast } from './Toast';

const nodeTypes = { mindMapNode: MindMapNode };

function MindMapInner({ material, mindMaps, initialMapId, onMindMapsChanged }) {
  const [activeMapId, setActiveMapId] = useState(initialMapId || mindMaps[0]?.id || null);
  const [treeData, setTreeData] = useState(null);
  const [dirty, setDirty] = useState(false);
  const [generating, setGenerating] = useState(false);
  const [saving, setSaving] = useState(false);
  const [fullscreen, setFullscreen] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);

  // Node editor modal
  const [editingNode, setEditingNode] = useState(null);
  const [addParentId, setAddParentId] = useState(null);
  const [formLabel, setFormLabel] = useState('');
  const [formDesc, setFormDesc] = useState('');
  const [formSource, setFormSource] = useState('original');

  const [nodes, setNodes, onNodesChange] = useNodesState([]);
  const [edges, setEdges, onEdgesChange] = useEdgesState([]);
  const wrapperRef = useRef(null);
  const canvasRef = useRef(null);
  const { fitView } = useReactFlow();
  const toast = useToast();

  useEffect(() => {
    if (initialMapId && mindMaps.some((m) => m.id === initialMapId)) {
      setActiveMapId(initialMapId);
    } else if (!mindMaps.some((m) => m.id === activeMapId)) {
      setActiveMapId(mindMaps[0]?.id || null);
    }
  }, [mindMaps, initialMapId, activeMapId]);

  const activeMap = mindMaps.find((m) => m.id === activeMapId) || null;

  useEffect(() => {
    if (activeMap?.tree_data) {
      setTreeData(activeMap.tree_data);
      setDirty(false);
    } else {
      setTreeData(null);
    }
  }, [activeMapId, activeMap?.id]);

  const callbacks = useMemo(
    () => ({
      onToggleCollapse: (id) => {
        setTreeData((prev) => (prev ? toggleNodeCollapse(prev, id) : prev));
        setDirty(true);
      },
      onAddChild: (parentId) => {
        setAddParentId(parentId);
        setFormLabel('');
        setFormDesc('');
        setFormSource('original');
      },
      onEditNode: (nodeData) => {
        setEditingNode(nodeData);
        setFormLabel(nodeData.label || '');
        setFormDesc(nodeData.description || '');
        setFormSource(nodeData.source || 'original');
      },
      onDeleteNode: (id) => {
        setTreeData((prev) => (prev ? deleteTreeNode(prev, id) : prev));
        setDirty(true);
        toast.info('Node dihapus (klik Simpan untuk memperbarui server).');
      },
    }),
    [toast]
  );

  useEffect(() => {
    if (!treeData) {
      setNodes([]);
      setEdges([]);
      return;
    }
    const laid = layoutMindMapTree(treeData, callbacks);
    setNodes(laid.nodes);
    setEdges(laid.edges);
    const t = setTimeout(() => fitView({ padding: 0.22, duration: 280 }), 60);
    return () => clearTimeout(t);
  }, [treeData, callbacks, setNodes, setEdges, fitView]);

  const handleGenerate = async (sourceMode) => {
    setGenerating(true);
    try {
      const res = await api.generateMindMap({ materialId: material.id, sourceMode });
      const next = [res.mindMap, ...mindMaps];
      onMindMapsChanged(next);
      setActiveMapId(res.mindMap.id);
      toast.success(`Mind Map (${sourceMode === 'complete' ? 'Complete Notes' : 'Original PPT'}) berhasil dibuat!`);
    } catch (err) {
      toast.error(err.message);
    } finally {
      setGenerating(false);
    }
  };

  const handleSave = async () => {
    if (!activeMap || !treeData) return;
    setSaving(true);
    try {
      const res = await api.updateMindMap(activeMap.id, { tree_data: treeData });
      onMindMapsChanged(mindMaps.map((m) => (m.id === activeMap.id ? res.mindMap : m)));
      setDirty(false);
      toast.success('Perubahan mind map tersimpan.');
    } catch (err) {
      toast.error(err.message);
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteMap = async () => {
    if (!activeMap) return;
    try {
      await api.deleteMindMap(activeMap.id);
      const next = mindMaps.filter((m) => m.id !== activeMap.id);
      onMindMapsChanged(next);
      setActiveMapId(next[0]?.id || null);
      setDeleteOpen(false);
      toast.success('Mind map dihapus.');
    } catch (err) {
      toast.error(err.message);
    }
  };

  const handleSubmitEdit = (e) => {
    e.preventDefault();
    if (!editingNode || !formLabel.trim()) return;
    setTreeData((prev) =>
      updateTreeNode(prev, editingNode.id, {
        label: formLabel.trim(),
        description: formDesc.trim(),
        source: formSource,
      })
    );
    setEditingNode(null);
    setDirty(true);
  };

  const handleSubmitAdd = (e) => {
    e.preventDefault();
    if (!addParentId || !formLabel.trim()) return;
    setTreeData((prev) =>
      addChildNode(prev, addParentId, {
        label: formLabel.trim(),
        description: formDesc.trim(),
        source: formSource,
      })
    );
    setAddParentId(null);
    setDirty(true);
  };

  const handleToggleFullscreen = useCallback(async () => {
    try {
      if (!document.fullscreenElement) {
        await wrapperRef.current?.requestFullscreen?.();
        setFullscreen(true);
      } else {
        await document.exitFullscreen?.();
        setFullscreen(false);
      }
    } catch {
      setFullscreen((f) => !f);
    }
    setTimeout(() => fitView({ padding: 0.2, duration: 250 }), 180);
  }, [fitView]);

  useEffect(() => {
    const onFs = () => setFullscreen(Boolean(document.fullscreenElement));
    document.addEventListener('fullscreenchange', onFs);
    return () => document.removeEventListener('fullscreenchange', onFs);
  }, []);

  const handleExportPng = async () => {
    setExporting(true);
    try {
      fitView({ padding: 0.16, duration: 150 });
      await new Promise((r) => setTimeout(r, 220));
      const safe = (activeMap?.title || 'mindmap').replace(/[^a-zA-Z0-9._-]+/g, '_');
      await exportElementAsPng(canvasRef.current, `${safe}.png`);
      toast.success('Mind map diekspor sebagai PNG.');
    } catch (err) {
      toast.error(err.message || 'Gagal mengekspor PNG.');
    } finally {
      setExporting(false);
    }
  };

  const handleExportPdf = async () => {
    setExporting(true);
    try {
      fitView({ padding: 0.16, duration: 150 });
      await new Promise((r) => setTimeout(r, 220));
      const safe = (activeMap?.title || 'mindmap').replace(/[^a-zA-Z0-9._-]+/g, '_');
      await exportElementAsPdf(canvasRef.current, activeMap?.title || 'Learning Mind Map', `${safe}.pdf`);
      toast.success('Mind map diekspor sebagai PDF.');
    } catch (err) {
      toast.error(err.message || 'Gagal mengekspor PDF.');
    } finally {
      setExporting(false);
    }
  };

  return (
    <div className="space-y-4">
      {/* Generation Bar */}
      <div className="bg-white rounded-2xl border border-surface-border shadow-soft p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <h2 className="text-base font-bold text-slate-900">Learning Mind Map Interaktif</h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Klik dan drag canvas, arahkan kursor ke node untuk tambah/edit/hapus, atau lipat cabang untuk fokus belajar.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            onClick={() => handleGenerate('original')}
            disabled={generating}
            className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-white border border-violet-200 text-brand-violet hover:bg-violet-50 text-xs font-semibold transition disabled:opacity-60"
          >
            <Network className="w-3.5 h-3.5" />
            Mind Map from Original PPT
          </button>
          <button
            onClick={() => handleGenerate('complete')}
            disabled={generating}
            className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-brand-violet hover:bg-violet-800 text-white text-xs font-semibold shadow-sm transition disabled:opacity-60"
          >
            <Sparkles className="w-3.5 h-3.5" />
            Mind Map from Complete Notes
          </button>
        </div>
      </div>

      {generating && (
        <ProcessingOverlay
          message="Menyusun peta konsep interaktif..."
          subtext="Memetakan topik utama, cabang pembahasan, subtopik, rumus, dan materi pengayaan."
        />
      )}

      {!generating && mindMaps.length === 0 && (
        <div className="bg-white rounded-2xl border border-surface-border p-12 text-center">
          <Network className="w-10 h-10 text-violet-300 mx-auto mb-3" />
          <p className="font-semibold text-slate-900">Belum ada Mind Map untuk materi ini</p>
          <p className="text-xs text-slate-500 mt-1 max-w-md mx-auto">
            Pilih <strong>Original PPT</strong> untuk memetakan slide asli, atau <strong>Complete Notes</strong> untuk menyertakan materi pengayaan AI.
          </p>
        </div>
      )}

      {!generating && mindMaps.length > 0 && activeMap && (
        <div
          ref={wrapperRef}
          className={`bg-white rounded-2xl border border-surface-border shadow-soft overflow-hidden flex flex-col ${
            fullscreen ? 'fixed inset-0 z-50 rounded-none border-none' : 'h-[620px]'
          }`}
        >
          {/* Canvas Toolbar */}
          <div className="px-4 py-2.5 border-b border-surface-border bg-slate-50/70 flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-2 min-w-0">
              <select
                value={activeMap.id}
                onChange={(e) => setActiveMapId(e.target.value)}
                className="text-xs font-semibold text-slate-800 bg-white border border-slate-200 rounded-lg px-2.5 py-1.5 max-w-[260px] truncate"
              >
                {mindMaps.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.source_mode === 'complete' ? '★ Complete Notes' : '• Original PPT'} — {m.title}
                  </option>
                ))}
              </select>
              <SimulationBadge isSimulated={activeMap.is_simulated} compact />
              {dirty && <span className="text-[11px] font-medium text-amber-700">• Belum disimpan</span>}
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              <button
                onClick={() => setTreeData((prev) => (prev ? setAllCollapsed(prev, false) : prev))}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-white border border-slate-200 text-xs text-slate-700 hover:bg-slate-100"
                title="Expand semua"
              >
                <ChevronsUpDown className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Expand</span>
              </button>
              <button
                onClick={() => setTreeData((prev) => (prev ? setAllCollapsed(prev, true) : prev))}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-white border border-slate-200 text-xs text-slate-700 hover:bg-slate-100"
                title="Collapse semua"
              >
                <ChevronsDownUp className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Collapse</span>
              </button>
              <button
                onClick={() => {
                  setAddParentId('root');
                  setFormLabel('');
                  setFormDesc('');
                  setFormSource('original');
                }}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-white border border-slate-200 text-xs text-slate-700 hover:bg-violet-50 hover:text-brand-violet"
              >
                <Plus className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Cabang</span>
              </button>
              <button
                onClick={handleSave}
                disabled={!dirty || saving}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-brand-violet text-white text-xs font-semibold hover:bg-violet-800 disabled:opacity-45"
              >
                <Save className="w-3.5 h-3.5" />
                {saving ? 'Menyimpan...' : 'Simpan'}
              </button>
              <button
                onClick={handleExportPng}
                disabled={exporting}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-blue-50 border border-blue-200 text-blue-700 text-xs font-semibold hover:bg-blue-100 disabled:opacity-50"
              >
                <Download className="w-3.5 h-3.5" />
                PNG
              </button>
              <button
                onClick={handleExportPdf}
                disabled={exporting}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-violet-50 border border-violet-200 text-brand-violet text-xs font-semibold hover:bg-violet-100 disabled:opacity-50"
              >
                <FileDown className="w-3.5 h-3.5" />
                PDF
              </button>
              <button
                onClick={handleToggleFullscreen}
                className="p-1.5 rounded-lg bg-white border border-slate-200 text-slate-600 hover:bg-slate-100"
                title={fullscreen ? 'Keluar fullscreen' : 'Mode fullscreen'}
              >
                {fullscreen ? <Minimize2 className="w-3.5 h-3.5" /> : <Maximize2 className="w-3.5 h-3.5" />}
              </button>
              <button
                onClick={() => setDeleteOpen(true)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-red-600 hover:bg-red-50"
                title="Hapus mind map"
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>

          {/* React Flow Interactive Canvas */}
          <div ref={canvasRef} className="flex-1 w-full h-full relative bg-[#FAFBFD]">
            <ReactFlow
              nodes={nodes}
              edges={edges}
              nodeTypes={nodeTypes}
              onNodesChange={onNodesChange}
              onEdgesChange={onEdgesChange}
              fitView
              minZoom={0.2}
              maxZoom={1.8}
              attributionPosition="bottom-left"
              onNodeClick={(_e, node) => {
                if (node?.data?.description) {
                  toast.info(`${node.data.label}: ${node.data.description}`, 'info');
                }
              }}
            >
              <Background color="#E2E8F0" gap={22} size={1} />
              <Controls showInteractive={false} />
              <MiniMap
                nodeStrokeWidth={2}
                zoomable
                pannable
                className="hidden sm:block"
                nodeColor={(n) => (n.data?.kind === 'root' ? '#6D28D9' : n.data?.source === 'enrichment' ? '#2563EB' : '#94A3B8')}
              />
            </ReactFlow>

            {/* Subtle Legend */}
            <div className="no-export absolute top-3 left-3 bg-white/95 backdrop-blur border border-surface-border rounded-xl px-3 py-2 text-[11px] flex items-center gap-3 shadow-sm">
              <span className="inline-flex items-center gap-1.5 text-slate-700">
                <span className="w-2.5 h-2.5 rounded-sm bg-brand-violet inline-block" /> Original PPT
              </span>
              <span className="inline-flex items-center gap-1.5 text-blue-700">
                <span className="w-2.5 h-2.5 rounded-sm border border-dashed border-brand-blue bg-blue-50 inline-block" /> AI Enrichment
              </span>
            </div>
          </div>
        </div>
      )}

      {/* Edit Node Modal */}
      {editingNode && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center p-4 bg-slate-900/40 backdrop-blur-[2px]">
          <form
            onSubmit={handleSubmitEdit}
            className="bg-white rounded-2xl border border-surface-border shadow-elevated max-w-md w-full p-6 space-y-4 animate-fade-up"
          >
            <div className="flex items-center justify-between">
              <h3 className="font-bold text-slate-900">Edit Node Mind Map</h3>
              <button type="button" onClick={() => setEditingNode(null)} className="text-slate-400 hover:text-slate-600">
                <X className="w-4 h-4" />
              </button>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Label Node</label>
              <input
                type="text"
                required
                value={formLabel}
                onChange={(e) => setFormLabel(e.target.value)}
                className="w-full px-3.5 py-2 text-sm rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-brand-violet/20"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Penjelasan / Catatan</label>
              <textarea
                rows={3}
                value={formDesc}
                onChange={(e) => setFormDesc(e.target.value)}
                className="w-full px-3.5 py-2 text-sm rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-brand-violet/20"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Kategori Sumber</label>
              <select
                value={formSource}
                onChange={(e) => setFormSource(e.target.value)}
                className="w-full px-3 py-2 text-sm rounded-xl border border-slate-200"
              >
                <option value="original">Original Material (PPT)</option>
                <option value="enrichment">AI Enrichment</option>
              </select>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setEditingNode(null)}
                className="px-4 py-2 rounded-xl border border-slate-200 text-xs font-medium text-slate-700"
              >
                Batal
              </button>
              <button type="submit" className="px-4 py-2 rounded-xl bg-brand-violet text-white text-xs font-semibold">
                Terapkan
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Add Node Modal */}
      {addParentId && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center p-4 bg-slate-900/40 backdrop-blur-[2px]">
          <form
            onSubmit={handleSubmitAdd}
            className="bg-white rounded-2xl border border-surface-border shadow-elevated max-w-md w-full p-6 space-y-4 animate-fade-up"
          >
            <div className="flex items-center justify-between">
              <h3 className="font-bold text-slate-900">Tambah Node Baru</h3>
              <button type="button" onClick={() => setAddParentId(null)} className="text-slate-400 hover:text-slate-600">
                <X className="w-4 h-4" />
              </button>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Judul / Label Konsep</label>
              <input
                type="text"
                required
                autoFocus
                value={formLabel}
                onChange={(e) => setFormLabel(e.target.value)}
                placeholder="Contoh: Validasi Silang (K-Fold)"
                className="w-full px-3.5 py-2 text-sm rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-brand-violet/20"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Detail / Definisi (opsional)</label>
              <textarea
                rows={3}
                value={formDesc}
                onChange={(e) => setFormDesc(e.target.value)}
                className="w-full px-3.5 py-2 text-sm rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-brand-violet/20"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Kategori Sumber</label>
              <select
                value={formSource}
                onChange={(e) => setFormSource(e.target.value)}
                className="w-full px-3 py-2 text-sm rounded-xl border border-slate-200"
              >
                <option value="original">Original Material</option>
                <option value="enrichment">AI Enrichment</option>
              </select>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setAddParentId(null)}
                className="px-4 py-2 rounded-xl border border-slate-200 text-xs font-medium text-slate-700"
              >
                Batal
              </button>
              <button type="submit" className="px-4 py-2 rounded-xl bg-brand-violet text-white text-xs font-semibold">
                Tambahkan
              </button>
            </div>
          </form>
        </div>
      )}

      <ConfirmModal
        open={deleteOpen}
        title="Hapus Mind Map?"
        description={`Mind map "${activeMap?.title}" akan dihapus secara permanen.`}
        onConfirm={handleDeleteMap}
        onCancel={() => setDeleteOpen(false)}
      />
    </div>
  );
}

export default function MindMapCanvas(props) {
  return (
    <ReactFlowProvider>
      <MindMapInner {...props} />
    </ReactFlowProvider>
  );
}
