'use client';

import React, { useCallback, useMemo, useState } from 'react';
import { Handle, Position, NodeProps, useReactFlow } from '@xyflow/react';
import NodeIcon from '../icons/NodeIcon';

type RoomLabel = {
  text: string;
  start: number;
  end: number;
};

type ClipTrim = {
  start?: number;
  end?: number;
};

type TrimMap = Record<string, ClipTrim>;

export type StitcherNodeData = {
  label: string;
  floorplanPath?: string;
  floorplanUrl?: string;
  outputName?: string;
  roomLabels?: RoomLabel[];
  stitchedVideoUrl?: string;
  clipUrls?: string[];
  stitchOrder?: string[];
  trimByKey?: TrimMap;
};

type NodeVideoData = {
  videoUrl?: string;
  label?: string;
};

type GalleryData = {
  label?: string;
  videos?: string[];
};

type StitchClip = {
  key: string;
  url: string;
  label: string;
  source: 'video' | 'gallery' | 'manual';
};

function parseMaybeNumber(value: string): number | undefined {
  if (!value.trim()) return undefined;
  const num = Number(value);
  if (!Number.isFinite(num) || num < 0) return undefined;
  return num;
}

async function blobUrlToDataUri(blobUrl: string): Promise<string> {
  const res = await fetch(blobUrl);
  if (!res.ok) {
    throw new Error(`Cannot read blob clip URL (${res.status})`);
  }
  const blob = await res.blob();
  return await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(new Error('Failed to convert blob clip to data URI'));
    reader.readAsDataURL(blob);
  });
}

export default function StitcherNode({ id, data }: NodeProps) {
  const { setNodes, getNodes, getEdges, deleteElements } = useReactFlow();
  const nodeData = data as StitcherNodeData;
  const [rendering, setRendering] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const clipContext = useMemo(() => {
    const edges = getEdges();
    const nodes = getNodes();
    const incomingIds = edges.filter((e) => e.target === id).map((e) => e.source);

    const collected: StitchClip[] = [];
    const pendingVideoNodes: string[] = [];

    incomingIds.forEach((srcId) => {
      const src = nodes.find((n) => n.id === srcId);
      if (!src) return;

      if (src.type === 'videoGenerator') {
        const d = src.data as NodeVideoData;
        if (d.videoUrl) {
          collected.push({
            key: `video:${src.id}`,
            url: d.videoUrl,
            label: d.label ?? src.id,
            source: 'video',
          });
        } else {
          pendingVideoNodes.push(d.label ?? src.id);
        }
      }

      if (src.type === 'gallery') {
        const d = src.data as GalleryData;
        (d.videos ?? []).forEach((url, i) => {
          collected.push({
            key: `gallery:${src.id}:${i}`,
            url,
            label: `${d.label ?? 'Gallery'} video ${i + 1}`,
            source: 'gallery',
          });
        });
      }
    });

    (nodeData.clipUrls ?? []).forEach((url, i) => {
      const trimmed = url.trim();
      if (trimmed) {
        collected.push({
          key: `manual:${i}`,
          url: trimmed,
          label: `Manual ${i + 1}`,
          source: 'manual',
        });
      }
    });

    const clipByKey = new Map(collected.map((clip) => [clip.key, clip]));
    const requestedOrder = nodeData.stitchOrder ?? [];
    const validOrderedKeys = requestedOrder.filter((key) => clipByKey.has(key));
    const missingKeys = collected.map((clip) => clip.key).filter((key) => !validOrderedKeys.includes(key));
    const finalOrder = [...validOrderedKeys, ...missingKeys];
    const orderedClips = finalOrder.map((key) => clipByKey.get(key)!).filter(Boolean);

    return { orderedClips, finalOrder, pendingVideoNodes };
  }, [getEdges, getNodes, id, nodeData.clipUrls, nodeData.stitchOrder]);

  const updateField = useCallback(
    (field: string, value: unknown) => {
      setNodes((nds) =>
        nds.map((n) => (n.id === id ? { ...n, data: { ...n.data, [field]: value } } : n))
      );
    },
    [id, setNodes]
  );

  const updateTrim = useCallback(
    (key: string, patch: ClipTrim) => {
      const current = { ...(nodeData.trimByKey ?? {}) };
      current[key] = { ...(current[key] ?? {}), ...patch };
      updateField('trimByKey', current);
    },
    [nodeData.trimByKey, updateField]
  );

  const moveClip = useCallback(
    (index: number, direction: -1 | 1) => {
      const order = [...clipContext.finalOrder];
      const target = index + direction;
      if (target < 0 || target >= order.length) return;
      const tmp = order[index];
      order[index] = order[target];
      order[target] = tmp;
      updateField('stitchOrder', order);
    },
    [clipContext.finalOrder, updateField]
  );

  const addManualClip = useCallback(() => {
    const current = nodeData.clipUrls ?? [];
    updateField('clipUrls', [...current, '']);
  }, [nodeData.clipUrls, updateField]);

  const updateManualClip = useCallback(
    (index: number, value: string) => {
      const current = [...(nodeData.clipUrls ?? [])];
      current[index] = value;
      updateField('clipUrls', current);
    },
    [nodeData.clipUrls, updateField]
  );

  const removeManualClip = useCallback(
    (index: number) => {
      const current = (nodeData.clipUrls ?? []).filter((_, i) => i !== index);
      updateField('clipUrls', current);
    },
    [nodeData.clipUrls, updateField]
  );

  const onDelete = useCallback(() => {
    deleteElements({ nodes: [{ id }] });
  }, [id, deleteElements]);

  const onRender = useCallback(async () => {
    setRendering(true);
    setError(null);

    try {
      if (clipContext.pendingVideoNodes.length > 0) {
        throw new Error('Some connected video nodes are still missing video output.');
      }
      if (clipContext.orderedClips.length === 0) {
        throw new Error('No input clips. Connect Video Generator or Gallery nodes, or add manual URLs.');
      }

      const apiClips = [] as Array<string | { url?: string; path?: string; dataUri?: string; trim?: ClipTrim }>;

      for (const clip of clipContext.orderedClips) {
        const trim = nodeData.trimByKey?.[clip.key];
        const trimPayload =
          trim && (typeof trim.start === 'number' || typeof trim.end === 'number')
            ? { start: trim.start, end: trim.end }
            : undefined;

        if (clip.url.startsWith('blob:')) {
          const dataUri = await blobUrlToDataUri(clip.url);
          apiClips.push({ dataUri, trim: trimPayload });
        } else if (clip.url.startsWith('http://') || clip.url.startsWith('https://')) {
          apiClips.push({ url: clip.url, trim: trimPayload });
        } else {
          apiClips.push({ path: clip.url, trim: trimPayload });
        }
      }

      const payload = {
        clips: apiClips,
        outputName: nodeData.outputName || 'tour',
        overlay: nodeData.floorplanPath || nodeData.floorplanUrl
          ? {
              floorplanPath: nodeData.floorplanPath,
              floorplanUrl: nodeData.floorplanUrl,
              roomLabels: nodeData.roomLabels ?? [],
            }
          : undefined,
      };

      const res = await fetch('/api/render-tour', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });

      const result = await res.json();
      if (!res.ok) {
        throw new Error(result.error || 'Failed to stitch clips');
      }

      updateField('stitchedVideoUrl', result.videoUrl);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to stitch clips');
    } finally {
      setRendering(false);
    }
  }, [clipContext, nodeData.floorplanPath, nodeData.floorplanUrl, nodeData.outputName, nodeData.roomLabels, nodeData.trimByKey, updateField]);

  const renderDisabled = rendering || clipContext.orderedClips.length === 0 || clipContext.pendingVideoNodes.length > 0;

  return (
    <div className="node-container node-wide stitcher-node">
      <Handle type="target" position={Position.Left} className="node-handle" />

      <div className="node-header stitcher-header">
        <span className="node-header-icon"><NodeIcon kind="stitcher" size={16} /></span>
        <span className="node-title">{nodeData.label}</span>
        <button className="node-close" onClick={onDelete}>x</button>
      </div>

      <div className="node-body stitcher-body">
        <div className="stitcher-row">
          <label className="stitcher-label">Output Name</label>
          <input
            className="stitcher-input"
            value={nodeData.outputName ?? ''}
            placeholder="tour"
            onChange={(e) => updateField('outputName', e.target.value)}
          />
        </div>

        <div className="stitcher-row">
          <label className="stitcher-label">Floorplan Path (optional)</label>
          <input
            className="stitcher-input"
            value={nodeData.floorplanPath ?? ''}
            placeholder="C:/Projects/miniarc/tmp/floorplan.png"
            onChange={(e) => updateField('floorplanPath', e.target.value)}
          />
        </div>

        <div className="stitcher-row">
          <label className="stitcher-label">Floorplan URL (optional)</label>
          <input
            className="stitcher-input"
            value={nodeData.floorplanUrl ?? ''}
            placeholder="https://.../floorplan.png"
            onChange={(e) => updateField('floorplanUrl', e.target.value)}
          />
        </div>

        <div className="stitcher-clips">
          <div className="stitcher-clips-header">
            <span>Clips ({clipContext.orderedClips.length}) - order is top to bottom</span>
            <button className="stitcher-mini-btn" onClick={addManualClip}>+ URL</button>
          </div>
          <div className="stitcher-clips-list">
            {clipContext.orderedClips.length === 0 && <div className="stitcher-empty">No clips connected yet.</div>}
            {clipContext.orderedClips.map((clip, index) => {
              const trim = nodeData.trimByKey?.[clip.key] ?? {};
              return (
                <div className="stitcher-clip-item" key={clip.key}>
                  <span className="stitcher-clip-name">{index + 1}. {clip.label}</span>
                  <span className="stitcher-clip-url">{clip.url}</span>
                  <div className="stitcher-manual-item">
                    <button className="stitcher-mini-btn" onClick={() => moveClip(index, -1)}>up</button>
                    <button className="stitcher-mini-btn" onClick={() => moveClip(index, 1)}>down</button>
                    <input
                      className="stitcher-input"
                      placeholder="trim start (s)"
                      value={trim.start ?? ''}
                      onChange={(e) => updateTrim(clip.key, { start: parseMaybeNumber(e.target.value) })}
                    />
                    <input
                      className="stitcher-input"
                      placeholder="trim end (s)"
                      value={trim.end ?? ''}
                      onChange={(e) => updateTrim(clip.key, { end: parseMaybeNumber(e.target.value) })}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {(nodeData.clipUrls ?? []).length > 0 && (
          <div className="stitcher-manual-list">
            {(nodeData.clipUrls ?? []).map((clip, index) => (
              <div className="stitcher-manual-item" key={index}>
                <input
                  className="stitcher-input"
                  value={clip}
                  placeholder="https://.../clip.mp4"
                  onChange={(e) => updateManualClip(index, e.target.value)}
                />
                <button className="stitcher-mini-btn" onClick={() => removeManualClip(index)}>x</button>
              </div>
            ))}
          </div>
        )}

        {clipContext.pendingVideoNodes.length > 0 && (
          <div className="generator-error">! Waiting for video nodes: {clipContext.pendingVideoNodes.join(', ')}</div>
        )}

        {error && <div className="generator-error">! {error}</div>}

        {nodeData.stitchedVideoUrl && (
          <div className="stitcher-preview-wrap">
            <video className="stitcher-preview" src={nodeData.stitchedVideoUrl} controls preload="metadata" />
          </div>
        )}

        <div className="generator-toolbar">
          <button className={`toolbar-play${rendering ? ' generating' : ''}`} onClick={onRender} disabled={renderDisabled}>
            {rendering ? '...' : 'Render'}
          </button>
        </div>
      </div>

      <Handle type="source" position={Position.Right} className="node-handle" />
    </div>
  );
}
