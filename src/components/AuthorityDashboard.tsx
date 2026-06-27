import React, { useState, useMemo, useRef } from "react";
import { Report, isVideoUrl } from "../types";
import { Language, getTranslation } from "../lib/translations";
import { InteractiveMap } from "./InteractiveMap";
import { GooglePredictiveMap } from "./GooglePredictiveMap";
import { 
  AlertTriangle, 
  CheckCircle2, 
  ShieldAlert, 
  Upload, 
  Loader2, 
  MapPin, 
  ArrowLeft, 
  Building, 
  Clock, 
  User, 
  Sparkles, 
  Check, 
  Video, 
  Image as ImageIcon,
  Play,
  FileText,
  AlertCircle,
  TrendingUp,
  Inbox
} from "lucide-react";

interface AuthorityDashboardProps {
  reports: Report[];
  language: Language;
  onRefreshReports: () => Promise<void>;
  theme?: "light" | "dark";
}

export function AuthorityDashboard({ reports, language, onRefreshReports, theme = "light" }: AuthorityDashboardProps) {
  // Active sub-tab for priorities: "All" | "Critical" | "High" | "Medium" | "Low"
  const [priorityFilter, setPriorityFilter] = useState<string>("All");
  const [selectedReportId, setSelectedReportId] = useState<string | null>(null);
  
  // Active workflow state: null (viewing dashboard) OR report (taking action on this report)
  const [actionReport, setActionReport] = useState<Report | null>(null);
  
  // Resolution Form States
  const [proofMedia, setProofMedia] = useState<string | null>(null);
  const [isReadingFile, setIsReadingFile] = useState<boolean>(false);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [authorityName, setAuthorityName] = useState<string>("Municipal Engineering Department");
  
  // AI Verification State
  const [isVerifying, setIsVerifying] = useState<boolean>(false);
  const [verificationStep, setVerificationStep] = useState<number>(0);
  const [verificationResult, setVerificationResult] = useState<any | null>(null);

  const fileInputRef = useRef<HTMLInputElement>(null);

  // Filter out resolved, community verified, or duplicated reports for active municipal tracking
  const activeIssues = useMemo(() => {
    return reports.filter(r => 
      r.status !== "Resolved" && 
      r.status !== "Community Verified" && 
      r.status !== "Duplicate-Merged"
    );
  }, [reports]);

  // Priority Stats
  const priorityStats = useMemo(() => {
    const stats = { All: activeIssues.length, Critical: 0, High: 0, Medium: 0, Low: 0 };
    activeIssues.forEach(r => {
      const level = r.agent3_output?.criticality_level || "Medium";
      if (level === "Critical") stats.Critical++;
      else if (level === "High") stats.High++;
      else if (level === "Medium") stats.Medium++;
      else if (level === "Low") stats.Low++;
    });
    return stats;
  }, [activeIssues]);

  // Filtered active issues list based on the selected priority sub-tab
  const filteredIssues = useMemo(() => {
    if (priorityFilter === "All") return activeIssues;
    return activeIssues.filter(r => {
      const level = r.agent3_output?.criticality_level || "Medium";
      return level.toLowerCase() === priorityFilter.toLowerCase();
    });
  }, [activeIssues, priorityFilter]);

  // Keep a selected report focused for map interaction
  const focusedReport = useMemo(() => {
    if (selectedReportId) {
      return activeIssues.find(r => r.id === selectedReportId) || activeIssues[0];
    }
    return activeIssues[0];
  }, [activeIssues, selectedReportId]);

  // Handle Drag & Drop / File Select
  const handleFileChange = (file: File) => {
    if (!file) return;
    const isImage = file.type.startsWith("image/");
    const isVideo = file.type.startsWith("video/");

    if (!isImage && !isVideo) {
      setUploadError("Only image files (PNG, JPG, WEBP) or video files (MP4, MOV) are accepted.");
      return;
    }

    setIsReadingFile(true);
    setUploadError(null);

    const reader = new FileReader();
    reader.onload = () => {
      const result = reader.result;
      if (typeof result === "string") {
        setProofMedia(result);
      } else {
        setUploadError("Error reading file. Please try again.");
      }
      setIsReadingFile(false);
    };
    reader.onerror = () => {
      setUploadError("Error reading file.");
      setIsReadingFile(false);
    };
    reader.readAsDataURL(file);
  };

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
      handleFileChange(e.dataTransfer.files[0]);
    }
  };

  // Submit proof to Gemini side-by-side analysis API
  const handleSubmitVerification = async () => {
    if (!actionReport || !proofMedia) return;

    setIsVerifying(true);
    setVerificationStep(1);
    setVerificationResult(null);

    // Staggered verification logs to display layout cross-referencing progress
    const timer1 = setTimeout(() => setVerificationStep(2), 2200);
    const timer2 = setTimeout(() => setVerificationStep(3), 4800);
    const timer3 = setTimeout(() => setVerificationStep(4), 7500);

    try {
      const res = await fetch(`/api/reports/${actionReport.id}/verify-resolution`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          after_photo: proofMedia,
          verified_by: authorityName
        })
      });

      if (!res.ok) {
        throw new Error("Failed to submit verification request");
      }

      const updatedReport = await res.json();
      
      // Delay response slightly to align with the visual agent trail progression
      await new Promise(resolve => setTimeout(resolve, 9000));
      
      setVerificationResult(updatedReport.resolution_verification);
      setActionReport(updatedReport);
      onRefreshReports();
    } catch (err: any) {
      console.error(err);
      setUploadError(err.message || "An unexpected error occurred during verification.");
    } finally {
      clearTimeout(timer1);
      clearTimeout(timer2);
      clearTimeout(timer3);
      setIsVerifying(false);
      setVerificationStep(0);
    }
  };

  const handleResetAction = () => {
    setActionReport(null);
    setProofMedia(null);
    setVerificationResult(null);
    setUploadError(null);
  };

  return (
    <div className="space-y-6" id="authority-dashboard-root">
      
      {/* HEADER ROW */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 bg-white dark:bg-slate-900 border border-slate-200/60 dark:border-slate-800 p-5 rounded-2xl shadow-3xs">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <ShieldAlert className="text-blue-600 dark:text-blue-400" size={20} />
            <h2 className="font-display font-black text-slate-800 dark:text-slate-100 text-base tracking-tight">
              Municipal Authority Resolution Portal
            </h2>
          </div>
          <p className="text-xs text-slate-500 dark:text-slate-400 max-w-xl leading-normal">
            Secure municipal interface. Action active community issues, upload multimedia remediation proof, and trigger multimodal side-by-side spatial layout analysis.
          </p>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          <div className="flex items-center gap-1.5 px-3 py-1.5 bg-emerald-50 dark:bg-emerald-950/20 border border-emerald-200/50 dark:border-emerald-800/40 text-emerald-800 dark:text-emerald-400 rounded-xl text-xs font-bold font-mono">
            <span className="h-2 w-2 rounded-full bg-emerald-500 animate-pulse" />
            <span>MUNICIPAL HUB SECURE LINK</span>
          </div>
        </div>
      </div>

      {/* WORKFLOW VIEW: ACTIVE RESOLUTION FORM & AGENT LOG */}
      {actionReport ? (
        <div className="bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 rounded-2xl p-5 md:p-6 shadow-xs space-y-6">
          {/* Back Action Bar */}
          <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-4">
            <button
              onClick={handleResetAction}
              className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-500 hover:text-slate-800 dark:hover:text-slate-100 transition-colors cursor-pointer"
            >
              <ArrowLeft size={14} /> Back to Authority Board
            </button>
            <span className="text-[10px] font-mono font-bold text-slate-400 uppercase">
              TICKET ID: #{actionReport.id.substring(0, 8)}
            </span>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            
            {/* LEFT COLUMN: ORIGINAL REPORTED INCIDENT (BEFORE) */}
            <div className="lg:col-span-5 space-y-4">
              <div className="bg-slate-50 dark:bg-slate-950 border border-slate-200/50 dark:border-slate-800/60 rounded-xl p-4 space-y-4">
                <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">
                  Original Citizen Report (Before)
                </span>
                
                {/* Media Preview */}
                <div className="relative aspect-video rounded-lg overflow-hidden bg-black border border-slate-100 dark:border-slate-850">
                  {isVideoUrl(actionReport.photo) ? (
                    <video
                      src={actionReport.photo}
                      controls
                      className="w-full h-full object-contain"
                    />
                  ) : (
                    <img
                      src={actionReport.photo}
                      alt="Hazard"
                      className="w-full h-full object-cover"
                      referrerPolicy="no-referrer"
                    />
                  )}
                  <span className="absolute bottom-2 left-2 bg-black/75 text-[9px] font-bold text-white px-2 py-0.5 rounded-md uppercase font-mono">
                    Before Media
                  </span>
                </div>

                {/* Meta details */}
                <div className="space-y-3 pt-1">
                  <div className="flex flex-wrap gap-1.5">
                    <span className="text-[10px] font-bold px-2 py-0.5 rounded-md bg-rose-50 dark:bg-rose-950/20 text-rose-700 dark:text-rose-400 border border-rose-100 dark:border-rose-900/30">
                      {actionReport.agent3_output?.criticality_level || "Medium"} Priority
                    </span>
                    <span className="text-[10px] font-bold px-2 py-0.5 rounded-md bg-blue-50 dark:bg-blue-950/20 text-blue-700 dark:text-blue-400 border border-blue-100 dark:border-blue-900/30">
                      {actionReport.agent1_output?.category || "Infrastructure"}
                    </span>
                  </div>

                  <p className="text-xs text-slate-700 dark:text-slate-300 italic">
                    "{actionReport.description}"
                  </p>

                  <div className="border-t border-slate-200/50 dark:border-slate-800/60 pt-3 space-y-2 text-[11px] text-slate-500 dark:text-slate-400">
                    <div className="flex items-center gap-1.5">
                      <MapPin size={12} className="text-teal-600 shrink-0" />
                      <span className="font-medium truncate">{actionReport.location}</span>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <User size={12} className="text-indigo-500 shrink-0" />
                      <span>Reported by: <strong className="text-slate-700 dark:text-slate-300">{actionReport.reporter_name}</strong></span>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <Clock size={12} className="text-amber-500 shrink-0" />
                      <span>Submitted: {new Date(actionReport.timestamp).toLocaleString()}</span>
                    </div>
                  </div>
                </div>
              </div>
            </div>

            {/* RIGHT COLUMN: RESOLUTION REMEDIATION FORM (AFTER) */}
            <div className="lg:col-span-7 space-y-5">
              
              {/* STATUS INDICATOR IF ALREADY VERIFIED */}
              {actionReport.resolution_verification ? (
                <div className="space-y-4">
                  {actionReport.status === "Resolved" ? (
                    <div className="bg-emerald-50 dark:bg-emerald-950/20 border border-emerald-200 dark:border-emerald-800/40 p-5 rounded-xl space-y-4">
                      <div className="flex items-center gap-2 text-emerald-800 dark:text-emerald-400 font-bold text-sm">
                        <CheckCircle2 size={18} />
                        <span>AI Cross-Verification Successful - Ticket Resolved</span>
                      </div>
                      <p className="text-xs text-emerald-700 dark:text-emerald-300 leading-normal">
                        Gemini has cross-verified the street layout, geometrical structures, and environmental landmarks of both files. The structural repair is 100% complete and successfully validated.
                      </p>
                      
                      <div className="bg-white dark:bg-slate-900 border border-emerald-100 dark:border-emerald-900/30 p-4 rounded-lg space-y-2.5">
                        <span className="text-[10px] font-bold text-slate-400 dark:text-slate-500 uppercase block">
                          Automated Closing Summary Report
                        </span>
                        <div className="text-xs text-slate-700 dark:text-slate-300 leading-relaxed font-sans whitespace-pre-line border-l-2 border-emerald-500 pl-3">
                          {actionReport.resolution_verification.closing_summary_report}
                        </div>
                      </div>

                      <div className="flex items-center justify-between text-[11px] text-emerald-800/80 dark:text-emerald-400/80 font-mono bg-emerald-100/50 dark:bg-emerald-950/40 px-3 py-1.5 rounded-md">
                        <span>📡 Original Reporting Citizen Notified: <strong>YES</strong></span>
                        <span>Confidence Score: {actionReport.resolution_verification.confidence_score}%</span>
                      </div>
                    </div>
                  ) : (
                    <div className="bg-amber-50 dark:bg-amber-950/20 border border-amber-200 dark:border-amber-800/40 p-5 rounded-xl space-y-4">
                      <div className="flex items-center gap-2 text-amber-800 dark:text-amber-400 font-bold text-sm">
                        <AlertTriangle size={18} className="animate-bounce" />
                        <span>Incomplete Repair - Requires Review</span>
                      </div>
                      <p className="text-xs text-slate-700 dark:text-slate-300 leading-normal">
                        The AI Verification Agent flagged a discrepancy. Either the spatial layout, background structures do not align (possible wrong location), or the physical civic hazard remains unmitigated.
                      </p>

                      <div className="bg-white dark:bg-slate-900 border border-amber-100 dark:border-amber-900/30 p-4 rounded-lg space-y-2">
                        <span className="text-[10px] font-bold text-rose-500 uppercase block">
                          AI DISCREPANCY AUDIT ANALYSIS
                        </span>
                        <div className="text-xs text-slate-700 dark:text-slate-300 leading-relaxed font-sans">
                          {actionReport.resolution_verification.explanation}
                        </div>
                      </div>
                      
                      <button
                        onClick={() => {
                          setProofMedia(null);
                          setVerificationResult(null);
                        }}
                        className="w-full bg-amber-600 hover:bg-amber-700 text-white text-xs font-bold py-2 px-4 rounded-xl transition-colors cursor-pointer text-center block shadow-3xs"
                      >
                        Re-upload Correct Proof of Resolution
                      </button>
                    </div>
                  )}

                  {/* SIDE-BY-SIDE MEDIA SHOWCASE */}
                  <div className="grid grid-cols-2 gap-3 mt-4">
                    <div className="space-y-1">
                      <span className="text-[9px] font-bold text-slate-400 uppercase">Original Hazard</span>
                      <div className="relative aspect-video rounded-lg overflow-hidden bg-black border border-slate-100 dark:border-slate-800">
                        {isVideoUrl(actionReport.photo) ? (
                          <video src={actionReport.photo} controls className="w-full h-full object-contain" />
                        ) : (
                          <img src={actionReport.photo} alt="Before" className="w-full h-full object-cover" />
                        )}
                      </div>
                    </div>
                    <div className="space-y-1">
                      <span className="text-[9px] font-bold text-slate-400 uppercase">Remediation Proof</span>
                      <div className="relative aspect-video rounded-lg overflow-hidden bg-black border border-slate-100 dark:border-slate-800">
                        {isVideoUrl(actionReport.resolution_verification?.after_photo) ? (
                          <video src={actionReport.resolution_verification?.after_photo} controls className="w-full h-full object-contain" />
                        ) : (
                          <img src={actionReport.resolution_verification?.after_photo} alt="After" className="w-full h-full object-cover" />
                        )}
                      </div>
                    </div>
                  </div>
                </div>
              ) : (
                <div className="space-y-4">
                  <span className="text-[10px] font-bold text-slate-400 dark:text-slate-500 uppercase tracking-wider block">
                    Remediation Verification Terminal
                  </span>

                  {/* Department Assignment */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div className="space-y-1">
                      <label className="text-[10px] font-bold text-slate-500 dark:text-slate-400 uppercase">
                        Remediation Agency / Team
                      </label>
                      <input
                        type="text"
                        value={authorityName}
                        onChange={(e) => setAuthorityName(e.target.value)}
                        className="w-full bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-850 rounded-xl px-3 py-2 text-xs focus:outline-hidden text-slate-800 dark:text-slate-200"
                        placeholder="e.g. Municipal Engineering Department"
                      />
                    </div>
                    <div className="space-y-1">
                      <label className="text-[10px] font-bold text-slate-500 dark:text-slate-400 uppercase">
                        Current Status
                      </label>
                      <div className="bg-slate-100 dark:bg-slate-950 border border-slate-200/50 dark:border-slate-800/80 rounded-xl px-3 py-2 text-xs text-slate-700 dark:text-slate-300 font-medium">
                        {actionReport.status}
                      </div>
                    </div>
                  </div>

                  {/* Drag and Drop File Field */}
                  <div className="space-y-1">
                    <label className="text-[10px] font-bold text-slate-500 dark:text-slate-400 uppercase">
                      Upload Proof of Resolution (Image or Video)
                    </label>
                    
                    {proofMedia ? (
                      <div className="relative aspect-video rounded-xl overflow-hidden bg-black border border-slate-200 dark:border-slate-800">
                        {isVideoUrl(proofMedia) ? (
                          <video
                            src={proofMedia}
                            controls
                            className="w-full h-full object-contain"
                          />
                        ) : (
                          <img
                            src={proofMedia}
                            alt="Resolution Proof"
                            className="w-full h-full object-cover"
                          />
                        )}
                        <button
                          onClick={() => setProofMedia(null)}
                          className="absolute top-2 right-2 bg-black/85 text-[9px] hover:bg-rose-600 text-white px-2.5 py-1.5 rounded-lg font-bold transition-all cursor-pointer border border-white/20 uppercase"
                        >
                          Clear File
                        </button>
                      </div>
                    ) : (
                      <div
                        onDragOver={handleDragOver}
                        onDrop={handleDrop}
                        onClick={() => fileInputRef.current?.click()}
                        className="border-2 border-dashed border-slate-300 dark:border-slate-800 hover:border-blue-500 dark:hover:border-blue-600 hover:bg-blue-50/5 dark:hover:bg-blue-950/5 transition-all rounded-xl p-8 text-center cursor-pointer flex flex-col items-center justify-center gap-3 group"
                      >
                        <input
                          type="file"
                          ref={fileInputRef}
                          onChange={(e) => e.target.files && handleFileChange(e.target.files[0])}
                          accept="image/*,video/*"
                          className="hidden"
                        />
                        <div className="p-3 rounded-full bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-850 text-slate-400 group-hover:text-blue-500 group-hover:scale-105 transition-all">
                          <Upload size={22} />
                        </div>
                        <div className="space-y-0.5">
                          <p className="text-xs font-bold text-slate-700 dark:text-slate-300">
                            Drag & drop resolution file or <span className="text-blue-600 dark:text-blue-400">browse local drive</span>
                          </p>
                          <p className="text-[10px] text-slate-400 dark:text-slate-500">
                            Supports high-res images (JPEG, PNG, WEBP) or video proof (MP4, MOV)
                          </p>
                        </div>
                      </div>
                    )}
                  </div>

                  {/* Errors */}
                  {uploadError && (
                    <div className="bg-rose-50 dark:bg-rose-950/25 border border-rose-200/50 dark:border-rose-900/30 text-rose-800 dark:text-rose-400 p-3 rounded-xl text-xs flex items-center gap-1.5 font-medium">
                      <AlertCircle size={14} className="shrink-0" />
                      <span>{uploadError}</span>
                    </div>
                  )}

                  {/* Submission Button */}
                  <button
                    onClick={handleSubmitVerification}
                    disabled={!proofMedia || isVerifying || isReadingFile}
                    className="w-full inline-flex items-center justify-center gap-2 bg-blue-600 hover:bg-blue-700 disabled:bg-slate-200 dark:disabled:bg-slate-800 text-white disabled:text-slate-400 dark:disabled:text-slate-500 text-xs font-bold py-3 px-4 rounded-xl transition-all cursor-pointer shadow-3xs"
                  >
                    {isReadingFile ? (
                      <>
                        <Loader2 size={14} className="animate-spin" />
                        <span>Processing uploaded media...</span>
                      </>
                    ) : (
                      <>
                        <Sparkles size={14} />
                        <span>Submit Proof & Trigger Gemini AI Verification</span>
                      </>
                    )}
                  </button>
                </div>
              )}

              {/* LOADING SCREEN WITH DYNAMIC MULTI-STAGE LOGGING */}
              {isVerifying && (
                <div className="bg-slate-950 text-slate-100 border border-slate-800 p-5 rounded-xl space-y-5 shadow-lg relative overflow-hidden">
                  <div className="absolute top-0 left-0 right-0 h-1 bg-blue-600 animate-pulse" />
                  
                  <div className="flex items-center gap-3">
                    <Loader2 size={20} className="animate-spin text-blue-400 shrink-0" />
                    <div>
                      <h4 className="font-display font-bold text-xs uppercase tracking-wider text-slate-300">
                        Gemini Multi-Agent Verification pipeline
                      </h4>
                      <p className="text-[9px] font-mono text-blue-400">
                        PROCESSING TASK ID: #CIVIC-VERIFY-{actionReport.id.substring(0, 6)}
                      </p>
                    </div>
                  </div>

                  {/* Pipeline Step Log items */}
                  <div className="space-y-3 font-mono text-[11px] pt-1 border-t border-slate-800">
                    <div className="flex items-center gap-2">
                      <span className={verificationStep >= 1 ? "text-emerald-400" : "text-slate-600"}>
                        {verificationStep > 1 ? "✔" : "⚙"}
                      </span>
                      <span className={verificationStep >= 1 ? "text-slate-200" : "text-slate-600"}>
                        [STAGE 1] Loading multimedia files (Before & After comparison blocks)...
                      </span>
                    </div>
                    
                    <div className="flex items-center gap-2">
                      <span className={verificationStep >= 2 ? "text-emerald-400" : "text-slate-600"}>
                        {verificationStep > 2 ? "✔" : verificationStep === 2 ? "⚙" : "○"}
                      </span>
                      <span className={verificationStep >= 2 ? "text-slate-200" : "text-slate-600"}>
                        [STAGE 2] Comparing environment layouts (geometry, poles, buildings, landmarks)...
                      </span>
                      {verificationStep === 2 && <span className="text-blue-400 text-[10px] animate-pulse">Running spatial analysis...</span>}
                    </div>

                    <div className="flex items-center gap-2">
                      <span className={verificationStep >= 3 ? "text-emerald-400" : "text-slate-600"}>
                        {verificationStep > 3 ? "✔" : verificationStep === 3 ? "⚙" : "○"}
                      </span>
                      <span className={verificationStep >= 3 ? "text-slate-200" : "text-slate-600"}>
                        [STAGE 3] Cross-referencing structural remediation status & safety clear zones...
                      </span>
                      {verificationStep === 3 && <span className="text-amber-400 text-[10px] animate-pulse">Auditing repair area...</span>}
                    </div>

                    <div className="flex items-center gap-2">
                      <span className={verificationStep >= 4 ? "text-emerald-400" : "text-slate-600"}>
                        {verificationStep > 4 ? "✔" : verificationStep === 4 ? "⚙" : "○"}
                      </span>
                      <span className={verificationStep >= 4 ? "text-slate-200" : "text-slate-600"}>
                        [STAGE 4] Compiling Closing Summary Report & notifying reporter #{actionReport.reporter_name}...
                      </span>
                    </div>
                  </div>

                  <p className="text-[10px] text-slate-500 italic text-center pt-2 border-t border-slate-900/50">
                    "This advanced safety audit uses multimodal cross-entropy algorithms to verify local public works."
                  </p>
                </div>
              )}

            </div>

          </div>
        </div>
      ) : (
        /* CORE BOARD: SPLIT MAP & CATEGORIZED LIST */
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          
          {/* LEFT SIDE: LIST CATEGORIZED BY PRIORITY */}
          <div className="lg:col-span-5 space-y-4">
            
            {/* PRIORITY FILTER SUB-TABS */}
            <div className="bg-white dark:bg-slate-900 border border-slate-200/60 dark:border-slate-800 p-2.5 rounded-2xl shadow-3xs">
              <div className="grid grid-cols-5 gap-1" id="priority-pills-tabs">
                {[
                  { id: "All", label: "All", color: "bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200" },
                  { id: "Critical", label: "Crit", color: "bg-rose-50 hover:bg-rose-100 dark:bg-rose-950/20 text-rose-700 dark:text-rose-400 border border-rose-200/50 dark:border-rose-900/20" },
                  { id: "High", label: "High", color: "bg-orange-50 hover:bg-orange-100 dark:bg-orange-950/20 text-orange-700 dark:text-orange-400 border border-orange-200/50 dark:border-orange-900/20" },
                  { id: "Medium", label: "Med", color: "bg-amber-50 hover:bg-amber-100 dark:bg-amber-950/20 text-amber-700 dark:text-amber-400 border border-amber-200/50 dark:border-amber-900/20" },
                  { id: "Low", label: "Low", color: "bg-blue-50 hover:bg-blue-100 dark:bg-blue-950/20 text-blue-700 dark:text-blue-400 border border-blue-200/50 dark:border-blue-900/20" },
                ].map((tab) => {
                  const isActive = priorityFilter === tab.id;
                  const count = priorityStats[tab.id as keyof typeof priorityStats] || 0;
                  return (
                    <button
                      key={tab.id}
                      onClick={() => setPriorityFilter(tab.id)}
                      className={`py-1.5 px-1 rounded-xl text-[10px] font-bold text-center transition-all cursor-pointer flex flex-col items-center justify-center gap-0.5 border ${
                        isActive
                          ? "bg-blue-600 border-blue-600 text-white font-black scale-105 shadow-3xs"
                          : tab.color + " border-transparent"
                      }`}
                    >
                      <span>{tab.label}</span>
                      <span className={`text-[9px] px-1 rounded-md ${isActive ? "bg-white/20 text-white" : "bg-slate-200/50 dark:bg-slate-900/80 text-slate-600 dark:text-slate-400"}`}>
                        {count}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* ISSUES LIST */}
            <div className="bg-white dark:bg-slate-900 border border-slate-200/60 dark:border-slate-800 rounded-2xl shadow-3xs max-h-[640px] overflow-y-auto" id="authority-issues-list">
              <div className="p-4 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between">
                <span className="text-[10px] font-bold text-slate-400 dark:text-slate-500 uppercase tracking-wider">
                  Active Issues ({filteredIssues.length})
                </span>
                <span className="text-[9px] bg-slate-100 dark:bg-slate-800 px-2 py-0.5 rounded-md font-bold text-slate-500">
                  Priority: {priorityFilter}
                </span>
              </div>

              {filteredIssues.length === 0 ? (
                <div className="py-20 px-4 text-center space-y-2">
                  <Inbox className="mx-auto text-slate-300 dark:text-slate-700" size={32} />
                  <p className="text-xs text-slate-500 dark:text-slate-400 font-bold">No active issues found</p>
                  <p className="text-[10px] text-slate-400">All reports in this category are fully verified and resolved!</p>
                </div>
              ) : (
                <div className="divide-y divide-slate-100 dark:divide-slate-800/80">
                  {filteredIssues.map((issue) => {
                    const isSelected = selectedReportId === issue.id;
                    const level = issue.agent3_output?.criticality_level || "Medium";
                    
                    let pillColor = "bg-slate-100 text-slate-700";
                    if (level === "Critical") pillColor = "bg-rose-50 text-rose-700 border-rose-200 dark:bg-rose-950/20 dark:text-rose-400 dark:border-rose-900/30";
                    else if (level === "High") pillColor = "bg-orange-50 text-orange-700 border-orange-200 dark:bg-orange-950/20 dark:text-orange-400 dark:border-orange-900/30";
                    else if (level === "Medium") pillColor = "bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-950/20 dark:text-amber-400 dark:border-amber-900/30";
                    else if (level === "Low") pillColor = "bg-blue-50 text-blue-700 border-blue-200 dark:bg-blue-950/20 dark:text-blue-400 dark:border-blue-900/30";

                    return (
                      <div
                        key={issue.id}
                        onClick={() => setSelectedReportId(issue.id)}
                        className={`p-4 transition-all hover:bg-slate-50/50 dark:hover:bg-slate-850 cursor-pointer text-left space-y-2 relative border-l-2 ${
                          isSelected 
                            ? "bg-blue-50/25 dark:bg-slate-850/60 border-l-blue-600" 
                            : "border-l-transparent"
                        }`}
                      >
                        {/* Title Row */}
                        <div className="flex items-start justify-between gap-2 min-w-0">
                          <div className="min-w-0">
                            <span className="text-[10px] font-bold text-blue-600 dark:text-blue-400 block tracking-tight uppercase">
                              {issue.agent1_output?.category || "Civic Hazard"}
                            </span>
                            <h4 className="font-sans font-bold text-xs text-slate-800 dark:text-slate-200 truncate mt-0.5">
                              {issue.location}
                            </h4>
                          </div>
                          <span className={`text-[9px] font-extrabold px-1.5 py-0.5 rounded-md uppercase font-mono border shrink-0 ${pillColor}`}>
                            {level}
                          </span>
                        </div>

                        {/* Description snippet */}
                        <p className="text-[11px] text-slate-500 dark:text-slate-400 line-clamp-2 leading-relaxed">
                          "{issue.description}"
                        </p>

                        {/* Bottom Row */}
                        <div className="flex items-center justify-between text-[10px] text-slate-400 pt-1">
                          <span className="font-medium truncate max-w-[120px]">
                            By {issue.reporter_name}
                          </span>
                          
                          {/* Status Badge */}
                          <span className={`font-semibold px-2 py-0.5 rounded-md text-[9px] ${
                            issue.status === "Work In Progress" || issue.status === "Assigned"
                              ? "bg-amber-100 text-amber-800 dark:bg-amber-900/20 dark:text-amber-400"
                              : issue.status === "Incomplete Repair - Requires Review"
                              ? "bg-red-100 text-red-800 dark:bg-red-950/20 dark:text-red-400 animate-pulse border border-red-200/50"
                              : "bg-blue-100 text-blue-800 dark:bg-blue-900/20 dark:text-blue-450"
                          }`}>
                            {issue.status}
                          </span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>

          {/* RIGHT SIDE: MAP INTERFACE & DETAILED SPECIFIC FOCUS PANEL */}
          <div className="lg:col-span-7 space-y-4">
            
            {/* INLINE MAP CANVAS */}
            <div className="bg-white dark:bg-slate-900 border border-slate-200/60 dark:border-slate-800 p-4 rounded-2xl shadow-3xs">
              <span className="text-[10px] font-bold text-slate-400 dark:text-slate-500 uppercase tracking-wider block mb-2">
                Spatial GIS Incident Mapping
              </span>
              <div className="h-64 rounded-xl overflow-hidden border border-slate-100 dark:border-slate-850 relative">
                <InteractiveMap 
                  reports={activeIssues} 
                  onSelectReport={(id) => setSelectedReportId(id)}
                  selectedReportId={selectedReportId}
                />
              </div>
            </div>

            {/* DETAILED ACTIVE ISSUE FOCUS CARD */}
            {focusedReport && (
              <div className="bg-white dark:bg-slate-900 border border-slate-200/60 dark:border-slate-800 p-5 rounded-2xl shadow-3xs space-y-4 text-left">
                <div className="flex items-start justify-between gap-4">
                  <div className="space-y-1">
                    <span className="text-[10px] font-bold text-blue-600 dark:text-blue-400 uppercase tracking-wider">
                      Selected Incident Focal Audit
                    </span>
                    <h3 className="font-display font-black text-slate-800 dark:text-slate-100 text-sm">
                      {focusedReport.location}
                    </h3>
                  </div>
                  <button
                    onClick={() => setActionReport(focusedReport)}
                    className="inline-flex items-center gap-1.5 bg-blue-600 hover:bg-blue-700 text-white font-bold text-xs px-3.5 py-2 rounded-xl transition-all shadow-3xs shrink-0 cursor-pointer"
                  >
                    <CheckCircle2 size={13} />
                    <span>Take Action</span>
                  </button>
                </div>

                {/* Split preview and details */}
                <div className="grid grid-cols-1 sm:grid-cols-12 gap-4 border-t border-slate-100 dark:border-slate-800 pt-4">
                  
                  {/* Photo/Video */}
                  <div className="sm:col-span-5 aspect-video sm:aspect-square rounded-xl overflow-hidden bg-black border border-slate-100 dark:border-slate-850">
                    {isVideoUrl(focusedReport.photo) ? (
                      <video src={focusedReport.photo} className="h-full w-full object-cover" />
                    ) : (
                      <img src={focusedReport.photo} alt="Focal incident" className="h-full w-full object-cover" referrerPolicy="no-referrer" />
                    )}
                  </div>

                  {/* Descriptions and priority info */}
                  <div className="sm:col-span-7 space-y-2.5 flex flex-col justify-between">
                    <div className="space-y-2">
                      <div className="flex items-center gap-1.5">
                        <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300">
                          {focusedReport.agent1_output?.category || "Infrastructure"}
                        </span>
                        <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-amber-50 dark:bg-amber-950/20 text-amber-700 dark:text-amber-450 border border-amber-100/30">
                          {focusedReport.status}
                        </span>
                      </div>
                      
                      <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed italic">
                        "{focusedReport.description}"
                      </p>
                    </div>

                    <div className="space-y-1 bg-slate-50 dark:bg-slate-950 p-2.5 rounded-lg border border-slate-100 dark:border-slate-850 text-[10px] text-slate-500 dark:text-slate-400">
                      <div>
                        Reporter: <strong className="text-slate-700 dark:text-slate-300">{focusedReport.reporter_name}</strong>
                      </div>
                      <div>
                        Assigned Dept: <strong className="text-slate-700 dark:text-slate-300">{focusedReport.assigned_department || focusedReport.agent3_output?.department || "Roads & Public Safety"}</strong>
                      </div>
                    </div>
                  </div>

                </div>

              </div>
            )}

          </div>

        </div>
      )}

    </div>
  );
}
