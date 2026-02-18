'use client';

import React, { useCallback, useEffect, useMemo } from 'react';
import { Handle, Position, NodeProps, useReactFlow } from '@xyflow/react';
import NodeIcon from '../icons/NodeIcon';

type BoardMode = 'plan' | 'model';

type CharretteBoardNodeData = {
  label: string;
  mode?: BoardMode;
  selectedIndex?: number;
  selectedImageUrl?: string;
};

type SourceFrames = {
  plans: string[];
  models: string[];
  planSourceLabel?: string;
  modelSourceLabel?: string;
};

function sourceImagesForNode(node: { type?: string; data?: unknown } | undefined): string[] {
  if (!node) return [];
  const d = (node.data ?? {}) as {
    images?: string[];
    previewUrl?: string;
    imageUrl?: string;
    selectedImageUrl?: string;
  };

  if (node.type === 'gallery') return d.images ?? [];
  if (node.type === 'imageGenerator' && d.previewUrl) return [d.previewUrl];
  if (node.type === 'creation' && d.imageUrl) return [d.imageUrl];
  if (node.type === 'charretteBoard' && d.selectedImageUrl) return [d.selectedImageUrl];
  return [];
}

export default function CharretteBoardNode({ id, data }: NodeProps) {
  const { getNodes, getEdges, setNodes, deleteElements } = useReactFlow();
  const nodeData = data as CharretteBoardNodeData;
  const mode: BoardMode = nodeData.mode === 'model' ? 'model' : 'plan';
  const selectedIndex = nodeData.selectedIndex ?? 0;

  const sources = useMemo<SourceFrames>(() => {
    const edges = getEdges().filter((e) => e.target === id);
    const nodes = getNodes();
    const nodeById = (nodeId: string) => nodes.find((n) => n.id === nodeId);
    const nodeLabel = (nodeId: string) => {
      const n = nodeById(nodeId);
      return (n?.data as { label?: string } | undefined)?.label ?? nodeId;
    };

    const planEdge = edges.find((e) => e.targetHandle === 'planIn');
    const modelEdge = edges.find((e) => e.targetHandle === 'modelIn');
    const unassigned = edges.filter((e) => !e.targetHandle);

    const fallbackPlan = !planEdge && unassigned[0] ? unassigned[0] : undefined;
    const fallbackModel = !modelEdge && unassigned[1] ? unassigned[1] : undefined;

    const planSource = planEdge?.source ?? fallbackPlan?.source;
    const modelSource = modelEdge?.source ?? fallbackModel?.source;

    return {
      plans: sourceImagesForNode(planSource ? nodeById(planSource) : undefined),
      models: sourceImagesForNode(modelSource ? nodeById(modelSource) : undefined),
      planSourceLabel: planSource ? nodeLabel(planSource) : undefined,
      modelSourceLabel: modelSource ? nodeLabel(modelSource) : undefined,
    };
  }, [getEdges, getNodes, id]);

  const visibleImages = mode === 'plan' ? sources.plans : sources.models;
  const safeSelected = Math.min(Math.max(selectedIndex, 0), Math.max(visibleImages.length - 1, 0));

  const setField = useCallback(
    (field: keyof CharretteBoardNodeData, value: unknown) => {
      setNodes((nds) =>
        nds.map((n) => (n.id === id ? { ...n, data: { ...n.data, [field]: value } } : n))
      );
    },
    [id, setNodes]
  );

  const onDelete = useCallback(() => {
    deleteElements({ nodes: [{ id }] });
  }, [deleteElements, id]);

  const onSelectImage = useCallback(
    (index: number) => {
      const image = visibleImages[index];
      setNodes((nds) =>
        nds.map((n) =>
          n.id === id
            ? { ...n, data: { ...n.data, selectedIndex: index, selectedImageUrl: image } }
            : n
        )
      );
    },
    [id, setNodes, visibleImages]
  );

  const applyMode = useCallback(
    (nextMode: BoardMode) => {
      const nextImages = nextMode === 'plan' ? sources.plans : sources.models;
      const nextIndex = Math.min(safeSelected, Math.max(nextImages.length - 1, 0));
      const selectedImage = nextImages[nextIndex];
      setNodes((nds) =>
        nds.map((n) =>
          n.id === id
            ? {
                ...n,
                data: {
                  ...n.data,
                  mode: nextMode,
                  selectedIndex: nextIndex,
                  selectedImageUrl: selectedImage,
                },
              }
            : n
        )
      );
    },
    [id, safeSelected, setNodes, sources.models, sources.plans]
  );

  useEffect(() => {
    const selectedImage = visibleImages[safeSelected];
    if (selectedImage && nodeData.selectedImageUrl !== selectedImage) {
      setField('selectedImageUrl', selectedImage);
      setField('selectedIndex', safeSelected);
    }
  }, [nodeData.selectedImageUrl, safeSelected, setField, visibleImages]);

  return (
    <div className="node-container node-wide charrette-node">
      <Handle id="planIn" type="target" position={Position.Left} className="node-handle charrette-handle plan" />
      <Handle id="modelIn" type="target" position={Position.Left} className="node-handle charrette-handle model" />

      <div className="node-header">
        <span className="node-header-icon"><NodeIcon kind="charretteBoard" size={16} /></span>
        <span className="node-title">{nodeData.label}</span>
        <button className="node-close" onClick={onDelete}>x</button>
      </div>

      <div className="node-body charrette-body">
        <div className="charrette-mode-switch">
          <button
            className={`charrette-mode-btn${mode === 'plan' ? ' active' : ''}`}
            onClick={() => applyMode('plan')}
          >
            2D Plan
          </button>
          <button
            className={`charrette-mode-btn${mode === 'model' ? ' active' : ''}`}
            onClick={() => applyMode('model')}
          >
            3D Model
          </button>
        </div>

        <div className="charrette-meta">
          <span>{mode === 'plan' ? `Plan source: ${sources.planSourceLabel ?? 'none'}` : `Model source: ${sources.modelSourceLabel ?? 'none'}`}</span>
          <span>{visibleImages.length} option(s)</span>
        </div>

        {visibleImages.length === 0 ? (
          <div className="charrette-empty">
            Connect galleries: top handle = 2D plans, bottom handle = 3D models.
          </div>
        ) : (
          <div className="charrette-grid">
            {visibleImages.map((src, i) => (
              <button
                key={`${mode}-${i}`}
                className={`charrette-card${i === safeSelected ? ' selected' : ''}`}
                onClick={() => onSelectImage(i)}
                title={`Option ${i + 1}`}
              >
                <img src={src} alt={`Option ${i + 1}`} className="charrette-card-img" />
                <span className="charrette-card-label">{String.fromCharCode(65 + i)}</span>
              </button>
            ))}
          </div>
        )}
      </div>

      <Handle id="selectedOut" type="source" position={Position.Right} className="node-handle" />
    </div>
  );
}
