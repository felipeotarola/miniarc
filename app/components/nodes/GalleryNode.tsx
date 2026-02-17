'use client';

import React, { useCallback } from 'react';
import { Handle, Position, NodeProps, useReactFlow } from '@xyflow/react';

export type GalleryNodeData = {
  label: string;
  images?: string[];
};

export default function GalleryNode({ id, data }: NodeProps) {
  const { setNodes } = useReactFlow();
  const nodeData = data as GalleryNodeData;
  const images = nodeData.images ?? [];

  const onDelete = useCallback(() => {
    setNodes((nds) => nds.filter((n) => n.id !== id));
  }, [id, setNodes]);

  return (
    <div className="node-container">
      <Handle type="target" position={Position.Left} className="node-handle" />

      <div className="node-header">
        <span className="node-status green" />
        <span className="node-title">{nodeData.label}</span>
        <button className="node-close" onClick={onDelete}>×</button>
      </div>

      <div className="node-body gallery-body">
        {images.length === 0 ? (
          <div className="gallery-empty">No images yet</div>
        ) : (
          <div className="gallery-grid">
            {images.map((src, i) => (
              <img key={i} src={src} alt={`Gallery ${i}`} className="gallery-thumb" />
            ))}
          </div>
        )}

        <div className="gallery-footer">
          <div className="gallery-actions">
            <button className="gallery-action-btn">+</button>
            <button className="gallery-action-btn">📁</button>
          </div>
          <span className="gallery-count">{images.length} Images</span>
          <div className="gallery-view-toggle">
            <button className="gallery-view-btn active">▦</button>
            <button className="gallery-view-btn">≡</button>
          </div>
        </div>
      </div>

      <Handle type="source" position={Position.Right} className="node-handle" />
    </div>
  );
}
