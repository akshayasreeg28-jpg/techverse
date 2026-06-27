import React, { useState, useEffect } from "react";
import { Report } from "../types";
import { 
  ThumbsUp, 
  CheckCircle, 
  MessageSquare, 
  Lightbulb, 
  Send, 
  User, 
  Plus, 
  Sparkles,
  Award
} from "lucide-react";

interface ReportCommunityFeaturesProps {
  report: Report;
  onRefresh: () => void;
}

export function ReportCommunityFeatures({ report, onRefresh }: ReportCommunityFeaturesProps) {
  // Identity state (Persist acting user name in localStorage)
  const [userName, setUserName] = useState<string>(() => {
    return localStorage.getItem("civicmind_username") || "Citizen_" + Math.random().toString(36).substring(2, 6);
  });

  // Local inputs
  const [newComment, setNewComment] = useState<string>("");
  const [solutionTitle, setSolutionTitle] = useState<string>("");
  const [solutionDesc, setSolutionDesc] = useState<string>("");
  const [showSolutionForm, setShowSolutionForm] = useState<boolean>(false);
  const [activeTab, setActiveTab] = useState<"discussion" | "solutions">("discussion");
  
  // Feedback states
  const [submittingComment, setSubmittingComment] = useState<boolean>(false);
  const [submittingSolution, setSubmittingSolution] = useState<boolean>(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  // Save username updates
  const handleNameChange = (val: string) => {
    const cleanName = val.trim();
    setUserName(cleanName || "Anonymous");
    localStorage.setItem("civicmind_username", cleanName || "Anonymous");
  };

  // 1. UPVOTE REPORT
  const handleUpvote = async () => {
    try {
      const res = await fetch(`/api/reports/${report.id}/upvote`, { method: "POST" });
      if (res.ok) {
        onRefresh();
      }
    } catch (err) {
      console.error("Upvote failed:", err);
    }
  };

  // 2. VERIFY REPORT
  const handleVerify = async () => {
    setErrorMessage(null);
    try {
      const res = await fetch(`/api/reports/${report.id}/verify`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ verifier_name: userName })
      });
      if (!res.ok) {
        const data = await res.json();
        throw new Error(data.error || "Failed to verify.");
      }
      onRefresh();
    } catch (err: any) {
      setErrorMessage(err.message);
    }
  };

  // 3. SUBMIT COMMENT
  const handleSubmitComment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newComment.trim()) return;
    setSubmittingComment(true);
    setErrorMessage(null);
    try {
      const res = await fetch(`/api/reports/${report.id}/comments`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ author: userName, text: newComment })
      });
      if (res.ok) {
        setNewComment("");
        onRefresh();
      }
    } catch (err) {
      console.error("Comment submission failed:", err);
    } finally {
      setSubmittingComment(false);
    }
  };

  // 4. PROPOSE SOLUTION
  const handleProposeSolution = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!solutionTitle.trim() || !solutionDesc.trim()) return;
    setSubmittingSolution(true);
    setErrorMessage(null);
    try {
      const res = await fetch(`/api/reports/${report.id}/solutions`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: solutionTitle,
          description: solutionDesc,
          creator: userName
        })
      });
      if (res.ok) {
        setSolutionTitle("");
        setSolutionDesc("");
        setShowSolutionForm(false);
        onRefresh();
      }
    } catch (err) {
      console.error("Solution proposal failed:", err);
    } finally {
      setSubmittingSolution(false);
    }
  };

  // 5. UPVOTE SOLUTION
  const handleUpvoteSolution = async (solId: string) => {
    try {
      const res = await fetch(`/api/reports/${report.id}/solutions/${solId}/upvote`, {
        method: "POST"
      });
      if (res.ok) {
        onRefresh();
      }
    } catch (err) {
      console.error("Upvoting solution failed:", err);
    }
  };

  const hasVerified = report.verified_by?.includes(userName);

  return (
    <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-3xs space-y-5" id={`connect-${report.id}`}>
      
      {/* IDENTITY INPUT (Persisted globally for nice community feel) */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-2 bg-slate-50 border border-slate-100 rounded-xl p-3">
        <div className="flex items-center gap-1.5">
          <User size={14} className="text-slate-400" />
          <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">My Profile Name:</span>
        </div>
        <input
          type="text"
          value={userName}
          onChange={(e) => handleNameChange(e.target.value)}
          placeholder="e.g. Anand Sharma"
          className="bg-white border border-slate-200 rounded-md text-[11px] font-bold text-slate-700 px-2 py-1 focus:ring-1 focus:ring-blue-500 w-full sm:w-40 font-sans"
        />
      </div>

      {/* ERROR CORNER */}
      {errorMessage && (
        <div className="bg-rose-50 border border-rose-150 rounded-xl p-3 text-[10px] font-semibold text-rose-700 animate-pulse">
          {errorMessage}
        </div>
      )}

      {/* QUICK ACTIONS ROW: UPVOTE / VERIFY */}
      <div className="grid grid-cols-2 gap-3 pb-4 border-b border-slate-100">
        
        {/* Upvote Button */}
        <button
          type="button"
          onClick={handleUpvote}
          className="flex items-center justify-center gap-2 bg-slate-50 border border-slate-200 hover:bg-slate-100 rounded-xl py-2 px-3 transition-colors cursor-pointer"
        >
          <ThumbsUp size={14} className="text-blue-500" />
          <div className="text-left leading-none">
            <span className="text-[9px] text-slate-400 block font-bold">Upvote</span>
            <span className="text-xs font-black text-slate-800 font-mono">{(report.upvotes || 0)}</span>
          </div>
        </button>

        {/* Verify Button */}
        <button
          type="button"
          onClick={handleVerify}
          disabled={hasVerified}
          className={`flex items-center justify-center gap-2 border rounded-xl py-2 px-3 transition-all cursor-pointer ${
            hasVerified 
              ? "bg-emerald-50 border-emerald-200 text-emerald-700 cursor-default" 
              : "bg-slate-50 border-slate-200 hover:bg-slate-100"
          }`}
        >
          <CheckCircle size={14} className={hasVerified ? "text-emerald-500" : "text-slate-400"} />
          <div className="text-left leading-none">
            <span className="text-[9px] text-slate-400 block font-bold">{hasVerified ? "Verified ✅" : "Verify Issue"}</span>
            <span className="text-xs font-black font-mono text-slate-800">{report.verifications || 0}</span>
          </div>
        </button>

      </div>

      {/* CONNECT SUB-TABS */}
      <div className="flex border-b border-slate-100 gap-4">
        <button
          type="button"
          onClick={() => setActiveTab("discussion")}
          className={`pb-2 text-xs font-bold transition-all border-b-2 flex items-center gap-1 cursor-pointer ${
            activeTab === "discussion"
              ? "border-blue-600 text-blue-600 font-black"
              : "border-transparent text-slate-400 hover:text-slate-600"
          }`}
        >
          <MessageSquare size={13} />
          <span>Discussion Thread ({(report.comments?.length || 0)})</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab("solutions")}
          className={`pb-2 text-xs font-bold transition-all border-b-2 flex items-center gap-1 cursor-pointer ${
            activeTab === "solutions"
              ? "border-blue-600 text-blue-600 font-black"
              : "border-transparent text-slate-400 hover:text-slate-600"
          }`}
        >
          <Lightbulb size={13} />
          <span>Civic Solutions ({(report.solutions?.length || 0)})</span>
        </button>
      </div>

      {/* DISCUSSION TAB RENDER */}
      {activeTab === "discussion" && (
        <div className="space-y-4">
          
          {/* Comments Feed list */}
          <div className="space-y-2.5 max-h-56 overflow-y-auto pr-1">
            {(!report.comments || report.comments.length === 0) ? (
              <div className="text-center py-6 text-slate-400 text-[10px] italic">
                No discussion comments yet. Log your thoughts below!
              </div>
            ) : (
              report.comments.map((comm) => (
                <div key={comm.id} className="bg-slate-50/55 rounded-xl p-3 border border-slate-100 space-y-1">
                  <div className="flex justify-between items-center text-[10px]">
                    <span className="font-bold text-slate-700 flex items-center gap-1">
                      <User size={10} className="text-slate-400" />
                      {comm.author}
                    </span>
                    <span className="text-slate-400 font-mono">{new Date(comm.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</span>
                  </div>
                  <p className="text-xs text-slate-600 leading-normal">
                    {comm.text}
                  </p>
                </div>
              ))
            )}
          </div>

          {/* Comment submission form */}
          <form onSubmit={handleSubmitComment} className="flex gap-2 pt-1 border-t border-slate-50">
            <input
              type="text"
              value={newComment}
              onChange={(e) => setNewComment(e.target.value)}
              placeholder="Join discussion thread..."
              className="flex-1 bg-slate-50 border border-slate-200 rounded-xl text-xs px-3.5 py-1.5 focus:outline-hidden focus:ring-1 focus:ring-blue-500 font-sans"
            />
            <button
              type="submit"
              disabled={submittingComment}
              className="p-2 bg-blue-600 hover:bg-blue-700 text-white rounded-xl transition-colors cursor-pointer flex items-center justify-center shrink-0 disabled:opacity-50"
            >
              <Send size={12} />
            </button>
          </form>

        </div>
      )}

      {/* SOLUTIONS TAB RENDER */}
      {activeTab === "solutions" && (
        <div className="space-y-4">
          
          {/* Propose Solution Trigger */}
          {!showSolutionForm ? (
            <button
              type="button"
              onClick={() => setShowSolutionForm(true)}
              className="w-full inline-flex items-center justify-center gap-1 border border-dashed border-blue-300 hover:border-blue-400 bg-blue-50/20 text-blue-600 hover:text-blue-700 rounded-xl py-2 text-[10px] font-black transition-all cursor-pointer"
            >
              <Plus size={12} /> Propose Tactical Solution
            </button>
          ) : (
            <form onSubmit={handleProposeSolution} className="bg-slate-50 border border-slate-150 rounded-xl p-3.5 space-y-3 animate-slide-down">
              <div className="flex justify-between items-center">
                <span className="text-[9px] font-bold uppercase tracking-wider text-blue-600 flex items-center gap-1">
                  <Sparkles size={11} /> New Proposal
                </span>
                <button 
                  type="button" 
                  onClick={() => setShowSolutionForm(false)} 
                  className="text-[10px] text-slate-400 hover:text-slate-600 font-bold"
                >
                  Cancel
                </button>
              </div>

              <div className="space-y-2">
                <input
                  type="text"
                  required
                  value={solutionTitle}
                  onChange={(e) => setSolutionTitle(e.target.value)}
                  placeholder="Solution Title (e.g. Add Reflective Barriers)"
                  className="w-full bg-white border border-slate-200 rounded-lg text-[11px] font-bold text-slate-700 p-2 focus:ring-1 focus:ring-blue-500 font-sans"
                />
                <textarea
                  required
                  rows={2}
                  value={solutionDesc}
                  onChange={(e) => setSolutionDesc(e.target.value)}
                  placeholder="Describe the solution execution steps..."
                  className="w-full bg-white border border-slate-200 rounded-lg text-[11px] text-slate-600 p-2 focus:ring-1 focus:ring-blue-500 font-sans leading-tight resize-none"
                />
              </div>

              <button
                type="submit"
                disabled={submittingSolution}
                className="w-full bg-blue-600 hover:bg-blue-700 text-white rounded-lg py-1.5 text-[10px] font-bold shadow-3xs transition-all cursor-pointer disabled:opacity-50"
              >
                {submittingSolution ? "Publishing Proposal..." : "Publish Solution Proposal"}
              </button>
            </form>
          )}

          {/* Solutions Feed list */}
          <div className="space-y-3 max-h-56 overflow-y-auto pr-1">
            {(!report.solutions || report.solutions.length === 0) ? (
              <div className="text-center py-6 text-slate-400 text-[10px] italic">
                No solutions suggested yet. Submit the first proposal!
              </div>
            ) : (
              report.solutions.map((sol) => (
                <div key={sol.id} className="border border-slate-100 rounded-xl p-3 bg-slate-50/50 space-y-2 flex flex-col justify-between">
                  <div className="space-y-1">
                    <div className="flex justify-between items-start gap-2">
                      <h4 className="font-bold text-slate-800 text-[11px] leading-tight flex-1">{sol.title}</h4>
                      <span className="bg-blue-50 border border-blue-100 text-blue-700 rounded text-[7px] font-mono font-bold uppercase px-1 py-0.5 shrink-0">
                        {sol.status || "Proposed"}
                      </span>
                    </div>
                    <p className="text-[10px] text-slate-500 leading-normal">
                      {sol.description}
                    </p>
                  </div>

                  <div className="pt-2 border-t border-slate-100/60 flex items-center justify-between text-[9px]">
                    <span className="text-slate-400 font-semibold flex items-center gap-0.5">
                      <User size={9} /> By {sol.creator}
                    </span>
                    
                    <button
                      type="button"
                      onClick={() => handleUpvoteSolution(sol.id)}
                      className="inline-flex items-center gap-1 bg-white border border-slate-200 hover:border-slate-300 text-slate-600 hover:text-blue-600 rounded-lg px-2 py-0.5 transition-all shadow-3xs cursor-pointer"
                    >
                      <ThumbsUp size={9} />
                      <span className="font-bold font-mono text-[9px]">{sol.upvotes || 1}</span>
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>

        </div>
      )}

    </div>
  );
}
