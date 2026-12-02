"use client";

import { FormEvent, useEffect, useState } from "react";
import Link from "next/link";
import { ArrowLeft, Bot, Loader2, Play, Sparkles } from "lucide-react";

const API = (process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000").replace(/\/+$/, "");

type Agent = { id: string; name: string; model_name: string; status: string };

export default function StudioClient({ slug, title }: { slug: string; title: string }) {
  const [token, setToken] = useState("");
  const [agents, setAgents] = useState<Agent[]>([]);
  const [agentId, setAgentId] = useState("");
  const [task, setTask] = useState("");
  const [output, setOutput] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    setToken(localStorage.getItem("nexus_access_token") || "");
  }, []);

  useEffect(() => {
    if (!token) return;
    fetch(`${API}/api/v1/agents/`, { headers: { Authorization: `Bearer ${token}` } })
      .then((response) => response.json())
      .then((data) => {
        const list = data.results || data;
        setAgents(Array.isArray(list) ? list : []);
      })
      .catch(() => setAgents([]));
  }, [token]);

  async function runTask(event: FormEvent) {
    event.preventDefault();
    setError("");
    setOutput("");
    if (!token) {
      setError("Sign in through AI Agent Studio before running tasks.");
      return;
    }
    if (!agentId) {
      setError("Create or select an AI worker first.");
      return;
    }
    if (!task.trim()) {
      setError("Enter a task for the AI worker.");
      return;
    }

    setLoading(true);
    try {
      const response = await fetch(`${API}/api/v1/agents/${agentId}/execute/`, {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
        body: JSON.stringify({ input_text: `Studio: ${title}\n\nTask:\n${task}` }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || data.detail || "Execution failed");
      setOutput(data.output_text || "");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Execution failed");
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="min-h-screen bg-[#080A0F] px-5 py-7 text-white lg:px-10">
      <div className="mx-auto max-w-[1100px]">
        <Link href="/" className="inline-flex items-center gap-2 text-xs text-white/45 hover:text-white">
          <ArrowLeft className="h-4 w-4" /> Back to workspace
        </Link>
        <div className="mt-7 flex items-start justify-between gap-4">
          <div><div className="text-[9px] tracking-[0.18em] text-[#C6A66A]">AI STUDIO</div><h1 className="mt-2 text-3xl font-medium">{title}</h1></div>
          <Link href="/agents" className="rounded-lg border border-white/10 px-4 py-2.5 text-xs text-white/65 hover:text-white">Manage AI Workers</Link>
        </div>
        <div className="mt-8 grid gap-5 lg:grid-cols-[280px_1fr]">
          <aside className="glass-card h-fit rounded-xl p-5">
            <div className="flex items-center gap-2 text-xs"><Bot className="h-4 w-4 text-[#D6B879]" /> AI Worker</div>
            <label className="mt-5 block text-[9px] tracking-wider text-white/35">SELECT WORKER</label>
            <select value={agentId} onChange={(event) => setAgentId(event.target.value)} className="mt-2 w-full rounded-lg border border-white/[0.08] bg-[#11151E] px-3 py-3 text-xs text-white outline-none">
              <option value="">Select an agent</option>
              {agents.map((agent) => <option key={agent.id} value={agent.id}>{agent.name} — {agent.model_name}</option>)}
            </select>
            <div className="mt-5 border-t border-white/[0.07] pt-4">
              <div className="text-[9px] text-white/35">{agents.length} worker{agents.length === 1 ? "" : "s"} available</div>
              {!token && <Link href="/agents" className="mt-3 block text-[10px] text-[#D6B879]">Sign in to run tasks</Link>}
              {token && agents.length === 0 && <Link href="/agents" className="mt-3 block text-[10px] text-[#D6B879]">Create your first worker</Link>}
            </div>
          </aside>
          <section className="glass-card rounded-xl p-5">
            <form onSubmit={runTask}>
              <div className="flex items-center gap-2 text-xs"><Sparkles className="h-4 w-4 text-[#D6B879]" /> Studio Task</div>
              <textarea value={task} onChange={(event) => setTask(event.target.value)} placeholder={`Describe the task you want completed in ${title}...`} className="mt-4 min-h-44 w-full resize-y rounded-xl border border-white/[0.08] bg-[#090C12] px-4 py-4 text-sm leading-6 text-white outline-none placeholder:text-white/20 focus:border-[#C6A66A]/40" />
              {error && <div className="mt-3 rounded-lg border border-red-400/20 bg-red-400/[0.07] px-3 py-2 text-[11px] text-red-300">{error}</div>}
              <div className="mt-4 flex justify-end">
                <button disabled={loading} className="inline-flex items-center gap-2 rounded-lg bg-[#C6A66A] px-5 py-3 text-xs font-semibold text-[#111] disabled:opacity-60">
                  {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Play className="h-4 w-4" />} Run Task
                </button>
              </div>
            </form>
            {output && (
              <div className="mt-5 border-t border-white/[0.07] pt-5">
                <div className="text-[9px] tracking-wider text-[#C6A66A]">RESULT</div>
                <pre className="mt-3 whitespace-pre-wrap rounded-xl border border-white/[0.07] bg-[#090C12] p-4 text-xs leading-6 text-white/75">{output}</pre>
              </div>
            )}
          </section>
        </div>
      </div>
    </main>
  );
}
