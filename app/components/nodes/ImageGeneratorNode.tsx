'use client';

import React, { useCallback, useState, useRef, useEffect } from 'react';
import { Handle, Position, NodeProps, useReactFlow } from '@xyflow/react';

export type ImageGeneratorNodeData = {
  label: string;
  prompt?: string;
  count?: number;
};

/* Generate a colored placeholder SVG as a data URL */
function makePlaceholder(style: string, index: number): string {
  const hue = (index * 47 + style.length * 23) % 360;
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="256" height="256">
    <rect width="256" height="256" fill="hsl(${hue},40%,22%)"/>
    <text x="128" y="120" text-anchor="middle" fill="hsl(${hue},60%,70%)" font-size="14" font-family="sans-serif">${style}</text>
    <text x="128" y="150" text-anchor="middle" fill="hsl(${hue},40%,50%)" font-size="12" font-family="sans-serif">Render #${index + 1}</text>
  </svg>`;
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
}

export default function ImageGeneratorNode({ id, data }: NodeProps) {
  const { setNodes, getNodes, getEdges } = useReactFlow();
  const nodeData = data as ImageGeneratorNodeData;
  const count = nodeData.count ?? 7;
  const [generating, setGenerating] = useState(false);
  const [editing, setEditing] = useState(false);
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  const updatePrompt = useCallback(
    (value: string) => {
      setNodes((nds) =>
        nds.map((n) =>
          n.id === id
            ? { ...n, data: { ...n.data, prompt: value } }
            : n
        )
      );
    },
    [id, setNodes]
  );

  useEffect(() => {
    if (editing && textareaRef.current) {
      textareaRef.current.focus();
      textareaRef.current.selectionStart = textareaRef.current.value.length;
    }
  }, [editing]);

  const onDelete = useCallback(() => {
    setNodes((nds) => nds.filter((n) => n.id !== id));
  }, [id, setNodes]);

  const updateCount = useCallback(
    (delta: number) => {
      setNodes((nds) =>
        nds.map((n) =>
          n.id === id
            ? {
                ...n,
                data: {
                  ...n.data,
                  count: Math.max(1, (((n.data as ImageGeneratorNodeData).count) ?? 7) + delta),
                },
              }
            : n
        )
      );
    },
    [id, setNodes]
  );

  const onGenerate = useCallback(() => {
    setGenerating(true);

    /* Find style from connected TextList nodes (incoming edges) */
    const edges = getEdges();
    const nodes = getNodes();
    const incomingIds = edges
      .filter((e) => e.target === id)
      .map((e) => e.source);
    const textListNode = nodes.find(
      (n) => incomingIds.includes(n.id) && n.type === 'textList'
    );

    let selectedStyle = 'Default';
    if (textListNode) {
      const td = textListNode.data as {
        items?: string[];
        selectedIndex?: number;
      };
      const items = td.items ?? [];
      const idx = td.selectedIndex ?? -1;
      if (idx >= 0 && idx < items.length) selectedStyle = items[idx];
    }

    /* Find connected gallery nodes (outgoing edges) */
    const outgoingIds = edges
      .filter((e) => e.source === id)
      .map((e) => e.target);
    const galleryNodeIds = nodes
      .filter((n) => outgoingIds.includes(n.id) && n.type === 'gallery')
      .map((n) => n.id);

    /* Generate placeholder images */
    const currentCount =
      (getNodes().find((n) => n.id === id)?.data as ImageGeneratorNodeData)
        ?.count ?? 7;
    const images = Array.from({ length: currentCount }, (_, i) =>
      makePlaceholder(selectedStyle, i)
    );

    /* Simulate a short delay then push images to galleries */
    setTimeout(() => {
      if (galleryNodeIds.length > 0) {
        setNodes((nds) =>
          nds.map((n) =>
            galleryNodeIds.includes(n.id)
              ? {
                  ...n,
                  data: {
                    ...n.data,
                    images: [
                      ...((n.data as { images?: string[] }).images ?? []),
                      ...images,
                    ],
                  },
                }
              : n
          )
        );
      }
      setGenerating(false);
    }, 800);
  }, [id, getEdges, getNodes, setNodes]);

  return (
    <div className="node-container">
      <Handle type="target" position={Position.Left} className="node-handle" />

      <div className="node-header">
        <span className={`node-status ${generating ? 'yellow pulse' : 'yellow'}`} />
        <span className="node-title">{nodeData.label}</span>
        <button className="node-close" onClick={onDelete}>×</button>
      </div>

      <div className="node-body generator-body">
        <div
          className={`generator-prompt${editing ? ' editing' : ''}`}
          onClick={() => !editing && setEditing(true)}
        >
          <span className="prompt-icon">📁</span>
          {editing ? (
            <textarea
              ref={textareaRef}
              className="prompt-textarea"
              value={nodeData.prompt || ''}
              placeholder="Enter your prompt…"
              onChange={(e) => updatePrompt(e.target.value)}
              onBlur={() => setEditing(false)}
              onKeyDown={(e) => {
                if (e.key === 'Escape') setEditing(false);
              }}
              rows={3}
            />
          ) : (
            <span className="prompt-text">
              {nodeData.prompt || 'Click to enter prompt…'}
            </span>
          )}
        </div>

        <div className="generator-controls">
          <div className="counter-group">
            <button className="counter-btn" onClick={() => updateCount(-1)}>−</button>
            <span className="counter-value">×{count}</span>
            <button className="counter-btn" onClick={() => updateCount(1)}>+</button>
          </div>
          <button
            className={`generate-btn${generating ? ' generating' : ''}`}
            onClick={onGenerate}
            disabled={generating}
          >
            {generating ? '⏳ Generating…' : '▶ Generate'}
          </button>
        </div>
      </div>

      <Handle type="source" position={Position.Right} className="node-handle" />
    </div>
  );
}
