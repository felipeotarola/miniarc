'use client';

import React, { useCallback, useRef, useState } from 'react';
import {
  ReactFlow,
  Background,
  Controls,
  MiniMap,
  addEdge,
  useNodesState,
  useEdgesState,
  type OnConnect,
  type Node,
  type Edge,
  ReactFlowProvider,
  useReactFlow,
} from '@xyflow/react';
import '@xyflow/react/dist/style.css';

import CreationNode from './nodes/CreationNode';
import TextListNode from './nodes/TextListNode';
import ImageGeneratorNode from './nodes/ImageGeneratorNode';
import GalleryNode from './nodes/GalleryNode';
import VideoGeneratorNode from './nodes/VideoGeneratorNode';
import { v4 as uuid } from 'uuid';

const nodeTypes = {
  creation: CreationNode,
  textList: TextListNode,
  imageGenerator: ImageGeneratorNode,
  gallery: GalleryNode,
  videoGenerator: VideoGeneratorNode,
};

type NodeTemplate = {
  type: string;
  label: string;
  icon: string;
  description: string;
  defaultData: Record<string, unknown>;
};

const NODE_TEMPLATES: NodeTemplate[] = [
  {
    type: 'creation',
    label: 'Creation',
    icon: '🖼️',
    description: 'Upload an image to use as input',
    defaultData: {},
  },
  {
    type: 'textList',
    label: 'Interior Styles',
    icon: '📝',
    description: 'A list of text items / styles',
    defaultData: {
      items: [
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
      ],
    },
  },
  {
    type: 'imageGenerator',
    label: 'Image Generator',
    icon: '⚡',
    description: 'Generate images with AI',
    defaultData: {
      prompt: 'Using this 2D floor plan @Creation #1 as a guide for depth and spatial layout, generate a wide-angle isometric view of a @List #1 house. Maintain the exact proportions of the walls. Golden hour lighting.',
      count: 7,
      model: 'Stable Diffusion',
      aspectRatio: '16:9',
      resolution: '2K',
    },
  },
  {
    type: 'gallery',
    label: 'Gallery',
    icon: '🖼️',
    description: 'Collect and display generated images',
    defaultData: { images: [] },
  },
  {
    type: 'videoGenerator',
    label: 'Video Generator',
    icon: '🎬',
    description: 'Generate video walkthrough from frames',
    defaultData: {
      prompt:
        'Continuous steady camera movement beginning at the living room entrance, smoothly dollying forward past the sofa and coffee table, gliding toward the dining area and kitchen island, then naturally curving toward the hallway to reveal the bedroom and subtly passing by the bathroom, maintaining a seamless one-take walkthrough with no cuts or abrupt transitions, stabilized motion, natural eye-level perspective, gentle cinematic drift, soft parallax between foreground and background elements to enhance depth.',
      model: 'Kling 2.0',
      duration: '10s',
      resolution: '1080p',
      cameraMotion: 'Dolly Forward',
    },
  },
];

/* ---------- Counter for sequential naming ---------- */
const counters: Record<string, number> = {};
function getNextLabel(type: string, templateLabel: string) {
  if (!counters[type]) counters[type] = 0;
  counters[type]++;
  return `${templateLabel} #${counters[type]}`;
}

/* ===================== Sidebar ===================== */
function Sidebar() {
  const { screenToFlowPosition } = useReactFlow();
  const [, , setNodes] = [null, null, useReactFlow().setNodes]; // keep simple
  const reactFlowInstance = useReactFlow();

  const addNode = useCallback(
    (template: NodeTemplate) => {
      const id = uuid();
      const label = getNextLabel(template.type, template.label);
      const position = screenToFlowPosition({
        x: window.innerWidth / 2 - 100 + Math.random() * 80 - 40,
        y: window.innerHeight / 2 - 60 + Math.random() * 80 - 40,
      });

      const newNode: Node = {
        id,
        type: template.type,
        position,
        data: { label, ...template.defaultData },
      };

      reactFlowInstance.setNodes((nds) => [...nds, newNode]);
    },
    [screenToFlowPosition, reactFlowInstance]
  );

  return (
    <aside className="sidebar">
      <h2 className="sidebar-title">Add Nodes</h2>
      <div className="sidebar-list">
        {NODE_TEMPLATES.map((t) => (
          <button
            key={t.type}
            className="sidebar-item"
            onClick={() => addNode(t)}
          >
            <span className="sidebar-item-icon">{t.icon}</span>
            <div className="sidebar-item-info">
              <span className="sidebar-item-label">{t.label}</span>
              <span className="sidebar-item-desc">{t.description}</span>
            </div>
          </button>
        ))}
      </div>
    </aside>
  );
}

/* ===================== Flow Canvas ===================== */
function FlowCanvas() {
  const [nodes, setNodes, onNodesChange] = useNodesState<Node>([]);
  const [edges, setEdges, onEdgesChange] = useEdgesState<Edge>([]);

  const onConnect: OnConnect = useCallback(
    (params) => setEdges((eds) => addEdge({ ...params, animated: true }, eds)),
    [setEdges]
  );

  return (
    <div className="canvas-wrapper">
      <Sidebar />
      <div className="canvas-area">
        <ReactFlow
          nodes={nodes}
          edges={edges}
          onNodesChange={onNodesChange}
          onEdgesChange={onEdgesChange}
          onConnect={onConnect}
          nodeTypes={nodeTypes}
          fitView
          proOptions={{ hideAttribution: true }}
          defaultEdgeOptions={{ animated: true, style: { stroke: '#6366f1', strokeWidth: 2 } }}
          connectionLineStyle={{ stroke: '#6366f1', strokeWidth: 2 }}
          snapToGrid
          snapGrid={[16, 16]}
        >
          <Background color="#1a1a2e" gap={20} size={1} />
          <Controls position="bottom-right" />
          <MiniMap
            nodeColor={() => '#2d2d3d'}
            maskColor="rgba(0,0,0,0.6)"
            style={{ background: '#111' }}
          />
        </ReactFlow>
      </div>
    </div>
  );
}

/* ===================== Provider Wrapper ===================== */
export default function Canvas() {
  return (
    <ReactFlowProvider>
      <FlowCanvas />
    </ReactFlowProvider>
  );
}
