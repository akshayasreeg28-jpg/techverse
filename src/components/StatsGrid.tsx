import React from "react";
import { Report } from "../types";
import { 
  FileCheck2, 
  BarChart3, 
  AlertOctagon, 
  Clock, 
  Activity 
} from "lucide-react";
import { getTranslation, Language } from "../lib/translations";

interface StatsGridProps {
  reports: Report[];
  language?: Language;
}

const getCategoryTranslationKey = (catName: string): string => {
  switch (catName) {
    case "Pothole": return "catPothole";
    case "Water Leakage": return "catWaterLeak";
    case "Garbage Accumulation": return "catGarbage";
    case "Broken Streetlight": return "catStreetlight";
    case "Damaged Road Sign": return "catRoadSign";
    case "Structural Hazard": return "catStructural";
    default: return "catOther";
  }
};

export function StatsGrid({ reports, language = "en" }: StatsGridProps) {
  const total = reports.length;
  
  const processedReports = reports.filter(r => r.status === "Processed");
  const processedCount = processedReports.length;
  
  const duplicateReports = reports.filter(r => r.status === "Duplicate-Merged");
  const duplicateCount = duplicateReports.length;
  
  const needsReupload = reports.filter(r => r.status === "Needs Re-upload").length;
  const activeCount = reports.filter(r => r.status === "Analyzing").length;

  // Calculate average priority score
  const priorityReports = reports.filter(r => r.agent3_output !== null && r.agent3_output !== undefined);
  const avgPriority = priorityReports.length > 0
    ? (priorityReports.reduce((sum, r) => sum + (r.agent3_output?.priority_score || 0), 0) / priorityReports.length).toFixed(1)
    : "0.0";

  // Calculate Category breakdown
  const categoryCounts: Record<string, number> = {
    "Pothole": 0,
    "Water Leakage": 0,
    "Garbage Accumulation": 0,
    "Broken Streetlight": 0,
    "Damaged Road Sign": 0,
    "Structural Hazard": 0,
    "Other": 0
  };

  reports.forEach(r => {
    if (r.agent1_output?.category && categoryCounts[r.agent1_output.category] !== undefined) {
      categoryCounts[r.agent1_output.category]++;
    } else if (r.agent1_output?.category) {
      categoryCounts["Other"]++;
    }
  });

  const categoryData = Object.entries(categoryCounts).map(([name, count]) => {
    const pct = total > 0 ? Math.round((count / total) * 100) : 0;
    return { name, count, pct };
  }).sort((a, b) => b.count - a.count);

  const categoryColors: Record<string, string> = {
    "Pothole": "bg-amber-500",
    "Water Leakage": "bg-sky-500",
    "Garbage Accumulation": "bg-emerald-500",
    "Broken Streetlight": "bg-yellow-400",
    "Damaged Road Sign": "bg-orange-500",
    "Structural Hazard": "bg-rose-500",
    "Other": "bg-slate-400"
  };

  return (
    <div id="civicmind-stats-grid" className="space-y-6">
      {/* Metrics Row */}
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        {/* Total Reports */}
        <div className="bg-white p-4 rounded-2xl border border-slate-200/80 shadow-3xs flex items-center gap-3">
          <div className="p-3 bg-teal-50 rounded-xl text-teal-600 shrink-0">
            <Activity size={20} />
          </div>
          <div>
            <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">Total Submissions</span>
            <span className="text-xl font-bold text-slate-800 font-mono">{total}</span>
          </div>
        </div>

        {/* Reports Processed */}
        <div className="bg-white p-4 rounded-2xl border border-slate-200/80 shadow-3xs flex items-center gap-3">
          <div className="p-3 bg-emerald-50 rounded-xl text-emerald-600 shrink-0">
            <FileCheck2 size={20} />
          </div>
          <div>
            <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">Fully Processed</span>
            <span className="text-xl font-bold text-slate-800 font-mono">
              {processedCount}
              <span className="text-xs text-slate-400 font-normal ml-1">({total > 0 ? Math.round((processedCount / total) * 100) : 0}%)</span>
            </span>
          </div>
        </div>

        {/* Avg Priority */}
        <div className="bg-white p-4 rounded-2xl border border-slate-200/80 shadow-3xs flex items-center gap-3">
          <div className="p-3 bg-rose-50 rounded-xl text-rose-600 shrink-0">
            <AlertOctagon size={20} />
          </div>
          <div>
            <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">Avg Severity Score</span>
            <span className="text-xl font-bold text-slate-800 font-mono">{avgPriority} <span className="text-[10px] text-slate-400 font-normal">/10</span></span>
          </div>
        </div>

        {/* Duplicate-Merged */}
        <div className="bg-white p-4 rounded-2xl border border-slate-200/80 shadow-3xs flex items-center gap-3">
          <div className="p-3 bg-indigo-50 rounded-xl text-indigo-600 shrink-0">
            <Clock size={20} />
          </div>
          <div>
            <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">Duplicates Merged</span>
            <span className="text-xl font-bold text-slate-800 font-mono">
              {duplicateCount}
              <span className="text-xs text-slate-400 font-normal ml-1">({total > 0 ? Math.round((duplicateCount / total) * 100) : 0}%)</span>
            </span>
          </div>
        </div>
      </div>

      {/* Category Breakdown Simple Chart */}
      <div className="bg-white p-5 rounded-2xl border border-slate-200/80 shadow-3xs">
        <div className="flex items-center gap-2 mb-4 border-b border-slate-100 pb-3">
          <BarChart3 size={18} className="text-teal-500" />
          <div>
            <h4 className="font-display font-bold text-slate-800 text-sm">{getTranslation(language, "issueDistributionByCategoryTitle")}</h4>
            <p className="text-[10px] text-slate-500">{getTranslation(language, "issueDistributionByCategorySubtitle")}</p>
          </div>
        </div>

        {total === 0 ? (
          <div className="text-center py-12 text-slate-400 text-xs italic">
            {getTranslation(language, "noCategorizationMetrics")}
          </div>
        ) : (
          <div className="space-y-4">
            {/* Visual stacked legend/bar representation */}
            <div className="h-4 w-full bg-slate-100 rounded-full overflow-hidden flex shadow-2xs">
              {categoryData.filter(d => d.count > 0).map((d) => (
                <div
                  key={d.name}
                  className={`${categoryColors[d.name] || "bg-slate-400"} h-full transition-all duration-500`}
                  style={{ width: `${d.pct}%` }}
                  title={`${getTranslation(language, getCategoryTranslationKey(d.name))}: ${d.count} (${d.pct}%)`}
                />
              ))}
            </div>

            {/* Structured Table/List representing the values */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-x-6 gap-y-3 pt-2">
              {categoryData.map((data) => (
                <div key={data.name} className="flex items-center justify-between text-xs py-1 border-b border-slate-50">
                  <div className="flex items-center gap-2">
                    <span className={`h-2.5 w-2.5 rounded-full shrink-0 ${categoryColors[data.name] || "bg-slate-400"}`} />
                    <span className="font-medium text-slate-700">{getTranslation(language, getCategoryTranslationKey(data.name))}</span>
                  </div>
                  <div className="flex items-center gap-2 font-mono">
                    <span className="text-slate-800 font-semibold">{data.count}</span>
                    <span className="text-slate-400 text-[10px]">({data.pct}%)</span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
