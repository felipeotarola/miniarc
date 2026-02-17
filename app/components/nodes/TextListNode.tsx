'use client';

import React, { useCallback } from 'react';
import { Handle, Position, NodeProps, useReactFlow } from '@xyflow/react';

const STYLES = [
  'Modern',
  'Minimalist',
  'Scandinavian',
  'Mediterranean',
  'Industrial',
  'Mid-Century Modern',
  'Bohemian',
  'Art Deco',
  'Japandi',
  'Farmhouse',
  'Coastal',
  'Traditional',
];

export type TextListNodeData = {
  label: string;
  items?: string[];
};

export default function TextListNode({ id, data }: NodeProps) {
  const { setNodes } = useReactFlow();
  const nodeData = data as TextListNodeData;
  const items = nodeData.items ?? STYLES;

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

      <div className="node-body text-list-body">
        <ul className="text-list">
          {items.map((item, i) => (
            <li key={i} className="text-list-item">
              <span className="text-list-bullet">=</span>
              {item}
            </li>
          ))}
        </ul>
        <div className="text-list-footer">{items.length} text</div>
      </div>

      <Handle type="source" position={Position.Right} className="node-handle" />
    </div>
  );
}
