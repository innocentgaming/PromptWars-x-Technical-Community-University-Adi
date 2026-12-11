import { useEffect, useState } from 'react';
import { Bot, BrainCircuit, Send, Sparkles } from 'lucide-react';
import { api } from '../api/client';
import type { DecisionBrief, OrchestrationResponse, PageId, RagAskResponse } from '../types';
import { Badge, Button, Card, PageHeader } from '../components/ui';

const SAMPLE_QUESTIONS = [
  'Which medicines are at highest risk?',
  'Which facilities have surplus inventory?',
  'What medicines should be reordered this week?',
  'Show redistribution opportunities.',
  'Explain why Amoxicillin 500mg is critical.',
];

export function DecisionAIPage({
  onNavigate,
  refreshKey,
}: {
  onNavigate: (page: PageId) => void;
  refreshKey: number;
}) {
  const [briefs, setBriefs] = useState<DecisionBrief[]>([]);
  const [orchestration, setOrchestration] = useState<OrchestrationResponse | null>(null);
  const [question, setQuestion] = useState('');
  const [qaResult, setQaResult] = useState<RagAskResponse | null>(null);
  const [asking, setAsking] = useState(false);

  useEffect(() => {
    let active = true;
    api
      .getDecisionBriefs()
      .then((res) => {
        if (active) setBriefs(res);
      })
      .catch(() => {});
    api
      .orchestrateAgents()
      .then((res) => {
        if (active) setOrchestration(res);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [refreshKey]);

  const ask = async (q: string) => {
    if (!q.trim()) return;
    setAsking(true);
    setQuestion(q);
    try {
      const res = await api.ragAsk(q);
      setQaResult(res);
    } finally {
      setAsking(false);
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="AI Decision Intelligence"
        subtitle="5-Agent Central Orchestrator, RAG over verified docs & live data, and explainable risk briefs"
      />

      {orchestration && (
        <Card className="p-5">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <BrainCircuit className="h-4.5 w-4.5 text-violet-700" aria-hidden="true" />
              <h2 className="text-sm font-semibold text-[#172B3A]">
                {orchestration.orchestrator} — 5-Agent Coordination Trace
              </h2>
            </div>
            <Badge variant="violet">{orchestration.execution_mode}</Badge>
          </div>
          <div className="grid gap-3 md:grid-cols-5">
            {orchestration.agent_traces.map((t) => (
              <div key={t.agent} className="rounded-xl border border-violet-200/70 bg-violet-50/35 p-3 text-xs">
                <div className="flex items-center justify-between gap-1">
                  <span className="font-semibold text-[#172B3A]">{t.agent}</span>
                  <Badge variant="Approved">{t.status}</Badge>
                </div>
                <div className="mt-0.5 text-[11px] font-medium text-violet-800">{t.role}</div>
                <p className="mt-1.5 text-[11px] text-slate-600 leading-relaxed">{t.findings}</p>
              </div>
            ))}
          </div>
        </Card>
      )}

      <div className="grid gap-6 lg:grid-cols-12">
        {/* Left: Interactive AI Assistant */}
        <Card className="p-5 lg:col-span-5">
          <div className="flex items-center gap-2">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-teal-50 text-teal-600">
              <Bot className="h-4.5 w-4.5" />
            </div>
            <div>
              <h2 className="text-sm font-semibold text-slate-900">Supply Chain AI Assistant</h2>
              <p className="text-[11px] text-slate-500">Zero external API dependency • Grounded in live DB</p>
            </div>
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              ask(question);
            }}
            className="mt-4 flex gap-2"
          >
            <input
              type="text"
              value={question}
              onChange={(e) => setQuestion(e.target.value)}
              placeholder="Ask about stockout risks, surplus, or reorders..."
              className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm focus:border-teal-500 focus:outline-none"
            />
            <Button type="submit" variant="teal" disabled={asking} aria-label="Send question">
              <Send className="h-4 w-4" aria-hidden="true" />
            </Button>
          </form>

          <div className="mt-3 flex flex-wrap gap-1.5">
            {SAMPLE_QUESTIONS.map((sq) => (
              <button
                key={sq}
                onClick={() => ask(sq)}
                className="rounded-full border border-slate-200 bg-slate-50 px-2.5 py-1 text-[11px] text-slate-600 hover:border-teal-300 hover:bg-teal-50 hover:text-teal-800 cursor-pointer"
              >
                {sq}
              </button>
            ))}
          </div>

          {qaResult && (
            <div className="mt-5 space-y-3 rounded-xl border border-teal-200 bg-teal-50/40 p-4 text-xs">
              <div className="flex items-center gap-1.5 font-semibold text-teal-900">
                <Sparkles className="h-3.5 w-3.5" /> {qaResult.engine}
              </div>
              <p className="text-sm font-medium text-slate-900">{qaResult.answer}</p>
              {qaResult.supporting_facts?.length > 0 && (
                <div>
                  <div className="font-semibold text-slate-700">Supporting Data:</div>
                  <ul className="mt-1 list-disc space-y-1 pl-4 text-slate-600">
                    {qaResult.supporting_facts.map((f: string, i: number) => (
                      <li key={i}>{f}</li>
                    ))}
                  </ul>
                </div>
              )}
              {qaResult.recommended_actions?.length > 0 && (
                <div>
                  <div className="font-semibold text-slate-700">Recommended Actions:</div>
                  <ul className="mt-1 list-disc space-y-1 pl-4 text-teal-800">
                    {qaResult.recommended_actions.map((a: string, i: number) => (
                      <li key={i}>{a}</li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          )}
        </Card>

        {/* Right: Explainable Decision Briefs */}
        <div className="space-y-4 lg:col-span-7">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <BrainCircuit className="h-4.5 w-4.5 text-slate-700" />
              <h2 className="text-sm font-semibold text-slate-900">
                Explainable Risk Briefs ({briefs.length})
              </h2>
            </div>
            <Button variant="outline" size="sm" onClick={() => onNavigate('redistribution')}>
              Go to Redistribution
            </Button>
          </div>

          {briefs.map((b) => (
            <Card key={b.id} className="p-5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Badge variant={b.risk_level}>{b.risk_level}</Badge>
                  <h3 className="text-sm font-semibold text-slate-900">{b.problem_detected}</h3>
                </div>
                <span className="text-xs font-semibold text-rose-700">{b.days_remaining} days remaining</span>
              </div>

              <div className="mt-3 grid gap-2 text-xs text-slate-700">
                <div>
                  <strong className="text-slate-900">Affected Facility:</strong> {b.facility_name}
                </div>
                <div>
                  <strong className="text-slate-900">Root Cause:</strong> {b.why_happening}
                </div>
                <div>
                  <strong className="text-slate-900">Surplus Alternatives:</strong>{' '}
                  {b.alternative_facilities.length > 0
                    ? b.alternative_facilities
                        .map((a) => `${a.facility_name} (+${a.surplus_units} surplus)`)
                        .join(', ')
                    : 'No regional surplus above safety stock'}
                </div>
                <div className="rounded-lg bg-teal-50/70 p-2.5 text-teal-900">
                  <strong>Recommended Action:</strong> {b.recommended_action}
                </div>
                <div className="rounded-lg bg-rose-50/60 p-2.5 text-rose-900">
                  <strong>Impact if No Action Taken:</strong> {b.if_no_action}
                </div>
              </div>
            </Card>
          ))}
        </div>
      </div>
    </div>
  );
}
