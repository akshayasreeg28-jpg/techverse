import React, { useState } from "react";
import { Sparkles, Building2, AlertCircle, RefreshCw, CheckCircle2, TrendingUp, MapPin, ClipboardList, ShieldAlert } from "lucide-react";

interface InsightsData {
  weekly_summary: string;
  most_common_category: string;
  most_affected_locations: string[];
  critical_reports_awaiting_action: string[];
  recommended_actions: string[];
}

interface AuthorityInsightsProps {
  reportsCount: number;
}

export function AuthorityInsights({ reportsCount }: AuthorityInsightsProps) {
  const [insights, setInsights] = useState<InsightsData | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isRetrying, setIsRetrying] = useState(false);
  const [retryAttempt, setRetryAttempt] = useState(0);

  const fetchInsights = async () => {
    setIsLoading(true);
    setError(null);
    setIsRetrying(false);
    setRetryAttempt(0);

    try {
      const response = await fetch("/api/authority-insights", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
      });

      if (!response.ok) {
        const errorData = await response.json().catch(() => ({}));
        throw new Error(errorData.error || "Failed to generate municipal insights.");
      }

      const data = await response.json();
      setInsights(data);
    } catch (err: any) {
      console.error("Insights error:", err);
      setError(err.message || "A transient server error occurred. Please try again.");
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="space-y-6" id="authority-insights-container">
      {/* HEADER HERO */}
      <div className="bg-linear-to-r from-slate-900 via-slate-800 to-indigo-950 text-white rounded-2xl p-6 shadow-md border border-slate-700/50 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <span className="inline-flex items-center gap-1 rounded-full bg-indigo-500/20 px-2.5 py-0.5 text-[10px] font-bold text-indigo-300 border border-indigo-500/30 uppercase tracking-wider">
              Executive View
            </span>
          </div>
          <h3 className="font-display font-black text-xl leading-tight tracking-tight flex items-center gap-2 mt-1">
            <Building2 className="text-indigo-400" size={20} />
            Authority Intelligence Board
          </h3>
          <p className="text-slate-300 text-xs max-w-xl">
            As a Municipal Intelligence Analyst, this service compiles and reviews all active neighbor reports to generate high-level diagnostic analytics, localized hazard trends, and actionable resolution pathways.
          </p>
        </div>

        <div className="shrink-0">
          {reportsCount === 0 ? (
            <div className="text-xs text-slate-400 italic bg-slate-850/50 p-3 rounded-xl border border-slate-800">
              No reports active to analyze
            </div>
          ) : (
            <button
              id="btn-generate-insights"
              type="button"
              disabled={isLoading}
              onClick={fetchInsights}
              className={`inline-flex items-center gap-2 px-5 py-2.5 rounded-xl text-xs font-bold transition-all shadow-md cursor-pointer ${
                isLoading
                  ? "bg-indigo-800 text-indigo-200 cursor-not-allowed"
                  : "bg-indigo-600 hover:bg-indigo-500 text-white shadow-indigo-600/10 active:scale-[0.98]"
              }`}
            >
              {isLoading ? (
                <>
                  <RefreshCw className="animate-spin" size={14} />
                  Analyzing {reportsCount} Incident{reportsCount === 1 ? "" : "s"}...
                </>
              ) : (
                <>
                  <Sparkles size={14} />
                  {insights ? "Regenerate Executive Insights" : "Generate Authority Insights"}
                </>
              )}
            </button>
          )}
        </div>
      </div>

      {/* ERROR STATE */}
      {error && (
        <div className="bg-rose-50 border border-rose-200 rounded-2xl p-5 flex items-start gap-3 shadow-3xs" id="insights-error">
          <AlertCircle className="text-rose-500 shrink-0 mt-0.5" size={18} />
          <div>
            <h4 className="font-bold text-rose-900 text-xs">Intelligence Fetch Failed</h4>
            <p className="text-slate-600 text-xs mt-1">{error}</p>
            <button
              type="button"
              onClick={fetchInsights}
              className="mt-3 inline-flex items-center gap-1.5 bg-white border border-rose-200 hover:bg-rose-100 text-rose-800 text-[11px] font-bold px-3 py-1.5 rounded-lg transition-colors cursor-pointer"
            >
              <RefreshCw size={11} /> Retry Generation
            </button>
          </div>
        </div>
      )}

      {/* LOADING STATE */}
      {isLoading && (
        <div className="bg-white border border-slate-200/80 rounded-2xl p-12 text-center shadow-3xs space-y-4" id="insights-loading">
          <div className="inline-flex items-center justify-center h-12 w-12 rounded-full bg-indigo-50 text-indigo-600 animate-pulse">
            <Building2 className="animate-spin" size={24} />
          </div>
          <div className="max-w-md mx-auto space-y-2">
            <h4 className="font-display font-bold text-slate-800 text-sm animate-pulse">Processing Municipal Knowledge Base</h4>
            <p className="text-slate-500 text-xs">
              Gemini is auditing category distribution, location matrices, priority thresholds, and outstanding hazards. This analysis performs multi-factor cross-referencing. Please hold...
            </p>
          </div>
          <div className="h-1.5 max-w-xs mx-auto bg-slate-100 rounded-full overflow-hidden">
            <div className="h-full bg-indigo-500 rounded-full animate-pulse" style={{ width: "70%" }} />
          </div>
        </div>
      )}

      {/* EMPTY INITIAL STATE */}
      {!insights && !isLoading && !error && (
        <div className="bg-white border border-slate-200/80 rounded-2xl p-12 text-center shadow-3xs" id="insights-empty">
          <div className="inline-flex items-center justify-center h-12 w-12 rounded-full bg-slate-50 text-slate-400 mb-3">
            <ClipboardList size={22} />
          </div>
          <h4 className="font-display font-bold text-slate-700 text-sm">No Analyst Insights Generated</h4>
          <p className="text-slate-500 text-xs max-w-md mx-auto mt-1">
            Click the "Generate Authority Insights" button above to run our specialized LLM Municipal Intelligence model on the current report database.
          </p>
        </div>
      )}

      {/* INSIGHTS DASHBOARD */}
      {insights && !isLoading && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6" id="insights-dashboard-results">
          
          {/* LEFT COLUMN: EXECUTIVE SUMMARY & DETAILS (col-span-8) */}
          <div className="lg:col-span-8 space-y-6">
            
            {/* EXECUTIVE SUMMARY CARD */}
            <div className="bg-white rounded-2xl border border-slate-200/80 p-5 shadow-3xs space-y-3">
              <div className="flex items-center gap-2 border-b border-slate-100 pb-3">
                <TrendingUp className="text-indigo-600" size={18} />
                <h4 className="font-display font-bold text-slate-800 text-sm">Executive Overview & Trends</h4>
              </div>
              <p className="text-xs text-slate-600 leading-relaxed whitespace-pre-line">
                {insights.weekly_summary}
              </p>
              
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-3 border-t border-slate-100 mt-4">
                <div className="bg-slate-50 rounded-xl p-3 border border-slate-100">
                  <span className="text-[10px] uppercase tracking-wider text-slate-400 font-bold block">Dominant Issue Classification</span>
                  <span className="text-xs font-bold text-slate-700 mt-1 inline-block bg-indigo-50 text-indigo-700 px-2 py-0.5 rounded-md border border-indigo-100">
                    {insights.most_common_category}
                  </span>
                </div>

                <div className="bg-slate-50 rounded-xl p-3 border border-slate-100 space-y-1.5">
                  <span className="text-[10px] uppercase tracking-wider text-slate-400 font-bold block">Highly Impacted Regions</span>
                  <div className="flex flex-wrap gap-1">
                    {insights.most_affected_locations.length === 0 ? (
                      <span className="text-xs text-slate-400 italic">No clusters logged</span>
                    ) : (
                      insights.most_affected_locations.map((loc, i) => (
                        <span key={i} className="text-[10px] bg-slate-200/60 border border-slate-300/40 text-slate-600 font-medium px-1.5 py-0.5 rounded-md flex items-center gap-1">
                          <MapPin size={9} />
                          {loc}
                        </span>
                      ))
                    )}
                  </div>
                </div>
              </div>
            </div>

            {/* STRATEGIC RECOMMENDATIONS */}
            <div className="bg-white rounded-2xl border border-slate-200/80 p-5 shadow-3xs space-y-3">
              <div className="flex items-center gap-2 border-b border-slate-100 pb-3">
                <CheckCircle2 className="text-emerald-600" size={18} />
                <h4 className="font-display font-bold text-slate-800 text-sm">Recommended Action Items</h4>
              </div>
              
              <ul className="space-y-3 pt-1">
                {insights.recommended_actions.map((action, i) => (
                  <li key={i} className="flex gap-2.5 items-start">
                    <span className="h-5 w-5 rounded-full bg-emerald-50 border border-emerald-100 flex items-center justify-center text-emerald-600 shrink-0 font-bold text-xs mt-0.5">
                      {i + 1}
                    </span>
                    <span className="text-xs text-slate-600 leading-relaxed font-medium">
                      {action}
                    </span>
                  </li>
                ))}
              </ul>
            </div>

          </div>

          {/* RIGHT COLUMN: CRITICAL THREATS (col-span-4) */}
          <div className="lg:col-span-4 space-y-6">
            
            {/* CRITICAL ACTIONS */}
            <div className="bg-rose-50/40 border border-rose-200/80 rounded-2xl p-5 shadow-3xs space-y-3">
              <div className="flex items-center gap-2 border-b border-rose-200 pb-3">
                <ShieldAlert className="text-rose-600" size={18} />
                <h4 className="font-display font-bold text-rose-800 text-sm">Urgent Escalation Queue</h4>
              </div>
              
              <p className="text-[11px] text-slate-500 leading-relaxed">
                The intelligence system flagged the following concerns as high priority. Immediate work order dispatch recommended:
              </p>

              <div className="space-y-2.5 pt-1.5">
                {insights.critical_reports_awaiting_action.length === 0 ? (
                  <div className="text-center py-6 text-xs text-slate-400 italic bg-white border border-slate-100 rounded-xl">
                    No critical issues awaiting triage.
                  </div>
                ) : (
                  insights.critical_reports_awaiting_action.map((reportText, i) => (
                    <div key={i} className="bg-white border border-rose-100 rounded-xl p-3 shadow-4xs flex gap-2">
                      <div className="h-2 w-2 rounded-full bg-rose-500 mt-1.5 shrink-0 animate-pulse" />
                      <span className="text-[11px] font-medium text-slate-700 leading-relaxed">
                        {reportText}
                      </span>
                    </div>
                  ))
                )}
              </div>
            </div>

            {/* METRICS INSIGHT BADGE CARD */}
            <div className="bg-indigo-50/50 border border-indigo-100 rounded-2xl p-4 text-center">
              <span className="text-[9px] uppercase font-bold tracking-wider text-indigo-400">Database Context Scope</span>
              <div className="text-3xl font-black font-mono text-indigo-950 mt-1">{reportsCount}</div>
              <p className="text-[10px] text-slate-500 mt-1">
                Individual user-provided incidents analyzed for this batch of insights.
              </p>
            </div>

          </div>

        </div>
      )}
    </div>
  );
}
