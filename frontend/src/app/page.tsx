"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  Activity, Bot, BrainCircuit, ChevronRight, CircleDot, Database,
  LayoutDashboard, Network, Plus, Search, Settings, ShieldCheck,
  Sparkles, Workflow, Zap,
} from "lucide-react";

const API = (process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000").replace(/\/+$/, "");

const studios = [
  ["ai-agent-studio", "AI Agent Studio", "Create and operate AI workers", "01", Bot],
  ["ai-orchestration-studio", "AI Orchestration Studio", "Coordinate multi-agent systems", "02", Network],
  ["ai-workflow-studio", "AI Workflow Studio", "Build automated workflows", "03", Workflow],
  ["rpa-studio", "RPA Studio", "Define computer automation tasks", "04", Zap],
  ["model-studio", "AI Model Studio", "Manage Ollama model configuration", "05", BrainCircuit],
  ["prompt-studio", "Prompt Engineering Studio", "Design and test prompts", "06", Sparkles],
  ["data-science-studio", "Data Science Studio", "Analyze datasets and models", "07", Database],
  ["bi-studio", "Business Intelligence Studio", "Turn data into decisions", "08", Activity],
  ["analytics-studio", "Analytics Studio", "Explore operational metrics", "09", Activity],
  ["knowledge-rag-studio", "Knowledge & RAG Studio", "Build knowledge retrieval flows", "10", BrainCircuit],
  ["software-studio", "Software Development Studio", "Plan and review software work", "11", Settings],
  ["api-integration-studio", "API Integration Studio", "Connect external systems", "12", Network],
  ["database-studio", "Database Studio", "Design data access workflows", "13", Database],
  ["devops-studio", "DevOps & Deployment Studio", "Build, deploy and monitor", "14", Zap],
  ["finance-studio", "Finance Studio", "Analyze finance operations", "15", CircleDot],
  ["marketing-studio", "Marketing Studio", "Plan campaign automation", "16", Sparkles],
  ["sales-studio", "Sales Studio", "Build sales intelligence tasks", "17", Activity],
  ["hr-studio", "HR & Workforce Studio", "Automate people operations", "18", Bot],
  ["document-studio", "Document Intelligence Studio", "Process and summarize documents", "19", Database],
  ["design-studio", "Design & Media Studio", "Plan creative production", "20", Sparkles],
] as const;

type Summary = {
  organizations: number;
  agents: number;
  workflows: number;
  agent_executions: number;
  workflow_executions: number;
};

export default function Dashboard() {
  const [apiStatus, setApiStatus] = useState("checking");
  const [database, setDatabase] = useState("checking");
  const [summary, setSummary] = useState<Summary | null>(null);

  useEffect(() => {
    let active = true;

    async function refresh() {
      try {
        const health = await fetch(`${API}/api/v1/health/`);
        const healthData = await health.json();
        if (!active) return;
        setApiStatus(health.ok ? healthData.status : "offline");
        setDatabase(healthData.database || "unavailable");

        const token = localStorage.getItem("nexus_access_token");
        if (token) {
          const dashboard = await fetch(`${API}/api/v1/dashboard/`, {
            headers: { Authorization: `Bearer ${token}` },
          });
          if (dashboard.ok) setSummary(await dashboard.json());
        }
      } catch {
        if (active) {
          setApiStatus("offline");
          setDatabase("unavailable");
        }
      }
    }

    refresh();
    const timer = setInterval(refresh, 15000);
    return () => {
      active = false;
      clearInterval(timer);
    };
  }, []);

  const metrics = [
    ["AI WORKERS", summary?.agents ?? "—", "Configured agents"],
    ["WORKFLOWS", summary?.workflows ?? "—", "Workflow definitions"],
    ["TASK EXECUTIONS", (summary?.agent_executions ?? 0) + (summary?.workflow_executions ?? 0), "All recorded runs"],
    ["SYSTEM HEALTH", apiStatus === "operational" ? "Online" : apiStatus === "checking" ? "Checking" : "Offline", `Database: ${database}`],
  ];

  return (
    <main className="min-h-screen bg-[#080A0F] text-white">
      <aside className="fixed inset-y-0 left-0 z-40 hidden w-[248px] border-r border-white/[0.07] bg-[#0B0E14] px-4 py-5 lg:flex lg:flex-col">
        <Link href="/" className="flex items-center gap-3 px-2">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-[#C6A66A]/30 bg-[#C6A66A]/10">
            <Bot className="h-5 w-5 text-[#D6B879]" />
          </div>
          <div>
            <div className="text-sm font-semibold tracking-[0.12em]">NEXUS<span className="text-[#D6B879]">.</span></div>
            <div className="mt-1 text-[8px] tracking-[0.22em] text-white/35">AI WORKFORCE</div>
          </div>
        </Link>

        <nav className="mt-8 space-y-1 text-xs">
          <Link href="/" className="flex items-center gap-3 rounded-lg bg-[#C6A66A]/10 px-3 py-2.5 text-[#DFC58F]">
            <LayoutDashboard className="h-4 w-4" /> Overview
          </Link>
          <Link href="/agents" className="flex items-center gap-3 rounded-lg px-3 py-2.5 text-white/55 hover:bg-white/[0.04] hover:text-white">
            <Bot className="h-4 w-4" /> My AI Workers
          </Link>
          <Link href="/orchestration" className="flex items-center gap-3 rounded-lg px-3 py-2.5 text-white/55 hover:bg-white/[0.04] hover:text-white">
            <Workflow className="h-4 w-4" /> My Workflows
          </Link>
          <div className="flex items-center gap-3 rounded-lg px-3 py-2.5 text-white/35">
            <Activity className="h-4 w-4" /> Execution History
          </div>
          <div className="flex items-center gap-3 rounded-lg px-3 py-2.5 text-white/35">
            <CircleDot className="h-4 w-4" /> Task Inbox
          </div>
        </nav>

        <div className="mt-7 px-3 text-[9px] font-semibold tracking-[0.18em] text-white/25">AI STUDIOS</div>
        <nav className="mt-3 max-h-[390px] space-y-0.5 overflow-y-auto pr-1 text-[11px]">
          {studios.slice(0, 20).map(([slug, name, , number]) => (
            <Link key={slug} href={`/studio/${slug}`} className="flex items-center gap-2 rounded-lg px-2 py-2 text-white/45 hover:bg-white/[0.04] hover:text-white">
              <span className="w-5 text-[9px] text-[#C6A66A]/70">{number}</span>
              <span className="truncate">{name}</span>
            </Link>
          ))}
        </nav>

        <div className="mt-auto border-t border-white/[0.07] pt-4">
          <div className="flex items-center gap-3 px-2">
            <div className="flex h-8 w-8 items-center justify-center rounded-full bg-[#C6A66A]/15 text-xs text-[#D6B879]">N</div>
            <div className="min-w-0">
              <div className="truncate text-xs">NEXUS Workspace</div>
              <div className="mt-1 text-[9px] text-emerald-400">System operational</div>
            </div>
          </div>
        </div>
      </aside>

      <div className="lg:pl-[248px]">
        <header className="sticky top-0 z-30 flex h-[68px] items-center justify-between border-b border-white/[0.07] bg-[#080A0F]/90 px-5 backdrop-blur-xl lg:px-9">
          <div>
            <div className="text-sm font-medium">Overview</div>
            <div className="mt-1 text-[9px] text-white/35">Enterprise intelligence command center</div>
          </div>
          <div className="flex items-center gap-3">
            <button className="hidden h-9 w-52 items-center gap-2 rounded-lg border border-white/[0.08] px-3 text-left text-[10px] text-white/35 sm:flex">
              <Search className="h-3.5 w-3.5" /> Search workspace
            </button>
            <div className="flex items-center gap-2 rounded-full border border-white/[0.08] px-3 py-2">
              <span className={`h-2 w-2 rounded-full ${apiStatus === "operational" ? "bg-emerald-400" : "bg-red-400"}`} />
              <span className="text-[9px] text-white/50">{apiStatus === "operational" ? "Online" : "Offline"}</span>
            </div>
          </div>
        </header>

        <div className="mx-auto max-w-[1500px] px-5 py-8 lg:px-9">
          <section className="relative overflow-hidden rounded-2xl border border-white/[0.08] bg-[#10141D] px-7 py-9 md:px-10">
            <div className="absolute -right-16 -top-24 h-72 w-72 rounded-full bg-[#C6A66A]/10 blur-[80px]" />
            <div className="relative z-10">
              <div className="inline-flex items-center gap-2 rounded-full border border-[#C6A66A]/20 bg-[#C6A66A]/[0.06] px-3 py-1.5 text-[9px] tracking-[0.16em] text-[#D6B879]">
                <Sparkles className="h-3 w-3" /> ENTERPRISE WORKSPACE
              </div>
              <h1 className="mt-5 text-3xl font-medium tracking-tight md:text-5xl">Intelligence that <span className="gold-text">works for you.</span></h1>
              <p className="mt-4 max-w-xl text-sm leading-6 text-white/45">
                Create AI workers, connect them into workflows, and automate operations from one workspace.
              </p>
              <div className="mt-7 flex gap-3">
                <Link href="/agents" className="inline-flex items-center gap-2 rounded-lg bg-[#C6A66A] px-5 py-3 text-xs font-semibold text-[#111]">
                  <Plus className="h-4 w-4" /> Create AI Worker
                </Link>
                <Link href="/orchestration" className="rounded-lg border border-white/10 px-5 py-3 text-xs text-white/70">
                  Open Orchestration
                </Link>
              </div>
            </div>
          </section>

          <section className="mt-5 grid grid-cols-2 gap-3 xl:grid-cols-4">
            {metrics.map(([label, value, sub]) => (
              <div key={String(label)} className="glass-card rounded-xl p-5">
                <div className="text-[8px] tracking-[0.16em] text-white/35">{label}</div>
                <div className="mt-4 text-2xl font-medium">{value}</div>
                <div className="mt-2 text-[9px] text-white/35">{sub}</div>
              </div>
            ))}
          </section>

          <section className="mt-9">
            <div className="mb-5 flex items-end justify-between">
              <div>
                <div className="text-[9px] tracking-[0.18em] text-[#C6A66A]">AI STUDIOS</div>
                <h2 className="mt-2 text-xl font-medium">Your Workspace</h2>
              </div>
              <div className="text-[9px] text-white/30">20 SPECIALIZED STUDIOS</div>
            </div>
            <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
              {studios.map(([slug, name, description, number, Icon]) => (
                <Link key={slug} href={`/studio/${slug}`} className="glass-card group rounded-xl p-5 transition hover:-translate-y-1 hover:border-[#C6A66A]/40">
                  <div className="flex items-center justify-between">
                    <div className="flex h-10 w-10 items-center justify-center rounded-lg border border-[#C6A66A]/20 bg-[#C6A66A]/[0.07]">
                      <Icon className="h-4 w-4 text-[#D6B879]" />
                    </div>
                    <span className="text-[9px] text-white/25">{number}</span>
                  </div>
                  <h3 className="mt-5 text-[13px] font-medium">{name}</h3>
                  <p className="mt-2 min-h-8 text-[10px] leading-4 text-white/38">{description}</p>
                  <div className="mt-4 flex items-center justify-between border-t border-white/[0.06] pt-3">
                    <span className="text-[8px] tracking-wider text-[#D6B879]/70">OPEN STUDIO</span>
                    <ChevronRight className="h-3.5 w-3.5 text-white/25 transition group-hover:translate-x-1 group-hover:text-[#D6B879]" />
                  </div>
                </Link>
              ))}
            </div>
          </section>

          <section className="mt-9 grid gap-4 lg:grid-cols-[2fr_1fr]">
            <div className="glass-card rounded-xl p-6">
              <div className="flex items-center justify-between">
                <div>
                  <h2 className="text-sm font-medium">Platform Activity</h2>
                  <p className="mt-1 text-[10px] text-white/35">Recent infrastructure events</p>
                </div>
                <Activity className="h-4 w-4 text-[#C6A66A]" />
              </div>
              <div className="mt-6 space-y-4">
                {[
                  ["AI Platform", "Agent and workflow engines initialized", "Foundation"],
                  ["API Runtime", apiStatus === "operational" ? "Backend health check passed" : "Waiting for backend connection", "Live"],
                  ["Database", `${database} database connection`, "System"],
                ].map(([title, detail, time]) => (
                  <div key={title} className="flex items-center gap-3">
                    <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-white/[0.04]"><CircleDot className="h-3.5 w-3.5 text-[#C6A66A]" /></div>
                    <div className="min-w-0 flex-1"><div className="text-[11px]">{title}</div><div className="mt-1 text-[9px] text-white/35">{detail}</div></div>
                    <span className="text-[8px] text-white/30">{time}</span>
                  </div>
                ))}
              </div>
            </div>
            <div className="glass-card rounded-xl p-6">
              <div className="flex items-center justify-between"><h2 className="text-sm font-medium">Infrastructure</h2><ShieldCheck className="h-4 w-4 text-[#C6A66A]" /></div>
              <div className="mt-6 space-y-4 text-[10px]">
                {[["Backend API", apiStatus], ["Database", database], ["AI Runtime", "Ollama"], ["Orchestration", "Initialized"]].map(([name, value]) => (
                  <div key={name} className="flex items-center justify-between"><span className="text-white/45">{name}</span><span className="text-white/60">{value}</span></div>
                ))}
              </div>
            </div>
          </section>
        </div>
      </div>
    </main>
  );
}
