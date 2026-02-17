'use client';

import React, { useCallback, useState, useRef, useEffect } from 'react';
import { Handle, Position, NodeProps, useReactFlow } from '@xyflow/react';
import { VIDEO_MODELS } from '@/app/lib/models';

export type VideoGeneratorNodeData = {
  label: string;
  prompt?: string;
  startFrame?: string;
  endFrame?: string;
  videoUrl?: string;
  model?: string;
  duration?: string;
  resolution?: string;
  cameraMotion?: string;
};

/* Render prompt with @mention badges */
function PromptDisplay({ text }: { text: string }) {
  const parts = text.split(/(@\w+\s*#\d+)/g);
  return (
    <span className="prompt-text">
      {parts.map((part, i) => {
        if (part.match(/^@Creation/i)) {
          return <span key={i} className="mention-badge creation">{part}</span>;
        }
        if (part.match(/^@Gallery/i)) {
          return <span key={i} className="mention-badge gallery">{part}</span>;
        }
        if (part.match(/^@Image/i)) {
          return <span key={i} className="mention-badge image">{part}</span>;
        }
        if (part.match(/^@/)) {
          return <span key={i} className="mention-badge">{part}</span>;
        }
        return <span key={i}>{part}</span>;
      })}
    </span>
  );
}

const MODEL_LABELS = VIDEO_MODELS.map((m) => m.label);
const CAMERA_MOTIONS = [
  'Dolly Forward',
  'Dolly Backward',
  'Pan Left',
  'Pan Right',
  'Orbit',
  'Tracking',
  'Crane Up',
  'Crane Down',
  'Static',
  'Handheld',
];

type VideoPreset = {
  tag: string;
  prompt: string;
};

const VIDEO_PRESETS: VideoPreset[] = [
  {
    tag: 'walkthrough',
    prompt:
      'Continuous steady camera movement beginning at the living room entrance, smoothly dollying forward past the sofa and coffee table, gliding toward the dining area and kitchen island, then naturally curving toward the hallway to reveal the bedroom and subtly passing by the bathroom, maintaining a seamless one-take walkthrough with no cuts or abrupt transitions, stabilized motion, natural eye-level perspective, gentle cinematic drift, soft parallax between foreground and background elements to enhance depth.',
  },
  {
    tag: 'cinematic tour',
    prompt:
      'Smooth continuous camera movement gliding laterally from the dining table in the foreground toward the kitchen, gently passing the chairs to create strong depth and parallax, then advancing toward the island and subtly reframing to center the cabinetry wall, maintaining a seamless one-take flow with no cuts, stabilized motion, natural eye-level perspective, cinematic drift that enhances spatial layering between foreground furniture and background kitchen volumes.',
  },
  {
    tag: 'aerial reveal',
    prompt:
      'Start from a high angle looking down at the roof and gradually descend and push forward, revealing the exterior facade, then continuing through a window into the interior. Smooth crane-like motion, golden hour lighting, subtle parallax, cinematic architectural visualization.',
  },
  {
    tag: 'room-by-room',
    prompt:
      'Slow panning shot moving through each room sequentially — living room, kitchen, bedroom, bathroom — with brief pauses at each space. Steady glide cam motion, warm interior lighting, focus on architectural details and furniture placement. Interior residential space, clean minimalist aesthetic.',
  },
  {
    tag: 'dramatic reveal',
    prompt:
      'Begin with a tight close-up on an architectural detail — a door handle or window frame — then slowly pull back to reveal the full room in a dramatic wide shot. Rack focus transition, warm golden hour light streaming through windows, cinematic depth of field, photorealistic 3D render.',
  },
  {
    tag: 'night ambiance',
    prompt:
      'Gentle forward dolly through a warmly lit interior at night. Lamp glow, soft shadows, moonlight through windows. Camera moves at a slow contemplative pace through the living space, revealing each room with warm atmospheric lighting. Cozy, cinematic, refined.',
  },
];

export default function VideoGeneratorNode({ id, data }: NodeProps) {
  const { setNodes, getNodes, getEdges, deleteElements } = useReactFlow();
  const nodeData = data as VideoGeneratorNodeData;
  const model = nodeData.model ?? MODEL_LABELS[0];
  const duration = nodeData.duration ?? '5s';
  const cameraMotion = nodeData.cameraMotion ?? CAMERA_MOTIONS[0];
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
    (preset: VideoPreset) => {
      updateField('prompt', preset.prompt);
      setShowPresets(false);
    },
    [updateField]
  );

  const onDelete = useCallback(() => {
    deleteElements({ nodes: [{ id }] });
  }, [id, deleteElements]);

  const onSave = useCallback(async () => {
    const url = (data as VideoGeneratorNodeData).videoUrl;
    if (!url) return;
    try {
      const res = await fetch(url);
      const blob = await res.blob();
      const blobUrl = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = blobUrl;
      a.download = `generated-${Date.now()}.mp4`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(blobUrl);
    } catch {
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

  /* Pull start/end frames from connected Gallery or Image Generator nodes */
  const pullFrames = useCallback(() => {
    const edges = getEdges();
    const nodes = getNodes();
    const incomingIds = edges.filter((e) => e.target === id).map((e) => e.source);

    // Look for connected gallery or image generator nodes
    for (const srcId of incomingIds) {
      const srcNode = nodes.find((n) => n.id === srcId);
      if (!srcNode) continue;

      if (srcNode.type === 'gallery') {
        const images = (srcNode.data as { images?: string[] }).images ?? [];
        if (images.length >= 2) {
          return { start: images[0], end: images[images.length - 1] };
        }
        if (images.length === 1) {
          return { start: images[0], end: images[0] };
        }
      }
      if (srcNode.type === 'imageGenerator') {
        const preview = (srcNode.data as { previewUrl?: string }).previewUrl;
        if (preview) {
          return { start: preview, end: preview };
        }
      }
    }
    return null;
  }, [id, getEdges, getNodes]);

  const onGenerate = useCallback(async () => {
    setGenerating(true);
    setError(null);

    /* Pull frames from connected nodes */
    const frames = pullFrames();
    if (frames) {
      setNodes((nds) =>
        nds.map((n) =>
          n.id === id
            ? { ...n, data: { ...n.data, startFrame: frames.start, endFrame: frames.end } }
            : n
        )
      );
    }

    const currentNode = getNodes().find((n) => n.id === id);
    const currentData = currentNode?.data as VideoGeneratorNodeData;
    const currentModel = currentData?.model ?? MODEL_LABELS[0];

    // Resolve model label to model id
    const modelConfig = VIDEO_MODELS.find((m) => m.label === currentModel);
    const modelId = modelConfig?.id ?? 'luma-ray';

    const finalPrompt = currentData?.prompt || VIDEO_PRESETS[0].prompt;

    try {
      const res = await fetch('/api/generate-video', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          modelId,
          prompt: finalPrompt,
          startFrameUrl: frames?.start,
          endFrameUrl: frames?.end,
        }),
      });

      const result = await res.json();

      if (!res.ok) {
        throw new Error(result.error || 'Video generation failed');
      }

      setNodes((nds) =>
        nds.map((n) =>
          n.id === id
            ? { ...n, data: { ...n.data, videoUrl: result.videoUrl } }
            : n
        )
      );
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Video generation failed';
      setError(msg);
      console.error('Video generation error:', msg);
    } finally {
      setGenerating(false);
    }
  }, [id, pullFrames, getNodes, setNodes]);

  const promptText =
    nodeData.prompt || VIDEO_PRESETS[0].prompt;

  const activePreset = VIDEO_PRESETS.find(
    (p) => p.prompt === (nodeData.prompt || VIDEO_PRESETS[0].prompt)
  );

  return (
    <div className="node-container node-wide video-generator-node">
      <Handle type="target" position={Position.Left} className="node-handle" />

      <div className="node-header video-header">
        <span className="node-header-icon">🎬</span>
        <span className="node-title">{nodeData.label}</span>
        <button className="node-close" onClick={onDelete}>×</button>
      </div>

      {/* Frame inputs + Video preview */}
      <div className="video-frames-area">
        <div className="video-frame-slot">
          <div className="frame-label">Start Frame</div>
          {nodeData.startFrame ? (
            <img src={nodeData.startFrame} alt="Start" className="frame-thumbnail" />
          ) : (
            <div className="frame-empty">
              <span>📷</span>
              <span className="frame-empty-text">Connect source</span>
            </div>
          )}
        </div>

        <div className="video-preview-slot">
          {nodeData.videoUrl ? (
            <div className="video-preview-container">
              <img src={nodeData.videoUrl} alt="Video" className="video-preview-img" />
              <div className="video-play-overlay">
                <span className="video-play-icon">▶</span>
              </div>
              <span className="video-duration-badge">{duration}</span>
            </div>
          ) : (
            <div className="video-preview-empty">
              <span className="video-empty-icon">🎥</span>
              <span>Video preview</span>
            </div>
          )}
        </div>

        <div className="video-frame-slot">
          <div className="frame-label">End Frame</div>
          {nodeData.endFrame ? (
            <img src={nodeData.endFrame} alt="End" className="frame-thumbnail" />
          ) : (
            <div className="frame-empty">
              <span>📷</span>
              <span className="frame-empty-text">Connect source</span>
            </div>
          )}
        </div>
      </div>

      {/* Prompt section */}
      <div className="node-body generator-body">
        {/* Prompt presets bar */}
        <div className="prompt-presets-bar">
          {VIDEO_PRESETS.slice(0, 3).map((preset) => (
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
                {VIDEO_PRESETS.map((preset) => (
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
              placeholder="Describe the camera movement and scene… Use @Gallery #1, @Image Generator #1 to reference"
              onChange={(e) => updateField('prompt', e.target.value)}
              onBlur={() => setEditing(false)}
              onKeyDown={(e) => {
                if (e.key === 'Escape') setEditing(false);
              }}
              rows={4}
            />
          ) : (
            <PromptDisplay text={promptText} />
          )}
        </div>

        {/* Controls: camera motion + model + duration + resolution */}
        <div className="generator-options">
          <div
            className="option-pill camera-pill"
            onClick={() => cycleOption('cameraMotion', CAMERA_MOTIONS, cameraMotion)}
            title="Camera motion"
          >
            🎥 {cameraMotion}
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
          <div className="option-pill">⚙</div>
        </div>

        {error && (
          <div className="generator-error">
            ⚠ {error}
          </div>
        )}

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
          <button className="toolbar-btn">🎬</button>
          <button className="toolbar-btn" onClick={onSave} title="Save video">💾</button>
          <button className="toolbar-btn" onClick={onDelete}>🗑</button>
          <button className="toolbar-btn">⋯</button>
        </div>
      </div>

      <Handle type="source" position={Position.Right} className="node-handle" />
    </div>
  );
}
