import StudioClient from "./StudioClient";
import { Suspense } from "react";

const names: Record<string, string> = {
  "ai-agent-studio": "AI Agent Studio",
  "ai-orchestration-studio": "AI Orchestration Studio",
  "ai-workflow-studio": "AI Workflow Studio",
  "rpa-studio": "RPA Studio",
  "model-studio": "AI Model Studio",
  "prompt-studio": "Prompt Engineering Studio",
  "data-science-studio": "Data Science Studio",
  "bi-studio": "Business Intelligence Studio",
  "analytics-studio": "Analytics Studio",
  "knowledge-rag-studio": "Knowledge & RAG Studio",
  "software-studio": "Software Development Studio",
  "api-integration-studio": "API Integration Studio",
  "database-studio": "Database Studio",
  "devops-studio": "DevOps & Deployment Studio",
  "finance-studio": "Finance Studio",
  "marketing-studio": "Marketing Studio",
  "sales-studio": "Sales Studio",
  "hr-studio": "HR & Workforce Studio",
  "document-studio": "Document Intelligence Studio",
  "design-studio": "Design & Media Studio",
};

async function StudioRoute({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  return <StudioClient slug={slug} title={names[slug] || "AI Studio"} />;
}

export default function StudioPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  return (
    <Suspense fallback={<div className="min-h-screen bg-[#080A0F]" />}>
      <StudioRoute params={params} />
    </Suspense>
  );
}
