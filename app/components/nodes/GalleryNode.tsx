'use client';

import React, { useCallback, useState } from 'react';
import { Handle, Position, NodeProps, useReactFlow } from '@xyflow/react';
import NodeIcon from '../icons/NodeIcon';

export type GalleryNodeData = {
  label: string;
  images?: string[];
  videos?: string[];
};

type ViewMode = 'grid' | 'list';

export default function GalleryNode({ id, data }: NodeProps) {
  const { setNodes, deleteElements } = useReactFlow();
  const nodeData = data as GalleryNodeData;
  const images = nodeData.images ?? [];
  const videos = nodeData.videos ?? [];
  const [viewMode, setViewMode] = useState<ViewMode>('grid');

  const onDelete = useCallback(() => {
    deleteElements({ nodes: [{ id }] });
  }, [id, deleteElements]);

  const clearItems = useCallback(() => {
    setNodes((nds) =>
      nds.map((n) =>
        n.id === id ? { ...n, data: { ...n.data, images: [], videos: [] } } : n
      )
    );
  }, [id, setNodes]);

  const onMediaUpload = useCallback(
    (e: React.ChangeEvent<HTMLInputElement>) => {
      const files = e.target.files;
      if (!files) return;

      const uploadedImages: string[] = [];
      const uploadedVideos: string[] = [];

      Array.from(files).forEach((file) => {
        const url = URL.createObjectURL(file);
        if (file.type.startsWith('video/')) {
          uploadedVideos.push(url);
        } else {
          uploadedImages.push(url);
        }
      });

      setNodes((nds) =>
        nds.map((n) =>
          n.id === id
            ? {
                ...n,
                data: {
                  ...n.data,
                  images: [...((n.data as GalleryNodeData).images ?? []), ...uploadedImages],
                  videos: [...((n.data as GalleryNodeData).videos ?? []), ...uploadedVideos],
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
        <span className="node-header-icon"><NodeIcon kind="gallery" size={16} /></span>
        <span className="node-title">{nodeData.label}</span>
        <button className="node-close" onClick={onDelete}>x</button>
      </div>

      <div className="node-body gallery-body">
        {images.length === 0 && videos.length === 0 ? (
          <div className="gallery-empty">No media yet</div>
        ) : viewMode === 'grid' ? (
          <div className="gallery-grid">
            {videos.map((src, i) => (
              <video key={`v-${i}`} src={src} className="gallery-thumb" muted preload="metadata" />
            ))}
            {images.map((src, i) => (
              <img key={`i-${i}`} src={src} alt={`Gallery ${i}`} className="gallery-thumb" />
            ))}
          </div>
        ) : (
          <div className="gallery-list-view">
            {videos.map((src, i) => (
              <div key={`v-${i}`} className="gallery-list-item">
                <video src={src} className="gallery-list-thumb" muted preload="metadata" />
                <span className="gallery-list-name">Video {i + 1}</span>
              </div>
            ))}
            {images.map((src, i) => (
              <div key={`i-${i}`} className="gallery-list-item">
                <img src={src} alt={`Gallery ${i}`} className="gallery-list-thumb" />
                <span className="gallery-list-name">Image {i + 1}</span>
              </div>
            ))}
          </div>
        )}

        <div className="gallery-footer">
          <div className="gallery-footer-left">
            <label className="gallery-add-btn">
              <input type="file" accept="image/*,video/*" multiple onChange={onMediaUpload} hidden />
              +
            </label>
            <span className="keep-items-label" onClick={clearItems}>Keep Items v</span>
          </div>
          <span className="gallery-count">{images.length} Images  {videos.length} Videos</span>
          <div className="gallery-view-toggle">
            <button
              className={`gallery-view-btn${viewMode === 'grid' ? ' active' : ''}`}
              onClick={() => setViewMode('grid')}
            >
              G
            </button>
            <button
              className={`gallery-view-btn${viewMode === 'list' ? ' active' : ''}`}
              onClick={() => setViewMode('list')}
            >
              L
            </button>
            <button className="gallery-view-btn">S</button>
          </div>
        </div>
      </div>

      <Handle type="source" position={Position.Right} className="node-handle" />
    </div>
  );
}

