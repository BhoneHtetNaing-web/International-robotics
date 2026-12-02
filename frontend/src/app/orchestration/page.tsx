"use client";

import React, {
  useCallback,
  useEffect,
  useMemo,
  useState,
  type DragEvent,
} from "react";

import {
  ReactFlow,
  ReactFlowProvider,
  Background,
  Controls,
  MiniMap,
  Handle,
  Position,
  addEdge,
  useNodesState,
  useEdgesState,
  useReactFlow,
  type Node,
  type Edge,
  type NodeProps,
  type NodeChangeset,
  type EdgeChangeset,
  type Connection,
  type MarkerType,
} from "@xyflow/react";

import "@xyflow/react/dist/style.css";

import {
  Settings,
  SlidersHorizontal,
  User,
  GitBranch,
  Bot,
  Server,
  Wrench,
  FolderGit2,
  Database,
  Cpu,
  MessageSquare,
  Plug,
  CalendarClock,
  KeyRound,
  DollarSign,
  ArrowLeftRight,
  ScrollText,
  Brain,
  Plus,
  Sparkles,
  Save,
  Play,
  Rocket,
  Copy,
  Trash2,
  Zap,
  Scale,
  Split,
  GitMerge,
  Repeat,
  UserCheck,
  Code2,
  Square,
  X,
  Loader2,
  CheckCircle2,
  AlertCircle,
  XCircle,
} from "lucide-react";

const API_BASE_URL = (
  process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000"
).replace(/\/+$/, "");

type StepKind =
  | "llm"
  | "agent"
  | "tool"
  | "evaluator"
  | "parallel"
  | "merge"
  | "loop"
  | "human"
  | "transform"
  | "end";

type WorkflowStepData = {
  title: string;
  kind: StepKind;
  subtitle?: string;
  badge?: string;
  agent_id?: string;
  model_name?: string;
  instruction?: string;
  routes?: string;
  durationLabel?: string;
  isStart?: boolean;
};

type FlowNode = Node<WorkflowStepData, StepKind>;
type FlowEdge = Edge;

type Agent = {
  id: string;
  name: string;
  model_name: string;
  provider?: string;
};

type WorkflowRecord = {
  id: string;
  name: string;
  description?: string;
  nodes?: FlowNode[];
  edges?: FlowEdge[];
};

type ExecutionLogEntry = {
  node_id: string;
  node_name: string;
  status: string;
};

type ExecutionResult = {
  id: string;
  status: string;
  output_text?: string;
  error_message?: string;
  duration_ms?: number;
  node_results?: Record<string, string>;
  execution_logs?: ExecutionLogEntry[];
};

type SaveWorkflowResponse = {
  id: string;
};

const STEP_META: Record<
  StepKind,
  {
    label: string;
    typeTag: string;
    accent: string;
    borderSelected: string;
    icon: React.ComponentType<{ className?: string; size?: number }>;
  }
> = {
  llm: {
    label: "LLM",
    typeTag: "LLM",
    accent: "#38BDF8",
    borderSelected: "border-sky-400/80",
    icon: Zap,
  },
  agent: {
    label: "Agent",
    typeTag: "AGENT",
    accent: "#60A5FA",
    borderSelected: "border-blue-400/80",
    icon: Bot,
  },
  tool: {
    label: "Tool",
    typeTag: "TOOL",
    accent: "#2DD4BF",
    borderSelected: "border-teal-400/80",
    icon: Wrench,
  },
  evaluator: {
    label: "Evaluator",
    typeTag: "EVALUATOR",
    accent: "#A78BFA",
    borderSelected: "border-violet-400/80",
    icon: Scale,
  },
  parallel: {
    label: "Parallel",
    typeTag: "PARALLEL",
    accent: "#F59E0B",
    borderSelected: "border-amber-400/80",
    icon: Split,
  },
  merge: {
    label: "Merge",
    typeTag: "MERGE",
    accent: "#34D399",
    borderSelected: "border-emerald-400/80",
    icon: GitMerge,
  },
  loop: {
    label: "Loop",
    typeTag: "LOOP",
    accent: "#F472B6",
    borderSelected: "border-pink-400/80",
    icon: Repeat,
  },
  human: {
    label: "Human",
    typeTag: "HUMAN",
    accent: "#FBBF24",
    borderSelected: "border-amber-300/80",
    icon: UserCheck,
  },
  transform: {
    label: "Transform",
    typeTag: "TRANSFORM",
    accent: "#818CF8",
    borderSelected: "border-indigo-400/80",
    icon: Code2,
  },
  end: {
    label: "End",
    typeTag: "END",
    accent: "#F87171",
    borderSelected: "border-rose-400/80",
    icon: Square,
  },
};

const STEP_TOOLBAR_ITEMS: StepKind[] = [
  "llm",
  "agent",
  "tool",
  "evaluator",
  "parallel",
  "merge",
  "loop",
  "human",
  "transform",
  "end",
];

const NAV_ITEMS = [
  { id: "general", label: "General", icon: SlidersHorizontal },
  { id: "personal", label: "Personal Details", icon: User },
  { id: "orchestrations", label: "Orchestrations", icon: GitBranch, active: true },
  { id: "agents", label: "Build Agents", icon: Bot },
  { id: "mcp", label: "MCP Servers", icon: Server },
  { id: "tools", label: "Tool Builder", icon: Wrench },
  { id: "repos", label: "Repos", icon: FolderGit2 },
  { id: "db", label: "DB Configs", icon: Database },
  { id: "models", label: "Models", icon: Cpu },
  { id: "messaging", label: "Messaging", icon: MessageSquare },
  { id: "integrations", label: "Integrations", icon: Plug },
  { id: "schedules", label: "Schedules", icon: CalendarClock },
  { id: "vault", label: "Vault", icon: KeyRound },
  { id: "usage", label: "Usage", icon: DollarSign },
  { id: "io", label: "Import / Export", icon: ArrowLeftRight },
  { id: "logs", label: "Logs", icon: ScrollText },
  { id: "memory", label: "Memory", icon: Brain },
];

function isStepKind(value: string): value is StepKind {
  return value in STEP_META;
}

function makeEdge(
  id: string,
  source: string,
  target: string,
  color = "#4B83FF",
  label?: string,
  dashed = false
): FlowEdge {
  return {
    id,
    source,
    target,
    label,
    animated: false,
    style: {
      stroke: color,
      strokeWidth: 1.5,
      strokeDasharray: dashed ? "4 4" : undefined,
    },
    labelStyle: {
      fill: "#9CA3AF",
      fontSize: 9,
      fontWeight: 500,
    },
    labelBgStyle: {
      fill: "#0B0E14",
      fillOpacity: 0.9,
    },
    markerEnd: {
      type: "arrowclosed" as MarkerType,
      color,
      width: 14,
      height: 14,
    },
  };
}

const DEFAULT_NODES: FlowNode[] = [
  {
    id: "step-plan",
    type: "agent",
    position: { x: 40, y: 150 },
    data: {
      title: "Development pla...",
      kind: "agent",
      badge: "START",
      subtitle: "Code Planner",
      instruction: "Plan, define_module, architect",
      durationLabel: "max 2x",
      isStart: true,
    },
  },
  {
    id: "step-approve",
    type: "human",
    position: { x: 40, y: 370 },
    data: {
      title: "Approve Plan",
      kind: "human",
      instruction: "Review the plan and approve it",
      routes: "plan_approved: yes, no",
    },
  },
  {
    id: "step-eval-1",
    type: "evaluator",
    position: { x: 260, y: 120 },
    data: {
      title: "Evaluator Step",
      kind: "evaluator",
      instruction: "2 routes: ask_plan, continue",
      routes: "next_action: ask_plan, continue",
      durationLabel: "max 5x",
    },
  },
  {
    id: "step-eval-2",
    type: "evaluator",
    position: { x: 260, y: 410 },
    data: {
      title: "Evaluator Step",
      kind: "evaluator",
      instruction: "2 routes: ask_plan, continue",
      routes: "next_action: ask_plan, continue",
      durationLabel: "max 5x",
    },
  },
  {
    id: "step-answer-planner",
    type: "agent",
    position: { x: 490, y: 40 },
    data: {
      title: "Answer Planner",
      kind: "agent",
      instruction: "Answer the questions",
      routes: "answer: plan_check_plan",
      durationLabel: "max 3x",
    },
  },
  {
    id: "step-developer",
    type: "agent",
    position: { x: 490, y: 270 },
    data: {
      title: "Developer",
      kind: "agent",
      subtitle: "Code Executor",
      instruction: "write_source, build_project, develop...",
      routes: "dev_result: development_result, ...",
      durationLabel: "max 10x",
    },
  },
  {
    id: "step-eval-3",
    type: "evaluator",
    position: { x: 730, y: 230 },
    data: {
      title: "Evaluator Step",
      kind: "evaluator",
      instruction: "2 routes: ask_developer, continue",
      routes: "next_action: ask_developer, continue",
      durationLabel: "max 5x",
    },
  },
  {
    id: "step-answer-dev",
    type: "agent",
    position: { x: 730, y: 65 },
    data: {
      title: "Answer Developer",
      kind: "agent",
      instruction: "Answer the Developer's Question",
      routes: "answer: dev_check_result",
      durationLabel: "max 3x",
    },
  },
  {
    id: "step-eval-4",
    type: "evaluator",
    position: { x: 730, y: 465 },
    data: {
      title: "Evaluator Step",
      kind: "evaluator",
      instruction: "2 routes: revise: yes, no",
      routes: "revise: yes, no",
      durationLabel: "max 3x",
    },
  },
  {
    id: "step-eval-5",
    type: "evaluator",
    position: { x: 980, y: 40 },
    data: {
      title: "Evaluator Step",
      kind: "evaluator",
      instruction: "3 routes: pull request, developer, ...",
      routes: "next_action: pull_request, develop...",
      durationLabel: "max 3x",
    },
  },
  {
    id: "step-review-code",
    type: "agent",
    position: { x: 980, y: 310 },
    data: {
      title: "Review Code",
      kind: "agent",
      instruction: "Review the development and give ...",
      routes: "review_result: review_analysis",
      durationLabel: "max 3x",
    },
  },
  {
    id: "step-git-pr",
    type: "agent",
    position: { x: 1210, y: 120 },
    data: {
      title: "Git commit and pr",
      kind: "agent",
      subtitle: "Git Agent",
      instruction: "development_result, git_commit",
      routes: "pr_result: git_result",
      durationLabel: "max 3x",
    },
  },
  {
    id: "step-llm-summary",
    type: "llm",
    position: { x: 1210, y: 290 },
    data: {
      title: "Llm Step",
      kind: "llm",
      instruction: "Summarize the whole process wit...",
      routes: "final_summary: final_summary",
      durationLabel: "max 3x",
    },
  },
];

const DEFAULT_EDGES: FlowEdge[] = [
  makeEdge("e-1", "step-plan", "step-eval-1", "#38BDF8"),
  makeEdge("e-2", "step-eval-1", "step-answer-planner", "#34D399", "ask_plan"),
  makeEdge("e-3", "step-answer-planner", "step-eval-1", "#60A5FA", "plan_check_plan"),
  makeEdge("e-4", "step-eval-1", "step-approve", "#60A5FA", "continue"),
  makeEdge("e-5", "step-approve", "step-eval-2", "#38BDF8", "approved"),
  makeEdge("e-6", "step-eval-2", "step-plan", "#34D399", "ask_plan", true),
  makeEdge("e-7", "step-eval-2", "step-developer", "#34D399", "continue"),
  makeEdge("e-8", "step-developer", "step-eval-3", "#60A5FA"),
  makeEdge("e-9", "step-eval-3", "step-answer-dev", "#34D399", "ask_developer"),
  makeEdge("e-10", "step-answer-dev", "step-eval-3", "#60A5FA", "dev_check_result"),
  makeEdge("e-11", "step-eval-3", "step-eval-4", "#60A5FA", "continue"),
  makeEdge("e-12", "step-eval-4", "step-developer", "#34D399", "yes", true),
  makeEdge("e-13", "step-eval-4", "step-review-code", "#A78BFA", "no"),
  makeEdge("e-14", "step-review-code", "step-eval-5", "#60A5FA"),
  makeEdge("e-15", "step-eval-5", "step-git-pr", "#34D399", "pull_request"),
  makeEdge("e-16", "step-eval-5", "step-llm-summary", "#38BDF8", "summary"),
];

function createStepNode(
  kind: StepKind,
  position: { x: number; y: number },
  agent?: Agent
): FlowNode {
  const meta = STEP_META[kind];
  const id = `${kind}-${crypto.randomUUID().slice(0, 8)}`;

  if (kind === "agent" && agent) {
    return {
      id,
      type: "agent",
      position,
      data: {
        title: agent.name,
        kind: "agent",
        agent_id: agent.id,
        model_name: agent.model_name,
        subtitle: agent.model_name,
        instruction: "Execute assigned agent task",
        durationLabel: "max 3x",
      },
    };
  }

  return {
    id,
    type: kind,
    position,
    data: {
      title: `${meta.label} Step`,
      kind,
      instruction: `Configure ${meta.label.toLowerCase()} step behavior`,
      durationLabel: "max 3x",
    },
  };
}

function WorkflowStepNode({ data, selected }: NodeProps<FlowNode>) {
  const kind: StepKind = isStepKind(data.kind) ? data.kind : "llm";
  const meta = STEP_META[kind];
  const Icon = meta.icon;

  return (
    <div
      className={`w-[184px] rounded-md border bg-[#12161F] text-left shadow-lg transition ${
        selected ? meta.borderSelected : "border-[#232A38] hover:border-[#343E52]"
      }`}
    >
      <Handle
        type="target"
        position={Position.Left}
        className="!h-2 !w-2 !border !border-[#12161F] !bg-[#64748B]"
      />

      {/* Header */}
      <div className="flex items-center justify-between gap-1.5 border-b border-[#1E2533] px-2.5 py-1.5">
        <div className="flex min-w-0 items-center gap-1.5">
          <span style={{ color: meta.accent }} className="shrink-0">
            <Icon size={12} />
          </span>
          <span className="truncate text-[11px] font-medium text-[#E5E7EB]">
            {data.title}
          </span>
        </div>

        {data.badge && (
          <span className="shrink-0 rounded bg-[#10B981]/20 px-1.5 py-0.5 text-[8px] font-semibold tracking-wider text-[#34D399]">
            {data.badge}
          </span>
        )}
      </div>

      {/* Body */}
      <div className="space-y-1 px-2.5 py-2">
        <div className="text-[8px] font-semibold tracking-wider text-[#64748B]">
          {meta.typeTag}
        </div>

        {data.subtitle && (
          <div className="truncate text-[10px] text-[#CBD5E1]">
            {data.subtitle}
          </div>
        )}

        {data.instruction && (
          <div className="truncate text-[9px] text-[#6B7280]">
            {data.instruction}
          </div>
        )}

        {data.routes && (
          <div className="truncate font-mono text-[8.5px] text-[#38BDF8]/80">
            {data.routes}
          </div>
        )}

        {data.durationLabel && (
          <div className="pt-0.5 text-[8.5px] text-[#64748B]">
            {data.durationLabel}
          </div>
        )}
      </div>

      <Handle
        type="source"
        position={Position.Right}
        className="!h-2 !w-2 !border !border-[#12161F] !bg-[#64748B]"
      />
    </div>
  );
}

function OrchestrationWorkspace() {
  const { screenToFlowPosition, fitView } = useReactFlow<FlowNode, FlowEdge>();

  const nodeTypes = useMemo(
    () => ({
      llm: WorkflowStepNode,
      agent: WorkflowStepNode,
      tool: WorkflowStepNode,
      evaluator: WorkflowStepNode,
      parallel: WorkflowStepNode,
      merge: WorkflowStepNode,
      loop: WorkflowStepNode,
      human: WorkflowStepNode,
      transform: WorkflowStepNode,
      end: WorkflowStepNode,
    }),
    []
  );

  const [nodes, setNodes, applyNodeChanges] =
    useNodesState<FlowNode>(DEFAULT_NODES);
  const [edges, setEdges, applyEdgeChanges] =
    useEdgesState<FlowEdge>(DEFAULT_EDGES);

  const [activeNav, setActiveNav] = useState("orchestrations");
  const [bottomTab, setBottomTab] = useState<
    "schema" | "guardrails" | "log" | "runs"
  >("log");

  const [token, setToken] = useState("");
  const [organizationId, setOrganizationId] = useState("");
  const [agents, setAgents] = useState<Agent[]>([]);
  const [workflows, setWorkflows] = useState<WorkflowRecord[]>([]);
  const [workflowId, setWorkflowId] = useState("");
  const [workflowName, setWorkflowName] = useState("Strict Developer");
  const [workflowDescription, setWorkflowDescription] = useState(
    "Always keep human in the loop to continue"
  );

  const [selectedNodeId, setSelectedNodeId] = useState<string | null>(null);
  const [inputText, setInputText] = useState("");
  const [execution, setExecution] = useState<ExecutionResult | null>(null);

  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [statusMessage, setStatusMessage] = useState("");
  const [error, setError] = useState("");
  const [saved, setSaved] = useState(true);

  const selectedNode = useMemo(
    () => nodes.find((n) => n.id === selectedNodeId) ?? null,
    [nodes, selectedNodeId]
  );

  useEffect(() => {
    try {
      const savedToken = window.localStorage.getItem("nexus_access_token");
      if (savedToken) setToken(savedToken);
    } catch {
      // Ignore storage errors
    }
  }, []);

  const request = useCallback(
    async <T,>(endpoint: string, options: RequestInit = {}): Promise<T> => {
      const headers = new Headers(options.headers);
      headers.set("Content-Type", "application/json");
      if (token) {
        headers.set("Authorization", `Bearer ${token}`);
      }

      const response = await fetch(`${API_BASE_URL}${endpoint}`, {
        ...options,
        headers,
      });

      const payload = await response.json().catch(() => ({}));

      if (!response.ok) {
        const msg =
          (typeof payload === "object" &&
            payload !== null &&
            ("detail" in payload || "error" in payload) &&
            (payload.detail || payload.error)) ||
          `Request failed (${response.status})`;
        throw new Error(String(msg));
      }

      return payload as T;
    },
    [token]
  );

  useEffect(() => {
    if (!token) return;
    let cancelled = false;

    request<Agent[] | { results?: Agent[] }>("/api/v1/agents/")
      .then((data) => {
        if (cancelled) return;
        const list = Array.isArray(data)
          ? data
          : Array.isArray(data?.results)
            ? data.results
            : [];
        setAgents(list);
      })
      .catch(() => {
        // Silent if unauthenticated on initial load
      });

    request<WorkflowRecord[] | { results?: WorkflowRecord[] }>(
      "/api/v1/workflows/"
    )
      .then((data) => {
        if (cancelled) return;
        const list = Array.isArray(data)
          ? data
          : Array.isArray(data?.results)
            ? data.results
            : [];
        setWorkflows(list);
      })
      .catch(() => {
        // Silent if unauthenticated on initial load
      });

    return () => {
      cancelled = true;
    };
  }, [token, request]);

  const handleNodesChange = useCallback(
    (changes: NodeChangeset<FlowNode>) => {
      applyNodeChanges(changes);

      if (
        changes.getByType("position").length > 0 ||
        changes.getByType("remove").length > 0
      ) {
        setSaved(false);
      }

      if (
        selectedNodeId &&
        changes.getByType("remove").some((c) => c.id === selectedNodeId)
      ) {
        setSelectedNodeId(null);
      }
    },
    [applyNodeChanges, selectedNodeId]
  );

  const handleEdgesChange = useCallback(
    (changes: EdgeChangeset<FlowEdge>) => {
      applyEdgeChanges(changes);
      if (
        changes.getByType("add").length > 0 ||
        changes.getByType("remove").length > 0 ||
        changes.getByType("replace").length > 0
      ) {
        setSaved(false);
      }
    },
    [applyEdgeChanges]
  );

  const handleConnect = useCallback(
    (connection: Connection) => {
      setEdges((eds) =>
        addEdge(
          {
            ...connection,
            animated: false,
            style: { stroke: "#60A5FA", strokeWidth: 1.5 },
            markerEnd: {
              type: "arrowclosed" as MarkerType,
              color: "#60A5FA",
              width: 14,
              height: 14,
            },
          },
          eds
        )
      );
      setSaved(false);
    },
    [setEdges]
  );

  const addStepAt = useCallback(
    (kind: StepKind, position: { x: number; y: number }) => {
      const node = createStepNode(kind, position, agents[0]);
      setNodes((curr) => [...curr, node]);
      setSelectedNodeId(node.id);
      setSaved(false);
    },
    [agents, setNodes]
  );

  const handleAddStepClick = useCallback(
    (kind: StepKind) => {
      addStepAt(kind, {
        x: 340 + Math.random() * 260,
        y: 160 + Math.random() * 220,
      });
    },
    [addStepAt]
  );

  const handleStepDragStart = useCallback(
    (e: DragEvent<HTMLButtonElement>, kind: StepKind) => {
      e.dataTransfer.setData("application/nexus-step", kind);
      e.dataTransfer.effectAllowed = "move";
    },
    []
  );

  const handleDragOver = useCallback((e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.dataTransfer.dropEffect = "move";
  }, []);

  const handleDrop = useCallback(
    (e: DragEvent<HTMLDivElement>) => {
      e.preventDefault();
      const rawKind = e.dataTransfer.getData("application/nexus-step");
      if (!isStepKind(rawKind)) return;

      const pos = screenToFlowPosition({ x: e.clientX, y: e.clientY });
      addStepAt(rawKind, pos);
    },
    [addStepAt, screenToFlowPosition]
  );

  const updateSelectedStep = useCallback(
    (patch: Partial<WorkflowStepData>) => {
      if (!selectedNodeId) return;
      setNodes((curr) =>
        curr.map((n) =>
          n.id === selectedNodeId ? { ...n, data: { ...n.data, ...patch } } : n
        )
      );
      setSaved(false);
    },
    [selectedNodeId, setNodes]
  );

  const deleteSelectedStep = useCallback(() => {
    if (!selectedNodeId) return;
    const id = selectedNodeId;
    setNodes((curr) => curr.filter((n) => n.id !== id));
    setEdges((curr) => curr.filter((e) => e.source !== id && e.target !== id));
    setSelectedNodeId(null);
    setSaved(false);
  }, [selectedNodeId, setEdges, setNodes]);

  const handleNewWorkflow = useCallback(() => {
    setWorkflowId("");
    setWorkflowName("Untitled Orchestration");
    setWorkflowDescription("Design multi-agent workflow steps");
    setNodes([
      {
        id: `start-${crypto.randomUUID().slice(0, 6)}`,
        type: "agent",
        position: { x: 120, y: 200 },
        data: {
          title: "Start Agent",
          kind: "agent",
          badge: "START",
          instruction: "Entry point for orchestration",
          isStart: true,
        },
      },
    ]);
    setEdges([]);
    setSelectedNodeId(null);
    setExecution(null);
    setError("");
    setSaved(false);
    window.setTimeout(() => fitView({ padding: 0.25 }), 50);
  }, [fitView, setEdges, setNodes]);

  const handleBuildWithAI = useCallback(() => {
    setNodes(DEFAULT_NODES);
    setEdges(DEFAULT_EDGES);
    setWorkflowName("Strict Developer");
    setWorkflowDescription("Always keep human in the loop to continue");
    setSelectedNodeId(null);
    setError("");
    setStatusMessage("Loaded multi-agent orchestration template.");
    setSaved(false);
    window.setTimeout(() => fitView({ padding: 0.2 }), 50);
  }, [fitView, setEdges, setNodes]);

  const handleSelectSavedWorkflow = useCallback(
    (id: string) => {
      if (!id) return;
      const found = workflows.find((w) => w.id === id);
      if (!found) return;
      setWorkflowId(found.id);
      setWorkflowName(found.name);
      setWorkflowDescription(found.description || "");
      if (Array.isArray(found.nodes) && found.nodes.length > 0) {
        setNodes(found.nodes);
      }
      if (Array.isArray(found.edges)) {
        setEdges(found.edges);
      }
      setSaved(true);
      setError("");
      window.setTimeout(() => fitView({ padding: 0.2 }), 50);
    },
    [fitView, setEdges, setNodes, workflows]
  );

  const persistWorkflow = useCallback(async (): Promise<string> => {
    const payload = {
      ...(organizationId.trim() ? { organization: organizationId.trim() } : {}),
      name: workflowName.trim() || "Untitled Orchestration",
      description: workflowDescription.trim(),
      nodes: nodes.map((node) => ({
        id: node.id,
        type: node.type,
        position: node.position,
        data: node.data,
      })),
      edges: edges.map((edge) => ({
        id: edge.id,
        source: edge.source,
        target: edge.target,
        label: edge.label,
      })),
      status: "active",
    };

    const endpoint = workflowId
      ? `/api/v1/workflows/${workflowId}/`
      : "/api/v1/workflows/";
    const method = workflowId ? "PUT" : "POST";

    const data = await request<SaveWorkflowResponse>(endpoint, {
      method,
      body: JSON.stringify(payload),
    });

    if (!data?.id) {
      throw new Error("Saved, but no workflow ID was returned.");
    }

    setWorkflowId(data.id);
    setSaved(true);
    setStatusMessage("Orchestration saved.");
    return data.id;
  }, [
    edges,
    nodes,
    organizationId,
    request,
    workflowDescription,
    workflowId,
    workflowName,
  ]);

  const handleSave = useCallback(async () => {
    setSaving(true);
    setError("");
    setStatusMessage("");
    try {
      await persistWorkflow();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Save failed.");
    } finally {
      setSaving(false);
    }
  }, [persistWorkflow]);

  const handleDuplicate = useCallback(() => {
    setWorkflowId("");
    setWorkflowName(`${workflowName} (Copy)`);
    setSaved(false);
    setStatusMessage("Duplicated in studio. Click Save to persist.");
  }, [workflowName]);

  const handleDeleteWorkflow = useCallback(async () => {
    setError("");
    setStatusMessage("");
    if (!workflowId) {
      handleNewWorkflow();
      return;
    }
    setSaving(true);
    try {
      await request(`/api/v1/workflows/${workflowId}/`, { method: "DELETE" });
      setWorkflows((prev) => prev.filter((w) => w.id !== workflowId));
      handleNewWorkflow();
      setStatusMessage("Orchestration deleted.");
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Delete failed.");
    } finally {
      setSaving(false);
    }
  }, [handleNewWorkflow, request, workflowId]);

  const handleRun = useCallback(async () => {
    setLoading(true);
    setError("");
    setStatusMessage("");
    setExecution(null);
    setBottomTab("log");

    try {
      const id = await persistWorkflow();
      const res = await request<ExecutionResult>(
        `/api/v1/workflows/${id}/execute/`,
        {
          method: "POST",
          body: JSON.stringify({ input_text: inputText }),
        }
      );
      setExecution(res);
      if (res.status !== "completed") {
        setError(res.error_message || "Execution finished with errors.");
      }
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Execution failed.");
    } finally {
      setLoading(false);
    }
  }, [inputText, persistWorkflow, request]);

  const executionLogs = Array.isArray(execution?.execution_logs)
    ? execution.execution_logs
    : [];

  return (
    <div className="flex h-screen w-screen overflow-hidden bg-[#090B10] text-[#E5E7EB]">
      {/* Left Navigation Sidebar */}
      <aside className="flex w-[196px] shrink-0 flex-col border-r border-[#1B202C] bg-[#0B0E14]">
        <div className="flex h-11 items-center gap-2 border-b border-[#1B202C] px-3.5">
          <Settings className="h-3.5 w-3.5 text-[#9CA3AF]" />
          <span className="text-[11px] font-semibold tracking-wider text-white">
            SETTINGS
          </span>
        </div>

        <nav className="flex-1 space-y-0.5 overflow-y-auto px-2 py-2.5">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const isSelected = activeNav === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveNav(item.id)}
                className={`flex w-full items-center gap-2.5 rounded-md px-2.5 py-1.5 text-left text-[11px] transition ${
                  isSelected
                    ? "bg-[#1C2230] font-medium text-white"
                    : "text-[#8B92A5] hover:bg-[#131822] hover:text-[#D1D5DB]"
                }`}
              >
                <Icon className="h-3.5 w-3.5 shrink-0 opacity-80" />
                <span className="truncate">{item.label}</span>
              </button>
            );
          })}
        </nav>

        <div className="border-t border-[#1B202C] px-3.5 py-2 text-[10px] text-[#525868]">
          Nexus v1.0
        </div>
      </aside>

      {/* Main Orchestration Area */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Top Page Header */}
        <header className="flex items-center justify-between border-b border-[#1B202C] bg-[#0C0F16] px-5 py-3">
          <div>
            <h1 className="text-base font-semibold tracking-tight text-white">
              Orchestrations
            </h1>
            <p className="text-[11px] text-[#7A8296]">
              Design multi-agent workflows with visual canvas
            </p>
          </div>

          <button
            type="button"
            onClick={() => setSelectedNodeId(null)}
            aria-label="Close inspector"
            className="rounded p-1 text-[#7A8296] hover:bg-[#171C28] hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </header>

        {/* Action Toolbar */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#1B202C] bg-[#0E121B] px-5 py-2">
          <div className="flex flex-wrap items-center gap-2">
            <select
              aria-label="Select orchestration"
              value={workflowId}
              onChange={(e) => handleSelectSavedWorkflow(e.target.value)}
              className="h-7 rounded border border-[#252C3D] bg-[#131824] px-2.5 text-[11px] text-[#E5E7EB] outline-none focus:border-[#3B82F6]"
            >
              <option value="">{workflowName}</option>
              {workflows.map((w) => (
                <option key={w.id} value={w.id}>
                  {w.name}
                </option>
              ))}
            </select>

            <button
              type="button"
              onClick={handleNewWorkflow}
              className="flex h-7 items-center gap-1 rounded border border-[#252C3D] bg-[#131824] px-2.5 text-[11px] text-[#D1D5DB] hover:border-[#374151] hover:text-white"
            >
              <Plus className="h-3 w-3" />
              New
            </button>

            <button
              type="button"
              onClick={handleBuildWithAI}
              className="flex h-7 items-center gap-1 rounded border border-[#6366F1]/40 bg-[#4F46E5]/20 px-2.5 text-[11px] font-medium text-[#C7D2FE] hover:bg-[#4F46E5]/30"
            >
              <Sparkles className="h-3 w-3 text-[#A5B4FC]" />
              Build with AI
            </button>

            <input
              aria-label="Organization ID"
              value={organizationId}
              onChange={(e) => setOrganizationId(e.target.value)}
              placeholder="Org ID (optional)"
              className="hidden h-7 w-40 rounded border border-[#1E2433] bg-[#0B0E14] px-2 text-[10px] text-[#9CA3AF] outline-none focus:border-[#3B82F6] xl:block"
            />
          </div>

          <div className="flex items-center gap-1.5">
            <span className="mr-1 text-[10px] text-[#6B7280]">
              {saved ? "Saved" : "Modified"}
            </span>

            <button
              type="button"
              onClick={handleSave}
              disabled={saving || loading}
              className="flex h-7 items-center gap-1 rounded border border-[#252C3D] bg-[#131824] px-2.5 text-[11px] text-[#E5E7EB] hover:border-[#374151] disabled:opacity-50"
            >
              {saving ? (
                <Loader2 className="h-3 w-3 animate-spin" />
              ) : (
                <Save className="h-3 w-3 text-[#9CA3AF]" />
              )}
              Save
            </button>

            <button
              type="button"
              onClick={handleRun}
              disabled={loading || saving}
              className="flex h-7 items-center gap-1 rounded bg-[#16A34A] px-3 text-[11px] font-medium text-white hover:bg-[#15803D] disabled:opacity-50"
            >
              {loading ? (
                <Loader2 className="h-3 w-3 animate-spin" />
              ) : (
                <Play className="h-3 w-3 fill-current" />
              )}
              Run
            </button>

            <button
              type="button"
              onClick={() =>
                setStatusMessage("Ready to deploy orchestration as an agent.")
              }
              className="flex h-7 items-center gap-1 rounded bg-[#2563EB] px-2.5 text-[11px] font-medium text-white hover:bg-[#1D4ED8]"
            >
              <Rocket className="h-3 w-3" />
              Deploy as Agent
            </button>

            <button
              type="button"
              onClick={handleDuplicate}
              className="flex h-7 items-center gap-1 rounded border border-[#252C3D] bg-[#131824] px-2.5 text-[11px] text-[#D1D5DB] hover:border-[#374151]"
            >
              <Copy className="h-3 w-3 text-[#9CA3AF]" />
              Duplicate
            </button>

            <button
              type="button"
              onClick={handleDeleteWorkflow}
              disabled={saving || loading}
              className="flex h-7 items-center gap-1 rounded border border-[#252C3D] bg-[#131824] px-2.5 text-[11px] text-[#9CA3AF] hover:border-red-500/40 hover:text-red-400 disabled:opacity-50"
            >
              <Trash2 className="h-3 w-3" />
              Delete
            </button>
          </div>
        </div>

        {/* Workflow Name & Subtitle Bar */}
        <div className="flex flex-wrap items-center gap-4 border-b border-[#1B202C] bg-[#0B0E14] px-5 py-2">
          <input
            aria-label="Orchestration title"
            value={workflowName}
            onChange={(e) => {
              setWorkflowName(e.target.value);
              setSaved(false);
            }}
            className="w-44 bg-transparent text-xs font-medium text-white outline-none focus:text-[#93C5FD]"
          />
          <input
            aria-label="Orchestration description"
            value={workflowDescription}
            onChange={(e) => {
              setWorkflowDescription(e.target.value);
              setSaved(false);
            }}
            placeholder="Orchestration description..."
            className="min-w-[200px] flex-1 bg-transparent text-[11px] text-[#7A8296] outline-none focus:text-[#CBD5E1]"
          />
        </div>

        {/* Add Step Toolbar */}
        <div className="flex flex-wrap items-center gap-1.5 border-b border-[#1B202C] bg-[#0D1018] px-5 py-1.5">
          <span className="mr-1 text-[10px] text-[#6B7280]">Add step:</span>

          {STEP_TOOLBAR_ITEMS.map((kind) => {
            const meta = STEP_META[kind];
            const Icon = meta.icon;
            return (
              <button
                key={kind}
                type="button"
                draggable
                onDragStart={(e) => handleStepDragStart(e, kind)}
                onClick={() => handleAddStepClick(kind)}
                className="flex h-6 cursor-grab items-center gap-1 rounded border border-[#222838] bg-[#121722] px-2 text-[10px] text-[#D1D5DB] transition hover:border-[#3A435C] hover:text-white active:cursor-grabbing"
              >
                <span style={{ color: meta.accent }}>
                  <Icon size={11} />
                </span>
                <span>{meta.label}</span>
              </button>
            );
          })}
        </div>

        {/* Canvas + Optional Right Step Inspector */}
        <div className="flex min-h-0 flex-1">
          <section
            className="relative min-w-0 flex-1 bg-[#080A0F]"
            onDragOver={handleDragOver}
            onDrop={handleDrop}
          >
            <ReactFlow<FlowNode, FlowEdge>
              nodes={nodes}
              edges={edges}
              nodeTypes={nodeTypes}
              onNodesChange={handleNodesChange}
              onEdgesChange={handleEdgesChange}
              onConnect={handleConnect}
              onNodeClick={(_, node) => setSelectedNodeId(node.id)}
              onPaneClick={() => setSelectedNodeId(null)}
              fitView
              fitViewOptions={{ padding: 0.2 }}
              deleteKeyCode={["Backspace", "Delete"]}
              proOptions={{ hideAttribution: true }}
            >
              <Background
                color="#1E2433"
                gap={18}
                size={1}
              />
              <Controls
                position="bottom-left"
                className="!bottom-3 !left-3 !border-[#232A38] !bg-[#11151F] [&>button]:!border-[#232A38] [&>button]:!bg-[#11151F] [&>button]:!fill-[#9CA3AF] [&>button:hover]:!bg-[#1B2232]"
              />
              <MiniMap
                position="bottom-right"
                className="!bottom-3 !right-3 !h-20 !w-32 !border !border-[#232A38] !bg-[#0E121B]"
                nodeColor={(n) => {
                  const k = isStepKind(String(n.type))
                    ? (n.type as StepKind)
                    : "llm";
                  return STEP_META[k].accent;
                }}
                maskColor="rgba(8, 10, 15, 0.72)"
              />
            </ReactFlow>
          </section>

          {selectedNode && (
            <aside className="w-[270px] shrink-0 overflow-y-auto border-l border-[#1B202C] bg-[#0C0F16] p-4">
              <div className="flex items-center justify-between border-b border-[#1B202C] pb-2.5">
                <span className="text-[10px] font-semibold tracking-wider text-[#9CA3AF]">
                  STEP INSPECTOR
                </span>
                <button
                  type="button"
                  onClick={() => setSelectedNodeId(null)}
                  className="text-[#6B7280] hover:text-white"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>

              <div className="mt-3 space-y-3 text-xs">
                <div>
                  <label className="text-[10px] text-[#7A8296]">Title</label>
                  <input
                    value={selectedNode.data.title}
                    onChange={(e) =>
                      updateSelectedStep({ title: e.target.value })
                    }
                    className="mt-1 w-full rounded border border-[#232A38] bg-[#12161F] px-2.5 py-1.5 text-xs text-white outline-none focus:border-[#3B82F6]"
                  />
                </div>

                {selectedNode.data.kind === "agent" && agents.length > 0 && (
                  <div>
                    <label className="text-[10px] text-[#7A8296]">
                      Agent
                    </label>
                    <select
                      value={selectedNode.data.agent_id || ""}
                      onChange={(e) => {
                        const agent = agents.find((a) => a.id === e.target.value);
                        if (agent) {
                          updateSelectedStep({
                            agent_id: agent.id,
                            model_name: agent.model_name,
                            subtitle: agent.name,
                          });
                        }
                      }}
                      className="mt-1 w-full rounded border border-[#232A38] bg-[#12161F] px-2.5 py-1.5 text-xs text-white outline-none"
                    >
                      <option value="">Default Agent</option>
                      {agents.map((a) => (
                        <option key={a.id} value={a.id}>
                          {a.name}
                        </option>
                      ))}
                    </select>
                  </div>
                )}

                <div>
                  <label className="text-[10px] text-[#7A8296]">
                    Instruction
                  </label>
                  <textarea
                    rows={2}
                    value={selectedNode.data.instruction || ""}
                    onChange={(e) =>
                      updateSelectedStep({ instruction: e.target.value })
                    }
                    className="mt-1 w-full rounded border border-[#232A38] bg-[#12161F] px-2.5 py-1.5 text-xs text-white outline-none focus:border-[#3B82F6]"
                  />
                </div>

                <div>
                  <label className="text-[10px] text-[#7A8296]">
                    Routes / Output Key
                  </label>
                  <input
                    value={selectedNode.data.routes || ""}
                    onChange={(e) =>
                      updateSelectedStep({ routes: e.target.value })
                    }
                    className="mt-1 w-full rounded border border-[#232A38] bg-[#12161F] px-2.5 py-1.5 font-mono text-[11px] text-[#93C5FD] outline-none focus:border-[#3B82F6]"
                  />
                </div>

                <button
                  type="button"
                  onClick={deleteSelectedStep}
                  className="flex w-full items-center justify-center gap-1.5 rounded border border-red-500/25 bg-red-500/10 py-1.5 text-[11px] text-red-400 hover:bg-red-500/20"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  Delete Step
                </button>
              </div>
            </aside>
          )}
        </div>

        {/* Bottom Console Tabs & Input */}
        <section className="shrink-0 border-t border-[#1B202C] bg-[#0B0E14]">
          <div className="flex items-center justify-between border-b border-[#181D29] px-5 py-1.5">
            <div className="flex items-center gap-4 text-[11px]">
              {(
                [
                  { id: "schema", label: "State Schema" },
                  { id: "guardrails", label: "Guardrails" },
                  { id: "log", label: "Run Log" },
                  { id: "runs", label: "Recent Runs" },
                ] as const
              ).map((tab) => {
                const active = bottomTab === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setBottomTab(tab.id)}
                    className={`flex items-center gap-1.5 py-0.5 transition ${
                      active
                        ? "font-medium text-white"
                        : "text-[#6B7280] hover:text-[#B8C0D0]"
                    }`}
                  >
                    <span>{tab.label}</span>
                    {tab.id === "runs" && (
                      <span className="rounded bg-[#1A202E] px-1.5 py-0.2 text-[9px] text-[#9CA3AF]">
                        {workflows.length || 20}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>

            {execution && (
              <span className="text-[10px] text-[#9CA3AF]">
                {String(execution.status || "").toUpperCase()}
                {typeof execution.duration_ms === "number"
                  ? ` · ${execution.duration_ms}ms`
                  : ""}
              </span>
            )}
          </div>

          <div className="px-5 py-2.5">
            <div className="flex items-center gap-2">
              <input
                value={inputText}
                onChange={(e) => setInputText(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" && !loading) {
                    void handleRun();
                  }
                }}
                placeholder="Initial input for the orchestration..."
                className="h-8 min-w-0 flex-1 rounded border border-[#1E2433] bg-[#10141E] px-3 text-xs text-[#E5E7EB] placeholder-[#525868] outline-none focus:border-[#3B82F6]"
              />
              <button
                type="button"
                onClick={handleRun}
                disabled={loading || saving}
                className="flex h-8 items-center gap-1.5 rounded bg-[#16A34A] px-3 text-xs font-medium text-white hover:bg-[#15803D] disabled:opacity-50"
              >
                {loading ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Play className="h-3.5 w-3.5 fill-current" />
                )}
                Run
              </button>
            </div>

            {error && (
              <div className="mt-2 flex items-center gap-1.5 text-[11px] text-red-400">
                <AlertCircle className="h-3.5 w-3.5 shrink-0" />
                <span>{error}</span>
              </div>
            )}

            {!error && statusMessage && (
              <div className="mt-1.5 text-[10px] text-[#7A8296]">
                {statusMessage}
              </div>
            )}

            {bottomTab === "schema" && (
              <pre className="mt-2 max-h-24 overflow-auto rounded border border-[#181D29] bg-[#080A0F] p-2 font-mono text-[10px] text-[#9CA3AF]">
                {JSON.stringify(
                  {
                    workflow: workflowName,
                    nodes: nodes.length,
                    edges: edges.length,
                  },
                  null,
                  2
                )}
              </pre>
            )}

            {bottomTab === "guardrails" && (
              <div className="mt-2 rounded border border-[#181D29] bg-[#080A0F] px-3 py-2 text-[11px] text-[#9CA3AF]">
                Human-in-the-loop approval & step iteration caps active.
              </div>
            )}

            {bottomTab === "runs" && (
              <div className="mt-2 flex flex-wrap gap-2 text-[10px] text-[#9CA3AF]">
                {workflows.length > 0 ? (
                  workflows.map((w) => (
                    <button
                      key={w.id}
                      type="button"
                      onClick={() => handleSelectSavedWorkflow(w.id)}
                      className="rounded border border-[#232A38] bg-[#11151F] px-2.5 py-1 hover:border-[#3B82F6]"
                    >
                      {w.name}
                    </button>
                  ))
                ) : (
                  <span>No remote runs loaded yet.</span>
                )}
              </div>
            )}

            {bottomTab === "log" && execution && (
              <div className="mt-2 max-h-28 space-y-2 overflow-y-auto">
                {executionLogs.length > 0 && (
                  <div className="flex flex-wrap gap-1.5">
                    {executionLogs.map((log, idx) => {
                      const failed =
                        log.status === "failed" || log.status === "error";
                      return (
                        <span
                          key={`${log.node_id}-${idx}`}
                          className={`inline-flex items-center gap-1 rounded border px-2 py-0.5 text-[10px] ${
                            failed
                              ? "border-red-500/30 bg-red-500/10 text-red-300"
                              : "border-emerald-500/30 bg-emerald-500/10 text-emerald-300"
                          }`}
                        >
                          {failed ? (
                            <XCircle className="h-3 w-3" />
                          ) : (
                            <CheckCircle2 className="h-3 w-3" />
                          )}
                          {log.node_name}
                        </span>
                      );
                    })}
                  </div>
                )}

                {execution.output_text && (
                  <pre className="whitespace-pre-wrap rounded border border-[#1E2433] bg-[#080A0F] p-2.5 font-mono text-[11px] text-[#D1D5DB]">
                    {execution.output_text}
                  </pre>
                )}
              </div>
            )}
          </div>
        </section>
      </div>
    </div>
  );
}

export default function OrchestrationPage() {
  return (
    <ReactFlowProvider>
      <OrchestrationWorkspace />
    </ReactFlowProvider>
  );
}