import React, { useState } from "react";
import { Report, isVideoUrl } from "../types";
import { getTranslation, Language } from "../lib/translations";
import { 
  Eye, 
  CopyCheck, 
  Route, 
  FileText, 
  CheckCircle2, 
  Loader2, 
  AlertTriangle, 
  XCircle, 
  ChevronDown, 
  ChevronUp, 
  Building, 
  ShieldAlert, 
  UserCheck,
  Award,
  Bell,
  Clock,
  Camera,
  Heart,
  Sparkles,
  ArrowRight,
  Users
} from "lucide-react";

interface AgentTrailProps {
  report: Report;
  language: Language;
  onReportUpdated?: () => void;
}

export function AgentTrail({ report, language, onReportUpdated }: AgentTrailProps) {
  const [showLetter, setShowLetter] = useState(true);
  const [afterPhotoBase64, setAfterPhotoBase64] = useState<string | null>(null);
  const [isVerifying, setIsVerifying] = useState(false);
  const [verificationError, setVerificationError] = useState<string | null>(null);
  const [customVerifierName, setCustomVerifierName] = useState("");

  const getStepStatus = (stepName: "vision" | "duplicate" | "priority" | "resolution") => {
    const { current_step, status } = report;

    if (status === "Failed") return "failed";

    if (stepName === "vision") {
      if (report.agent1_output) return "complete";
      if (current_step === "vision") return "active";
      return "pending";
    }

    if (stepName === "duplicate") {
      if (report.agent2_output) return "complete";
      if (current_step === "duplicate_check") return "active";
      if (status === "Needs Re-upload") return "skipped";
      return "pending";
    }

    if (stepName === "priority") {
      if (report.agent3_output) return "complete";
      if (current_step === "priority_routing") return "active";
      if (status === "Needs Re-upload" || status === "Duplicate-Merged") return "skipped";
      return "pending";
    }

    if (stepName === "resolution") {
      if (report.agent4_output) return "complete";
      if (current_step === "resolution_drafting") return "active";
      if (status === "Needs Re-upload" || status === "Duplicate-Merged") return "skipped";
      return "pending";
    }

    return "pending";
  };

  // Status mapping for the Citizen Notifier Agent Stepper
  const steps = [
    { key: "reported", label: "Issue Reported", desc: "Successfully logged in DB" },
    { key: "review", label: "Under Review", desc: "Vision & duplicate check" },
    { key: "assigned", label: "Assigned to Dept", desc: "Routed to correct team" },
    { key: "wip", label: "Work In Progress", desc: "Volunteers active on site" },
    { key: "awaiting", label: "Awaiting Verification", desc: "Before vs After audit" },
    { key: "resolved", label: "Resolved", desc: "Issue fixed on field" },
    { key: "verified", label: "Community Verified", desc: "Double checked by city" }
  ];

  const getCurrentTimelineStepIndex = (): number => {
    const { status } = report;
    if (status === "Community Verified") return 6;
    if (status === "Resolved" || status === "Processed") return 5;
    if (status === "Awaiting Verification") return 4;
    if (status === "Work In Progress") return 3;
    if (status === "Assigned") return 2;
    if (status === "Analyzing" || status === "New") return 1;
    return 0; // Reported
  };

  const currentStepIdx = getCurrentTimelineStepIndex();

  // Helper to trigger Before vs After Resolution Verification
  const handlePhotoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onloadend = () => {
      setAfterPhotoBase64(reader.result as string);
      setVerificationError(null);
    };
    reader.onerror = () => {
      setVerificationError(getTranslation(language, "errInvalidImage"));
    };
    reader.readAsDataURL(file);
  };

  const triggerVerification = async () => {
    if (!afterPhotoBase64) {
      setVerificationError(getTranslation(language, "errNoPhoto"));
      return;
    }
    setIsVerifying(true);
    setVerificationError(null);

    try {
      const response = await fetch(`/api/reports/${report.id}/verify-resolution`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          after_photo: afterPhotoBase64,
          verified_by: customVerifierName.trim() || "Active Citizen Auditor"
        })
      });

      if (!response.ok) {
        throw new Error("Resolution Verification Agent pipeline failed. Try again.");
      }

      const updatedReport = await response.json();
      if (onReportUpdated) {
        onReportUpdated();
      }
      setAfterPhotoBase64(null);
      setCustomVerifierName("");
    } catch (err: any) {
      setVerificationError(err.message || "Failed to analyze photos.");
    } finally {
      setIsVerifying(false);
    }
  };

  // Status colors
  const criticalityColors: Record<string, string> = {
    Low: "bg-emerald-50 text-emerald-700 border-emerald-200",
    Medium: "bg-amber-50 text-amber-700 border-amber-200",
    High: "bg-orange-50 text-orange-700 border-orange-200",
    Critical: "bg-rose-50 text-rose-700 border-rose-200 animate-pulse",
  };

  // Localized title lookups
  const localizedStatusMap: Record<string, string> = {
    "New": getTranslation(language, "statusNew"),
    "Analyzing": getTranslation(language, "statusAnalyzing"),
    "Duplicate-Merged": getTranslation(language, "statusDuplicate"),
    "Processed": getTranslation(language, "statusProcessed"),
    "Assigned": getTranslation(language, "statusAssigned"),
    "Work In Progress": getTranslation(language, "statusWIP"),
    "Awaiting Verification": getTranslation(language, "statusAwaitingVerification"),
    "Resolved": getTranslation(language, "statusResolved"),
    "Community Verified": getTranslation(language, "statusVerified"),
    "Failed": getTranslation(language, "statusFailed")
  };

  return (
    <div id={`agent-trail-${report.id}`} className="space-y-6">
      
      {/* 1. CITIZEN NOTIFIER AGENT PROGRESS TIMELINE */}
      <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-3xs space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-slate-100 pb-3">
          <div className="flex items-center gap-2">
            <div className="p-2 bg-blue-50 text-blue-600 rounded-xl">
              <Bell className="animate-swing" size={16} />
            </div>
            <div>
              <h3 className="font-display font-black text-slate-800 text-sm uppercase tracking-wide">
                {getTranslation(language, "citizenNotifierAgentTitle")}
              </h3>
              <p className="text-[10px] text-slate-400">{getTranslation(language, "citizenNotifierAgentSubtitle")}</p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <span className="text-[10px] text-slate-500 font-medium">Estimated Completion:</span>
            <span className="inline-flex items-center gap-1 bg-amber-50 border border-amber-200 px-2 py-0.5 rounded-md text-[10px] font-bold text-amber-700 font-mono">
              <Clock size={11} />
              {report.estimated_completion_days ? `${report.estimated_completion_days} Days` : "Under AI Review"}
            </span>
          </div>
        </div>

        {/* Realtime Stepper */}
        <div className="py-2 overflow-x-auto">
          <div className="flex items-center justify-between min-w-[640px] px-1">
            {steps.map((s, idx) => {
              const isCompleted = idx < currentStepIdx;
              const isActive = idx === currentStepIdx;
              const isPending = idx > currentStepIdx;

              return (
                <React.Fragment key={s.key}>
                  {/* Step Pin */}
                  <div className="flex flex-col items-center text-center w-20 shrink-0">
                    <div className={`h-8 w-8 rounded-full flex items-center justify-center font-bold text-[11px] border shadow-2xs transition-all ${
                      isCompleted 
                        ? "bg-emerald-500 border-emerald-600 text-white" 
                        : isActive 
                        ? "bg-blue-600 border-blue-700 text-white animate-pulse" 
                        : "bg-slate-50 border-slate-200 text-slate-400"
                    }`}>
                      {isCompleted ? "✓" : idx + 1}
                    </div>
                    <span className={`text-[10px] font-bold mt-1.5 leading-none block ${
                      isActive ? "text-blue-600" : isCompleted ? "text-slate-700" : "text-slate-400"
                    }`}>
                      {s.label}
                    </span>
                    <span className="text-[8px] text-slate-400 mt-0.5 block max-w-[80px] truncate">
                      {s.desc}
                    </span>
                  </div>

                  {/* Connector Line */}
                  {idx < steps.length - 1 && (
                    <div className="flex-1 h-0.5 bg-slate-100 relative min-w-[20px]">
                      <div className={`absolute top-0 left-0 h-full transition-all duration-500 ${
                        idx < currentStepIdx ? "bg-emerald-500 w-full" : "bg-slate-100 w-0"
                      }`} />
                    </div>
                  )}
                </React.Fragment>
              );
            })}
          </div>
        </div>

        {/* Active Notifier Message Box */}
        <div className="bg-slate-50/70 border border-slate-150 rounded-xl p-3 flex gap-2.5 items-start">
          <div className="p-1.5 bg-white text-blue-600 rounded-lg shadow-3xs"><Bell size={13} /></div>
          <div className="text-xs space-y-0.5">
            <span className="font-bold text-slate-700 block">Current Stage: {localizedStatusMap[report.status] || report.status}</span>
            <p className="text-slate-500 leading-normal">
              {report.status === "New" && "Incident reported successfully. Running neural duplicate and safety audits."}
              {report.status === "Analyzing" && "Visual extraction pipeline active. Categorizing hazard severity."}
              {report.status === "Duplicate-Merged" && "This report was identified as a duplication of an existing issue and has been merged."}
              {report.status === "Processed" && "Incident cataloged! Formal complaints routed. Waiting for volunteer adoption."}
              {report.status === "Assigned" && `Assigned to ${report.assigned_department || "authority team"}. Volunteer NGO group claimed responsibility.`}
              {report.status === "Work In Progress" && "Remediation crews are currently working on-site to resolve the hazard physically."}
              {report.status === "Awaiting Verification" && "Fix uploaded! Awaiting citizen verification. Please check before-and-after logs."}
              {report.status === "Resolved" && "AI Verification Agent confirms the issue has been successfully resolved!"}
              {report.status === "Community Verified" && "Community audit complete! Verification photos match perfectly. Integrity score: 95%."}
            </p>
          </div>
        </div>
      </div>

      {/* 2. NGO PARTNER SECTION & VOLUNTEER LOGS */}
      {report.ngo_claimed_by && (
        <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-3xs space-y-4">
          <div className="flex items-center justify-between border-b border-slate-100 pb-3">
            <div className="flex items-center gap-2">
              <div className="p-2 bg-emerald-50 text-emerald-600 rounded-xl">
                <Users size={16} />
              </div>
              <div>
                <h3 className="font-display font-black text-slate-800 text-sm uppercase tracking-wide">
                  NGO Adoption Status
                </h3>
                <p className="text-[10px] text-slate-400">Assigned organization coordinating the remediation plan.</p>
              </div>
            </div>
            <span className="bg-emerald-50 border border-emerald-200 text-emerald-700 font-bold text-[10px] px-2.5 py-0.5 rounded-lg font-mono">
              ★ {report.ngo_claimed_by}
            </span>
          </div>

          <div className="grid grid-cols-2 gap-3 bg-slate-50/50 p-3 rounded-xl border border-slate-150 text-xs">
            <div>
              <span className="text-[9px] text-slate-400 font-bold uppercase tracking-wider block">Assigned Authority</span>
              <span className="font-bold text-slate-700 mt-0.5 block">{report.assigned_department || "Local Municipality Office"}</span>
            </div>
            <div>
              <span className="text-[9px] text-slate-400 font-bold uppercase tracking-wider block">Est. Completion</span>
              <span className="font-bold text-amber-700 mt-0.5 block">Within {report.estimated_completion_days || 3} Days</span>
            </div>
          </div>

          {/* Volunteer Logs */}
          <div className="space-y-2">
            <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">Volunteer Progress Updates</span>
            {(!report.ngo_progress_updates || report.ngo_progress_updates.length === 0) ? (
              <p className="text-xs text-slate-400 italic">No formal progress logs reported yet. Work preparation is in progress.</p>
            ) : (
              <div className="relative border-l border-slate-200 pl-4 space-y-4 ml-2">
                {report.ngo_progress_updates.map((update, idx) => (
                  <div key={update.id} className="relative text-xs">
                    <span className="absolute -left-[21px] top-1.5 h-2 w-2 rounded-full bg-emerald-500 border-2 border-white ring-4 ring-emerald-50" />
                    <div className="flex justify-between items-center text-[10px] text-slate-400 font-bold">
                      <span>{update.ngo_name}</span>
                      <span>{new Date(update.timestamp).toLocaleTimeString([], {hour: '2-digit', minute:'2-digit'})}</span>
                    </div>
                    <p className="text-slate-700 font-medium mt-1">"{update.text}"</p>
                    {update.photo && (
                      isVideoUrl(update.photo) ? (
                        <video 
                          src={update.photo} 
                          controls
                          className="mt-2 rounded-lg border border-slate-200 max-h-24 bg-black object-contain w-full" 
                        />
                      ) : (
                        <img 
                          src={update.photo} 
                          alt="Progress update" 
                          referrerPolicy="no-referrer"
                          className="mt-2 rounded-lg border border-slate-200 max-h-24 object-cover" 
                        />
                      )
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* 3. RESOLUTION VERIFICATION AGENT PANEL */}
      {((report.status === "Processed" || report.status === "Assigned" || report.status === "Work In Progress" || report.status === "Awaiting Verification" || report.status === "Resolved") && !report.resolution_verification) && (
        <div className="bg-linear-to-b from-indigo-50/50 to-white border border-indigo-200 rounded-2xl p-5 shadow-3xs space-y-4">
          <div className="flex items-center gap-2">
            <div className="p-2 bg-indigo-100 text-indigo-700 rounded-xl">
              <Camera size={16} />
            </div>
            <div>
              <h3 className="font-display font-black text-slate-800 text-sm uppercase tracking-wide">
                Resolution Verification Agent
              </h3>
              <p className="text-[10px] text-slate-500">Have authorities or NGOs completed this fix? Upload an AFTER photo to run the AI audit.</p>
            </div>
          </div>

          <div className="space-y-4 pt-1">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block mb-1">Verifier Name (Optional)</label>
                <input 
                  type="text" 
                  value={customVerifierName}
                  onChange={(e) => setCustomVerifierName(e.target.value)}
                  placeholder="e.g. Ward Inspector or Active Citizen"
                  className="w-full bg-white border border-slate-200 rounded-xl px-3 py-2 text-xs focus:outline-hidden focus:border-indigo-500"
                />
              </div>

              <div>
                <label className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block mb-1">After Photo Upload</label>
                <input 
                  type="file" 
                  accept="image/*"
                  onChange={handlePhotoUpload}
                  className="w-full text-xs text-slate-500 file:mr-3 file:py-1.5 file:px-3 file:rounded-xl file:border-0 file:text-[11px] file:font-bold file:bg-indigo-50 file:text-indigo-700 hover:file:bg-indigo-100"
                />
              </div>
            </div>

            {afterPhotoBase64 && (
              <div className="bg-slate-50 p-2.5 rounded-xl border border-slate-200 max-w-xs relative">
                <img 
                  src={afterPhotoBase64} 
                  alt="Proposed fix upload" 
                  referrerPolicy="no-referrer"
                  className="rounded-lg object-cover w-full h-32" 
                />
                <button 
                  onClick={() => setAfterPhotoBase64(null)}
                  className="absolute top-1.5 right-1.5 bg-slate-900/80 text-white rounded-full p-1 hover:bg-slate-950"
                >
                  ✕
                </button>
              </div>
            )}

            {verificationError && (
              <p className="text-[10px] font-bold text-rose-600">{verificationError}</p>
            )}

            <button
              onClick={triggerVerification}
              disabled={isVerifying || !afterPhotoBase64}
              className="w-full bg-indigo-600 hover:bg-indigo-700 disabled:bg-slate-200 text-white font-bold text-xs py-2.5 rounded-xl transition-all shadow-md shadow-indigo-500/10 cursor-pointer disabled:cursor-not-allowed flex items-center justify-center gap-1.5"
            >
              {isVerifying ? (
                <>
                  <Loader2 className="animate-spin text-white" size={13} />
                  <span>Analyzing Images & Comparing Before/After...</span>
                </>
              ) : (
                <>
                  <Sparkles size={13} />
                  <span>Verify and Close Incident</span>
                </>
              )}
            </button>
          </div>
        </div>
      )}

      {/* RESOLUTION VERIFICATION OUTCOME DISPLAY */}
      {report.resolution_verification && (
        <div className="bg-white border border-emerald-200 rounded-2xl p-5 shadow-3xs space-y-4">
          <div className="flex items-center justify-between border-b border-emerald-100 pb-3">
            <div className="flex items-center gap-2">
              <div className="p-2 bg-emerald-50 text-emerald-600 rounded-xl">
                <Award size={16} />
              </div>
              <div>
                <h3 className="font-display font-black text-slate-800 text-sm uppercase tracking-wide">
                  Resolution Verified by AI Agent
                </h3>
                <p className="text-[10px] text-slate-400">Before-and-after neural image auditing logs.</p>
              </div>
            </div>
            <span className={`font-bold text-[10px] border px-2.5 py-0.5 rounded-lg ${
              report.resolution_verification.resolution_status === "Fully Resolved"
                ? "bg-emerald-50 border-emerald-200 text-emerald-700"
                : "bg-amber-50 border-amber-200 text-amber-700"
            }`}>
              {report.resolution_verification.resolution_status}
            </span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <span className="text-[9px] font-bold text-slate-400 uppercase tracking-wider block">Before (Hazard)</span>
              {isVideoUrl(report.photo) ? (
                <video 
                  src={report.photo} 
                  controls
                  className="rounded-xl border border-slate-200 object-contain bg-black w-full h-32" 
                />
              ) : (
                <img 
                  src={report.photo} 
                  alt="Before hazard" 
                  referrerPolicy="no-referrer"
                  className="rounded-xl border border-slate-200 object-cover w-full h-32" 
                />
              )}
            </div>
            <div className="space-y-1.5">
              <span className="text-[9px] font-bold text-slate-400 uppercase tracking-wider block">After (Remediation)</span>
              {report.resolution_verification.after_photo ? (
                isVideoUrl(report.resolution_verification.after_photo) ? (
                  <video 
                    src={report.resolution_verification.after_photo} 
                    controls
                    className="rounded-xl border border-slate-200 object-contain bg-black w-full h-32" 
                  />
                ) : (
                  <img 
                    src={report.resolution_verification.after_photo} 
                    alt="After remediation" 
                    referrerPolicy="no-referrer"
                    className="rounded-xl border border-slate-200 object-cover w-full h-32" 
                  />
                )
              ) : (
                <div className="rounded-xl border border-slate-200 bg-slate-50 flex items-center justify-center h-32 text-xs italic text-slate-400">
                  No after image registered
                </div>
              )}
            </div>
          </div>

          <div className="bg-slate-50/70 p-3.5 border border-slate-150 rounded-xl space-y-2 text-xs">
            <div className="flex justify-between items-center text-[10px] font-bold text-slate-500">
              <span>Verifier: {report.resolution_verification.verified_by}</span>
              <span className="font-mono text-emerald-600">Confidence Score: {report.resolution_verification.confidence_score}%</span>
            </div>
            <p className="text-slate-600 leading-relaxed font-medium">
              "{report.resolution_verification.explanation}"
            </p>
          </div>

          <div className="bg-teal-600 text-white rounded-xl p-3 flex items-center justify-between shadow-xs">
            <div className="flex items-center gap-2">
              <Sparkles className="animate-spin text-yellow-300" size={16} />
              <div>
                <p className="font-bold text-xs">Verification Rewards Distributed!</p>
                <p className="text-[10px] opacity-90">Citizen verifier earned +25 XP, original reporter awarded +50 XP!</p>
              </div>
            </div>
            <span className="font-bold text-sm font-display bg-white/20 px-2 py-0.5 rounded-lg border border-white/20">+75 PTS</span>
          </div>
        </div>
      )}

      {/* 4. ORIGINAL SEQUENTIAL AGENT TRIAL (Intake to Letter Generation) */}
      <div className="flex items-center justify-between border-t border-slate-100 pt-5">
        <div>
          <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Internal Operations Log</span>
          <h4 className="font-display font-black text-slate-800 text-xs uppercase tracking-wide">
            Detailed Neural Agent Execution Trail
          </h4>
        </div>
      </div>

      <div className="flow-root pl-2">
        <div className="space-y-4">
          
          {/* STEP 1: INTAKE & VISION AGENT */}
          <div className="bg-white border border-slate-200 rounded-xl p-4 shadow-3xs space-y-3">
            <div className="flex items-center justify-between">
              <h4 className="text-xs font-bold text-slate-800 flex items-center gap-2">
                <span className="h-5 w-5 bg-blue-50 text-blue-600 rounded-md flex items-center justify-center font-mono font-bold text-[10px]">1</span>
                AGENT 1: INTAKE & VISION
                {getStepStatus("vision") === "active" && (
                  report.is_retrying ? (
                    <span className="rounded bg-amber-50 border border-amber-200 px-1.5 py-0.5 text-[9px] text-amber-600 animate-pulse font-semibold">
                      Retrying... (Attempt {report.retry_attempt || 1}/3)
                    </span>
                  ) : (
                    <span className="rounded bg-teal-50 px-1.5 py-0.5 text-[9px] text-teal-600 animate-pulse">Analyzing Image</span>
                  )
                )}
              </h4>
              {report.agent1_output ? (
                <span className="text-[10px] text-teal-600 font-bold font-mono">CONFIDENCE: {report.agent1_output.visual_confidence_score}%</span>
              ) : (
                <span className="text-[10px] text-slate-400 font-bold font-mono">PENDING</span>
              )}
            </div>
            
            <div className="text-xs text-slate-700">
              {getStepStatus("vision") === "pending" && (
                <p className="text-slate-400 italic text-xs">Waiting for photo submission...</p>
              )}
              {getStepStatus("vision") === "active" && (
                <div className="space-y-2">
                  <p className="text-teal-600 font-medium animate-pulse text-xs">
                    {report.is_retrying 
                      ? "Temporary server high load. Retrying vision analysis (Attempt " + (report.retry_attempt || 1) + "/3)..." 
                      : "Analyzing photo structure and metadata..."}
                  </p>
                  <div className="h-1 bg-teal-50 rounded-full overflow-hidden">
                    <div className="h-full bg-teal-500 rounded-full animate-pulse" style={{ width: "60%" }} />
                  </div>
                </div>
              )}
              {report.agent1_output && (
                <div className="space-y-3">
                  <div className="flex flex-wrap gap-2">
                    <span className="inline-flex items-center rounded-md bg-slate-100 px-2 py-0.5 text-[10px] font-medium text-slate-800">
                      Category: {report.agent1_output.category}
                    </span>
                    {report.agent1_output.visual_confidence_score < 30 ? (
                      <span className="inline-flex items-center rounded-md bg-rose-50 border border-rose-200 px-2 py-0.5 text-[10px] font-medium text-rose-800">
                        Low Confidence Blocked
                      </span>
                    ) : (
                      <span className="inline-flex items-center rounded-md bg-emerald-50 border border-emerald-200 px-2 py-0.5 text-[10px] font-medium text-emerald-800">
                        Confidence Acceptable ({report.agent1_output.visual_confidence_score}%)
                      </span>
                    )}
                  </div>
                  <p className="font-semibold text-slate-800">"{report.agent1_output.description}"</p>
                  
                  {report.agent1_output.video_analysis && (
                    <div className="bg-linear-to-r from-indigo-50/50 to-teal-50/50 border border-indigo-100 rounded-xl p-3 space-y-2 mt-2">
                      <div className="flex items-center gap-1.5 font-bold text-[10px] text-indigo-700 uppercase tracking-wide">
                        <Sparkles size={12} className="text-indigo-500 animate-pulse" />
                        <span>Multimodal Video Triaging Audit</span>
                      </div>
                      <div className="grid grid-cols-2 gap-2 text-[10px] font-medium text-slate-600">
                        <div>
                          <span className="text-slate-400 block uppercase text-[8px]">Hazard Category</span>
                          <span className="text-indigo-800 font-bold">{report.agent1_output.video_analysis.HazardCategory}</span>
                        </div>
                        <div>
                          <span className="text-slate-400 block uppercase text-[8px]">Severity Estimate</span>
                          <span className="text-rose-700 font-bold">{report.agent1_output.video_analysis.SeverityEstimate}</span>
                        </div>
                      </div>
                      <div className="pt-1">
                        <span className="text-slate-400 block uppercase text-[8px] font-bold">Full Video Context Analysis</span>
                        <p className="text-slate-700 leading-relaxed italic text-[11px] mt-0.5 font-semibold">
                          "{report.agent1_output.video_analysis.ExtractedVisualContext}"
                        </p>
                      </div>
                    </div>
                  )}

                  {report.agent1_output.visible_hazards.length > 0 && (
                    <div>
                      <span className="text-[9px] font-bold text-slate-400 block mb-1 uppercase tracking-wider">Identified Hazards</span>
                      <div className="flex flex-wrap gap-1">
                        {report.agent1_output.visible_hazards.map((hazard, i) => (
                          <span key={i} className="inline-flex items-center rounded-md bg-amber-50 border border-amber-200 px-2 py-0.5 text-[10px] text-amber-800 font-medium">
                            ⚠️ {hazard}
                          </span>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>

          {/* STEP 2: DUPLICATE CHECK AGENT */}
          <div className="bg-white border border-slate-200 rounded-xl p-4 shadow-3xs space-y-3">
            <div className="flex items-center justify-between">
              <h4 className="text-xs font-bold text-slate-800 flex items-center gap-2">
                <span className="h-5 w-5 bg-blue-50 text-blue-600 rounded-md flex items-center justify-center font-mono font-bold text-[10px]">2</span>
                AGENT 2: DUPLICATE CHECK
                {getStepStatus("duplicate") === "active" && (
                  report.is_retrying ? (
                    <span className="rounded bg-amber-50 border border-amber-200 px-1.5 py-0.5 text-[9px] text-amber-600 animate-pulse font-semibold">
                      Retrying... (Attempt {report.retry_attempt || 1}/3)
                    </span>
                  ) : (
                    <span className="rounded bg-teal-50 px-1.5 py-0.5 text-[9px] text-teal-600 animate-pulse">Cross-Referencing Database</span>
                  )
                )}
              </h4>
              {report.agent2_output ? (
                <span className={`text-[10px] font-bold uppercase ${report.agent2_output.is_duplicate ? 'text-indigo-600' : 'text-green-600'}`}>
                  {report.agent2_output.is_duplicate ? 'DUPLICATE' : 'UNIQUE REPORT'}
                </span>
              ) : (
                <span className="text-[10px] text-slate-400 font-bold font-mono">PENDING</span>
              )}
            </div>

            <div className="text-xs text-slate-700">
              {getStepStatus("duplicate") === "pending" && (
                <p className="text-slate-400 italic text-xs">Awaiting Agent 1 completion...</p>
              )}
              {getStepStatus("duplicate") === "skipped" && (
                <p className="text-slate-400 italic text-xs">Skipped — Visual evaluation failed confidence thresholds.</p>
              )}
              {getStepStatus("duplicate") === "active" && (
                <div className="space-y-2">
                  <p className="text-teal-600 font-medium animate-pulse text-xs">
                    {report.is_retrying 
                      ? "Temporary server high load. Retrying duplicate check (Attempt " + (report.retry_attempt || 1) + "/3)..." 
                      : "Scanning existing same-category reports..."}
                  </p>
                  <div className="h-1 w-full bg-teal-50 rounded-full overflow-hidden">
                    <div className="h-full bg-teal-500 rounded-full animate-pulse" style={{ width: "75%" }} />
                  </div>
                </div>
              )}
              {report.agent2_output && (
                <div className="space-y-3">
                  <div className="flex items-center gap-2">
                    {report.agent2_output.is_duplicate ? (
                      <span className="inline-flex items-center gap-1 rounded-md bg-indigo-50 border border-indigo-200 px-2 py-0.5 text-[10px] font-semibold text-indigo-700">
                        Duplicate Identified ({report.agent2_output.matched_report_id})
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 rounded-md bg-emerald-50 border border-emerald-200 px-2 py-0.5 text-[10px] font-semibold text-emerald-700">
                        Unique Incident Verified
                      </span>
                    )}
                  </div>
                  <p className="text-slate-600 leading-relaxed"><span className="font-semibold text-slate-800">Reasoning: </span>{report.agent2_output.reasoning}</p>
                </div>
              )}
            </div>
          </div>

          {/* STEP 3: PRIORITY & ROUTING AGENT */}
          <div className="bg-white border border-slate-200 rounded-xl p-4 shadow-3xs space-y-3">
            <div className="flex items-center justify-between">
              <h4 className="text-xs font-bold text-slate-800 flex items-center gap-2">
                <span className="h-5 w-5 bg-blue-50 text-blue-600 rounded-md flex items-center justify-center font-mono font-bold text-[10px]">3</span>
                AGENT 3: PRIORITY & ROUTING
                {getStepStatus("priority") === "active" && (
                  report.is_retrying ? (
                    <span className="rounded bg-amber-50 border border-amber-200 px-1.5 py-0.5 text-[9px] text-amber-600 animate-pulse font-semibold">
                      Retrying... (Attempt {report.retry_attempt || 1}/3)
                    </span>
                  ) : (
                    <span className="rounded bg-teal-50 px-1.5 py-0.5 text-[9px] text-teal-600 animate-pulse">Calculating Criticality</span>
                  )
                )}
              </h4>
              {report.agent3_output ? (
                <span className="text-[10px] text-orange-600 font-bold uppercase font-mono">
                  PRIORITY {report.agent3_output.priority_score}/10
                </span>
              ) : (
                <span className="text-[10px] text-slate-400 font-bold font-mono">PENDING</span>
              )}
            </div>

            <div className="text-xs text-slate-700">
              {getStepStatus("priority") === "pending" && (
                <p className="text-slate-400 italic text-xs">Awaiting duplicate screening...</p>
              )}
              {getStepStatus("priority") === "skipped" && (
                <p className="text-slate-400 italic text-xs">Skipped — Report is closed (duplicate or low confidence).</p>
              )}
              {getStepStatus("priority") === "active" && (
                <div className="space-y-2">
                  <p className="text-teal-600 font-medium animate-pulse text-xs">
                    {report.is_retrying 
                      ? "Temporary server high load. Retrying priority calculations (Attempt " + (report.retry_attempt || 1) + "/3)..." 
                      : "Evaluating population impact and life safety factors..."}
                  </p>
                  <div className="h-1 w-full bg-teal-50 rounded-full overflow-hidden">
                    <div className="h-full bg-teal-500 rounded-full animate-pulse" style={{ width: "45%" }} />
                  </div>
                </div>
              )}
              {report.agent3_output && (
                <div className="space-y-3">
                  <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
                    <div className="rounded-lg bg-slate-50 p-2 border border-slate-100">
                      <span className="text-[9px] uppercase font-bold text-slate-400 block tracking-wider">Priority Score</span>
                      <span className="text-sm font-bold text-slate-800 font-mono">{report.agent3_output.priority_score}/10</span>
                    </div>
                    <div className={`rounded-lg p-2 border ${criticalityColors[report.agent3_output.criticality_level] || "bg-slate-50 text-slate-800"}`}>
                      <span className="text-[9px] uppercase font-bold text-slate-400 block tracking-wider">Criticality</span>
                      <span className="text-sm font-bold">{report.agent3_output.criticality_level}</span>
                    </div>
                    <div className="rounded-lg bg-slate-50 p-2 border border-slate-100 col-span-2 sm:col-span-1">
                      <span className="text-[9px] uppercase font-bold text-slate-400 block tracking-wider">Assigned Department</span>
                      <span className="text-xs font-semibold text-slate-800 truncate block mt-0.5">{report.agent3_output.department}</span>
                    </div>
                  </div>
                  <p className="text-slate-600 leading-relaxed"><span className="font-semibold text-slate-800">Routing Rationale: </span>{report.agent3_output.justification}</p>
                </div>
              )}
            </div>
          </div>

          {/* STEP 4: RESOLUTION DRAFTING AGENT */}
          <div className="bg-white border border-slate-200 rounded-xl p-4 shadow-3xs space-y-3">
            <div className="flex items-center justify-between">
              <h4 className="text-xs font-bold text-slate-800 flex items-center gap-2">
                <span className="h-5 w-5 bg-blue-50 text-blue-600 rounded-md flex items-center justify-center font-mono font-bold text-[10px]">4</span>
                AGENT 4: RESOLUTION DRAFT
                {getStepStatus("resolution") === "active" && (
                  report.is_retrying ? (
                    <span className="rounded bg-amber-50 border border-amber-200 px-1.5 py-0.5 text-[9px] text-amber-600 animate-pulse font-semibold">
                      Retrying... (Attempt {report.retry_attempt || 1}/3)
                    </span>
                  ) : (
                    <span className="rounded bg-teal-50 px-1.5 py-0.5 text-[9px] text-teal-600 animate-pulse">Drafting Documents</span>
                  )
                )}
              </h4>
              {report.agent4_output ? (
                <span className="text-[10px] text-teal-600 font-bold uppercase">DRAFT READY</span>
              ) : (
                <span className="text-[10px] text-slate-400 font-bold font-mono">PENDING</span>
              )}
            </div>

            <div className="text-xs text-slate-700">
              {getStepStatus("resolution") === "pending" && (
                <p className="text-slate-400 italic text-xs">Awaiting priority mapping...</p>
              )}
              {getStepStatus("resolution") === "skipped" && (
                <p className="text-slate-400 italic text-xs">Skipped — Report is closed.</p>
              )}
              {getStepStatus("resolution") === "active" && (
                <div className="space-y-2">
                  <p className="text-teal-600 font-medium animate-pulse text-xs">
                    {report.is_retrying 
                      ? "Temporary server high load. Retrying resolution document generation (Attempt " + (report.retry_attempt || 1) + "/3)..." 
                      : "Generating official letter draft and resident-facing update..."}
                  </p>
                  <div className="h-1 w-full bg-teal-50 rounded-full overflow-hidden">
                    <div className="h-full bg-teal-500 rounded-full animate-pulse" style={{ width: "90%" }} />
                  </div>
                </div>
              )}
              {report.agent4_output && (
                <div className="space-y-3">
                  <div className="bg-emerald-50/40 rounded-lg p-3 border border-emerald-100 flex items-start gap-2">
                    <Building className="text-emerald-500 mt-0.5 shrink-0" size={14} />
                    <div>
                      <span className="text-[9px] uppercase font-bold text-emerald-600 tracking-wider">Citizen Update</span>
                      <p className="text-slate-700 font-medium mt-1">"{report.agent4_output.citizen_update}"</p>
                    </div>
                  </div>

                  <div className="border border-slate-200 rounded-lg overflow-hidden">
                    <button
                      type="button"
                      onClick={() => setShowLetter(!showLetter)}
                      className="w-full bg-slate-50 px-3 py-2 border-b border-slate-200 flex items-center justify-between text-left hover:bg-slate-100 transition-colors cursor-pointer"
                    >
                      <div className="flex items-center gap-2 text-slate-800">
                        <FileText size={14} className="text-slate-500" />
                        <span className="font-semibold text-xs">Formal Complaint Letter Draft</span>
                      </div>
                      {showLetter ? <ChevronUp size={14} className="text-slate-500" /> : <ChevronDown size={14} className="text-slate-500" />}
                    </button>
                    
                    {showLetter && (
                      <div className="p-3 bg-slate-50/50 font-mono text-[10px] text-slate-600 leading-relaxed whitespace-pre-line max-h-48 overflow-y-auto">
                        {report.agent4_output.complaint_letter}
                      </div>
                    )}
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>

      {report.status === "Failed" && (
        <div className="rounded-xl border border-red-200 bg-red-50 p-4">
          <div className="flex gap-2">
            <ShieldAlert size={16} className="text-red-500 shrink-0 mt-0.5" />
            <div>
              <h4 className="font-bold text-red-900 text-xs">Multi-Agent Pipeline Failed</h4>
              <p className="text-[10px] text-red-700 mt-1">{report.error_message || "A model connection error occurred. Please try resubmitting this report."}</p>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
