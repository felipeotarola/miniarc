'use client';

import React, { useCallback, useState, useRef, useEffect } from 'react';
import { Handle, Position, NodeProps, useReactFlow } from '@xyflow/react';

export type ImageGeneratorNodeData = {
  label: string;
  prompt?: string;
  count?: number;
  previewUrl?: string;
  model?: string;
  aspectRatio?: string;
  resolution?: string;
};

/* Generate a colored placeholder SVG as a data URL */
function makePlaceholder(style: string, index: number): string {
  const hue = (index * 47 + style.length * 23) % 360;
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="512" height="288">
    <defs>
      <linearGradient id="g${index}" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0%" stop-color="hsl(${hue},35%,18%)"/>
        <stop offset="100%" stop-color="hsl(${(hue + 40) % 360},30%,25%)"/>
      </linearGradient>
    </defs>
    <rect width="512" height="288" fill="url(#g${index})"/>
    <text x="256" y="130" text-anchor="middle" fill="hsl(${hue},60%,70%)" font-size="20" font-family="sans-serif" font-weight="bold">${style}</text>
    <text x="256" y="165" text-anchor="middle" fill="hsl(${hue},40%,50%)" font-size="14" font-family="sans-serif">Render #${index + 1}</text>
  </svg>`;
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
}

/* Render prompt with @mention badges */
function PromptDisplay({ text }: { text: string }) {
  const parts = text.split(/(@\w+\s*#\d+)/g);
  return (
    <span className="prompt-text">
      {parts.map((part, i) => {
        if (part.match(/^@Creation/i)) {
          return <span key={i} className="mention-badge creation">{part}</span>;
        }
        if (part.match(/^@List/i)) {
          return <span key={i} className="mention-badge list">{part}</span>;
        }
        if (part.match(/^@/)) {
          return <span key={i} className="mention-badge">{part}</span>;
        }
        return <span key={i}>{part}</span>;
      })}
    </span>
  );
}

const MODELS = ['Stable Diffusion', 'DALL-E 3', 'Midjourney', 'Google Nano'];
const ASPECTS = ['16:9', '4:3', '1:1', '9:16', '3:2'];
const RESOLUTIONS = ['1K', '2K', '4K'];

type PromptPreset = {
  tag: string;
  prompt: string;
};

const PROMPT_PRESETS: PromptPreset[] = [
  {
    tag: 'isometric',
    prompt:
      'Using this 2D floor plan @Creation #1 as a guide for depth and spatial layout, generate a wide-angle isometric view of a @List #1 house. Maintain the exact proportions of the walls. Golden hour lighting.',
  },
  {
    tag: 'real shot',
    prompt:
      'Turn it into a real photograph with people having fun.',
  },
  {
    tag: 'aerial view',
    prompt:
      'Generate a realistic aerial drone shot looking down at the property from @Creation #1. Show the roof, garden and surrounding area in a @List #1 style.',
  },
  {
    tag: 'interior',
    prompt:
      'Using @Creation #1 as reference, generate a photorealistic interior view of the living room in @List #1 style. Natural daylight from large windows, high detail furniture.',
  },
  {
    tag: 'night scene',
    prompt:
      'Transform @Creation #1 into a dramatic night scene. Warm interior lighting glowing through windows, moonlit exterior, @List #1 aesthetic.',
  },
  {
    tag: 'sketch',
    prompt:
      'Convert @Creation #1 into a hand-drawn architectural sketch style. Pencil lines, hatching, subtle watercolor wash, @List #1 mood.',
  },
  {
    tag: 'renovation',
    prompt:
      'Show a before-and-after renovation of @Creation #1. Modernize the space with @List #1 design principles while keeping the same layout.',
  },
  {
    tag: 'seasonal',
    prompt:
      'Render @Creation #1 surrounded by autumn foliage with warm fall colors. @List #1 style, cozy atmosphere, golden light.',
  },
];

export default function ImageGeneratorNode({ id, data }: NodeProps) {
  const { setNodes, getNodes, getEdges, deleteElements } = useReactFlow();
  const nodeData = data as ImageGeneratorNodeData;
  const count = nodeData.count ?? 7;
  const model = nodeData.model ?? MODELS[0];
  const aspectRatio = nodeData.aspectRatio ?? '16:9';
  const resolution = nodeData.resolution ?? '2K';
  const [generating, setGenerating] = useState(false);
  const [editing, setEditing] = useState(false);
  const [showPresets, setShowPresets] = useState(false);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const presetsRef = useRef<HTMLDivElement>(null);

  const updateField = useCallback(
    (field: string, value: unknown) => {
      setNodes((nds) =>
        nds.map((n) =>
          n.id === id ? { ...n, data: { ...n.data, [field]: value } } : n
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

  /* Close presets dropdown on outside click */
  useEffect(() => {
    if (!showPresets) return;
    const handler = (e: MouseEvent) => {
      if (presetsRef.current && !presetsRef.current.contains(e.target as Node)) {
        setShowPresets(false);
      }
    };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, [showPresets]);

  const selectPreset = useCallback(
    (preset: PromptPreset) => {
      updateField('prompt', preset.prompt);
      setShowPresets(false);
    },
    [updateField]
  );

  const onDelete = useCallback(() => {
    deleteElements({ nodes: [{ id }] });
  }, [id, deleteElements]);

  const cycleOption = useCallback(
    (field: string, options: string[], current: string) => {
      const idx = options.indexOf(current);
      const next = options[(idx + 1) % options.length];
      updateField(field, next);
    },
    [updateField]
  );

  const onGenerate = useCallback(() => {
    setGenerating(true);

    const edges = getEdges();
    const nodes = getNodes();
    const incomingIds = edges.filter((e) => e.target === id).map((e) => e.source);
    const textListNode = nodes.find(
      (n) => incomingIds.includes(n.id) && n.type === 'textList'
    );

    let selectedStyle = 'Default';
    if (textListNode) {
      const td = textListNode.data as { items?: string[]; selectedIndex?: number };
      const items = td.items ?? [];
      const idx = td.selectedIndex ?? -1;
      if (idx >= 0 && idx < items.length) selectedStyle = items[idx];
    }

    const outgoingIds = edges.filter((e) => e.source === id).map((e) => e.target);
    const galleryNodeIds = nodes
      .filter((n) => outgoingIds.includes(n.id) && n.type === 'gallery')
      .map((n) => n.id);

    const currentCount =
      (getNodes().find((n) => n.id === id)?.data as ImageGeneratorNodeData)?.count ?? 7;
    const images = Array.from({ length: currentCount }, (_, i) =>
      makePlaceholder(selectedStyle, i)
    );

    setTimeout(() => {
      /* Set preview on this node */
      setNodes((nds) =>
        nds.map((n) => {
          if (n.id === id) {
            return { ...n, data: { ...n.data, previewUrl: images[0] } };
          }
          if (galleryNodeIds.includes(n.id)) {
            return {
              ...n,
              data: {
                ...n.data,
                images: [
                  ...((n.data as { images?: string[] }).images ?? []),
                  ...images,
                ],
              },
            };
          }
          return n;
        })
      );
      setGenerating(false);
    }, 800);
  }, [id, getEdges, getNodes, setNodes]);

  const promptText =
    nodeData.prompt ||
    PROMPT_PRESETS[0].prompt;

  /* Find which preset matches current prompt (if any) */
  const activePreset = PROMPT_PRESETS.find((p) => p.prompt === (nodeData.prompt || PROMPT_PRESETS[0].prompt));

  return (
    <div className="node-container node-wide">
      <Handle type="target" position={Position.Left} className="node-handle" />

      <div className="node-header">
        <span className="node-header-icon">🖼️</span>
        <span className="node-title">{nodeData.label}</span>
        <button className="node-close" onClick={onDelete}>×</button>
      </div>

      {/* Preview area */}
      <div className="generator-preview">
        {nodeData.previewUrl ? (
          <>
            <img src={nodeData.previewUrl} alt="Preview" className="generator-preview-img" />
            <span className="preview-badge top-left">🔲 {count}</span>
            <span className="preview-badge top-right">2752 × 1536</span>
          </>
        ) : (
          <div className="generator-preview-empty">
            <span>Preview will appear here</span>
          </div>
        )}
      </div>

      {/* Prompt */}
      <div className="node-body generator-body">
        {/* Prompt presets bar */}
        <div className="prompt-presets-bar">
          {PROMPT_PRESETS.slice(0, 4).map((preset) => (
            <button
              key={preset.tag}
              className={`preset-tag${activePreset?.tag === preset.tag ? ' active' : ''}`}
              onClick={() => selectPreset(preset)}
            >
              {preset.tag}
            </button>
          ))}
          <div className="preset-more-wrap" ref={presetsRef}>
            <button
              className="preset-tag preset-more"
              onClick={() => setShowPresets(!showPresets)}
            >
              more ▾
            </button>
            {showPresets && (
              <div className="preset-dropdown">
                {PROMPT_PRESETS.map((preset) => (
                  <button
                    key={preset.tag}
                    className={`preset-dropdown-item${activePreset?.tag === preset.tag ? ' active' : ''}`}
                    onClick={() => selectPreset(preset)}
                  >
                    <span className="preset-dropdown-tag">{preset.tag}</span>
                    <span className="preset-dropdown-preview">
                      {preset.prompt.slice(0, 80)}…
                    </span>
                  </button>
                ))}
                <button
                  className="preset-dropdown-item custom"
                  onClick={() => {
                    updateField('prompt', '');
                    setShowPresets(false);
                    setEditing(true);
                  }}
                >
                  <span className="preset-dropdown-tag">✏️ custom</span>
                  <span className="preset-dropdown-preview">Write your own prompt…</span>
                </button>
              </div>
            )}
          </div>
        </div>

        <div
          className={`generator-prompt${editing ? ' editing' : ''}`}
          onClick={() => !editing && setEditing(true)}
        >
          {editing ? (
            <textarea
              ref={textareaRef}
              className="prompt-textarea"
              value={nodeData.prompt || ''}
              placeholder="Enter your prompt… Use @Creation #1, @List #1 to reference nodes"
              onChange={(e) => updateField('prompt', e.target.value)}
              onBlur={() => setEditing(false)}
              onKeyDown={(e) => {
                if (e.key === 'Escape') setEditing(false);
              }}
              rows={3}
            />
          ) : (
            <PromptDisplay text={promptText} />
          )}
        </div>

        {/* Controls row 1: count + model + aspect + resolution */}
        <div className="generator-options">
          <div className="option-pill" onClick={() => {
            const next = ((count % 12) + 1);
            updateField('count', next);
          }}>
            ×{count}
          </div>
          <div
            className="option-pill"
            onClick={() => cycleOption('model', MODELS, model)}
          >
            {model}
          </div>
          <div
            className="option-pill"
            onClick={() => cycleOption('aspectRatio', ASPECTS, aspectRatio)}
          >
            🖥 {aspectRatio}
          </div>
          <div
            className="option-pill"
            onClick={() => cycleOption('resolution', RESOLUTIONS, resolution)}
          >
            {resolution}
          </div>
          <div className="option-pill">⚙</div>
        </div>

        {/* Action toolbar */}
        <div className="generator-toolbar">
          <button
            className={`toolbar-play${generating ? ' generating' : ''}`}
            onClick={onGenerate}
            disabled={generating}
          >
            {generating ? '⏳' : '▶'}
          </button>
          <button className="toolbar-btn">🔗</button>
          <button className="toolbar-btn">↗</button>
          <button className="toolbar-btn">📋</button>
          <button className="toolbar-btn">🖼</button>
          <button className="toolbar-btn">💾</button>
          <button className="toolbar-btn" onClick={onDelete}>🗑</button>
          <button className="toolbar-btn">⋯</button>
        </div>
      </div>

      <Handle type="source" position={Position.Right} className="node-handle" />
    </div>
  );
}
