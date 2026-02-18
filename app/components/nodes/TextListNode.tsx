'use client';

import React, { useCallback, useState } from 'react';
import { Handle, Position, NodeProps, useReactFlow } from '@xyflow/react';
import NodeIcon from '../icons/NodeIcon';

const DEFAULT_STYLES = [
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
  selectedIndex?: number;
};

export default function TextListNode({ id, data }: NodeProps) {
  const { setNodes, deleteElements } = useReactFlow();
  const nodeData = data as TextListNodeData;
  const items = nodeData.items ?? DEFAULT_STYLES;
  const selectedIndex = nodeData.selectedIndex ?? -1;
  const [adding, setAdding] = useState(false);
  const [newItem, setNewItem] = useState('');

  const onDelete = useCallback(() => {
    deleteElements({ nodes: [{ id }] });
  }, [id, deleteElements]);

  const onSelect = useCallback(
    (index: number) => {
      setNodes((nds) =>
        nds.map((n) =>
          n.id === id
            ? {
                ...n,
                data: {
                  ...n.data,
                  selectedIndex:
                    (n.data as TextListNodeData).selectedIndex === index ? -1 : index,
                },
              }
            : n
        )
      );
    },
    [id, setNodes]
  );

  const addItem = useCallback(() => {
    if (!newItem.trim()) return;
    setNodes((nds) =>
      nds.map((n) =>
        n.id === id
          ? {
              ...n,
              data: {
                ...n.data,
                items: [...((n.data as TextListNodeData).items ?? DEFAULT_STYLES), newItem.trim()],
              },
            }
          : n
      )
    );
    setNewItem('');
    setAdding(false);
  }, [id, newItem, setNodes]);

  const removeItem = useCallback(
    (index: number) => {
      setNodes((nds) =>
        nds.map((n) => {
          if (n.id !== id) return n;
          const d = n.data as TextListNodeData;
          const currentItems = d.items ?? DEFAULT_STYLES;
          const newItems = currentItems.filter((_, i) => i !== index);
          let newSelected = d.selectedIndex ?? -1;
          if (newSelected === index) newSelected = -1;
          else if (newSelected > index) newSelected--;
          return { ...n, data: { ...n.data, items: newItems, selectedIndex: newSelected } };
        })
      );
    },
    [id, setNodes]
  );

  return (
    <div className="node-container">
      <Handle type="target" position={Position.Left} className="node-handle" />

      <div className="node-header">
        <span className="node-header-icon"><NodeIcon kind="textList" size={16} /></span>
        <span className="node-title">{nodeData.label}</span>
        <button className="node-close" onClick={onDelete}>x</button>
      </div>

      <div className="node-body text-list-body">
        <ul className="text-list">
          {items.map((item, i) => (
            <li
              key={i}
              className={`text-list-item${selectedIndex === i ? ' selected' : ''}`}
              onClick={() => onSelect(i)}
            >
              <span className="text-list-label">{item}</span>
              <button
                className="text-list-remove"
                onClick={(e) => {
                  e.stopPropagation();
                  removeItem(i);
                }}
              >
                x
              </button>
            </li>
          ))}
        </ul>

        {adding && (
          <div className="text-list-add-row">
            <input
              className="text-list-input"
              value={newItem}
              onChange={(e) => setNewItem(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') addItem();
                if (e.key === 'Escape') setAdding(false);
              }}
              placeholder="New item..."
              autoFocus
            />
            <button className="text-list-add-confirm" onClick={addItem}>OK</button>
          </div>
        )}

        <div className="text-list-footer">
          <div className="text-list-footer-left">
            <button className="text-list-add-btn" onClick={() => setAdding(!adding)}>+</button>
            <span className="keep-items-label">Keep Items v</span>
          </div>
          <span className="text-list-count">{items.length} text</span>
        </div>
      </div>

      <Handle type="source" position={Position.Right} className="node-handle" />
    </div>
  );
}

