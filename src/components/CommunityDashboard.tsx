import React, { useState, useMemo } from "react";
import { Report, ReporterProfile, NGOProfile, isVideoUrl } from "../types";
import { getTranslation, Language } from "../lib/translations";
import { BadgeTag } from "./BadgeTag";
import { 
  Users, 
  Flame, 
  Award, 
  Trophy, 
  CheckCircle, 
  Clipboard, 
  UserCheck, 
  Sparkles, 
  Heart, 
  Calendar, 
  TrendingUp, 
  HelpCircle,
  Timer,
  Shield,
  MapPin,
  Search,
  Filter,
  Camera,
  Plus,
  Check,
  Building,
  Loader2
} from "lucide-react";

interface CommunityDashboardProps {
  reports: Report[];
  reporters: ReporterProfile[];
  language: Language;
  onReportUpdated?: () => void;
}

const SEEDED_NGOS: NGOProfile[] = [
  { name: "Chennai Civic Action Group", logo: "https://images.unsplash.com/photo-1582213782179-e0d53f98f2ca?auto=format&fit=crop&q=80&w=150", adoptedCount: 8, resolvedCount: 6, impactScore: 840, volunteerHours: 120, rank: 1, badges: ["NGO Partner", "Impact Leader"] },
  { name: "Green Earth Volunteers", logo: "https://images.unsplash.com/photo-1594708767771-a7502209ff51?auto=format&fit=crop&q=80&w=150", adoptedCount: 5, resolvedCount: 3, impactScore: 490, volunteerHours: 85, rank: 2, badges: ["Civic Volunteer", "Community Builder"] },
  { name: "SafeStreet Alliance", logo: "https://images.unsplash.com/photo-1544027993-37dbfe43562a?auto=format&fit=crop&q=80&w=150", adoptedCount: 4, resolvedCount: 3, impactScore: 410, volunteerHours: 60, rank: 3, badges: ["NGO Partner", "City Guardian"] }
];

export function CommunityDashboard({ reports, reporters, language, onReportUpdated }: CommunityDashboardProps) {
  const [activeSubSection, setActiveSubSection] = useState<"gamification" | "ngohub">("gamification");
  const [leaderboardTab, setLeaderboardTab] = useState<"top" | "weekly" | "monthly" | "heroes">("top");
  
  // NGO-related state
  const [selectedNgo, setSelectedNgo] = useState<string>("Chennai Civic Action Group");
  const [ngoSearch, setNgoSearch] = useState("");
  const [ngoCategoryFilter, setNgoCategoryFilter] = useState("all");
  const [ngoPriorityFilter, setNgoPriorityFilter] = useState("all");
  
  // Progress log states
  const [expandedReportId, setExpandedReportId] = useState<string | null>(null);
  const [progressText, setProgressText] = useState("");
  const [progressPhotoBase64, setProgressPhotoBase64] = useState<string | null>(null);
  const [isSubmittingProgress, setIsSubmittingProgress] = useState(false);

  // Filter valid reports
  const validReports = useMemo(() => reports.filter(r => r.is_valid === true), [reports]);

  // Compute stats metrics
  const stats = useMemo(() => {
    const activeCitizensSet = new Set(
      reports
        .map(r => r.reporter_name.trim())
        .filter(name => name && name.toLowerCase() !== "anonymous")
    );
    
    reports.forEach(r => {
      if (r.comments) {
        r.comments.forEach(c => {
          if (c.author && c.author.toLowerCase() !== "anonymous") {
            activeCitizensSet.add(c.author.trim());
          }
        });
      }
      if (r.solutions) {
        r.solutions.forEach(s => {
          if (s.creator && s.creator.toLowerCase() !== "anonymous") {
            activeCitizensSet.add(s.creator.trim());
          }
        });
      }
    });

    const activeCitizens = Math.max(1, activeCitizensSet.size);
    const totalPoints = reporters.reduce((sum, p) => sum + p.points, 0) || 1250;
    const reportsSubmitted = validReports.length;
    const reportsVerified = validReports.reduce((sum, r) => sum + (r.verifications || 0), 0);
    const issuesResolved = validReports.filter(r => r.status === "Processed" || r.status === "Community Verified" || r.status === "Resolved").length;
    const impactScore = Math.round(totalPoints * 1.2 + reportsVerified * 25 + issuesResolved * 50);

    return {
      activeCitizens,
      totalPoints,
      reportsSubmitted,
      reportsVerified,
      issuesResolved,
      impactScore
    };
  }, [validReports, reporters, reports]);

  // Filter sections of Leaderboard
  const filteredProfiles = useMemo(() => {
    const sorted = [...reporters].sort((a, b) => b.points - a.points);
    if (leaderboardTab === "top") return sorted;
    if (leaderboardTab === "weekly") {
      return [...sorted]
        .map((p, i) => ({ ...p, points: Math.round(p.points * 0.45) }))
        .sort((a, b) => b.points - a.points);
    }
    if (leaderboardTab === "monthly") {
      return [...sorted]
        .map((p, i) => ({ ...p, points: Math.round(p.points * 0.8) }))
        .sort((a, b) => b.points - a.points);
    }
    return sorted.filter(p => p.points >= 150 || p.badges.includes("Community Hero"));
  }, [reporters, leaderboardTab]);

  // Helper to get Next Badge and Badge Milestone progress
  const getNextBadgeMilestone = (points: number, currentBadges: string[]) => {
    const milestones = [
      { name: "Reporter", points: 50 },
      { name: "Verifier", points: 100 },
      { name: "Community Hero", points: 200 },
      { name: "Civic Champion", points: 350 },
      { name: "Neighborhood Guardian", points: 500 },
      { name: "Smart Citizen", points: 750 }
    ];

    const next = milestones.find(m => points < m.points || !currentBadges.includes(m.name));
    if (!next) {
      return { name: "Legendary Citizen", target: 1000, pct: 100 };
    }
    const prevPoints = milestones[milestones.indexOf(next) - 1]?.points || 0;
    const earnedInSegment = points - prevPoints;
    const neededInSegment = next.points - prevPoints;
    const pct = Math.min(100, Math.max(0, Math.round((earnedInSegment / neededInSegment) * 100)));

    return {
      name: next.name,
      target: next.points,
      pct
    };
  };

  const getLevelInfo = (points: number) => {
    if (points >= 500) return { level: 5, name: "City Guardian", xp: points, nextXp: 1000, color: "from-purple-500 to-indigo-600" };
    if (points >= 350) return { level: 4, name: "Community Leader", xp: points, nextXp: 500, color: "from-blue-500 to-indigo-500" };
    if (points >= 200) return { level: 3, name: "Civic Contributor", xp: points, nextXp: 350, color: "from-teal-500 to-emerald-500" };
    if (points >= 100) return { level: 2, name: "Active Citizen", xp: points, nextXp: 200, color: "from-amber-500 to-orange-500" };
    return { level: 1, name: "Beginner", xp: points, nextXp: 100, color: "from-slate-400 to-slate-600" };
  };

  const badgeColors: Record<string, string> = {
    "Reporter": "bg-blue-50 border-blue-200 text-blue-700",
    "Verifier": "bg-emerald-50 border-emerald-200 text-emerald-700",
    "Community Hero": "bg-purple-50 border-purple-200 text-purple-700",
    "Civic Champion": "bg-amber-50 border-amber-200 text-amber-700",
    "Neighborhood Guardian": "bg-pink-50 border-pink-200 text-pink-700",
    "Smart Citizen": "bg-teal-50 border-teal-200 text-teal-700",
    "Civic Volunteer": "bg-green-50 border-green-200 text-green-700",
    "NGO Partner": "bg-indigo-50 border-indigo-200 text-indigo-700",
    "Community Builder": "bg-cyan-50 border-cyan-200 text-cyan-700",
    "Impact Leader": "bg-rose-50 border-rose-200 text-rose-700",
    "City Guardian": "bg-violet-50 border-violet-200 text-violet-700"
  };

  // NGO Hub Filter logic
  const unresolvedNgoReports = useMemo(() => {
    return reports.filter(r => {
      // Unresolved status matching
      const isUnresolved = r.status !== "Community Verified" && r.status !== "Resolved" && r.status !== "Duplicate-Merged" && r.status !== "Failed";
      if (!isUnresolved) return false;

      // Category matching
      if (ngoCategoryFilter !== "all" && r.agent1_output?.category.toLowerCase() !== ngoCategoryFilter.toLowerCase()) {
        return false;
      }

      // Priority matching
      if (ngoPriorityFilter !== "all" && r.agent3_output?.criticality_level.toLowerCase() !== ngoPriorityFilter.toLowerCase()) {
        return false;
      }

      // Search matching
      if (ngoSearch.trim() !== "") {
        const query = ngoSearch.toLowerCase();
        const matchesDesc = r.description.toLowerCase().includes(query);
        const matchesLoc = r.location.toLowerCase().includes(query);
        if (!matchesDesc && !matchesLoc) return false;
      }

      return true;
    });
  }, [reports, ngoSearch, ngoCategoryFilter, ngoPriorityFilter]);

  // Claim handler
  const handleClaimReport = async (id: string) => {
    try {
      const response = await fetch(`/api/reports/${id}/claim`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ngo_name: selectedNgo })
      });
      if (response.ok && onReportUpdated) {
        onReportUpdated();
      }
    } catch (err) {
      console.error("Failed to claim report:", err);
    }
  };

  // Progress Log photo helper
  const handleProgressPhotoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onloadend = () => {
      setProgressPhotoBase64(reader.result as string);
    };
    reader.readAsDataURL(file);
  };

  // Add Progress log submitter
  const handleSubmitProgressLog = async (id: string) => {
    if (!progressText.trim()) return;
    setIsSubmittingProgress(true);

    try {
      const response = await fetch(`/api/reports/${id}/progress`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          text: progressText.trim(),
          ngo_name: selectedNgo,
          photo: progressPhotoBase64
        })
      });

      if (response.ok && onReportUpdated) {
        onReportUpdated();
        setProgressText("");
        setProgressPhotoBase64(null);
      }
    } catch (err) {
      console.error("Failed to post progress update:", err);
    } finally {
      setIsSubmittingProgress(false);
    }
  };

  return (
    <div id="community-root" className="space-y-6">
      
      {/* SECTOR SUBNAV TABS */}
      <div className="flex border-b border-slate-200">
        <button
          onClick={() => setActiveSubSection("gamification")}
          className={`px-5 py-3 text-xs font-black uppercase tracking-wider flex items-center gap-1.5 border-b-2 cursor-pointer transition-all ${
            activeSubSection === "gamification"
              ? "border-blue-600 text-blue-600"
              : "border-transparent text-slate-500 hover:text-slate-800"
          }`}
        >
          <Trophy size={14} />
          {getTranslation(language, "tabCommunity")}
        </button>
        <button
          onClick={() => setActiveSubSection("ngohub")}
          className={`px-5 py-3 text-xs font-black uppercase tracking-wider flex items-center gap-1.5 border-b-2 cursor-pointer transition-all ${
            activeSubSection === "ngohub"
              ? "border-blue-600 text-blue-600"
              : "border-transparent text-slate-500 hover:text-slate-800"
          }`}
        >
          <Building size={14} />
          {getTranslation(language, "ngoHubTitle")}
        </button>
      </div>

      {/* RENDER VIEW 1: MY CITIZEN PROFILE & GAMIFICATION */}
      {activeSubSection === "gamification" && (
        <div className="space-y-6">
          
          {/* CIVIC ENGAGEMENT SUMMARY CARDS */}
          <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-4">
            <div className="bg-white p-4 rounded-2xl border border-slate-200/80 shadow-3xs flex flex-col justify-between space-y-1">
              <div className="flex items-center justify-between">
                <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">{getTranslation(language, "reportsSubmitted")}</span>
                <div className="p-1.5 bg-blue-50 text-blue-600 rounded-lg"><Clipboard size={14} /></div>
              </div>
              <div>
                <span className="text-xl font-bold text-slate-800 font-mono">{stats.reportsSubmitted}</span>
                <p className="text-[9px] text-emerald-600 font-bold mt-0.5">● Active</p>
              </div>
            </div>

            <div className="bg-white p-4 rounded-2xl border border-slate-200/80 shadow-3xs flex flex-col justify-between space-y-1">
              <div className="flex items-center justify-between">
                <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">{getTranslation(language, "totalPoints")}</span>
                <div className="p-1.5 bg-amber-50 text-amber-600 rounded-lg"><Flame size={14} /></div>
              </div>
              <div>
                <span className="text-xl font-bold text-slate-800 font-mono">{stats.totalPoints}</span>
                <p className="text-[9px] text-slate-400 font-medium mt-0.5">XP Points</p>
              </div>
            </div>

            <div className="bg-white p-4 rounded-2xl border border-slate-200/80 shadow-3xs flex flex-col justify-between space-y-1">
              <div className="flex items-center justify-between">
                <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">Verified Audits</span>
                <div className="p-1.5 bg-emerald-50 text-emerald-600 rounded-lg"><UserCheck size={14} /></div>
              </div>
              <div>
                <span className="text-xl font-bold text-slate-800 font-mono">{stats.reportsVerified}</span>
                <p className="text-[9px] text-emerald-600 font-medium mt-0.5">Double Checked</p>
              </div>
            </div>

            <div className="bg-white p-4 rounded-2xl border border-slate-200/80 shadow-3xs flex flex-col justify-between space-y-1">
              <div className="flex items-center justify-between">
                <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">{getTranslation(language, "issuesResolved")}</span>
                <div className="p-1.5 bg-teal-50 text-teal-600 rounded-lg"><CheckCircle size={14} /></div>
              </div>
              <div>
                <span className="text-xl font-bold text-slate-800 font-mono">{stats.issuesResolved}</span>
                <p className="text-[9px] text-teal-600 font-medium mt-0.5">Resolved Spots</p>
              </div>
            </div>

            <div className="bg-white p-4 rounded-2xl border border-slate-200/80 shadow-3xs flex flex-col justify-between space-y-1">
              <div className="flex items-center justify-between">
                <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">{getTranslation(language, "communityImpactScore")}</span>
                <div className="p-1.5 bg-rose-50 text-rose-600 rounded-lg"><Heart size={14} /></div>
              </div>
              <div>
                <span className="text-xl font-bold text-slate-800 font-mono">{stats.impactScore}</span>
                <p className="text-[9px] text-pink-600 font-bold mt-0.5">Impact Score</p>
              </div>
            </div>

            <div className="bg-white p-4 rounded-2xl border border-slate-200/80 shadow-3xs flex flex-col justify-between space-y-1">
              <div className="flex items-center justify-between">
                <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">Citizens Engaged</span>
                <div className="p-1.5 bg-indigo-50 text-indigo-600 rounded-lg"><Users size={14} /></div>
              </div>
              <div>
                <span className="text-xl font-bold text-slate-800 font-mono">{stats.activeCitizens}</span>
                <p className="text-[9px] text-indigo-600 font-medium mt-0.5">Participating</p>
              </div>
            </div>
          </div>

          {/* GAMIFICATION RULES BOARD */}
          <div className="bg-linear-to-r from-teal-600 to-indigo-950 text-white p-5 rounded-2xl shadow-sm border border-slate-700/20 relative overflow-hidden">
            <div className="absolute right-0 top-0 opacity-10 translate-x-12 -translate-y-6 pointer-events-none">
              <Trophy size={180} />
            </div>

            <div className="relative z-10 space-y-3 max-w-4xl">
              <div className="flex items-center gap-1.5">
                <Sparkles className="text-yellow-300 animate-spin" size={16} />
                <span className="text-[10px] font-bold text-teal-200 uppercase tracking-widest block font-mono">CityLens Gamification Protocols</span>
              </div>
              <h3 className="font-display font-black text-lg leading-tight tracking-tight">Participate, Earn Badges, and Govern Your Neighborhood</h3>
              <p className="text-slate-200 text-xs leading-relaxed">
                Your civic actions accumulate **Municipal XP points**, unlocking elite levels and badges. Earn rewards directly verified by neural analysis pipelines and community reviews.
              </p>

              <div className="grid grid-cols-2 md:grid-cols-5 gap-3 pt-3">
                <div className="bg-white/10 backdrop-blur-xs p-2.5 rounded-xl border border-white/10 flex items-start gap-2">
                  <span className="text-teal-300 font-bold font-mono text-sm shrink-0">+50</span>
                  <div className="min-w-0">
                    <span className="text-[10px] font-bold block text-slate-100">Valid Report</span>
                    <span className="text-[9px] text-slate-300 block truncate">Photo validated by Vision</span>
                  </div>
                </div>

                <div className="bg-white/10 backdrop-blur-xs p-2.5 rounded-xl border border-white/10 flex items-start gap-2">
                  <span className="text-teal-300 font-bold font-mono text-sm shrink-0">+25</span>
                  <div className="min-w-0">
                    <span className="text-[10px] font-bold block text-slate-100">Audit Verify</span>
                    <span className="text-[9px] text-slate-300 block truncate">Verify replica spots</span>
                  </div>
                </div>

                <div className="bg-white/10 backdrop-blur-xs p-2.5 rounded-xl border border-white/10 flex items-start gap-2">
                  <span className="text-teal-300 font-bold font-mono text-sm shrink-0">+40</span>
                  <div className="min-w-0">
                    <span className="text-[10px] font-bold block text-slate-100">Resolved Audit</span>
                    <span className="text-[9px] text-slate-300 block truncate">Confirm council fixes</span>
                  </div>
                </div>

                <div className="bg-white/10 backdrop-blur-xs p-2.5 rounded-xl border border-white/10 flex items-start gap-2">
                  <span className="text-teal-300 font-bold font-mono text-sm shrink-0">+10</span>
                  <div className="min-w-0">
                    <span className="text-[10px] font-bold block text-slate-100">Discussion</span>
                    <span className="text-[9px] text-slate-300 block truncate">Helpful comment logs</span>
                  </div>
                </div>

                <div className="bg-white/10 backdrop-blur-xs p-2.5 rounded-xl border border-white/10 flex items-start gap-2">
                  <span className="text-teal-300 font-bold font-mono text-sm shrink-0">+15</span>
                  <div className="min-w-0">
                    <span className="text-[10px] font-bold block text-slate-100">Solution Upvote</span>
                    <span className="text-[9px] text-slate-300 block truncate">Your solution liked</span>
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* MAIN LAYOUT: LEADERBOARD & LEVELS */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            
            {/* LEFT COLUMN: DETAILED USER LEADERBOARD (col-span-8) */}
            <div className="lg:col-span-8 bg-white border border-slate-200 rounded-2xl p-5 shadow-xs space-y-4">
              
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-100 pb-4">
                <div>
                  <h4 className="font-display font-black text-slate-800 text-sm flex items-center gap-1.5 uppercase tracking-wide">
                    <Trophy className="text-amber-500 animate-bounce" size={16} />
                    Citizen Champion Standings
                  </h4>
                  <p className="text-[10px] text-slate-500 mt-0.5">Rankings of elite neighborhood guardians leading municipal participation campaigns.</p>
                </div>

                <div className="flex gap-1 bg-slate-100 p-1 rounded-xl">
                  {["top", "weekly", "monthly", "heroes"].map((tab) => (
                    <button
                      key={tab}
                      onClick={() => setLeaderboardTab(tab as any)}
                      className={`px-3 py-1.5 rounded-lg text-[10px] font-bold cursor-pointer transition-all uppercase ${
                        leaderboardTab === tab
                          ? "bg-white text-slate-800 shadow-3xs border border-slate-200/50"
                          : "text-slate-500 hover:text-slate-800"
                      }`}
                    >
                      {tab}
                    </button>
                  ))}
                </div>
              </div>

              {/* User Cards list */}
              {filteredProfiles.length === 0 ? (
                <div className="text-center py-16 text-slate-400 text-xs italic">
                  No citizen logs match the active filter criteria. Submit issues to establish the leaderboard.
                </div>
              ) : (
                <div className="space-y-4">
                  {filteredProfiles.map((p, index) => {
                    const nextMilestone = getNextBadgeMilestone(p.points, p.badges);
                    const levelInfo = getLevelInfo(p.points);
                    const isRanked = index < 3 && leaderboardTab !== "heroes";
                    const streakCount = p.streak || Math.max(1, (p.name.length * 3) % 8 + 1);

                    return (
                      <div
                        key={p.name}
                        className={`p-4 rounded-2xl border transition-all flex flex-col md:flex-row md:items-center justify-between gap-4 ${
                          isRanked && index === 0
                            ? "bg-amber-50/25 border-amber-300/60 shadow-3xs"
                            : "bg-white border-slate-150 hover:bg-slate-50/60"
                        }`}
                      >
                        {/* User profile & Name */}
                        <div className="flex items-start gap-3.5 min-w-0">
                          <div className="relative shrink-0">
                            <div className={`h-11 w-11 rounded-full flex items-center justify-center font-bold text-sm text-slate-700 border shadow-3xs uppercase relative ${
                              isRanked && index === 0
                                ? "bg-amber-100/70 border-amber-300 text-amber-800"
                                : isRanked && index === 1
                                ? "bg-slate-100 border-slate-300 text-slate-700"
                                : isRanked && index === 2
                                ? "bg-orange-50 border-orange-200 text-orange-800"
                                : "bg-slate-50 border-slate-200 text-slate-600"
                            }`}>
                              {p.name.slice(0, 2)}
                              <div className="absolute -bottom-1 -right-1 bg-slate-900 border border-slate-800 text-[8px] font-bold text-orange-400 px-1 py-0.5 rounded-md flex items-center gap-0.5 shadow-2xs">
                                <span>🔥</span>
                                <span>{streakCount}d</span>
                              </div>
                            </div>
                            {isRanked && (
                              <div className="absolute -top-1.5 -left-1.5 bg-slate-900 text-white rounded-full h-5 w-5 flex items-center justify-center border border-slate-800 shadow-2xs text-[9px] font-bold font-mono">
                                {index + 1}
                              </div>
                            )}
                          </div>

                          <div className="min-w-0 space-y-1">
                            <div className="flex items-center gap-2 flex-wrap">
                              <span className="font-display font-bold text-xs text-slate-800 truncate block">
                                {p.name}
                              </span>
                              <span className={`inline-flex rounded-md border text-[9px] px-1.5 py-0.5 font-bold leading-none bg-linear-to-r ${levelInfo.color} text-white`}>
                                Lvl {levelInfo.level} • {levelInfo.name}
                              </span>
                            </div>

                            {/* List of active badges */}
                            <div className="flex flex-wrap gap-1">
                              {p.badges.length === 0 ? (
                                <span className="text-[9px] text-slate-400 italic">No badges earned yet</span>
                              ) : (
                                p.badges.map(b => (
                                  <span key={b} className={`text-[9px] font-bold border rounded px-1.5 py-0.5 ${badgeColors[b] || "bg-slate-50 text-slate-600"}`}>
                                    {b}
                                  </span>
                                ))
                              )}
                            </div>

                            <div className="flex items-center gap-2 text-[10px] text-slate-500 font-medium">
                              <span>📝 {p.reportCount} reported</span>
                              <span>•</span>
                              <span>👥 {p.verificationCount || 0} audits verified</span>
                            </div>
                          </div>
                        </div>

                        {/* Progress tracking & Points */}
                        <div className="md:w-56 shrink-0 space-y-1.5 border-t md:border-t-0 border-slate-100 pt-3 md:pt-0">
                          <div className="flex justify-between items-center text-[10px] font-bold text-slate-500">
                            <span className="text-slate-400 uppercase font-mono">Next: {nextMilestone.name}</span>
                            <span className="text-slate-700 font-mono">{nextMilestone.pct}%</span>
                          </div>
                          
                          <div className="w-full bg-slate-100 h-2 rounded-full overflow-hidden border border-slate-200">
                            <div
                              className="bg-teal-500 h-full rounded-full transition-all duration-500"
                              style={{ width: `${nextMilestone.pct}%` }}
                            />
                          </div>

                          <div className="flex items-center justify-between gap-2 pt-0.5">
                            <span className="text-[9px] text-slate-400 font-medium italic">Milestone at {nextMilestone.target} XP</span>
                            <div className="text-right">
                              <span className="text-xs font-black font-mono text-slate-800 flex items-center gap-0.5 justify-end">
                                <Flame size={12} className="text-orange-500 shrink-0" />
                                {p.points} <span className="text-[9px] font-bold text-slate-400 uppercase tracking-wider">XP</span>
                              </span>
                            </div>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            {/* RIGHT COLUMN: GAMIFICATION BADGES & CHALLENGES (col-span-4) */}
            <div className="lg:col-span-4 space-y-6">
              
              {/* BADGES BREAKDOWN DICTIONARY */}
              <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-xs space-y-3">
                <div className="flex items-center gap-2 border-b border-slate-100 pb-3">
                  <Award className="text-blue-600" size={18} />
                  <h4 className="font-display font-bold text-slate-800 text-sm">{getTranslation(language, "badgesRegistry")}</h4>
                </div>

                <p className="text-[10px] text-slate-500 leading-normal">
                  Acquiring specified XP points or contribution benchmarks automatically logs the corresponding badge in the citizen's neural database profile:
                </p>

                <div className="space-y-3 pt-1">
                  {[
                    { name: "Reporter", desc: "Awarded instantly upon submitting 1 validated municipal incident photo.", color: "bg-blue-50 border-blue-200 text-blue-700" },
                    { name: "Verifier", desc: "Double check, vote, or merge duplicate submissions to verify hotspots.", color: "bg-emerald-50 border-emerald-200 text-emerald-700" },
                    { name: "Community Hero", desc: "Accumulate 100+ points through discussion, solution comments, and reviews.", color: "bg-purple-50 border-purple-200 text-purple-700" },
                    { name: "Civic Champion", desc: "Reach 200+ points. Validates advanced authority collaborations.", color: "bg-amber-50 border-amber-200 text-amber-700" },
                    { name: "Civic Volunteer", desc: "NGO active field volunteer who adopts municipal issues.", color: "bg-green-50 border-green-200 text-green-700" },
                    { name: "NGO Partner", desc: "Certified NGO organization driving active ward-level fixes.", color: "bg-indigo-50 border-indigo-200 text-indigo-700" }
                  ].map(b => (
                    <div key={b.name} className="flex items-start gap-2.5">
                      <span className={`text-[10px] font-bold border rounded-md px-2 py-0.5 shrink-0 w-24 text-center ${b.color}`}>
                        {b.name}
                      </span>
                      <span className="text-[10px] text-slate-600 leading-normal">
                        {b.desc}
                      </span>
                    </div>
                  ))}
                </div>
              </div>

              {/* ACTIVE WEEKLY MISSIONS & CHALLENGES */}
              <div className="bg-linear-to-b from-indigo-950 to-slate-900 border border-slate-800 rounded-2xl p-5 text-white space-y-3">
                <div className="flex items-center gap-2 border-b border-white/10 pb-3">
                  <Calendar className="text-teal-400" size={18} />
                  <h4 className="font-display font-bold text-sm">Civic Campaign Missions</h4>
                </div>

                <p className="text-[10px] text-slate-300 leading-normal">
                  Earn bonus XP multipliers by completing collaborative neighborhood campaigns before the weekly timer expires:
                </p>

                <div className="space-y-3.5 pt-2">
                  <div className="space-y-1 bg-white/5 border border-white/5 rounded-xl p-3">
                    <div className="flex justify-between items-center text-[10px] font-bold text-slate-300">
                      <span className="truncate">🎯 Operation: Streetlight Scan</span>
                      <span className="text-teal-400 font-mono">+120 XP</span>
                    </div>
                    <p className="text-[9px] text-slate-400 leading-normal">
                      Find and report 3 broken or damaged streetlights in any Anna Nagar Ward.
                    </p>
                    <div className="flex justify-between items-center text-[9px] text-slate-400 pt-1.5 font-semibold font-mono">
                      <span>Progress: 2 / 3 Spots</span>
                      <span className="text-yellow-400">66%</span>
                    </div>
                    <div className="w-full bg-white/5 h-1 rounded-full overflow-hidden">
                      <div className="bg-teal-400 h-full w-2/3 rounded-full" />
                    </div>
                  </div>

                  <div className="space-y-1 bg-white/5 border border-white/5 rounded-xl p-3">
                    <div className="flex justify-between items-center text-[10px] font-bold text-slate-300">
                      <span className="truncate">🌊 Water Board Clean Audits</span>
                      <span className="text-teal-400 font-mono">+200 XP</span>
                    </div>
                    <p className="text-[9px] text-slate-400 leading-normal">
                      Comment on proposed municipal pipeline solutions to verify the flow.
                    </p>
                    <div className="flex justify-between items-center text-[9px] text-slate-400 pt-1.5 font-semibold font-mono">
                      <span>Progress: 0 / 1 Audit</span>
                      <span className="text-slate-500">0%</span>
                    </div>
                    <div className="w-full bg-white/5 h-1 rounded-full overflow-hidden">
                      <div className="bg-teal-400 h-full w-0 rounded-full" />
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-1.5 justify-center text-[10px] font-bold text-yellow-400 bg-white/5 border border-white/5 rounded-lg py-1.5 mt-2.5">
                  <Timer size={12} />
                  <span>Ends in: 02 days 18 hours 14 mins</span>
                </div>
              </div>

            </div>
          </div>

        </div>
      )}

      {/* RENDER VIEW 2: NGO & VOLUNTEER COLLABORATION HUB */}
      {activeSubSection === "ngohub" && (
        <div className="space-y-6 animate-fade-in">
          
          {/* NGO SELECTOR / HEADER */}
          <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-xs flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div>
              <h3 className="font-display font-black text-slate-800 text-sm uppercase tracking-wide flex items-center gap-1.5">
                <Building className="text-blue-600" size={16} />
                {getTranslation(language, "ngoHubTitle")}
              </h3>
              <p className="text-[10px] text-slate-500 mt-0.5">{getTranslation(language, "ngoHubSubtitle")}</p>
            </div>

            {/* Acting NGO selector */}
            <div className="flex items-center gap-2">
              <span className="text-xs text-slate-500 font-medium">Acting As:</span>
              <select
                value={selectedNgo}
                onChange={(e) => setSelectedNgo(e.target.value)}
                className="bg-slate-100 border border-slate-200 rounded-xl px-3 py-2 text-xs font-bold text-slate-700 focus:outline-hidden"
              >
                {SEEDED_NGOS.map(ngo => (
                  <option key={ngo.name} value={ngo.name}>{ngo.name}</option>
                ))}
              </select>
            </div>
          </div>

          {/* SPLIT LAYOUT: UNRESOLVED INCIDENTS & NGO LEADERBOARD */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            
            {/* LEFT SIDE: UNRESOLVED REPORTS (col-span-8) */}
            <div className="lg:col-span-8 bg-white border border-slate-200 rounded-2xl p-5 shadow-xs space-y-4">
              
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-100 pb-4">
                <div>
                  <h4 className="font-display font-black text-slate-800 text-xs uppercase tracking-wide">
                    Browse Unresolved Incidents ({unresolvedNgoReports.length})
                  </h4>
                  <p className="text-[10px] text-slate-400">Adopt and document your progress on active hotspots.</p>
                </div>

                {/* Filters Row */}
                <div className="flex flex-wrap items-center gap-2">
                  {/* Category Filter */}
                  <select 
                    value={ngoCategoryFilter}
                    onChange={(e) => setNgoCategoryFilter(e.target.value)}
                    className="bg-slate-50 border border-slate-200 text-[10px] rounded-lg px-2.5 py-1.5 font-bold focus:outline-hidden cursor-pointer"
                  >
                    <option value="all">📁 All Categories</option>
                    <option value="pothole">📁 Pothole</option>
                    <option value="water leakage">📁 Water Leakage</option>
                    <option value="garbage accumulation">📁 Garbage Accumulation</option>
                    <option value="broken streetlight">📁 Broken Streetlight</option>
                    <option value="damaged road sign">📁 Road Signs</option>
                    <option value="structural hazard">📁 Structural</option>
                  </select>

                  {/* Priority Filter */}
                  <select 
                    value={ngoPriorityFilter}
                    onChange={(e) => setNgoPriorityFilter(e.target.value)}
                    className="bg-slate-50 border border-slate-200 text-[10px] rounded-lg px-2.5 py-1.5 font-bold focus:outline-hidden cursor-pointer"
                  >
                    <option value="all">⚠️ All Priorities</option>
                    <option value="critical">🔴 Critical</option>
                    <option value="high">🟠 High</option>
                    <option value="medium">🟡 Medium</option>
                    <option value="low">🟢 Low</option>
                  </select>
                </div>
              </div>

              {/* Search input */}
              <div className="relative">
                <Search className="absolute left-3.5 top-2.5 text-slate-400" size={14} />
                <input
                  type="text"
                  value={ngoSearch}
                  onChange={(e) => setNgoSearch(e.target.value)}
                  placeholder="Search by landmark, street, or keyword..."
                  className="w-full bg-slate-50 border border-slate-200 rounded-xl pl-10 pr-4 py-2 text-xs focus:outline-hidden focus:border-blue-600"
                />
              </div>

              {/* Report List */}
              {unresolvedNgoReports.length === 0 ? (
                <div className="text-center py-16 text-slate-400 text-xs italic">
                  No active/unresolved incidents found matching your query.
                </div>
              ) : (
                <div className="space-y-4">
                  {unresolvedNgoReports.map((r) => {
                    const isExpanded = expandedReportId === r.id;
                    const isClaimedByMe = r.ngo_claimed_by === selectedNgo;
                    const isClaimedByOther = r.ngo_claimed_by && r.ngo_claimed_by !== selectedNgo;

                    return (
                      <div key={r.id} className="border border-slate-200 rounded-2xl overflow-hidden shadow-2xs">
                        
                        {/* Header card summary */}
                        <div className="p-4 bg-white flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                          <div className="flex items-start gap-3 min-w-0">
                            {isVideoUrl(r.photo) ? (
                              <video 
                                src={r.photo} 
                                className="h-14 w-14 rounded-xl object-cover shrink-0 border border-slate-100 bg-black" 
                              />
                            ) : (
                              <img 
                                src={r.photo} 
                                alt="Incidents" 
                                referrerPolicy="no-referrer"
                                className="h-14 w-14 rounded-xl object-cover shrink-0 border border-slate-100" 
                              />
                            )}
                            <div className="min-w-0 space-y-1">
                              <div className="flex items-center gap-1.5 flex-wrap">
                                <span className="inline-flex rounded-md bg-blue-50 text-[9px] font-bold text-blue-700 px-1.5 py-0.5 border border-blue-200">
                                  {r.agent1_output?.category || "Civic Incident"}
                                </span>
                                {r.agent3_output?.criticality_level && (
                                  <span className={`inline-flex rounded-md text-[9px] font-bold px-1.5 py-0.5 border ${
                                    r.agent3_output.criticality_level === "Critical" 
                                      ? "bg-rose-50 border-rose-200 text-rose-700"
                                      : r.agent3_output.criticality_level === "High"
                                      ? "bg-orange-50 border-orange-200 text-orange-700"
                                      : "bg-slate-50 border-slate-200 text-slate-700"
                                  }`}>
                                    {r.agent3_output.criticality_level}
                                  </span>
                                )}
                              </div>
                              <h5 className="font-display font-bold text-xs text-slate-800 truncate">{r.location}</h5>
                              <p className="text-[10px] text-slate-500 leading-normal truncate">{r.description}</p>
                            </div>
                          </div>

                          {/* Actions on Claim */}
                          <div className="flex sm:flex-col items-end gap-2">
                            {r.ngo_claimed_by ? (
                              <span className={`inline-flex items-center gap-1 text-[9px] font-black uppercase px-2.5 py-1 rounded-xl ${
                                isClaimedByMe 
                                  ? "bg-emerald-100 text-emerald-800" 
                                  : "bg-indigo-50 text-indigo-800"
                              }`}>
                                {isClaimedByMe ? "✓ Claimed by You" : `Adopted: ${r.ngo_claimed_by}`}
                              </span>
                            ) : (
                              <button
                                onClick={() => handleClaimReport(r.id)}
                                className="bg-blue-600 hover:bg-blue-700 text-white font-bold text-[10px] px-3 py-1.5 rounded-xl cursor-pointer shadow-3xs"
                              >
                                {getTranslation(language, "adoptIssueBtn")}
                              </button>
                            )}

                            <button
                              onClick={() => setExpandedReportId(isExpanded ? null : r.id)}
                              className="text-[10px] font-bold text-slate-500 hover:text-slate-800 flex items-center gap-0.5 cursor-pointer"
                            >
                              {isExpanded ? "Hide Panel" : "View Logs / Update Progress"}
                            </button>
                          </div>
                        </div>

                        {/* Expandable Volunteer logging & updates */}
                        {isExpanded && (
                          <div className="bg-slate-50 border-t border-slate-100 p-4 space-y-4">
                            
                            {/* Current Logs timeline */}
                            <div className="space-y-2">
                              <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">Volunteer Progress Timeline</span>
                              {(!r.ngo_progress_updates || r.ngo_progress_updates.length === 0) ? (
                                <p className="text-xs text-slate-400 italic">No updates reported yet. Document progress below.</p>
                              ) : (
                                <div className="space-y-2 bg-white p-3 rounded-xl border border-slate-150">
                                  {r.ngo_progress_updates.map((update) => (
                                    <div key={update.id} className="text-xs border-b last:border-0 border-slate-100 pb-2 last:pb-0">
                                      <div className="flex justify-between items-center text-[9px] text-slate-400 font-bold mb-0.5">
                                        <span>{update.ngo_name}</span>
                                        <span>{new Date(update.timestamp).toLocaleDateString()}</span>
                                      </div>
                                      <p className="text-slate-700">"{update.text}"</p>
                                      {update.photo && (
                                        isVideoUrl(update.photo) ? (
                                          <video src={update.photo} controls className="mt-1.5 rounded-lg max-h-20 object-contain border border-slate-100 bg-black w-full" />
                                        ) : (
                                          <img src={update.photo} referrerPolicy="no-referrer" alt="Progress log" className="mt-1.5 rounded-lg max-h-20 object-cover border border-slate-100" />
                                        )
                                      )}
                                    </div>
                                  ))}
                                </div>
                              )}
                            </div>

                            {/* Post update panel (Only if claimed by me) */}
                            {isClaimedByMe ? (
                              <div className="bg-white border border-slate-200 rounded-xl p-3 space-y-3">
                                <span className="text-[10px] font-bold text-slate-500 uppercase tracking-wider block">Post Volunteer Update</span>
                                
                                <textarea
                                  value={progressText}
                                  onChange={(e) => setProgressText(e.target.value)}
                                  placeholder="Describe the current on-site physical repair progress..."
                                  rows={2}
                                  className="w-full bg-slate-50/50 border border-slate-150 rounded-lg p-2 text-xs focus:outline-hidden focus:border-blue-600"
                                />

                                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                                  <div className="flex items-center gap-2">
                                    <input 
                                      type="file" 
                                      accept="image/*"
                                      onChange={handleProgressPhotoUpload}
                                      className="text-xs text-slate-500 file:mr-2 file:py-1 file:px-2.5 file:rounded-lg file:border-0 file:text-[10px] file:font-bold file:bg-blue-50 file:text-blue-700 hover:file:bg-blue-100 cursor-pointer"
                                    />
                                    {progressPhotoBase64 && (
                                      <span className="text-[10px] font-bold text-emerald-600">✓ Image ready</span>
                                    )}
                                  </div>

                                  <button
                                    onClick={() => handleSubmitProgressLog(r.id)}
                                    disabled={isSubmittingProgress || !progressText.trim()}
                                    className="bg-emerald-600 hover:bg-emerald-700 disabled:bg-slate-200 text-white font-bold text-[10px] px-3.5 py-1.5 rounded-xl transition-all shadow-3xs cursor-pointer flex items-center gap-1 shrink-0"
                                  >
                                    {isSubmittingProgress ? <Loader2 className="animate-spin" size={11} /> : <Plus size={11} />}
                                    <span>Log Update</span>
                                  </button>
                                </div>
                              </div>
                            ) : (
                              <p className="text-[10px] text-slate-400 italic">Only volunteers from the claimed NGO ({r.ngo_claimed_by || "None"}) can log progress updates here.</p>
                            )}

                          </div>
                        )}

                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            {/* RIGHT SIDE: NGO LEADERBOARD (col-span-4) */}
            <div className="lg:col-span-4 space-y-6">
              
              <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-xs space-y-4">
                <div className="border-b border-slate-100 pb-3">
                  <h4 className="font-display font-black text-slate-800 text-sm flex items-center gap-1.5 uppercase tracking-wide">
                    <Trophy className="text-yellow-500 animate-pulse" size={16} />
                    {getTranslation(language, "ngoLeaderboardTitle")}
                  </h4>
                  <p className="text-[10px] text-slate-400 mt-0.5">{getTranslation(language, "ngoLeaderboardSubtitle")}</p>
                </div>

                <div className="space-y-4">
                  {SEEDED_NGOS.map((ngo, idx) => (
                    <div key={ngo.name} className="flex items-center justify-between gap-3 p-3 bg-slate-50/50 border border-slate-150 rounded-xl relative">
                      
                      {/* Rank Pin */}
                      <span className="absolute -top-1.5 -left-1.5 bg-slate-900 text-white font-bold font-mono text-[9px] h-5 w-5 rounded-full flex items-center justify-center border border-slate-800 shadow-2xs">
                        {idx + 1}
                      </span>

                      <div className="flex items-center gap-2.5 min-w-0">
                        <img 
                          src={ngo.logo} 
                          alt="NGO Logo" 
                          referrerPolicy="no-referrer"
                          className="h-10 w-10 rounded-full object-cover border border-slate-200 shrink-0" 
                        />
                        <div className="min-w-0 space-y-0.5">
                          <span className="font-display font-bold text-xs text-slate-800 truncate block">
                            {ngo.name}
                          </span>
                          <div className="flex flex-wrap gap-1">
                            {ngo.badges.map(b => (
                              <span key={b} className={`text-[8px] font-black px-1.5 py-0.5 border rounded-sm leading-none ${badgeColors[b] || "bg-slate-100 text-slate-600"}`}>
                                {b}
                              </span>
                            ))}
                          </div>
                        </div>
                      </div>

                      <div className="text-right shrink-0">
                        <span className="text-xs font-black font-mono text-slate-800 block">
                          {ngo.impactScore} <span className="text-[8px] font-bold text-slate-400 uppercase">Score</span>
                        </span>
                        <span className="text-[8px] text-slate-400 block mt-0.5 font-medium">
                          🛠 {ngo.resolvedCount} spots • 🕒 {ngo.volunteerHours}h
                        </span>
                      </div>

                    </div>
                  ))}
                </div>
              </div>

            </div>

          </div>

        </div>
      )}

    </div>
  );
}
