import React, { useEffect, useMemo, useRef, useState } from 'react';
import { motion } from 'framer-motion';
import { Edit2, Link2, Plus, Target, Trash2, Upload, User } from 'lucide-react';
import type { VisionItem } from '../types/softhour';
import { useSoftHour } from '../store/useSoftHour';
import { isSafeImageUrl } from '../utils/helpers';
import { compressImageFile } from '../utils/mediaUtils';
import {
  getOverallVisionProgress,
  getVisionGlow,
  isDarkTheme,
  resolveGoalProgress,
  type VisionGlowStyle,
} from '../utils/visionProgress';
import { AnimatedModal, calmSpring, softEase } from '../components/MotionPrimitives';
import { VisionGoalsSection } from '../components/VisionGoalsSection';
import {
  HeaderActions,
  HeaderGhostButton,
  HeaderPrimaryButton,
  HeaderTitle,
  HeaderViewSwitcher,
} from '../components/HeaderSlot';

interface LayoutNode {
  id: string;
  label: string;
  imageSrc: string;
  x: number;
  y: number;
  depth: number;
  isCenter: boolean;
  parentId: string | null;
  item?: VisionItem;
  pct: number;
  isLinked: boolean;
  linkedGoalTitle?: string;
  glow: VisionGlowStyle;
}

interface LayoutEdge {
  id: string;
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  depth: number;
  glow: VisionGlowStyle;
}

const BASE_CANVAS_W = 1040;
const BASE_CANVAS_H = 680;
const NODE_W = 96;
const NODE_H = 92;
const CENTER_HW = 78;
const CENTER_HH = 90;
const NODE_HW = NODE_W / 2 + 12; // card half-width + breathing gap
const NODE_HH = NODE_H / 2 + 12; // card half-height + breathing gap

export const VisionView: React.FC = () => {
  const {
    state,
    addVision,
    updateVision,
    updateVisionCenter,
    deleteVision,
    navigationTarget,
    clearNavigationTarget,
    requestConfirm,
    toast,
  } = useSoftHour();

  // Tab switcher: tracked Goals vs radial Vision Board
  const [visionTab, setVisionTab] = useState<'goals' | 'board'>('goals');
  const [createGoalOpen, setCreateGoalOpen] = useState(false);

  useEffect(() => {
    if (!navigationTarget || navigationTarget.tab !== 'vision' || navigationTarget.kind !== 'vision') {
      return;
    }
    const { id, query } = navigationTarget;
    clearNavigationTarget(id);
    setVisionTab(query === 'board' ? 'board' : 'goals');
  }, [clearNavigationTarget, navigationTarget]);

  // Editor modal state
  const [modalMode, setModalMode] = useState<'closed' | 'center' | 'add' | 'edit'>('closed');
  const [parentTargetId, setParentTargetId] = useState<string | null>(null);
  const [editingItem, setEditingItem] = useState<VisionItem | null>(null);
  const [draftName, setDraftName] = useState('');
  const [draftUrl, setDraftUrl] = useState('');
  const [draftImageData, setDraftImageData] = useState('');
  const [draftLinkedGoalId, setDraftLinkedGoalId] = useState('');
  const fileRef = useRef<HTMLInputElement | null>(null);

  const openCenterEditor = () => {
    setModalMode('center');
    setDraftName(state.visionCenter.name || 'My Life');
    setDraftUrl('');
    setDraftImageData(state.visionCenter.imageData || '');
    setDraftLinkedGoalId('');
  };

  const openAddNode = (parentId: string | null) => {
    setModalMode('add');
    setParentTargetId(parentId);
    setEditingItem(null);
    setDraftName('');
    setDraftUrl('');
    setDraftImageData('');
    setDraftLinkedGoalId('');
  };

  const openEditNode = (item: VisionItem) => {
    setModalMode('edit');
    setEditingItem(item);
    setDraftName(item.caption || '');
    setDraftUrl(item.url || '');
    setDraftImageData(item.imageData || '');
    setDraftLinkedGoalId(item.linkedGoalId || '');
  };

  const handleFilePick = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const compressed = await compressImageFile(file, 480, 0.8);
      if (!isSafeImageUrl(compressed)) {
        toast('Could not use that image', 'warn');
        return;
      }
      setDraftImageData(compressed);
      setDraftUrl('');
      toast('Image loaded', 'good');
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Could not load image', 'warn');
    }
    e.target.value = '';
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    if (modalMode === 'center') {
      updateVisionCenter({
        name: draftName.trim() || 'My Life',
        imageData: draftImageData,
      });
      setModalMode('closed');
      return;
    }

    if (!draftName.trim() && !draftImageData && !draftUrl.trim()) {
      toast('Add a name or image', 'warn');
      return;
    }
    if (draftUrl.trim() && !isSafeImageUrl(draftUrl.trim())) {
      toast('Use an http, https, or uploaded image', 'warn');
      return;
    }

    if (modalMode === 'add') {
      addVision(draftUrl.trim(), draftName.trim() || 'Untitled vision', {
        parentId: parentTargetId,
        imageData: draftImageData,
        linkedGoalId: draftLinkedGoalId || undefined,
      });
    } else if (modalMode === 'edit' && editingItem) {
      updateVision(editingItem.id, {
        caption: draftName.trim() || 'Untitled vision',
        url: draftUrl.trim(),
        imageData: draftImageData,
        linkedGoalId: draftLinkedGoalId || undefined,
      });
    }
    setModalMode('closed');
  };

  const darkTheme = isDarkTheme(state.theme);

  const { overall, goalOptions, goalProgressById } = useMemo(() => {
    const goals = state.visionGoals || [];
    const map = new Map<string, { title: string; pct: number; isAchieved: boolean }>();
    const options = goals.map((g) => {
      const r = resolveGoalProgress(g, state);
      map.set(g.id, { title: g.title, pct: r.pct, isAchieved: r.isAchieved });
      return { id: g.id, title: g.title, pct: r.pct, isAchieved: r.isAchieved };
    });
    return {
      overall: getOverallVisionProgress(goals, state),
      goalOptions: options,
      goalProgressById: map,
    };
  }, [state]);

  const centerGlow = useMemo(
    () =>
      getVisionGlow(overall.pct, overall.hasGoals && overall.pct >= 100, {
        isDark: darkTheme,
        depth: 1,
      }),
    [darkTheme, overall.hasGoals, overall.pct]
  );

  // Compute collision-free nested radial tree layout
  const { nodes, edges, canvasW, canvasH } = useMemo(() => {
    const outNodes: LayoutNode[] = [
      {
        id: '__center__',
        label: state.visionCenter.name || 'My Life',
        imageSrc: state.visionCenter.imageData || '',
        x: 0,
        y: 0,
        depth: 0,
        isCenter: true,
        parentId: null,
        pct: overall.pct,
        isLinked: false,
        glow: centerGlow,
      },
    ];

    const byParent = new Map<string, VisionItem[]>();
    const validIds = new Set(state.vision.map((v) => v.id));
    for (const v of state.vision) {
      const pKey = v.parentId && validIds.has(v.parentId) ? v.parentId : '__center__';
      const arr = byParent.get(pKey) || [];
      arr.push(v);
      byParent.set(pKey, arr);
    }

    // Subtree leaf weight so larger branches receive wider angular space
    const weightCache = new Map<string, number>();
    const getWeight = (id: string, visiting = new Set<string>()): number => {
      if (weightCache.has(id)) return weightCache.get(id)!;
      if (visiting.has(id)) return 1;
      visiting.add(id);
      const kids = byParent.get(id) || [];
      const w = kids.length === 0 ? 1 : kids.reduce((s, k) => s + getWeight(k.id, visiting), 0);
      weightCache.set(id, w);
      return w;
    };

    const roots = byParent.get('__center__') || [];
    const totalRootWeight = Math.max(
      1,
      roots.reduce((s, r) => s + getWeight(r.id), 0)
    );

    const placeChildren = (
      parentId: string,
      px: number,
      py: number,
      depth: number,
      angleStart: number,
      angleSpan: number
    ) => {
      const children = byParent.get(parentId) || [];
      if (!children.length) return;

      const baseDist =
        depth === 1
          ? Math.max(205, 130 + roots.length * 16)
          : depth === 2
          ? 162
          : 138;

      const totalW =
        depth === 1
          ? totalRootWeight
          : Math.max(1, children.reduce((s, c) => s + getWeight(c.id), 0));

      let cursor = depth === 1 ? -Math.PI / 2 : angleStart;

      children.forEach((child, idx) => {
        const w = getWeight(child.id);
        const slice = (w / totalW) * angleSpan;
        const angle =
          depth === 1
            ? cursor + slice / 2
            : cursor + slice / 2;
        cursor += slice;

        // Slight stagger if a single ring has many nodes so siblings breathe vertically
        const ringBoost = depth === 1 && children.length >= 7 && idx % 2 === 1 ? 26 : 0;
        const dist = baseDist + ringBoost;

        const nx = px + Math.cos(angle) * dist;
        const ny = py + Math.sin(angle) * dist;

        const src =
          child.imageData || (isSafeImageUrl(child.url) ? child.url : '');

        const linkedGoal = child.linkedGoalId ? goalProgressById.get(child.linkedGoalId) : undefined;
        const isLinked = Boolean(linkedGoal);
        const nodePct = linkedGoal ? linkedGoal.pct : overall.pct;
        const nodeAchieved = linkedGoal
          ? linkedGoal.isAchieved
          : overall.hasGoals && overall.pct >= 100;
        const nodeGlow = getVisionGlow(nodePct, nodeAchieved, {
          isDark: darkTheme,
          subtle: !isLinked,
          depth,
        });

        outNodes.push({
          id: child.id,
          label: child.caption || 'Vision',
          imageSrc: src,
          x: nx,
          y: ny,
          depth,
          isCenter: false,
          parentId,
          item: child,
          pct: nodePct,
          isLinked,
          linkedGoalTitle: linkedGoal?.title,
          glow: nodeGlow,
        });

        const subSpan = Math.min(Math.PI * 0.85, Math.max(0.55, slice * 0.92));
        placeChildren(child.id, nx, ny, depth + 1, angle - subSpan / 2, subSpan);
      });
    };

    placeChildren('__center__', 0, 0, 1, 0, Math.PI * 2);

    // Deterministic bounding-box collision resolution (keeps center fixed at 0,0)
    const maxIters = 180;
    for (let iter = 0; iter < maxIters; iter++) {
      let moved = false;
      for (let i = 0; i < outNodes.length; i++) {
        for (let j = i + 1; j < outNodes.length; j++) {
          const a = outNodes[i];
          const b = outNodes[j];

          const aHW = a.isCenter ? CENTER_HW : NODE_HW;
          const aHH = a.isCenter ? CENTER_HH : NODE_HH;
          const bHW = b.isCenter ? CENTER_HW : NODE_HW;
          const bHH = b.isCenter ? CENTER_HH : NODE_HH;

          const dx = b.x - a.x;
          const dy = b.y - a.y;
          const overlapX = aHW + bHW - Math.abs(dx);
          const overlapY = aHH + bHH - Math.abs(dy);

          if (overlapX > 0 && overlapY > 0) {
            moved = true;
            // Push along the minimum separation axis for clean compact spacing
            if (overlapX < overlapY) {
              const dir = dx === 0 ? (j % 2 === 0 ? 1 : -1) : Math.sign(dx);
              const shift = overlapX + 1.5;
              if (a.isCenter) {
                b.x += dir * shift;
              } else if (b.isCenter) {
                a.x -= dir * shift;
              } else {
                a.x -= dir * (shift * 0.5);
                b.x += dir * (shift * 0.5);
              }
            } else {
              const dir = dy === 0 ? (j % 2 === 0 ? 1 : -1) : Math.sign(dy);
              const shift = overlapY + 1.5;
              if (a.isCenter) {
                b.y += dir * shift;
              } else if (b.isCenter) {
                a.y -= dir * shift;
              } else {
                a.y -= dir * (shift * 0.5);
                b.y += dir * (shift * 0.5);
              }
            }
          }
        }
      }
      if (!moved) break;
    }

    // Compute dynamic canvas bounds and center the graph with comfortable padding
    let minX = Infinity;
    let maxX = -Infinity;
    let minY = Infinity;
    let maxY = -Infinity;
    for (const n of outNodes) {
      const hw = n.isCenter ? CENTER_HW : NODE_HW;
      const hh = n.isCenter ? CENTER_HH : NODE_HH;
      if (n.x - hw < minX) minX = n.x - hw;
      if (n.x + hw > maxX) maxX = n.x + hw;
      if (n.y - hh < minY) minY = n.y - hh;
      if (n.y + hh > maxY) maxY = n.y + hh;
    }

    const PAD = 32;
    const neededW = Math.ceil(maxX - minX + PAD * 2);
    const neededH = Math.ceil(maxY - minY + PAD * 2);
    const finalW = Math.max(BASE_CANVAS_W, neededW);
    const finalH = Math.max(BASE_CANVAS_H, neededH);

    const offsetX = (finalW - (maxX + minX)) / 2;
    const offsetY = (finalH - (maxY + minY)) / 2;

    const nodeById = new Map<string, LayoutNode>();
    for (const n of outNodes) {
      n.x = Math.round(n.x + offsetX);
      n.y = Math.round(n.y + offsetY);
      nodeById.set(n.id, n);
    }

    // Build curved edges strictly from final non-overlapping positions
    const outEdges: LayoutEdge[] = [];
    for (const n of outNodes) {
      if (n.isCenter || !n.parentId) continue;
      const parent = nodeById.get(n.parentId);
      if (!parent) continue;
      outEdges.push({
        id: `${parent.id}->${n.id}`,
        x1: parent.x,
        y1: parent.y,
        x2: n.x,
        y2: n.y,
        depth: n.depth,
        glow: n.glow,
      });
    }

    return { nodes: outNodes, edges: outEdges, canvasW: finalW, canvasH: finalH };
  }, [centerGlow, darkTheme, goalProgressById, overall.hasGoals, overall.pct, state.vision, state.visionCenter]);

  const modalTitle =
    modalMode === 'center'
      ? 'Edit center node'
      : modalMode === 'edit'
      ? 'Edit vision node'
      : parentTargetId
      ? 'Add linked sub-vision'
      : 'Add vision node';

  return (
    <div className="flex flex-col gap-4">
      <HeaderTitle text={visionTab === 'goals' ? "Where you're headed" : 'Vision board'} />
      <HeaderViewSwitcher
        ariaLabel="Vision sections"
        value={visionTab}
        onChange={setVisionTab}
        options={[
          { id: 'goals', label: 'Goals' },
          { id: 'board', label: 'Board' },
        ]}
      />
      <HeaderActions>
        {visionTab === 'goals' ? (
          <HeaderPrimaryButton
            label="Add goal"
            icon={<Plus className="h-4 w-4" />}
            onClick={() => setCreateGoalOpen(true)}
          />
        ) : (
          <>
            <HeaderGhostButton
              label="Center"
              icon={<Edit2 className="h-3.5 w-3.5" />}
              onClick={openCenterEditor}
              title="Edit center node"
            />
            <HeaderPrimaryButton
              label="Add vision"
              icon={<Plus className="h-4 w-4" />}
              onClick={() => openAddNode(null)}
            />
          </>
        )}
      </HeaderActions>

      {visionTab === 'goals' ? (
        <VisionGoalsSection
          createOpen={createGoalOpen}
          onCloseCreate={() => setCreateGoalOpen(false)}
        />
      ) : (
      /* Interactive Radial Thread-Linked Canvas */
      <section className="soft-card p-3 sm:p-4 overflow-x-auto">
        <div
          className="relative mx-auto rounded-2xl overflow-hidden"
          style={{
            width: canvasW,
            height: canvasH,
            background:
              centerGlow.tier === 'achieved'
                ? `radial-gradient(circle at 50% 50%, color-mix(in srgb, #f5b942 ${darkTheme ? 18 : 14}%, transparent) 0%, var(--surface-2) 52%, transparent 100%)`
                : centerGlow.tier === 'building'
                ? `radial-gradient(circle at 50% 50%, color-mix(in srgb, ${centerGlow.accentColor} ${darkTheme ? 17 : 12}%, transparent) 0%, var(--surface-2) 52%, transparent 100%)`
                : 'radial-gradient(circle at 50% 50%, var(--accent-soft) 0%, var(--surface-2) 52%, transparent 100%)',
          }}
        >
          {/* Curved SVG connecting threads with progressive completion glow */}
          <svg
            width={canvasW}
            height={canvasH}
            className="pointer-events-none absolute inset-0"
            aria-hidden="true"
          >
            <defs>
              <filter
                id="vision-thread-glow"
                filterUnits="userSpaceOnUse"
                x={0}
                y={0}
                width={canvasW}
                height={canvasH}
              >
                <feGaussianBlur stdDeviation="3.2" result="blur" />
              </filter>
            </defs>
            {edges.map((e) => {
              const mx = (e.x1 + e.x2) / 2;
              const my = (e.y1 + e.y2) / 2;
              const dx = e.x2 - e.x1;
              const dy = e.y2 - e.y1;
              const curve = e.depth === 1 ? 0.14 : -0.18;
              const cx = mx - dy * curve;
              const cy = my + dx * curve;
              const pathD = `M ${e.x1} ${e.y1} Q ${cx} ${cy} ${e.x2} ${e.y2}`;
              return (
                <g key={e.id}>
                  {e.glow.threadGlowOpacity > 0 && (
                    <motion.path
                      d={pathD}
                      fill="none"
                      stroke={e.glow.threadGlowColor}
                      strokeWidth={e.glow.threadWidth + 3.4}
                      strokeLinecap="round"
                      filter="url(#vision-thread-glow)"
                      initial={{ pathLength: 0, opacity: 0 }}
                      animate={{ pathLength: 1, opacity: e.glow.threadGlowOpacity }}
                      transition={{ duration: 0.65, ease: softEase }}
                    />
                  )}
                  <motion.path
                    d={pathD}
                    fill="none"
                    stroke={e.glow.threadColor}
                    strokeWidth={e.glow.threadWidth}
                    strokeLinecap="round"
                    strokeDasharray={e.depth > 1 && !e.glow.hasGlow ? '4 4' : undefined}
                    initial={{ pathLength: 0, opacity: 0 }}
                    animate={{ pathLength: 1, opacity: e.glow.threadOpacity }}
                    transition={{ duration: 0.6, ease: softEase }}
                  />
                </g>
              );
            })}
          </svg>

          {/* Nodes */}
          {nodes.map((node) => {
            if (node.isCenter) {
              return (
                <motion.div
                  key={node.id}
                  initial={{ scale: 0.88, opacity: 0 }}
                  animate={{ scale: 1, opacity: 1 }}
                  transition={calmSpring}
                  className="group absolute -translate-x-1/2 -translate-y-1/2 z-20 flex flex-col items-center gap-2"
                  style={{ left: node.x, top: node.y }}
                >
                  <motion.button
                    type="button"
                    whileHover={{ scale: 1.05 }}
                    whileTap={{ scale: 0.96 }}
                    onClick={openCenterEditor}
                    className="relative h-28 w-28 rounded-full overflow-hidden border-4 grid place-items-center cursor-pointer transition-[border-color,box-shadow] duration-300"
                    style={{
                      borderColor: centerGlow.borderColor,
                      background: 'var(--card)',
                      boxShadow: centerGlow.orbShadow,
                    }}
                    title={
                      overall.hasGoals
                        ? `Edit center node · Overall goals ${overall.pct}%`
                        : 'Edit center name and photo'
                    }
                  >
                    {node.imageSrc && isSafeImageUrl(node.imageSrc) ? (
                      <img
                        src={node.imageSrc}
                        alt={node.label}
                        referrerPolicy="no-referrer"
                        className="h-full w-full object-cover"
                      />
                    ) : (
                      <User
                        className="h-10 w-10 transition-colors duration-300"
                        style={{
                          color: centerGlow.hasGlow ? centerGlow.accentColor : 'var(--accent)',
                        }}
                      />
                    )}
                    <span className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 transition-opacity grid place-items-center text-white text-xs font-semibold">
                      Edit
                    </span>
                  </motion.button>
                  <div className="flex flex-col items-center gap-0.5">
                    <div
                      className="font-display text-sm font-extrabold px-3 py-1 rounded-full shadow-sm border transition-[border-color,box-shadow] duration-300"
                      style={{
                        background: 'var(--card)',
                        borderColor: centerGlow.hasGlow ? centerGlow.borderColor : 'var(--border)',
                        color: 'var(--text)',
                        boxShadow:
                          centerGlow.tier === 'achieved'
                            ? '0 0 14px rgba(245, 185, 66, 0.28)'
                            : undefined,
                      }}
                    >
                      {node.label}
                    </div>
                    {overall.hasGoals && (
                      <span
                        className="text-[10px] font-mono-num font-semibold"
                        style={{
                          color: centerGlow.hasGlow ? centerGlow.accentColor : 'var(--muted)',
                        }}
                      >
                        {overall.pct}% overall
                      </span>
                    )}
                  </div>
                </motion.div>
              );
            }

            const item = node.item!;
            const showCompletionStrip = node.pct > 0 || node.isLinked;
            const nodeTooltip = node.isLinked && node.linkedGoalTitle
              ? `${node.label} · Linked to ${node.linkedGoalTitle} (${node.pct}%)`
              : overall.hasGoals
              ? `${node.label} · Overall progress (${node.pct}%)`
              : node.label;

            return (
              <motion.div
                key={node.id}
                layout
                initial={{ opacity: 0, scale: 0.7 }}
                animate={{ opacity: 1, scale: 1 }}
                transition={calmSpring}
                className="group absolute -translate-x-1/2 -translate-y-1/2 z-10 flex flex-col items-center gap-1.5"
                style={{ left: node.x, top: node.y }}
              >
                <div
                  className="relative w-24 rounded-2xl overflow-hidden border-2 transition-[transform,border-color,box-shadow] duration-300 group-hover:scale-105"
                  style={{
                    background: 'var(--card)',
                    borderColor: node.glow.borderColor,
                    boxShadow: node.glow.cardShadow,
                  }}
                  title={nodeTooltip}
                >
                  <div className="relative h-16 w-full grid place-items-center overflow-hidden" style={{ background: 'var(--surface-2)' }}>
                    {node.imageSrc && isSafeImageUrl(node.imageSrc) ? (
                      <img
                        src={node.imageSrc}
                        alt={node.label}
                        referrerPolicy="no-referrer"
                        className="h-full w-full object-cover"
                      />
                    ) : (
                      <Target
                        className="h-6 w-6 opacity-70 transition-colors duration-300"
                        style={{
                          color: node.glow.hasGlow ? node.glow.accentColor : 'var(--accent)',
                        }}
                      />
                    )}
                    {node.isLinked && (
                      <span
                        className="absolute top-1 left-1 inline-flex items-center gap-0.5 rounded-md px-1 py-0.5 text-[9px] font-mono-num font-bold leading-none text-white"
                        style={{
                          background:
                            node.glow.tier === 'achieved'
                              ? 'rgba(217, 144, 24, 0.92)'
                              : 'rgba(15, 23, 42, 0.68)',
                        }}
                      >
                        <Link2 className="h-2.5 w-2.5" />
                        {node.pct}%
                      </span>
                    )}
                  </div>
                  <div
                    className="px-2 py-1 text-[11px] font-semibold text-center truncate"
                    style={{ color: 'var(--text)' }}
                    title={nodeTooltip}
                  >
                    {node.label}
                  </div>
                  {showCompletionStrip && (
                    <div
                      className="h-[3px] w-full"
                      style={{ background: 'color-mix(in srgb, var(--border) 60%, transparent)' }}
                    >
                      <motion.div
                        className="h-full"
                        style={{ background: node.glow.accentColor }}
                        initial={false}
                        animate={{ width: `${Math.max(0, Math.min(100, node.pct))}%` }}
                        transition={{ duration: 0.4, ease: softEase }}
                      />
                    </div>
                  )}

                  {/* Quick hover controls: Add sub-thread, Edit, Delete */}
                  <div className="absolute top-1 right-1 flex items-center gap-0.5 opacity-0 group-hover:opacity-100 focus-within:opacity-100 transition-opacity">
                    <button
                      type="button"
                      onClick={() => openAddNode(item.id)}
                      title="Add linked sub-vision"
                      aria-label={`Add linked vision under ${node.label}`}
                      className="grid h-5.5 w-5.5 place-items-center rounded-full bg-black/65 text-white hover:bg-indigo-600 cursor-pointer"
                    >
                      <Plus className="h-3 w-3" />
                    </button>
                    <button
                      type="button"
                      onClick={() => openEditNode(item)}
                      title="Edit vision"
                      aria-label={`Edit ${node.label}`}
                      className="grid h-5.5 w-5.5 place-items-center rounded-full bg-black/65 text-white hover:bg-amber-600 cursor-pointer"
                    >
                      <Edit2 className="h-2.5 w-2.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        requestConfirm({
                          title: 'Delete vision node?',
                          message: `Remove "${node.label}" and any sub-visions linked beneath it?`,
                          confirmLabel: 'Delete',
                          destructive: true,
                          onConfirm: () => deleteVision(item.id),
                        })
                      }
                      title="Delete vision"
                      aria-label={`Delete ${node.label}`}
                      className="grid h-5.5 w-5.5 place-items-center rounded-full bg-black/65 text-white hover:bg-red-600 cursor-pointer"
                    >
                      <Trash2 className="h-2.5 w-2.5" />
                    </button>
                  </div>
                </div>
              </motion.div>
            );
          })}
        </div>
      </section>
      )}

      {/* Center / Add / Edit Modal */}
      <AnimatedModal
        open={modalMode !== 'closed'}
        onClose={() => setModalMode('closed')}
        title={modalTitle}
        maxWidthClass="max-w-md"
      >
        <form onSubmit={handleSave} className="flex flex-col gap-3.5">
          <div className="flex items-center gap-4">
            <button
              type="button"
              onClick={() => fileRef.current?.click()}
              className={`h-22 w-22 shrink-0 border-2 border-dashed flex flex-col items-center justify-center gap-1 cursor-pointer overflow-hidden ${
                modalMode === 'center' ? 'rounded-full' : 'rounded-2xl'
              }`}
              style={{
                borderColor: 'var(--border)',
                backgroundColor: 'var(--surface-2)',
                color: 'var(--muted)',
              }}
            >
              {(() => {
                const previewSrc =
                  draftImageData && isSafeImageUrl(draftImageData)
                    ? draftImageData
                    : isSafeImageUrl(draftUrl)
                    ? draftUrl.trim()
                    : '';
                return previewSrc ? (
                  <img
                    src={previewSrc}
                    alt="Preview"
                    referrerPolicy="no-referrer"
                    className="h-full w-full object-cover"
                  />
                ) : (
                  <>
                    <Upload className="h-4 w-4" />
                    <span className="text-[10px] font-medium">Upload</span>
                  </>
                );
              })()}
            </button>
            <input
              ref={fileRef}
              type="file"
              accept="image/png,image/jpeg,image/webp,image/gif"
              onChange={handleFilePick}
              hidden
            />
            <div className="flex-1 min-w-0 flex flex-col gap-2">
              <input
                value={draftName}
                onChange={(e) => setDraftName(e.target.value)}
                placeholder={modalMode === 'center' ? 'e.g. My Life' : 'Vision name'}
                className="soft-input w-full"
                autoFocus
              />
              {modalMode !== 'center' && (
                <input
                  value={draftUrl}
                  onChange={(e) => {
                    setDraftUrl(e.target.value);
                    if (e.target.value.trim()) setDraftImageData('');
                  }}
                  placeholder="Or paste image URL (optional)"
                  className="soft-input w-full text-xs"
                />
              )}
            </div>
          </div>
          {(draftImageData || draftUrl) && (
            <button
              type="button"
              onClick={() => {
                setDraftImageData('');
                setDraftUrl('');
              }}
              className="text-xs self-start cursor-pointer hover:underline"
              style={{ color: 'var(--muted)' }}
            >
              Remove image
            </button>
          )}
          {modalMode !== 'center' && (
            <div className="flex flex-col gap-1">
              <label
                htmlFor="vision-linked-goal"
                className="text-xs font-medium"
                style={{ color: 'var(--muted)' }}
              >
                Link to goal (optional)
              </label>
              <select
                id="vision-linked-goal"
                value={draftLinkedGoalId}
                onChange={(e) => setDraftLinkedGoalId(e.target.value)}
                className="soft-input w-full text-xs"
              >
                <option value="">
                  Use overall goals progress{overall.hasGoals ? ` (${overall.pct}%)` : ''}
                </option>
                {goalOptions.map((g) => (
                  <option key={g.id} value={g.id}>
                    {g.title} — {g.pct}%
                  </option>
                ))}
              </select>
              {!goalOptions.length && (
                <span className="text-[11px]" style={{ color: 'var(--muted)' }}>
                  Create goals on the Goals tab to link nodes directly to them.
                </span>
              )}
            </div>
          )}
          <div className="flex items-center justify-end gap-2 pt-2">
            <button type="button" onClick={() => setModalMode('closed')} className="soft-btn-ghost">
              Cancel
            </button>
            <button type="submit" className="soft-btn-primary">
              Save
            </button>
          </div>
        </form>
      </AnimatedModal>
    </div>
  );
};
