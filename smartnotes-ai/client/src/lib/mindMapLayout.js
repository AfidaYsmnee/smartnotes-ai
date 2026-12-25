const BRANCH_PALETTE = [
  { bg: '#F5F3FF', border: '#7C3AED', text: '#4C1D95', accent: '#7C3AED' },
  { bg: '#EFF6FF', border: '#2563EB', text: '#1E3A8A', accent: '#2563EB' },
  { bg: '#ECFDF5', border: '#059669', text: '#064E3B', accent: '#059669' },
  { bg: '#FFF7ED', border: '#EA580C', text: '#7C2D12', accent: '#EA580C' },
  { bg: '#FDF2F8', border: '#DB2777', text: '#831843', accent: '#DB2777' },
  { bg: '#F0F9FF', border: '#0284C7', text: '#0C4A6E', accent: '#0284C7' },
];

/**
 * Convert nested tree_data into well-spaced bilateral horizontal React Flow nodes & edges.
 * Automatically respects collapsed state on any branch node.
 */
export function layoutMindMapTree(tree, callbacks = {}) {
  if (!tree) return { nodes: [], edges: [] };

  const nodes = [];
  const edges = [];

  const HORIZONTAL_GAP = 300;
  const LEAF_VERTICAL_GAP = 92;

  function measureSubtreeHeight(node) {
    if (!node || node.collapsed || !node.children?.length) {
      return LEAF_VERTICAL_GAP;
    }
    return node.children.reduce((sum, ch) => sum + measureSubtreeHeight(ch), 0);
  }

  function placeSubtree(node, depth, centerY, direction, branchColor, parentId) {
    const color = node.color || branchColor || BRANCH_PALETTE[0];
    const hasChildren = Boolean(node.children?.length);

    const x = direction === 0 ? 0 : direction * depth * HORIZONTAL_GAP;
    const y = centerY;

    nodes.push({
      id: node.id,
      type: 'mindMapNode',
      position: { x, y },
      data: {
        id: node.id,
        label: node.label,
        description: node.description || '',
        kind: node.kind || (depth === 0 ? 'root' : depth === 1 ? 'branch' : 'concept'),
        source: node.source || 'original',
        slideNumber: node.slideNumber,
        color,
        direction,
        depth,
        collapsed: Boolean(node.collapsed),
        hasChildren,
        childCount: node.children?.length || 0,
        ...callbacks,
      },
      draggable: true,
    });

    if (parentId) {
      edges.push({
        id: `e-${parentId}-${node.id}`,
        source: parentId,
        target: node.id,
        sourceHandle: direction >= 0 ? 'right-src' : 'left-src',
        targetHandle: direction >= 0 ? 'left-tgt' : 'right-tgt',
        type: 'smoothstep',
        animated: node.source === 'enrichment',
        style: {
          stroke: node.source === 'enrichment' ? '#2563EB' : color.accent,
          strokeWidth: depth === 1 ? 2.4 : 1.7,
          strokeDasharray: node.source === 'enrichment' ? '6 4' : undefined,
        },
      });
    }

    if (!node.collapsed && hasChildren) {
      const totalH = node.children.reduce((sum, ch) => sum + measureSubtreeHeight(ch), 0);
      let cursorY = centerY - totalH / 2;
      for (const ch of node.children) {
        const chH = measureSubtreeHeight(ch);
        const chCenter = cursorY + chH / 2;
        placeSubtree(ch, depth + 1, chCenter, direction, color, node.id);
        cursorY += chH;
      }
    }
  }

  // Root sits centered at (0, 0)
  const rootChildren = tree.children || [];
  const rightChildren = [];
  const leftChildren = [];

  rootChildren.forEach((ch, idx) => {
    const color = ch.color || BRANCH_PALETTE[idx % BRANCH_PALETTE.length];
    const decorated = { ...ch, color };
    if (idx % 2 === 0) rightChildren.push(decorated);
    else leftChildren.push(decorated);
  });

  nodes.push({
    id: tree.id,
    type: 'mindMapNode',
    position: { x: 0, y: 0 },
    data: {
      id: tree.id,
      label: tree.label,
      description: tree.description || '',
      kind: 'root',
      source: 'original',
      color: { bg: '#4C1D95', border: '#6D28D9', text: '#FFFFFF', accent: '#6D28D9' },
      direction: 0,
      depth: 0,
      collapsed: Boolean(tree.collapsed),
      hasChildren: rootChildren.length > 0,
      childCount: rootChildren.length,
      ...callbacks,
    },
    draggable: true,
  });

  if (!tree.collapsed) {
    const placeSide = (list, direction) => {
      if (!list.length) return;
      const totalH = list.reduce((sum, ch) => sum + measureSubtreeHeight(ch), 0);
      let cursorY = -totalH / 2;
      for (const ch of list) {
        const chH = measureSubtreeHeight(ch);
        placeSubtree(ch, 1, cursorY + chH / 2, direction, ch.color, tree.id);
        cursorY += chH;
      }
    };

    placeSide(rightChildren, 1);
    placeSide(leftChildren, -1);
  }

  return { nodes, edges };
}

// Immutable tree mutation helpers
export function toggleNodeCollapse(node, targetId) {
  if (node.id === targetId) {
    return { ...node, collapsed: !node.collapsed };
  }
  if (!node.children?.length) return node;
  return { ...node, children: node.children.map((ch) => toggleNodeCollapse(ch, targetId)) };
}

export function updateTreeNode(node, targetId, patch) {
  if (node.id === targetId) {
    return { ...node, ...patch };
  }
  if (!node.children?.length) return node;
  return { ...node, children: node.children.map((ch) => updateTreeNode(ch, targetId, patch)) };
}

export function addChildNode(node, parentId, childData) {
  if (node.id === parentId) {
    const newChild = {
      id: `node-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      label: childData.label || 'Konsep Baru',
      description: childData.description || '',
      kind: node.kind === 'root' ? 'branch' : 'concept',
      source: childData.source || 'original',
      collapsed: false,
      children: [],
    };
    return {
      ...node,
      collapsed: false,
      children: [...(node.children || []), newChild],
    };
  }
  if (!node.children?.length) return node;
  return { ...node, children: node.children.map((ch) => addChildNode(ch, parentId, childData)) };
}

export function deleteTreeNode(node, targetId) {
  if (!node.children?.length) return node;
  return {
    ...node,
    children: node.children
      .filter((ch) => ch.id !== targetId)
      .map((ch) => deleteTreeNode(ch, targetId)),
  };
}

export function setAllCollapsed(node, collapsed, depth = 0) {
  const nextChildren = (node.children || []).map((ch) => setAllCollapsed(ch, collapsed, depth + 1));
  return {
    ...node,
    collapsed: depth === 0 ? false : collapsed,
    children: nextChildren,
  };
}
