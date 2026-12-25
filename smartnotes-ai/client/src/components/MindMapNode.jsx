import { Handle, Position } from '@xyflow/react';
import { ChevronDown, ChevronRight, Plus, Pencil, Trash2, Sparkles } from 'lucide-react';

export default function MindMapNode({ data, selected }) {
  const isRoot = data.kind === 'root';
  const isBranch = data.kind === 'branch';
  const isEnrichment = data.source === 'enrichment';
  const color = data.color || { bg: '#F8FAFC', border: '#CBD5E1', text: '#0F172A', accent: '#6D28D9' };

  return (
    <div
      className={`group relative transition-all duration-150 ${
        selected ? 'ring-2 ring-brand-violet/40 ring-offset-2' : ''
      } ${
        isRoot
          ? 'rounded-2xl px-5 py-3.5 shadow-elevated min-w-[200px] max-w-[280px] text-center'
          : isBranch
          ? 'rounded-xl px-4 py-2.5 shadow-card min-w-[175px] max-w-[245px]'
          : 'rounded-xl px-3.5 py-2 shadow-soft min-w-[155px] max-w-[235px]'
      }`}
      style={{
        backgroundColor: isRoot ? '#4C1D95' : isEnrichment ? '#EFF6FF' : isBranch ? color.bg : '#FFFFFF',
        border: `${isRoot ? '2px' : '1.5px'} ${isEnrichment ? 'dashed' : 'solid'} ${
          isRoot ? '#6D28D9' : isEnrichment ? '#2563EB' : isBranch ? color.border : '#E2E8F0'
        }`,
        color: isRoot ? '#FFFFFF' : isEnrichment ? '#1E40AF' : isBranch ? color.text : '#1E293B',
      }}
    >
      {/* Handles for bilateral smooth edges */}
      <Handle type="target" id="left-tgt" position={Position.Left} className="!w-2 !h-2 !bg-slate-300 !border-white" />
      <Handle type="target" id="right-tgt" position={Position.Right} className="!w-2 !h-2 !bg-slate-300 !border-white" />
      <Handle type="source" id="right-src" position={Position.Right} className="!w-2 !h-2 !bg-slate-300 !border-white" />
      <Handle type="source" id="left-src" position={Position.Left} className="!w-2 !h-2 !bg-slate-300 !border-white" />

      <div className="flex items-start justify-between gap-2">
        <div className="flex-1 min-w-0">
          {isEnrichment && (
            <div className="inline-flex items-center gap-1 text-[10px] font-semibold uppercase tracking-wide text-blue-700 mb-0.5">
              <Sparkles className="w-2.5 h-2.5" />
              AI Enrichment
            </div>
          )}
          <div className={`${isRoot ? 'text-sm font-bold leading-snug' : isBranch ? 'text-[13px] font-semibold leading-snug' : 'text-xs font-medium leading-snug'} break-words`}>
            {data.label}
          </div>
          {data.slideNumber && !isRoot && (
            <div className="text-[10px] mt-1 opacity-70 font-medium">Slide {data.slideNumber}</div>
          )}
        </div>

        {data.hasChildren && (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              data.onToggleCollapse?.(data.id);
            }}
            title={data.collapsed ? 'Buka cabang' : 'Tutup cabang'}
            className={`no-export shrink-0 w-5 h-5 rounded-md flex items-center justify-center transition ${
              isRoot
                ? 'bg-white/15 hover:bg-white/25 text-white'
                : 'bg-white/80 hover:bg-white text-slate-600 border border-slate-200/70'
            }`}
          >
            {data.collapsed ? <ChevronRight className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
          </button>
        )}
      </div>

      {data.collapsed && data.childCount > 0 && (
        <div className="mt-1 text-[10px] opacity-75">+{data.childCount} subtopik tersembunyi</div>
      )}

      {/* Quick hover actions */}
      <div className="no-export opacity-0 group-hover:opacity-100 focus-within:opacity-100 transition-opacity absolute -top-3.5 right-2 flex items-center gap-0.5 bg-white border border-slate-200 rounded-lg shadow-sm px-1 py-0.5 z-10">
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            data.onAddChild?.(data.id);
          }}
          title="Tambah sub-node"
          className="p-1 rounded hover:bg-violet-50 text-slate-500 hover:text-brand-violet"
        >
          <Plus className="w-3 h-3" />
        </button>
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            data.onEditNode?.(data);
          }}
          title="Edit label & catatan"
          className="p-1 rounded hover:bg-blue-50 text-slate-500 hover:text-brand-blue"
        >
          <Pencil className="w-3 h-3" />
        </button>
        {!isRoot && (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              data.onDeleteNode?.(data.id);
            }}
            title="Hapus node"
            className="p-1 rounded hover:bg-red-50 text-slate-500 hover:text-red-600"
          >
            <Trash2 className="w-3 h-3" />
          </button>
        )}
      </div>
    </div>
  );
}
