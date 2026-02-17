'use client';

import React, { useCallback } from 'react';
import { Handle, Position, NodeProps, useReactFlow } from '@xyflow/react';

export type ImageGeneratorNodeData = {
  label: string;
  prompt?: string;
  count?: number;
};

export default function ImageGeneratorNode({ id, data }: NodeProps) {
  const { setNodes } = useReactFlow();
  const nodeData = data as ImageGeneratorNodeData;
  const count = nodeData.count ?? 7;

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

  return (
    <div className="node-container">
      <Handle type="target" position={Position.Left} className="node-handle" />

      <div className="node-header">
        <span className="node-status yellow" />
        <span className="node-title">{nodeData.label}</span>
        <button className="node-close" onClick={onDelete}>×</button>
      </div>

      <div className="node-body generator-body">
        <div className="generator-prompt">
          <span className="prompt-icon">📁</span>
          <span className="prompt-text">
            {nodeData.prompt || 'Using this 2D floor plan @Creation #1 as a …'}
          </span>
        </div>

        <div className="generator-controls">
          <div className="counter-group">
            <button className="counter-btn" onClick={() => updateCount(-1)}>−</button>
            <span className="counter-value">×{count}</span>
            <button className="counter-btn" onClick={() => updateCount(1)}>+</button>
          </div>
          <button className="generate-btn">▶ Generate</button>
        </div>
      </div>

      <Handle type="source" position={Position.Right} className="node-handle" />
    </div>
  );
}
