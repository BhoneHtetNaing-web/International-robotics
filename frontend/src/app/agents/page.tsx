"use client";

import { FormEvent, useCallback, useEffect, useState } from "react";
import {
    Bot, Plus, Play, RefreshCw, Trash2, Activity,
    Cpu, ShieldCheck, Clock, Send, LogIn, Sparkles,
    CheckCircle2, AlertCircle, Loader2, X
} from "lucide-react";

const API =
    process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000";

type Agent = {
    id: string;
    organization: string;
    name: string;
    description: string;
    provider: string;
    model_name: string;
    system_prompt: string;
    status: string;
    execution_count: number;
};

type Execution = {
    id: string;
    agent_name: string;
    input_text: string;
    output_text: string;
    status: string;
    error_message: string;
    duration_ms: number;
};

export default function AgentStudio() {
    const [token, setToken] = useState("");
    const [username, setUsername] = useState("");
    const [password, setPassword] = useState("");
    const [authenticated, setAuthenticated] = useState(false);
    const [organizationId, setOrganizationId] = useState("");
    const [agents, setAgents] = useState<Agent[]>([]);
    const [selected, setSelected] = useState<Agent | null>(null);
    const [executions, setExecutions] = useState<Execution[]>([]);
    const [task, setTask] = useState("");
    const [result, setResult] = useState<Execution | null>(null);
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState("");
    const [showCreate, setShowCreate] = useState(false);

    const [form, setForm] = useState({
        name: "",
        description: "",
        model_name: "llama3.2",
        system_prompt:
            "You are an intelligent enterprise AI assistant. " +
            "Provide accurate, structured and professional responses.",
        temperature: "0.3",
        max_tokens: "2048",
    });

    const request = useCallback(async (
        endpoint: string,
        options: RequestInit = {}
    ) => {
        const response = await fetch(`${API}${endpoint}`, {
            ...options,
            headers: {
                "Content-Type": "application/json",
                Authorization: `Bearer ${token}`,
                ...options.headers,
            },
        });

        const data = await response.json().catch(() => ({}));

        if (!response.ok) {
            throw new Error(
                data.detail || data.error || JSON.stringify(data)
            );
        }

        return data;
    }, [token]);

    const loadAgents = useCallback(async () => {
        if (!token) return;

        try {
            const data = await request("/api/v1/agents/");
            setAgents(data.results || data);
            setError("");
        } catch (err) {
            setError(err instanceof Error ? err.message : "Loading failed");
        }
    }, [request, token]);

    const loadHistory = useCallback(async () => {
        if (!token) return;

        try {
            const data = await request("/api/v1/executions/");
            setExecutions(data.results || data);
        } catch {
            setExecutions([]);
        }
    }, [request, token]);

    useEffect(() => {
        const saved = localStorage.getItem("nexus_access_token");

        if (saved) {
            setToken(saved);
            setAuthenticated(true);
        }
    }, []);

    useEffect(() => {
        if (authenticated && token) {
            loadAgents();
            loadHistory();
        }
    }, [authenticated, token, loadAgents, loadHistory]);

    async function login(e: FormEvent) {
        e.preventDefault();
        setLoading(true);
        setError("");

        try {
            const response = await fetch(
                `${API}/api/v1/auth/token/`,
                {
                    method: "POST",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify({
                        username,
                        password,
                    }),
                }
            );

            const data = await response.json();

            if (!response.ok) {
                throw new Error("Invalid login credentials.");
            }

            localStorage.setItem("nexus_access_token", data.access);
            setToken(data.access);
            setAuthenticated(true);
        } catch (err) {
            setError(err instanceof Error ? err.message : "Login failed");
        } finally {
            setLoading(false);
        }
    }

    async function createAgent(e: FormEvent) {
        e.preventDefault();

        if (!organizationId.trim()) {
            setError("Organization UUID is required.");
            return;
        }

        setLoading(true);
        setError("");

        try {
            const agent = await request("/api/v1/agents/", {
                method: "POST",
                body: JSON.stringify({
                    organization: organizationId,
                    name: form.name,
                    description: form.description,
                    provider: "ollama",
                    model_name: form.model_name,
                    system_prompt: form.system_prompt,
                    temperature: Number(form.temperature),
                    max_tokens: Number(form.max_tokens),
                    status: "active",
                }),
            });

            setAgents((previous) => [agent, ...previous]);
            setSelected(agent);
            setShowCreate(false);
            setForm({
                name: "",
                description: "",
                model_name: "llama3.2",
                system_prompt:
                    "You are an intelligent enterprise AI assistant. " +
                    "Provide accurate, structured and professional responses.",
                temperature: "0.3",
                max_tokens: "2048",
            });
        } catch (err) {
            setError(err instanceof Error ? err.message : "Creation failed");
        } finally {
            setLoading(false);
        }
    }

    async function executeAgent() {
        if (!selected || !task.trim()) return;

        setLoading(true);
        setError("");
        setResult(null);

        try {
            const data = await request(
                `/api/v1/agents/${selected.id}/execute/`,
                {
                    method: "POST",
                    body: JSON.stringify({
                        input_text: task,
                    }),
                }
            );

            setResult(data);
            await loadHistory();
            await loadAgents();
        } catch (err) {
            setError(err instanceof Error ? err.message : "Execution failed");
            await loadHistory();
        } finally {
            setLoading(false);
        }
    }

    async function deleteAgent(agent: Agent) {
        if (!window.confirm(`Delete ${agent.name}?`)) return;

        try {
            await request(`/api/v1/agents/${agent.id}/`, {
                method: "DELETE",
            });

            setAgents((previous) =>
                previous.filter((item) => item.id !== agent.id)
            );

            if (selected?.id === agent.id) setSelected(null);
        } catch (err) {
            setError(err instanceof Error ? err.message : "Delete failed");
        }
    }

    function logout() {
        localStorage.removeItem("nexus_access_token");
        setToken("");
        setAuthenticated(false);
        setAgents([]);
        setSelected(null);
    }

    if (!authenticated) {
        return (
            <main className="flex min-h-screen items-center justify-center bg-[#080A0F] p-6 text-white">
                <form onSubmit={login}
                    className="w-full max-w-md rounded-3xl border border-white/10 bg-[#11151E] p-8">
                    <div className="mb-8 flex h-14 w-14 items-center justify-center rounded-2xl border border-[#C6A66A]/30 bg-[#C6A66A]/10">
                        <Bot className="h-7 w-7 text-[#D6B879]" />
                    </div>
                    <div className="text-xs tracking-[.2em] text-[#D6B879]">

                        NEXUS SECURITY

                    </div>

                    <h1 className="mt-3 text-3xl font-medium">Agent Studio</h1>

                    <p className="mt-2 text-sm text-white/40">

                        Authenticate to access your AI workforce.

                    </p>

                    <label className="mt-8 block text-xs text-white/60">Username</label>

                    <input required value={username}

                        onChange={(e) => setUsername(e.target.value)}

                        className="mt-2 w-full rounded-xl border border-white/10 bg-[#080A0F] p-3 text-sm outline-none focus:border-[#C6A66A]"

                    />

                    <label className="mt-5 block text-xs text-white/60">Password</label>

                    <input required type="password" value={password}

                        onChange={(e) => setPassword(e.target.value)}

                        className="mt-2 w-full rounded-xl border border-white/10 bg-[#080A0F] p-3 text-sm outline-none focus:border-[#C6A66A]"

                    />

                    {error && <p className="mt-4 text-xs text-red-400">{error}</p>}

                    <button disabled={loading}

                        className="mt-7 flex w-full items-center justify-center gap-2 rounded-xl bg-[#C6A66A] p-3.5 text-sm font-semibold text-black disabled:opacity-50">

                        {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <LogIn className="h-4 w-4" />}

                        Sign In

                    </button>

                </form>

            </main>

        );

    }

    return (

        <main className="min-h-screen bg-[#080A0F] text-white">

            <header className="sticky top-0 z-30 border-b border-white/[.07] bg-[#080A0F]/90 backdrop-blur-xl">

                <div className="mx-auto flex h-[72px] max-w-[1500px] items-center justify-between px-6 lg:px-10">

                    <a href="/" className="flex items-center gap-3">

                        <Bot className="h-7 w-7 text-[#D6B879]" />

                        <div>

                            <div className="font-semibold tracking-[.14em]">NEXUS.</div>

                            <div className="text-[9px] tracking-[.2em] text-white/40">

                                AI AGENT STUDIO

                            </div>

                        </div>

                    </a>

                    <div className="flex items-center gap-3">

                        <button onClick={loadAgents}

                            className="rounded-lg border border-white/10 p-2.5 text-white/60 hover:text-white">

                            <RefreshCw className="h-4 w-4" />

                        </button>

                        <button onClick={logout}

                            className="rounded-lg border border-white/10 px-4 py-2 text-xs text-white/60 hover:text-white">

                            Sign Out

                        </button>

                    </div>

                </div>

            </header>

            <div className="mx-auto max-w-[1500px] px-6 py-10 lg:px-10">

                <div className="flex flex-wrap items-end justify-between gap-5">

                    <div>

                        <div className="text-[10px] tracking-[.2em] text-[#D6B879]">

                            INTELLIGENT WORKFORCE MANAGEMENT

                        </div>

                        <h1 className="mt-3 text-3xl font-medium md:text-4xl">

                            AI Agent Studio

                        </h1>

                        <p className="mt-3 text-sm text-white/40">

                            Design, configure and execute your intelligent AI workers.

                        </p>

                    </div>

                    <button onClick={() => setShowCreate(true)}

                        className="flex items-center gap-2 rounded-xl bg-[#C6A66A] px-5 py-3 text-xs font-semibold text-black hover:bg-[#DFC58F]">

                        <Plus className="h-4 w-4" /> Create AI Agent

                    </button>

                </div>

                {error && (

                    <div className="mt-7 flex items-start gap-3 rounded-xl border border-red-500/20 bg-red-500/[.06] p-4 text-xs text-red-300">

                        <AlertCircle className="h-4 w-4 shrink-0" />

                        {error}

                    </div>

                )}

                <div className="mt-9 grid gap-6 xl:grid-cols-[320px_1fr]">

                    <section className="rounded-2xl border border-white/[.08] bg-[#10141D] p-5">

                        <div className="mb-5 flex items-center justify-between">

                            <h2 className="text-sm font-medium">Your AI Workers</h2>

                            <span className="text-xs text-white/35">{agents.length} Agents</span>

                        </div>

                        <label className="mb-2 block text-[10px] tracking-wider text-white/40">

                            ORGANIZATION UUID

                        </label>

                        <input value={organizationId}

                            onChange={(e) => setOrganizationId(e.target.value)}

                            placeholder="Enter organization ID"

                            className="mb-5 w-full rounded-lg border border-white/10 bg-[#080A0F] p-3 text-[11px] outline-none focus:border-[#C6A66A]"

                        />

                        <div className="space-y-3">

                            {agents.map((agent) => (

                                <button key={agent.id}

                                    onClick={() => { setSelected(agent); setResult(null); }}

                                    className={`w-full rounded-xl border p-4 text-left transition ${selected?.id === agent.id

                                            ? "border-[#C6A66A]/50 bg-[#C6A66A]/[.07]"

                                            : "border-white/[.07] bg-white/[.015] hover:border-white/20"

                                        }`}>

                                    <div className="flex items-center gap-3">

                                        <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-[#C6A66A]/10">

                                            <Bot className="h-4 w-4 text-[#D6B879]" />

                                        </div>

                                        <div className="min-w-0 flex-1">

                                            <div className="truncate text-xs font-medium">{agent.name}</div>

                                            <div className="mt-1 truncate text-[10px] text-white/35">

                                                {agent.model_name}

                                            </div>

                                        </div>

                                        <span className={`h-2 w-2 rounded-full ${agent.status === "active" ? "bg-emerald-400" : "bg-amber-400"

                                            }`} />

                                    </div>

                                </button>

                            ))}

                            {agents.length === 0 && (

                                <div className="rounded-xl border border-dashed border-white/10 p-7 text-center">

                                    <Bot className="mx-auto h-7 w-7 text-white/20" />

                                    <p className="mt-3 text-xs text-white/45">No AI agents yet</p>

                                    <p className="mt-2 text-[10px] text-white/25">

                                        Create your first AI worker.

                                    </p>

                                </div>

                            )}

                        </div>

                    </section>

                    <section className="min-w-0 space-y-6">

                        {selected ? (

                            <>

                                <div className="rounded-2xl border border-white/[.08] bg-[#10141D] p-6 md:p-8">

                                    <div className="flex flex-wrap items-center justify-between gap-4">

                                        <div className="flex items-center gap-4">

                                            <div className="flex h-14 w-14 items-center justify-center rounded-2xl border border-[#C6A66A]/20 bg-[#C6A66A]/10">

                                                <Bot className="h-7 w-7 text-[#D6B879]" />

                                            </div>

                                            <div>

                                                <h2 className="text-xl font-medium">{selected.name}</h2>

                                                <p className="mt-1 text-xs text-white/40">

                                                    {selected.description || "Enterprise AI Worker"}

                                                </p>
                                                <a href="/agents" className="text-sm text-blue-400 hover:text-blue-300">
                                                    AI Agent Studio
                                                </a>
                                            </div>

                                        </div>

                                        <button onClick={() => deleteAgent(selected)}

                                            className="rounded-lg border border-red-500/20 p-3 text-red-400 hover:bg-red-500/10">

                                            <Trash2 className="h-4 w-4" />

                                        </button>

                                    </div>

                                    <div className="mt-7 grid grid-cols-2 gap-3 md:grid-cols-3">

                                        {[

                                            { label: "PROVIDER", value: selected.provider, icon: Cpu },

                                            { label: "MODEL", value: selected.model_name, icon: Sparkles },

                                            { label: "EXECUTIONS", value: String(selected.execution_count), icon: Activity }

                                        ].map((item) => (

                                            <div key={item.label} className="rounded-xl border border-white/[.07] bg-white/[.02] p-4">

                                                <item.icon className="h-4 w-4 text-[#D6B879]" />

                                                <div className="mt-4 text-[9px] tracking-wider text-white/35">{item.label}</div>

                                                <div className="mt-2 truncate text-xs">{item.value}</div>

                                            </div>

                                        ))}

                                    </div>

                                </div>

                                <div className="rounded-2xl border border-white/[.08] bg-[#10141D] p-6 md:p-8">

                                    <div className="flex items-center gap-2">

                                        <Sparkles className="h-5 w-5 text-[#D6B879]" />

                                        <h2 className="text-base font-medium">Execute AI Task</h2>

                                    </div>

                                    <p className="mt-2 text-xs text-white/40">

                                        Submit a task to this AI worker.

                                    </p>

                                    <textarea value={task}

                                        onChange={(e) => setTask(e.target.value)}

                                        placeholder="Describe the task you want your AI worker to perform..."

                                        rows={5}

                                        className="mt-6 w-full resize-y rounded-xl border border-white/10 bg-[#080A0F] p-4 text-sm leading-6 outline-none placeholder:text-white/20 focus:border-[#C6A66A]/60"

                                    />

                                    <div className="mt-4 flex justify-end">

                                        <button disabled={loading || !task.trim()}

                                            onClick={executeAgent}

                                            className="flex items-center gap-2 rounded-xl bg-[#C6A66A] px-6 py-3 text-xs font-semibold text-black disabled:opacity-40">

                                            {loading

                                                ? <Loader2 className="h-4 w-4 animate-spin" />

                                                : <Send className="h-4 w-4" />}

                                            {loading ? "Executing..." : "Execute Task"}

                                        </button>

                                    </div>

                                    {result && (

                                        <div className="mt-7 rounded-xl border border-emerald-500/20 bg-emerald-500/[.04] p-5">

                                            <div className="flex items-center justify-between gap-3">

                                                <div className="flex items-center gap-2 text-xs text-emerald-300">

                                                    <CheckCircle2 className="h-4 w-4" />

                                                    Execution Completed

                                                </div>

                                                <span className="text-[10px] text-white/35">

                                                    {result.duration_ms} ms

                                                </span>

                                            </div>

                                            <div className="mt-5 whitespace-pre-wrap text-sm leading-7 text-white/80">

                                                {result.output_text}

                                            </div>

                                        </div>

                                    )}

                                </div>

                            </>

                        ) : (

                            <div className="flex min-h-[440px] flex-col items-center justify-center rounded-2xl border border-dashed border-white/10 bg-[#10141D]/50 p-8 text-center">

                                <Bot className="h-14 w-14 text-[#C6A66A]/40" />

                                <h2 className="mt-6 text-lg font-medium">Select an AI Worker</h2>

                                <p className="mt-3 max-w-sm text-xs leading-6 text-white/35">

                                    Select an existing agent or create a new AI worker to begin execution.

                                </p>

                            </div>

                        )}

                        <div className="rounded-2xl border border-white/[.08] bg-[#10141D] p-6">

                            <div className="flex items-center gap-2">

                                <Clock className="h-4 w-4 text-[#D6B879]" />

                                <h2 className="text-sm font-medium">Execution History</h2>

                            </div>

                            <div className="mt-5 space-y-3">

                                {executions.slice(0, 8).map((execution) => (

                                    <div key={execution.id}

                                        className="flex items-center gap-3 rounded-xl border border-white/[.06] p-4">

                                        <Activity className="h-4 w-4 shrink-0 text-[#C6A66A]" />

                                        <div className="min-w-0 flex-1">

                                            <div className="text-xs">{execution.agent_name}</div>

                                            <div className="mt-1 truncate text-[10px] text-white/35">

                                                {execution.input_text}

                                            </div>

                                        </div>

                                        <span className={`text-[10px] ${execution.status === "completed"

                                                ? "text-emerald-400"

                                                : "text-red-400"

                                            }`}>{execution.status}</span>

                                    </div>

                                ))}

                                {executions.length === 0 && (

                                    <p className="py-5 text-center text-xs text-white/30">

                                        No execution records available.

                                    </p>

                                )}

                            </div>

                        </div>

                    </section>

                </div>

            </div>

            {showCreate && (

                <div className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-black/80 p-4 backdrop-blur-sm">

                    <form onSubmit={createAgent}

                        className="my-auto w-full max-w-xl rounded-2xl border border-white/10 bg-[#11151E] p-6 md:p-8">

                        <div className="flex items-center justify-between">

                            <h2 className="text-xl font-medium">Create AI Worker</h2>

                            <button type="button" onClick={() => setShowCreate(false)}>

                                <X className="h-5 w-5 text-white/50" />

                            </button>

                        </div>

                        <div className="mt-7 space-y-5">

                            <div>

                                <label className="text-xs text-white/50">Agent Name</label>

                                <input required value={form.name}

                                    onChange={(e) => setForm({ ...form, name: e.target.value })}

                                    placeholder="e.g. Finance Intelligence Agent"

                                    className="mt-2 w-full rounded-xl border border-white/10 bg-[#080A0F] p-3 text-sm outline-none focus:border-[#C6A66A]" />

                            </div>

                            <div>

                                <label className="text-xs text-white/50">Description</label>

                                <input value={form.description}

                                    onChange={(e) => setForm({ ...form, description: e.target.value })}

                                    placeholder="Describe this AI worker's responsibility"

                                    className="mt-2 w-full rounded-xl border border-white/10 bg-[#080A0F] p-3 text-sm outline-none focus:border-[#C6A66A]" />

                            </div>

                            <div>

                                <label className="text-xs text-white/50">AI Provider</label>

                                <input readOnly value="Ollama — Local AI"

                                    className="mt-2 w-full rounded-xl border border-white/10 bg-[#080A0F] p-3 text-sm text-white/50" />

                            </div>

                            <div>

                                <label className="text-xs text-white/50">Model Name</label>

                                <input required value={form.model_name}

                                    onChange={(e) => setForm({ ...form, model_name: e.target.value })}

                                    className="mt-2 w-full rounded-xl border border-white/10 bg-[#080A0F] p-3 text-sm outline-none focus:border-[#C6A66A]" />

                            </div>

                            <div>

                                <label className="text-xs text-white/50">System Instructions</label>

                                <textarea required rows={5} value={form.system_prompt}

                                    onChange={(e) => setForm({ ...form, system_prompt: e.target.value })}

                                    className="mt-2 w-full rounded-xl border border-white/10 bg-[#080A0F] p-3 text-sm leading-6 outline-none focus:border-[#C6A66A]" />

                            </div>

                            <div className="grid grid-cols-2 gap-4">

                                <div>

                                    <label className="text-xs text-white/50">Temperature</label>

                                    <input type="number" min="0" max="2" step="0.1"

                                        value={form.temperature}

                                        onChange={(e) => setForm({ ...form, temperature: e.target.value })}

                                        className="mt-2 w-full rounded-xl border border-white/10 bg-[#080A0F] p-3 text-sm" />

                                </div>

                                <div>

                                    <label className="text-xs text-white/50">Max Tokens</label>

                                    <input type="number" min="1" max="32768"

                                        value={form.max_tokens}

                                        onChange={(e) => setForm({ ...form, max_tokens: e.target.value })}

                                        className="mt-2 w-full rounded-xl border border-white/10 bg-[#080A0F] p-3 text-sm" />

                                </div>

                            </div>

                        </div>

                        <button disabled={loading}

                            className="mt-7 flex w-full items-center justify-center gap-2 rounded-xl bg-[#C6A66A] p-4 text-sm font-semibold text-black disabled:opacity-50">

                            {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Plus className="h-4 w-4" />}

                            Create AI Worker

                        </button>

                    </form>

                </div>

            )}

        </main>

    );

}