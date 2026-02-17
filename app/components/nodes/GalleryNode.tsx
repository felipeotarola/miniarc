'use client';

import React, { useCallback, useState } from 'react';
import { Handle, Position, NodeProps, useReactFlow } from '@xyflow/react';

export type GalleryNodeData = {
  label: string;
  images?: string[];
};

type ViewMode = 'grid' | 'list';

export default function GalleryNode({ id, data }: NodeProps) {
  const { setNodes, deleteElements } = useReactFlow();
  const nodeData = data as GalleryNodeData;
  const images = nodeData.images ?? [];
  const [viewMode, setViewMode] = useState<ViewMode>('grid');

  const onDelete = useCallback(() => {
    deleteElements({ nodes: [{ id }] });
  }, [id, deleteElements]);

  const clearImages = useCallback(() => {
    setNodes((nds) =>
      nds.map((n) =>
        n.id === id ? { ...n, data: { ...n.data, images: [] } } : n
      )
    );
  }, [id, setNodes]);

  const onImageUpload = useCallback(
    (e: React.ChangeEvent<HTMLInputElement>) => {
      const files = e.target.files;
      if (!files) return;
      const urls = Array.from(files).map((f) => URL.createObjectURL(f));
      setNodes((nds) =>
        nds.map((n) =>
          n.id === id
            ? {
                ...n,
                data: {
                  ...n.data,
                  images: [...((n.data as GalleryNodeData).images ?? []), ...urls],
                },
              }
            : n
        )
      );
    },
    [id, setNodes]
  );

  return (
    <div className="node-container">
      <Handle type="target" position={Position.Left} className="node-handle" />

      <div className="node-header">
        <span className="node-header-icon">🖼️</span>
        <span className="node-title">{nodeData.label}</span>
        <button className="node-close" onClick={onDelete}>×</button>
      </div>

      <div className="node-body gallery-body">
        {images.length === 0 ? (
          <div className="gallery-empty">No images yet</div>
        ) : viewMode === 'grid' ? (
          <div className="gallery-grid">
            {images.map((src, i) => (
              <img key={i} src={src} alt={`Gallery ${i}`} className="gallery-thumb" />
            ))}
          </div>
        ) : (
          <div className="gallery-list-view">
            {images.map((src, i) => (
              <div key={i} className="gallery-list-item">
                <img src={src} alt={`Gallery ${i}`} className="gallery-list-thumb" />
                <span className="gallery-list-name">Image {i + 1}</span>
              </div>
            ))}
          </div>
        )}

        <div className="gallery-footer">
          <div className="gallery-footer-left">
            <label className="gallery-add-btn">
              <input type="file" accept="image/*" multiple onChange={onImageUpload} hidden />
              +
            </label>
            <span className="keep-items-label" onClick={clearImages}>Keep Items ▾</span>
          </div>
          <span className="gallery-count">{images.length} Images</span>
          <div className="gallery-view-toggle">
            <button
              className={`gallery-view-btn${viewMode === 'grid' ? ' active' : ''}`}
              onClick={() => setViewMode('grid')}
            >
              ▦
            </button>
            <button
              className={`gallery-view-btn${viewMode === 'list' ? ' active' : ''}`}
              onClick={() => setViewMode('list')}
            >
              ≡
            </button>
            <button className="gallery-view-btn">⚙</button>
          </div>
        </div>
      </div>

      <Handle type="source" position={Position.Right} className="node-handle" />
    </div>
  );
}
