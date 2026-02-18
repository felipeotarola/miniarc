'use client';

import React, { useCallback, useState, useRef, useEffect } from 'react';
import { Handle, Position, NodeProps, useReactFlow } from '@xyflow/react';
import { IMAGE_MODELS } from '@/app/lib/models';
import NodeIcon from '../icons/NodeIcon';

export type ImageGeneratorNodeData = {
  label: string;
  prompt?: string;
  count?: number;
  previewUrl?: string;
  model?: string;
  aspectRatio?: string;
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

const MODEL_LABELS = IMAGE_MODELS.map((m) => m.label);
const ASPECTS = ['16:9', '4:3', '1:1', '9:16', '3:2', '2:3', '3:4'];

type PromptPreset = {
  tag: string;
  prompt: string;
};

const PROMPT_PRESETS: PromptPreset[] = [
  {
    tag: 'isometric',
    prompt:
      'Convert this 2D floor plan @Creation #1 into a 3D isometric cutaway. Roof removed, @List #1 style. Clean background.',
  },
  {
    tag: 'top-down 3D',
    prompt:
      'Transform this floor plan @Creation #1 into a top-down 3D dollhouse view. @List #1 style, no roof.',
  },
  {
    tag: 'real shot',
    prompt:
      'Turn @Creation #1 into a real photograph of the interior. Eye-level from the entrance. @List #1 style.',
  },
  {
    tag: 'interior',
    prompt:
      'Generate a photorealistic interior view of the living room from @Creation #1. @List #1 style, natural daylight.',
  },
  {
    tag: 'night scene',
    prompt:
      'Convert @Creation #1 into a 3D isometric cutaway at night. @List #1 style, warm interior glow.',
  },
  {
    tag: 'sketch',
    prompt:
      'Convert @Creation #1 into a hand-drawn architectural sketch. @List #1 mood.',
  },
  {
    tag: 'renovation',
    prompt:
      'Show a renovation of @Creation #1 with @List #1 design, same layout.',
  },
  {
    tag: 'exterior',
    prompt:
      'Generate a photorealistic exterior facade from @Creation #1. @List #1 style, street view.',
  },
];

export default function ImageGeneratorNode({ id, data }: NodeProps) {
  const { setNodes, getNodes, getEdges, deleteElements } = useReactFlow();
  const nodeData = data as ImageGeneratorNodeData;
  const count = nodeData.count ?? 1;
  const model = nodeData.model ?? MODEL_LABELS[0];
  const aspectRatio = nodeData.aspectRatio ?? '16:9';
  const [generating, setGenerating] = useState(false);
  const [error, setError] = useState<string | null>(null);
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

  const onSave = useCallback(async () => {
    const url = (data as ImageGeneratorNodeData).previewUrl;
    if (!url) return;
    try {
      const res = await fetch(url);
      const blob = await res.blob();
      const blobUrl = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = blobUrl;
      a.download = `generated-${Date.now()}.jpg`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(blobUrl);
    } catch {
      // Fallback: open in new tab
      window.open(url, '_blank');
    }
  }, [data]);

  const cycleOption = useCallback(
    (field: string, options: string[], current: string) => {
      const idx = options.indexOf(current);
      const next = options[(idx + 1) % options.length];
      updateField(field, next);
    },
    [updateField]
  );

  const onGenerate = useCallback(async () => {
    setGenerating(true);
    setError(null);

    const edges = getEdges();
    const nodes = getNodes();
    const incomingIds = edges.filter((e) => e.target === id).map((e) => e.source);

    // Traverse upstream through the graph to find a Creation node
    // (handles cases where this generator is not directly connected to Creation)
    function findUpstreamNode(startId: string, targetType: string, maxDepth = 5): typeof nodes[number] | undefined {
      const visited = new Set<string>();
      const queue: { nodeId: string; depth: number }[] = [];

      // Start with direct incoming connections
      const directIncoming = edges.filter((e) => e.target === startId).map((e) => e.source);
      for (const srcId of directIncoming) {
        queue.push({ nodeId: srcId, depth: 1 });
      }

      while (queue.length > 0) {
        const { nodeId, depth } = queue.shift()!;
        if (visited.has(nodeId)) continue;
        visited.add(nodeId);

        const node = nodes.find((n) => n.id === nodeId);
        if (!node) continue;
        if (node.type === targetType) return node;

        if (depth < maxDepth) {
          const upstreamIds = edges.filter((e) => e.target === nodeId).map((e) => e.source);
          for (const srcId of upstreamIds) {
            if (!visited.has(srcId)) {
              queue.push({ nodeId: srcId, depth: depth + 1 });
            }
          }
        }
      }
      return undefined;
    }

    // Find Creation node  first check direct connections, then traverse upstream
    const creationNode = nodes.find(
      (n) => incomingIds.includes(n.id) && n.type === 'creation'
    ) || findUpstreamNode(id, 'creation');
    const imageUrl = creationNode
      ? (creationNode.data as { imageUrl?: string }).imageUrl
      : undefined;

    // Find TextList node  first check direct connections, then traverse upstream
    const textListNode = nodes.find(
      (n) => incomingIds.includes(n.id) && n.type === 'textList'
    ) || findUpstreamNode(id, 'textList');
    let selectedStyle = '';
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

    const currentNode = getNodes().find((n) => n.id === id);
    const currentData = currentNode?.data as ImageGeneratorNodeData;
    const currentCount = currentData?.count ?? 1;
    const currentModel = currentData?.model ?? MODEL_LABELS[0];
    const currentAspect = currentData?.aspectRatio ?? '16:9';

    // Resolve model label to model id
    const modelConfig = IMAGE_MODELS.find((m) => m.label === currentModel);
    const modelId = modelConfig?.id ?? 'flux-1.1-pro';

    // Build prompt  replace @mentions with actual values
    let finalPrompt = currentData?.prompt || PROMPT_PRESETS[0].prompt;
    if (selectedStyle) {
      finalPrompt = finalPrompt.replace(/@List\s*#\d+/gi, selectedStyle);
    }
    // Remove remaining @mentions
    finalPrompt = finalPrompt.replace(/@\w+\s*#\d+/gi, '').trim();

    // Validate: if prompt originally referenced @Creation but no image found, error early
    const promptReferencesImage = /@Creation/i.test(currentData?.prompt || PROMPT_PRESETS[0].prompt);
    if (promptReferencesImage && !imageUrl) {
      setError('No floor plan connected. Connect a Creation node with an image to this generator.');
      setGenerating(false);
      return;
    }

    try {
      // Phase 1: If this is an isometric/3D request with a floor plan image,
      // first analyze the floor plan to extract exact room descriptions
      let roomAnalysis: string | undefined;
      const isFloorPlanRequest = /isometric|cutaway|dollhouse|top-down 3d|floor plan/i.test(finalPrompt);

      if (imageUrl && isFloorPlanRequest && !imageUrl.startsWith('blob:')) {
        try {
          const analyzeRes = await fetch('/api/analyze-floorplan', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ imageUrl }),
          });
          const analyzeResult = await analyzeRes.json();
          if (analyzeRes.ok && analyzeResult.analysis) {
            roomAnalysis = analyzeResult.analysis;
          }
        } catch (analyzeErr) {
          console.warn('Floor plan analysis failed, proceeding without it:', analyzeErr);
          // Continue without analysis  the prompt still has basic instructions
        }
      }

      // Phase 2: Generate the image with the enriched prompt + room analysis
      const res = await fetch('/api/generate-image', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          modelId,
          prompt: finalPrompt,
          imageUrl,
          aspectRatio: currentAspect,
          count: currentCount,
          roomAnalysis,
        }),
      });

      const result = await res.json();

      if (!res.ok) {
        throw new Error(result.error || 'Generation failed');
      }

      const images: string[] = result.images;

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
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Generation failed';
      setError(msg);
      console.error('Generation error:', msg);
    } finally {
      setGenerating(false);
    }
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
        <span className="node-header-icon"><NodeIcon kind="imageGenerator" size={16} /></span>
        <span className="node-title">{nodeData.label}</span>
        <button className="node-close" onClick={onDelete}>x</button>
      </div>

      {/* Preview area */}
      <div className="generator-preview">
        {nodeData.previewUrl ? (
          <>
            <img src={nodeData.previewUrl} alt="Preview" className="generator-preview-img" />
            <span className="preview-badge top-left">x{count}</span>
            <span className="preview-badge top-right">2752 x 1536</span>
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
              more v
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
                      {preset.prompt.slice(0, 80)}...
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
                  <span className="preset-dropdown-tag">edit custom</span>
                  <span className="preset-dropdown-preview">Write your own prompt...</span>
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
              placeholder="Enter your prompt... Use @Creation #1, @List #1 to reference nodes"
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
            const next = ((count % 4) + 1);
            updateField('count', next);
          }}>
            x{count}
          </div>
          <select
            className="option-pill option-select"
            value={model}
            onChange={(e) => updateField('model', e.target.value)}
          >
            {MODEL_LABELS.map((m) => (
              <option key={m} value={m}>{m}</option>
            ))}
          </select>
          <div
            className="option-pill"
            onClick={() => cycleOption('aspectRatio', ASPECTS, aspectRatio)}
          >
            AR {aspectRatio}
          </div>
          <div className="option-pill">SET</div>
        </div>

        {error && (
          <div className="generator-error">
            ! {error}
          </div>
        )}

        {/* Action toolbar */}
        <div className="generator-toolbar">
          <button
            className={`toolbar-play${generating ? ' generating' : ''}`}
            onClick={onGenerate}
            disabled={generating}
          >
            {generating ? '...' : '>'}
          </button>
          <button className="toolbar-btn">L</button>
          <button className="toolbar-btn">O</button>
          <button className="toolbar-btn">C</button>
          <button className="toolbar-btn">I</button>
          <button className="toolbar-btn" onClick={onSave} title="Save image">S</button>
          <button className="toolbar-btn" onClick={onDelete}>D</button>
          <button className="toolbar-btn">...</button>
        </div>
      </div>

      <Handle type="source" position={Position.Right} className="node-handle" />
    </div>
  );
}

