'use client';

import React, { useCallback, useRef, useState, useEffect } from 'react';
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
  type EdgeMouseHandler,
  ReactFlowProvider,
  useReactFlow,
} from '@xyflow/react';
import '@xyflow/react/dist/style.css';

import CreationNode from './nodes/CreationNode';
import TextListNode from './nodes/TextListNode';
import ImageGeneratorNode from './nodes/ImageGeneratorNode';
import GalleryNode from './nodes/GalleryNode';
import VideoGeneratorNode from './nodes/VideoGeneratorNode';
import StitcherNode from './nodes/StitcherNode';
import CharretteBoardNode from './nodes/CharretteBoardNode';
import NodeIcon, { type NodeIconKind } from './icons/NodeIcon';
import { v4 as uuid } from 'uuid';
import { supabase, type Workspace } from '@/app/lib/supabase';

const nodeTypes = {
  creation: CreationNode,
  textList: TextListNode,
  imageGenerator: ImageGeneratorNode,
  gallery: GalleryNode,
  videoGenerator: VideoGeneratorNode,
  stitcher: StitcherNode,
  charretteBoard: CharretteBoardNode,
};

type NodeTemplate = {
  type: string;
  label: string;
  icon: NodeIconKind;
  description: string;
  defaultData: Record<string, unknown>;
};

const NODE_TEMPLATES: NodeTemplate[] = [
  {
    type: 'creation',
    label: 'Creation',
    icon: 'creation',
    description: 'Upload an image to use as input',
    defaultData: {},
  },
  {
    type: 'textList',
    label: 'Interior Styles',
    icon: 'textList',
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
    icon: 'imageGenerator',
    description: 'Generate images with AI',
    defaultData: {
      prompt: 'Convert this 2D floor plan @Creation #1 into a 3D isometric cutaway. Roof removed, @List #1 style. Clean background.',
      count: 1,
      model: 'Gemini 2.5 (Nano)',
      aspectRatio: '16:9',
    },
  },
  {
    type: 'gallery',
    label: 'Gallery',
    icon: 'gallery',
    description: 'Collect and display generated images',
    defaultData: { images: [], videos: [] },
  },
  {
    type: 'videoGenerator',
    label: 'Video Generator',
    icon: 'videoGenerator',
    description: 'Generate video walkthrough from frames',
    defaultData: {
      prompt:
        'Continuous steady camera movement beginning at the living room entrance, smoothly dollying forward past the sofa and coffee table, gliding toward the dining area and kitchen island, then naturally curving toward the hallway to reveal the bedroom and subtly passing by the bathroom, maintaining a seamless one-take walkthrough with no cuts or abrupt transitions, stabilized motion, natural eye-level perspective, gentle cinematic drift, soft parallax between foreground and background elements to enhance depth.',
      model: 'Luma Ray',
      duration: '5s',
      cameraMotion: 'Dolly Forward',
    },
  },
  {
    type: 'stitcher',
    label: 'Stitcher',
    icon: 'stitcher',
    description: 'Stitch multiple clips into one movie',
    defaultData: {
      outputName: 'floorplan-tour',
      clipUrls: [],
    },
  },
  {
    type: 'charretteBoard',
    label: 'Charrette Board',
    icon: 'charretteBoard',
    description: 'Pick from 2D/3D options in one container',
    defaultData: {
      mode: 'plan',
      selectedIndex: 0,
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
            <span className="sidebar-item-icon"><NodeIcon kind={t.icon} /></span>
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
const AUTOSAVE_DELAY = 2000; // ms debounce

function FlowCanvas() {
  const [nodes, setNodes, onNodesChange] = useNodesState<Node>([]);
  const [edges, setEdges, onEdgesChange] = useEdgesState<Edge>([]);
  const [workspaceId, setWorkspaceId] = useState<string | null>(null);
  const [workspaceName, setWorkspaceName] = useState('Untitled Project');
  const [saveStatus, setSaveStatus] = useState<'saved' | 'saving' | 'unsaved' | 'error'>('saved');
  const [loaded, setLoaded] = useState(false);
  const saveTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const reactFlow = useReactFlow();

  // --- Load workspace on mount ---
  useEffect(() => {
    async function loadWorkspace() {
      try {
        // Try to get the most recently updated workspace
        const { data, error } = await supabase
          .from('workspaces')
          .select('*')
          .order('updated_at', { ascending: false })
          .limit(1)
          .single();

        if (error && error.code === 'PGRST116') {
          // No workspace exists  create one
          const { data: newWs, error: createErr } = await supabase
            .from('workspaces')
            .insert({ name: 'Untitled Project', nodes: [], edges: [] })
            .select()
            .single();

          if (createErr) throw createErr;
          setWorkspaceId(newWs.id);
          setWorkspaceName(newWs.name);
          setLoaded(true);
          return;
        }

        if (error) throw error;

        const ws = data as Workspace;
        setWorkspaceId(ws.id);
        setWorkspaceName(ws.name);

        // Restore nodes and edges
        if (ws.nodes && Array.isArray(ws.nodes) && ws.nodes.length > 0) {
          setNodes(ws.nodes as Node[]);
        }
        if (ws.edges && Array.isArray(ws.edges) && ws.edges.length > 0) {
          setEdges(ws.edges as Edge[]);
        }

        // Restore viewport
        if (ws.viewport) {
          setTimeout(() => {
            reactFlow.setViewport(ws.viewport);
          }, 100);
        }

        // Rebuild counters from loaded nodes
        (ws.nodes as Node[]).forEach((n) => {
          const label = (n.data as { label?: string })?.label || '';
          const match = label.match(/#(\d+)$/);
          if (match && n.type) {
            const num = parseInt(match[1], 10);
            if (!counters[n.type] || num > counters[n.type]) {
              counters[n.type] = num;
            }
          }
        });

        setLoaded(true);
      } catch (err) {
        console.error('Failed to load workspace:', err);
        setLoaded(true); // Allow using the canvas even if load fails
      }
    }

    loadWorkspace();
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  // --- Auto-save with debounce ---
  const saveWorkspace = useCallback(async () => {
    if (!workspaceId || !loaded) return;

    setSaveStatus('saving');
    try {
      const viewport = reactFlow.getViewport();
      const { error } = await supabase
        .from('workspaces')
        .update({
          nodes: reactFlow.getNodes(),
          edges: reactFlow.getEdges(),
          viewport,
          updated_at: new Date().toISOString(),
        })
        .eq('id', workspaceId);

      if (error) throw error;
      setSaveStatus('saved');
    } catch (err) {
      console.error('Auto-save failed:', err);
      setSaveStatus('error');
    }
  }, [workspaceId, loaded, reactFlow]);

  const debouncedSave = useCallback(() => {
    if (!loaded) return;
    setSaveStatus('unsaved');
    if (saveTimerRef.current) clearTimeout(saveTimerRef.current);
    saveTimerRef.current = setTimeout(() => {
      saveWorkspace();
    }, AUTOSAVE_DELAY);
  }, [saveWorkspace, loaded]);

  // Trigger auto-save on node/edge changes
  const handleNodesChange = useCallback(
    (changes: Parameters<typeof onNodesChange>[0]) => {
      onNodesChange(changes);
      debouncedSave();
    },
    [onNodesChange, debouncedSave]
  );

  const handleEdgesChange = useCallback(
    (changes: Parameters<typeof onEdgesChange>[0]) => {
      onEdgesChange(changes);
      debouncedSave();
    },
    [onEdgesChange, debouncedSave]
  );

  const onConnect: OnConnect = useCallback(
    (params) => {
      setEdges((eds) => addEdge({ ...params, animated: true }, eds));
      debouncedSave();
    },
    [setEdges, debouncedSave]
  );

  // Allow quick edge removal without deleting nodes.
  const onEdgeDoubleClick: EdgeMouseHandler = useCallback(
    (event, edge) => {
      event.preventDefault();
      event.stopPropagation();
      setEdges((eds) => eds.filter((e) => e.id !== edge.id));
      debouncedSave();
    },
    [setEdges, debouncedSave]
  );

  // --- Rename workspace ---
  const renameWorkspace = useCallback(
    async (newName: string) => {
      setWorkspaceName(newName);
      if (!workspaceId) return;
      await supabase
        .from('workspaces')
        .update({ name: newName, updated_at: new Date().toISOString() })
        .eq('id', workspaceId);
    },
    [workspaceId]
  );

  const statusIndicator = {
    saved: 'OK Saved',
    saving: '... Saving...',
    unsaved: '* Unsaved',
    error: 'X Save failed',
  };

  return (
    <div className="canvas-wrapper">
      <Sidebar />
      <div className="canvas-area">
        {/* Save status bar */}
        <div className="save-status-bar">
          <input
            className="workspace-name-input"
            value={workspaceName}
            onChange={(e) => setWorkspaceName(e.target.value)}
            onBlur={(e) => renameWorkspace(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') (e.target as HTMLInputElement).blur();
            }}
            spellCheck={false}
          />
          <span className={`save-status save-status-${saveStatus}`}>
            {statusIndicator[saveStatus]}
          </span>
        </div>
        <ReactFlow
          nodes={nodes}
          edges={edges}
          onNodesChange={handleNodesChange}
          onEdgesChange={handleEdgesChange}
          onConnect={onConnect}
          onEdgeDoubleClick={onEdgeDoubleClick}
          nodeTypes={nodeTypes}
          fitView
          proOptions={{ hideAttribution: true }}
          deleteKeyCode={['Delete', 'Backspace']}
          defaultEdgeOptions={{
            animated: true,
            selectable: true,
            interactionWidth: 24,
            style: { stroke: '#6366f1', strokeWidth: 2 },
          }}
          connectionLineStyle={{ stroke: '#6366f1', strokeWidth: 2 }}
          snapToGrid
          snapGrid={[16, 16]}
          elevateEdgesOnSelect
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



