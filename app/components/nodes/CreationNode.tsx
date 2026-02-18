'use client';

import React, { useCallback } from 'react';
import { Handle, Position, NodeProps, useReactFlow } from '@xyflow/react';
import NodeIcon from '../icons/NodeIcon';

export type CreationNodeData = {
  label: string;
  imageUrl?: string;
  fileName?: string;
};

export default function CreationNode({ id, data }: NodeProps) {
  const { setNodes, deleteElements } = useReactFlow();
  const nodeData = data as CreationNodeData;

  const onDelete = useCallback(() => {
    deleteElements({ nodes: [{ id }] });
  }, [id, deleteElements]);

  const onImageUpload = useCallback(
    (e: React.ChangeEvent<HTMLInputElement>) => {
      const file = e.target.files?.[0];
      if (!file) return;
      const reader = new FileReader();
      reader.onload = () => {
        const dataUri = reader.result as string;
        setNodes((nds) =>
          nds.map((n) =>
            n.id === id
              ? { ...n, data: { ...n.data, imageUrl: dataUri, fileName: file.name } }
              : n
          )
        );
      };
      reader.readAsDataURL(file);
    },
    [id, setNodes]
  );

  const onReplace = useCallback(() => {
    setNodes((nds) =>
      nds.map((n) =>
        n.id === id
          ? { ...n, data: { ...n.data, imageUrl: undefined, fileName: undefined } }
          : n
      )
    );
  }, [id, setNodes]);

  return (
    <div className="node-container">
      <Handle type="target" position={Position.Left} className="node-handle" />

      <div className="node-header">
        <span className="node-header-icon"><NodeIcon kind="creation" size={16} /></span>
        <span className="node-title">{nodeData.label}</span>
        <button className="node-close" onClick={onDelete}>x</button>
      </div>

      <div className="node-body creation-body">
        {nodeData.imageUrl ? (
          <div className="creation-image-wrap">
            <img
              src={nodeData.imageUrl}
              alt="Uploaded"
              className="creation-preview"
            />
            {nodeData.fileName && (
              <div className="creation-filename">{nodeData.fileName}</div>
            )}
            <button className="creation-replace" onClick={onReplace}>
              Replace
            </button>
          </div>
        ) : (
          <label className="creation-upload">
            <input
              type="file"
              accept="image/*"
              onChange={onImageUpload}
              hidden
            />
            <div className="upload-icon">UP</div>
            <span>Click to upload image</span>
          </label>
        )}
      </div>

      <Handle type="source" position={Position.Right} className="node-handle" />
    </div>
  );
}

