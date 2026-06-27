import React, { useState, useEffect } from "react";
import { Report, ReporterProfile, isVideoUrl } from "./types";
import { ReportForm } from "./components/ReportForm";
import { motion, AnimatePresence } from "motion/react";
import { AgentTrail } from "./components/AgentTrail";
import { StatsGrid } from "./components/StatsGrid";
import { Leaderboard } from "./components/Leaderboard";
import { BadgeTag } from "./components/BadgeTag";
import { AuthorityInsights } from "./components/AuthorityInsights";
import { AISearchAssistant } from "./components/AISearchAssistant";
import { AnalyticsDashboard } from "./components/AnalyticsDashboard";
import { InteractiveMap } from "./components/InteractiveMap";
import { CivicIntelligence } from "./components/CivicIntelligence";
import { ReportCommunityFeatures } from "./components/ReportCommunityFeatures";
import { CommunityDashboard } from "./components/CommunityDashboard";
import { AuthorityDashboard } from "./components/AuthorityDashboard";
import { getTranslation, Language } from "./lib/translations";
import { 
  PlusCircle, 
  LayoutDashboard, 
  MapPin, 
  Clock, 
  Award, 
  ArrowRight, 
  Building2, 
  Sparkles, 
  Eye, 
  AlertTriangle,
  RefreshCw,
  Loader2,
  XCircle,
  Bot,
  Droplets,
  Trash2,
  Lightbulb,
  ShieldAlert,
  Building,
  HelpCircle,
  Calendar,
  User,
  Globe,
  LogOut,
  CloudLightning,
  CheckCircle2,
  Lock,
  Sun,
  Moon
} from "lucide-react";

// Firebase Auth & Firestore imports
import { auth, googleProvider, signInWithPopup, signOut, db, handleFirestoreError, OperationType } from "./lib/firebase";
import { onAuthStateChanged, User as FirebaseUser } from "firebase/auth";
import { collection, query, where, getDocs, addDoc } from "firebase/firestore";

export default function App() {
  const [user, setUser] = useState<FirebaseUser | null>(null);
  const [authChecking, setAuthChecking] = useState<boolean>(true);
  const [googleLoginLoading, setGoogleLoginLoading] = useState<boolean>(false);
  const [cloudReports, setCloudReports] = useState<any[]>([]);
  const [authError, setAuthError] = useState<string | null>(null);

  const [reports, setReports] = useState<Report[]>([]);
  const [reporters, setReporters] = useState<ReporterProfile[]>([]);
  const [activeTab, setActiveTab] = useState<"report" | "dashboard" | "authority">("report");
  const [activeTrackingReportId, setActiveTrackingReportId] = useState<string | null>(null);
  const [selectedReportId, setSelectedReportId] = useState<string | null>(null);
  const [dashboardSubTab, setDashboardSubTab] = useState<"logs" | "community" | "intel">("logs");
  const [isMapOpen, setIsMapOpen] = useState(false);
  
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [language, setLanguage] = useState<Language>(() => {
    const saved = localStorage.getItem("citylens_language");
    return (saved === "en" || saved === "ta" || saved === "hi") ? (saved as Language) : "en";
  });

  const changeLanguage = (lang: Language) => {
    setLanguage(lang);
    localStorage.setItem("citylens_language", lang);
  };

  const [theme, setTheme] = useState<"light" | "dark">(() => {
    const saved = localStorage.getItem("citylens_theme");
    if (saved === "light" || saved === "dark") return saved;
    return window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
  });

  useEffect(() => {
    if (theme === "dark") {
      document.documentElement.classList.add("dark");
    } else {
      document.documentElement.classList.remove("dark");
    }
    localStorage.setItem("citylens_theme", theme);
  }, [theme]);

  const toggleTheme = () => {
    setTheme((prev) => (prev === "dark" ? "light" : "dark"));
  };

  // Prefilled location state (GPS coordinate link from GIS map)
  const [prefilledLocation, setPrefilledLocation] = useState<string>("");
  const [seeding, setSeeding] = useState<boolean>(false);

  // Seed demo data trigger
  const handleSeedDemoData = async () => {
    setSeeding(true);
    try {
      const res = await fetch("/api/reports/seed", { method: "POST" });
      if (res.ok) {
        await fetchData();
      }
    } catch (err) {
      console.error("Failed to seed database with demo data:", err);
    } finally {
      setSeeding(false);
    }
  };

  // Fetch all reports and reporter profiles
  const fetchData = async () => {
    try {
      const [reportsRes, reportersRes] = await Promise.all([
        fetch("/api/reports"),
        fetch("/api/reporters")
      ]);

      if (!reportsRes.ok || !reportersRes.ok) {
        throw new Error("Failed to fetch platform data.");
      }

      const reportsData = await reportsRes.json();
      const reportersData = await reportersRes.json();

      setReports(reportsData);
      setReporters(reportersData);
      setError(null);
    } catch (err: any) {
      console.error("Error fetching data:", err);
      setError("Unable to sync database records with server.");
    } finally {
      setIsLoading(false);
    }
  };

  // Synchronize Cloud Reports from Firestore for current user
  const fetchCloudReports = async (uid: string) => {
    try {
      const q = query(collection(db, "reports"), where("userId", "==", uid));
      let querySnapshot;
      try {
        querySnapshot = await getDocs(q);
      } catch (err) {
        handleFirestoreError(err, OperationType.GET, "reports");
        return;
      }
      const reportsList: any[] = [];
      querySnapshot.forEach((doc) => {
        reportsList.push({ id: doc.id, ...doc.data() });
      });
      reportsList.sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime());
      setCloudReports(reportsList);
    } catch (err) {
      console.error("Error fetching cloud reports:", err);
    }
  };

  // Listen to Auth State Changes
  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (currentUser) => {
      setUser(currentUser);
      setAuthChecking(false);
      if (currentUser) {
        fetchCloudReports(currentUser.uid);
      } else {
        setCloudReports([]);
      }
    });
    return () => unsubscribe();
  }, []);

  // Google Sign In trigger
  const handleGoogleSignIn = async () => {
    setGoogleLoginLoading(true);
    setAuthError(null);
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (err: any) {
      console.error("Google login failed:", err);
      if (err.code !== "auth/popup-closed-by-user") {
        setAuthError("Authentication failed: " + (err.message || "Unknown error"));
      }
    } finally {
      setGoogleLoginLoading(false);
    }
  };

  // Log Out trigger
  const handleLogOut = async () => {
    try {
      await signOut(auth);
    } catch (err) {
      console.error("Log out failed:", err);
    }
  };

  useEffect(() => {
    fetchData();
  }, []);

  // Poll active tracking report
  useEffect(() => {
    if (!activeTrackingReportId) return;

    let timerId: NodeJS.Timeout;

    const pollReportStatus = async () => {
      try {
        const res = await fetch(`/api/reports/${activeTrackingReportId}`);
        if (!res.ok) {
          throw new Error("Report missing.");
        }
        const updatedReport = (await res.json()) as Report;

        // Update single report in local list
        setReports((prev) =>
          prev.map((r) => (r.id === updatedReport.id ? updatedReport : r))
        );

        // If completed or failed, stop polling and refresh full list/profiles
        const isDone = 
          updatedReport.status === "Processed" || 
          updatedReport.status === "Duplicate-Merged" || 
          updatedReport.status === "Needs Re-upload" || 
          updatedReport.status === "Failed" ||
          updatedReport.current_step === "done" ||
          updatedReport.current_step === "failed";

        if (isDone) {
          // Refresh global leaderboard and report list to sync points/badges
          fetchData();
        } else {
          // Poll again in 2 seconds
          timerId = setTimeout(pollReportStatus, 2000);
        }
      } catch (err) {
        console.error("Error polling report:", err);
      }
    };

    timerId = setTimeout(pollReportStatus, 1500);

    return () => {
      if (timerId) clearTimeout(timerId);
    };
  }, [activeTrackingReportId]);

  // Handler for new submission
  const handleSubmissionSuccess = async (newReportId: string) => {
    setActiveTrackingReportId(newReportId);
    setActiveTab("report"); // Make sure we are in report view to track progress
    fetchData(); // Fetch initial list so the new report is in the local state

    // Save record to Google Cloud Firestore securely bound to the user's uid
    if (auth.currentUser) {
      try {
        try {
          await addDoc(collection(db, "reports"), {
            userId: auth.currentUser.uid,
            userEmail: auth.currentUser.email,
            reportId: newReportId,
            timestamp: new Date().toISOString(),
            status: "Analyzing",
            description: "CityLens Pothole / Infrastructure Incident Audit"
          });
        } catch (err) {
          handleFirestoreError(err, OperationType.CREATE, "reports");
          return;
        }
        fetchCloudReports(auth.currentUser.uid);
      } catch (err) {
        console.error("Failed to sync new report to Firestore:", err);
      }
    }
  };

  const getCriticalityBadgeClass = (level: string) => {
    switch (level) {
      case "Critical":
        return "bg-rose-50 border-rose-200 text-rose-700 font-bold shadow-3xs";
      case "High":
        return "bg-orange-50 border-orange-200 text-orange-700 font-semibold";
      case "Medium":
        return "bg-amber-50 border-amber-200 text-amber-700 font-medium";
      case "Low":
        return "bg-emerald-50 border-emerald-200 text-emerald-700 font-medium";
      default:
        return "bg-slate-50 border-slate-200 text-slate-600";
    }
  };

  const getStatusBadgeClass = (status: Report["status"]) => {
    switch (status) {
      case "Processed":
        return "bg-emerald-500/10 text-emerald-700 border-emerald-500/20";
      case "Duplicate-Merged":
        return "bg-indigo-500/10 text-indigo-700 border-indigo-500/20";
      case "Needs Re-upload":
        return "bg-amber-500/10 text-amber-700 border-amber-500/20";
      case "Analyzing":
        return "bg-blue-500/10 text-blue-700 border-blue-500/20 animate-pulse";
      case "Failed":
        return "bg-rose-500/10 text-rose-700 border-rose-500/20";
      default:
        return "bg-slate-500/10 text-slate-700 border-slate-500/20";
    }
  };

  const getCategoryIcon = (category: string) => {
    switch (category) {
      case "Pothole":
        return <AlertTriangle size={13} className="text-amber-500 shrink-0" />;
      case "Water Leakage":
        return <Droplets size={13} className="text-blue-500 shrink-0" />;
      case "Garbage Accumulation":
        return <Trash2 size={13} className="text-emerald-500 shrink-0" />;
      case "Broken Streetlight":
        return <Lightbulb size={13} className="text-yellow-500 shrink-0" />;
      case "Damaged Road Sign":
        return <ShieldAlert size={13} className="text-rose-500 shrink-0" />;
      case "Structural Hazard":
        return <Building size={13} className="text-indigo-500 shrink-0" />;
      default:
        return <HelpCircle size={13} className="text-slate-500 shrink-0" />;
    }
  };

  const formatRelativeTime = (dateStr: string) => {
    try {
      const ms = Date.now() - new Date(dateStr).getTime();
      const mins = Math.floor(ms / 60000);
      if (mins < 1) return "Just now";
      if (mins < 60) return `${mins}m ago`;
      const hours = Math.floor(mins / 60);
      if (hours < 24) return `${hours}h ago`;
      const days = Math.floor(hours / 24);
      if (days === 1) return "Yesterday";
      return `${days}d ago`;
    } catch {
      return "Recently";
    }
  };

  // Find tracking or selected reports
  const activeTrackingReport = reports.find((r) => r.id === activeTrackingReportId);
  const selectedReport = reports.find((r) => r.id === selectedReportId);

  // Get badges for any given reporter name dynamically
  const getReporterBadges = (name: string) => {
    const profile = reporters.find((p) => p.name.trim().toLowerCase() === name.trim().toLowerCase());
    return profile ? profile.badges : [];
  };

  if (authChecking) {
    return (
      <div className="min-h-screen bg-slate-50 flex flex-col items-center justify-center gap-3">
        <Loader2 className="animate-spin text-blue-600" size={36} />
        <p className="text-xs text-slate-500 font-bold tracking-wider uppercase font-mono animate-pulse">Initializing CityLens AI Secure Environment...</p>
      </div>
    );
  }

  if (!user) {
    const isDark = theme === "dark";
    return (
      <div className={`min-h-screen flex flex-col justify-center items-center font-sans relative overflow-hidden transition-colors duration-300 ${
        isDark ? "bg-slate-950 text-slate-100" : "bg-slate-50 text-slate-800"
      }`}>
        {/* Subtle background ambient lights */}
        <div className="absolute top-[-10%] left-[-10%] w-[50%] h-[50%] bg-blue-500/10 rounded-full blur-3xl pointer-events-none" />
        <div className="absolute bottom-[-10%] right-[-10%] w-[50%] h-[50%] bg-teal-500/10 rounded-full blur-3xl pointer-events-none" />

        {/* Global Controls (Top Right) */}
        <div className="absolute top-4 right-4 flex items-center gap-2.5 z-50">
          {/* Language Selector */}
          <div className={`relative flex items-center gap-1.5 border rounded-xl px-2.5 py-1.5 shadow-xs transition-colors ${
            isDark ? "bg-slate-900/80 border-slate-800 text-slate-200" : "bg-white border-slate-200 text-slate-700"
          }`}>
            <Globe className={isDark ? "text-slate-400" : "text-slate-500"} size={13} />
            <select
              id="landing-language-selector"
              value={language}
              onChange={(e) => changeLanguage(e.target.value as Language)}
              className="bg-transparent border-0 text-xs font-bold focus:outline-hidden cursor-pointer"
            >
              <option value="en" className={isDark ? "bg-slate-900" : "bg-white"}>English</option>
              <option value="ta" className={isDark ? "bg-slate-900" : "bg-white"}>தமிழ் (Tamil)</option>
              <option value="hi" className={isDark ? "bg-slate-900" : "bg-white"}>हिन्दी (Hindi)</option>
            </select>
          </div>

          {/* Theme Toggle Button */}
          <button
            id="landing-theme-toggle"
            onClick={toggleTheme}
            type="button"
            className={`p-2 rounded-xl border transition-all cursor-pointer shadow-xs ${
              isDark ? "bg-slate-900/80 hover:bg-slate-800 border-slate-800 text-slate-300" : "bg-white hover:bg-slate-100 border-slate-200 text-slate-500"
            }`}
            title={isDark ? "Switch to Light Mode" : "Switch to Dark Mode"}
          >
            {isDark ? <Sun size={13} className="text-amber-400" /> : <Moon size={13} className="text-slate-500" />}
          </button>
        </div>

        {/* Main Centered Authentication Gate */}
        <main className="w-full max-w-md px-6 py-12 z-10">
          {/* Brand Identity Header */}
          <div className="text-center mb-8 space-y-3 animate-fade-in">
            <div className="inline-flex h-12 w-12 bg-blue-600 rounded-2xl items-center justify-center shadow-lg shadow-blue-500/20 mb-1">
              <Sparkles className="text-white animate-pulse" size={24} />
            </div>
            <div>
              <h1 className={`font-display font-black text-2xl tracking-tight leading-none ${
                isDark ? "text-white" : "text-slate-900"
              }`}>
                CityLens <span className="text-blue-500">AI</span>
              </h1>
              <p className="text-[10px] font-mono font-bold tracking-wider uppercase text-blue-500 mt-1">
                Secure Civic Intelligence Platform
              </p>
            </div>
          </div>

          {/* Login Card */}
          <div className={`border rounded-3xl p-6 sm:p-8 shadow-xl backdrop-blur-sm space-y-6 transition-all duration-300 ${
            isDark ? "bg-slate-900/50 border-slate-800/80" : "bg-white border-slate-200/80"
          }`}>
            <div className="text-center space-y-2">
              <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[10px] font-bold uppercase tracking-wider bg-amber-500/10 text-amber-500 border border-amber-500/20 mx-auto">
                <Lock size={10} />
                <span>Authentication Required</span>
              </div>
              <h3 className={`font-display font-bold text-lg ${
                isDark ? "text-slate-100" : "text-slate-900"
              }`}>
                {getTranslation(language, "secureCloudSectionTitle")}
              </h3>
              <p className={`text-xs ${isDark ? "text-slate-400" : "text-slate-500"}`}>
                Sign in with your Google account to access your secured cloud audits, submit incident reports, and view active municipal workflows.
              </p>
            </div>

            {authError && (
              <div className="bg-rose-500/10 border border-rose-500/20 rounded-xl p-3 text-rose-500 text-xs text-center flex items-center justify-center gap-2 animate-pulse">
                <AlertTriangle size={14} className="shrink-0" />
                <span>{authError}</span>
              </div>
            )}

            {/* Google Sign-In Button */}
            <button
              id="btn-google-login"
              type="button"
              onClick={handleGoogleSignIn}
              disabled={googleLoginLoading}
              className={`w-full flex items-center justify-center gap-3 font-bold px-5 py-3.5 rounded-2xl transition-all duration-200 transform active:scale-[0.98] cursor-pointer disabled:opacity-75 disabled:cursor-not-allowed text-sm border shadow-sm ${
                isDark 
                  ? "bg-white hover:bg-slate-100 text-slate-950 border-transparent hover:shadow-lg" 
                  : "bg-slate-900 hover:bg-slate-800 text-white border-transparent hover:shadow-lg"
              }`}
            >
              {googleLoginLoading ? (
                <Loader2 size={18} className={`animate-spin ${isDark ? "text-slate-800" : "text-white"}`} />
              ) : (
                <svg className="h-5 w-5 shrink-0" viewBox="0 0 24 24" width="24" height="24">
                  <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" />
                  <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" />
                  <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l2.85-2.22.81-.63z" />
                  <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" />
                </svg>
              )}
              <span>{googleLoginLoading ? getTranslation(language, "loggingIn") : getTranslation(language, "signInWithGoogle")}</span>
            </button>

            {/* Feature Badges */}
            <div className={`pt-4 border-t flex items-center justify-center gap-6 text-[10px] font-semibold tracking-wider uppercase font-sans ${
              isDark ? "border-slate-800 text-slate-500" : "border-slate-100 text-slate-400"
            }`}>
              <span className="flex items-center gap-1">
                <span className="h-1.5 w-1.5 rounded-full bg-emerald-500 animate-pulse" />
                Cloud Audits
              </span>
              <span className="flex items-center gap-1">
                <span className="h-1.5 w-1.5 rounded-full bg-blue-500 animate-pulse" />
                Multi-Agent
              </span>
              <span className="flex items-center gap-1">
                <span className="h-1.5 w-1.5 rounded-full bg-teal-500 animate-pulse" />
                Real-time Map
              </span>
            </div>
          </div>
        </main>

        {/* Elegant Footer */}
        <footer className={`py-6 text-center text-[11px] mt-auto w-full border-t transition-colors ${
          isDark ? "bg-slate-950/80 border-slate-900 text-slate-600" : "bg-slate-50/80 border-slate-100 text-slate-400"
        }`}>
          <p>© 2026 CivicMind AI • Powered by Google Gemini Multi-Agent Cooperative Pipeline</p>
        </footer>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950 flex flex-col font-sans transition-colors duration-300">
      {/* HEADER / NAVBAR */}
      <header id="app-navbar" className="bg-white dark:bg-slate-900 border-b border-slate-200 dark:border-slate-800 sticky top-0 z-50 shadow-3xs transition-colors duration-300">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex justify-between items-center h-16">
            {/* Logo */}
            <div className="flex items-center gap-2.5">
              <div className="h-9 w-9 bg-blue-600 rounded-xl flex items-center justify-center shadow-md shadow-blue-500/20">
                <Sparkles className="text-white" size={18} />
              </div>
              <div>
                <h1 className="font-display font-black text-slate-800 dark:text-slate-100 text-lg leading-none">CityLens <span className="text-blue-600 dark:text-blue-400">AI</span></h1>
                <span className="text-[9px] font-mono font-semibold tracking-wider text-slate-400 dark:text-slate-500 uppercase">AI-Powered Smart Civic Intelligence Platform</span>
              </div>
            </div>

            {/* Nav Tabs, Language Selector, and Admin Seed Button */}
            <div className="flex items-center gap-3">
              <nav className="flex space-x-1 bg-slate-100 dark:bg-slate-800 p-1 rounded-xl">
                <button
                  id="tab-report"
                  type="button"
                  onClick={() => setActiveTab("report")}
                  className={`flex items-center gap-2 px-4 py-2 rounded-lg font-medium text-xs cursor-pointer transition-all ${
                    activeTab === "report"
                      ? "bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-100 shadow-3xs border border-slate-200/50 dark:border-slate-700/50"
                      : "text-slate-500 dark:text-slate-400 hover:text-slate-700 dark:hover:text-slate-200"
                  }`}
                >
                  <PlusCircle size={14} />
                  {getTranslation(language, "tabReport")}
                </button>
                <button
                  id="tab-dashboard"
                  type="button"
                  onClick={() => {
                    setActiveTab("dashboard");
                    // Clear active tracking view or select first report if empty
                    if (reports.length > 0 && !selectedReportId) {
                      setSelectedReportId(reports[0].id);
                    }
                  }}
                  className={`flex items-center gap-2 px-4 py-2 rounded-lg font-medium text-xs cursor-pointer transition-all ${
                    activeTab === "dashboard"
                      ? "bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-100 shadow-3xs border border-slate-200/50 dark:border-slate-700/50"
                      : "text-slate-500 dark:text-slate-400 hover:text-slate-700 dark:hover:text-slate-200"
                  }`}
                >
                  <LayoutDashboard size={14} />
                  {getTranslation(language, "tabDashboard")}
                </button>
                <button
                  id="tab-authority"
                  type="button"
                  onClick={() => {
                    setActiveTab("authority");
                  }}
                  className={`flex items-center gap-2 px-4 py-2 rounded-lg font-medium text-xs cursor-pointer transition-all ${
                    activeTab === "authority"
                      ? "bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-100 shadow-3xs border border-slate-200/50 dark:border-slate-700/50"
                      : "text-slate-500 dark:text-slate-400 hover:text-slate-700 dark:hover:text-slate-200"
                  }`}
                >
                  <ShieldAlert size={14} />
                  <span>Authority Portal</span>
                </button>
              </nav>

              {/* Language Selector Dropdown */}
              <div className="relative flex items-center gap-1.5 bg-slate-100 dark:bg-slate-800 border border-slate-200/40 dark:border-slate-700/60 rounded-xl px-2.5 py-1.5 shadow-3xs">
                <Globe className="text-slate-500 dark:text-slate-400" size={14} />
                <select
                  id="language-selector"
                  value={language}
                  onChange={(e) => changeLanguage(e.target.value as Language)}
                  className="bg-transparent border-0 text-xs font-bold text-slate-700 dark:text-slate-200 focus:outline-hidden cursor-pointer"
                >
                  <option value="en" className="dark:bg-slate-800 dark:text-slate-100">English</option>
                  <option value="ta" className="dark:bg-slate-800 dark:text-slate-100">தமிழ் (Tamil)</option>
                  <option value="hi" className="dark:bg-slate-800 dark:text-slate-100">हिन्दी (Hindi)</option>
                </select>
              </div>

              {/* Theme Toggle Button */}
              <button
                id="theme-toggle"
                onClick={toggleTheme}
                type="button"
                className="p-2 rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 border border-slate-200/40 dark:border-slate-700/60 text-slate-500 dark:text-slate-300 transition-all cursor-pointer shadow-3xs"
                title={theme === "dark" ? "Switch to Light Mode" : "Switch to Dark Mode"}
              >
                {theme === "dark" ? <Sun size={14} className="text-amber-500" /> : <Moon size={14} className="text-slate-500" />}
              </button>

              {/* Seeding Button */}
              <button
                type="button"
                onClick={handleSeedDemoData}
                disabled={seeding}
                className="inline-flex items-center gap-1.5 bg-amber-500/15 hover:bg-amber-500/25 border border-amber-500/20 text-amber-700 hover:text-amber-800 text-xs font-bold px-3 py-2 rounded-xl transition-all cursor-pointer disabled:opacity-50 font-sans shadow-3xs shrink-0"
                title="Populate the system with multi-month demo reports, profiles, and analytical trends instantly"
              >
                {seeding ? (
                  <Loader2 size={13} className="text-amber-600 animate-spin shrink-0" />
                ) : (
                  <Sparkles size={13} className="text-amber-600 shrink-0" />
                )}
                <span>{seeding ? "Seeding..." : "Seed Demo"}</span>
              </button>

              {/* User Profile and Log Out Section */}
              <div className="flex items-center gap-2 pl-2 border-l border-slate-200 dark:border-slate-800">
                {user.photoURL ? (
                  <img
                    src={user.photoURL}
                    alt={user.displayName || "User"}
                    className="h-8 w-8 rounded-full border border-slate-200 dark:border-slate-800 shadow-3xs"
                    referrerPolicy="no-referrer"
                  />
                ) : (
                  <div className="h-8 w-8 bg-blue-100 dark:bg-blue-900/40 text-blue-700 dark:text-blue-300 rounded-full flex items-center justify-center font-bold text-xs border border-blue-200 dark:border-blue-800">
                    {user.displayName ? user.displayName[0].toUpperCase() : "U"}
                  </div>
                )}
                <div className="hidden md:flex flex-col text-left mr-1">
                  <span className="text-xs font-bold text-slate-700 dark:text-slate-200 leading-none truncate max-w-[110px]">{user.displayName}</span>
                  <span className="text-[9px] text-slate-400 dark:text-slate-500 font-medium truncate max-w-[110px] mt-0.5">{user.email}</span>
                </div>
                <button
                  id="btn-logout"
                  onClick={handleLogOut}
                  className="p-1.5 rounded-lg hover:bg-rose-50 dark:hover:bg-rose-950/30 text-slate-400 hover:text-rose-600 dark:hover:text-rose-400 border border-slate-200 dark:border-slate-800 hover:border-rose-200 dark:hover:border-rose-900/50 transition-colors cursor-pointer shrink-0"
                  title="Sign Out of CityLens AI"
                >
                  <LogOut size={14} />
                </button>
              </div>

            </div>
          </div>
        </div>
      </header>

      {/* CORE WRAPPER */}
      <main className="flex-1 max-w-7xl w-full mx-auto p-4 sm:p-6 lg:p-8">
        
        {isLoading ? (
          <div className="flex flex-col items-center justify-center py-24 gap-3">
            <Loader2 className="animate-spin text-blue-600" size={32} />
            <p className="text-xs text-slate-500 font-medium">Synchronizing reports database...</p>
          </div>
        ) : error ? (
          <div className="max-w-md mx-auto bg-rose-50 border border-rose-200 rounded-2xl p-6 text-center shadow-3xs">
            <AlertTriangle className="mx-auto text-rose-500 mb-3" size={32} />
            <h3 className="font-bold text-rose-900 text-sm">Platform Out of Sync</h3>
            <p className="text-xs text-rose-700 mt-1">{error}</p>
            <button
              onClick={fetchData}
              className="mt-4 inline-flex items-center gap-1 bg-white border border-rose-200 hover:bg-rose-100 text-rose-800 text-xs font-semibold px-3 py-1.5 rounded-lg transition-colors cursor-pointer"
            >
              <RefreshCw size={12} /> Retry Sync
            </button>
          </div>
        ) : (
          <>
            {/* VIEW 1: REPORT VIEW */}
            {activeTab === "report" && (
              <div className="space-y-6">
                {activeTrackingReportId && activeTrackingReport ? (
                  /* ACTIVE PIPELINE TRACKER */
                  <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
                    
                    {/* LEFT SIDE: REPORT CARD */}
                    <div className="lg:col-span-4 space-y-4">
                      <div className="bg-white border border-slate-200/80 rounded-2xl p-4 shadow-3xs space-y-4">
                        <div className="flex items-center justify-between">
                          <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Your Submission</span>
                          <button
                            type="button"
                            onClick={() => {
                              setActiveTrackingReportId(null);
                              setSelectedReportId(null);
                            }}
                            className="text-xs font-semibold text-blue-600 hover:text-blue-700 cursor-pointer"
                          >
                            + Report Another
                          </button>
                        </div>

                        <div className="h-48 w-full rounded-xl overflow-hidden border border-slate-100 bg-slate-50">
                          {isVideoUrl(activeTrackingReport.photo) ? (
                            <video
                              src={activeTrackingReport.photo}
                              controls
                              className="h-full w-full object-contain bg-black"
                            />
                          ) : (
                            <img
                              src={activeTrackingReport.photo}
                              alt="Incident snapshot"
                              className="h-full w-full object-cover"
                              referrerPolicy="no-referrer"
                            />
                          )}
                        </div>

                        <div className="space-y-2">
                          <div className="flex items-center gap-1.5 text-xs text-slate-500">
                            <MapPin size={14} className="text-slate-400" />
                            <span className="font-medium truncate">{activeTrackingReport.location}</span>
                          </div>
                          <div className="flex items-center gap-1.5 text-xs text-slate-500 border-b border-slate-100 pb-2">
                            <Clock size={14} className="text-slate-400" />
                            <span>{new Date(activeTrackingReport.timestamp).toLocaleString()}</span>
                          </div>
                          <p className="text-xs text-slate-700 font-medium italic mt-2">
                            "{activeTrackingReport.description}"
                          </p>
                        </div>

                        <div className="bg-slate-50 rounded-xl p-3 border border-slate-100 flex justify-between items-center">
                          <div>
                            <span className="text-[9px] uppercase tracking-wider text-slate-400 block font-bold">Reporter</span>
                            <span className="text-xs font-bold text-slate-700">{activeTrackingReport.reporter_name}</span>
                          </div>
                          <div className="flex gap-1">
                            {getReporterBadges(activeTrackingReport.reporter_name).map((badge) => (
                              <BadgeTag key={badge} badge={badge} />
                            ))}
                          </div>
                        </div>
                      </div>

                      {/* AI Agent Cooperation Explainer */}
                      <div className="bg-gradient-to-br from-blue-600 to-indigo-700 rounded-2xl p-5 text-white shadow-md">
                        <h4 className="font-display font-bold text-sm mb-2 flex items-center gap-1.5">
                          <Sparkles size={16} /> Cooperative Intelligence
                        </h4>
                        <p className="text-[11px] text-blue-100 leading-relaxed">
                          Your report is being reviewed by a pipeline of 4 specialized AI agents working sequentially. Each agent produces structured JSON outputs that act as directives feeding directly into the next.
                        </p>
                        <div className="mt-4 space-y-1.5 text-[10px] text-blue-100 font-medium">
                          <div className="flex items-center gap-1.5">
                            <span className="h-4 w-4 rounded-full bg-white/20 flex items-center justify-center font-bold text-[9px]">1</span>
                            <span>Intake Vision assesses infrastructure category & confidence</span>
                          </div>
                          <div className="flex items-center gap-1.5">
                            <span className="h-4 w-4 rounded-full bg-white/20 flex items-center justify-center font-bold text-[9px]">2</span>
                            <span>Duplicate Check screens for identical regional logs</span>
                          </div>
                          <div className="flex items-center gap-1.5">
                            <span className="h-4 w-4 rounded-full bg-white/20 flex items-center justify-center font-bold text-[9px]">3</span>
                            <span>Priority assigns severity and department routing</span>
                          </div>
                          <div className="flex items-center gap-1.5">
                            <span className="h-4 w-4 rounded-full bg-white/20 flex items-center justify-center font-bold text-[9px]">4</span>
                            <span>Resolution drafts formal municipal letters and status</span>
                          </div>
                        </div>
                      </div>
                    </div>

                    {/* RIGHT SIDE: AGENT TRAIL PROGRESS */}
                    <div className="lg:col-span-8 bg-white border border-slate-200/80 rounded-2xl p-6 shadow-3xs">
                      <AgentTrail report={activeTrackingReport} language={language} onReportUpdated={fetchData} />
                    </div>

                  </div>
                ) : (
                  /* NEW SUBMISSION INTAKE LAYOUT */
                  <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
                    
                    {/* LEFT PANEL: EXPLAINER */}
                    <div className="lg:col-span-5 space-y-5">
                      <div className="bg-linear-to-br from-slate-900 via-slate-800 to-blue-950 text-white rounded-2xl p-6 shadow-md border border-slate-700/50">
                        <span className="inline-flex items-center gap-1 rounded-full bg-blue-500/20 px-2.5 py-0.5 text-[10px] font-bold text-blue-300 border border-blue-500/30 uppercase tracking-wider">
                          Civic Trust
                        </span>
                        <h2 className="font-display font-black text-2xl mt-3 leading-tight tracking-tight">
                          Empowering Citizens, Structuring Governance.
                        </h2>
                        <p className="text-slate-300 text-xs mt-2 leading-relaxed">
                          CityLens AI is a state-of-the-art municipal audit tool. By submitting a photo and approximate address, a chain of AI experts analyzes safety factors, deduplicates requests, logs departments, and drafts complaints instantly.
                        </p>

                        <div className="mt-6 pt-5 border-t border-slate-700/60 grid grid-cols-2 gap-4">
                          <div>
                            <span className="text-xl font-black text-blue-400 font-mono">100%</span>
                            <span className="text-[10px] text-slate-400 block uppercase font-bold tracking-wider mt-0.5">Automated Audits</span>
                          </div>
                          <div>
                            <span className="text-xl font-black text-blue-400 font-mono">4-Stage</span>
                            <span className="text-[10px] text-slate-400 block uppercase font-bold tracking-wider mt-0.5">Sequential Intelligence</span>
                          </div>
                        </div>
                      </div>

                      {/* Gamification Guide */}
                      <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-3xs space-y-3">
                        <h4 className="font-display font-bold text-slate-800 text-sm flex items-center gap-1.5">
                          <Award className="text-blue-600" size={16} /> {getTranslation(language, "civicPointsBadgesTitle")}
                        </h4>
                        <p className="text-xs text-slate-500 leading-relaxed">
                          {getTranslation(language, "civicPointsBadgesSubtitle")}
                        </p>
                        <div className="space-y-2 pt-1.5">
                          <div className="flex items-center justify-between text-xs border-b border-slate-50 pb-2">
                            <span className="font-semibold text-slate-700">{getTranslation(language, "pointsProcessedSubmissions")}</span>
                            <span className="font-mono font-bold text-emerald-600">+50 PTS</span>
                          </div>
                          <div className="flex items-center justify-between text-xs border-b border-slate-50 pb-2">
                            <span className="font-semibold text-slate-700">{getTranslation(language, "pointsVerifiedDuplicate")}</span>
                            <span className="font-mono font-bold text-indigo-600">+25 PTS</span>
                          </div>
                          <div className="flex items-start justify-between text-xs pt-1">
                            <span className="font-semibold text-slate-700">{getTranslation(language, "pointsCommunityHero")}</span>
                            <span className="font-mono font-bold text-amber-600">200+ PTS</span>
                          </div>
                        </div>
                      </div>
                    </div>

                    {/* RIGHT PANEL: FORM */}
                    <div className="lg:col-span-7">
                      <ReportForm onSubmitSuccess={handleSubmissionSuccess} initialLocation={prefilledLocation} reports={reports} language={language} />
                    </div>

                  </div>
                )}
              </div>
            )}

            {/* VIEW 2: COMMUNITY DASHBOARD VIEW */}
            {activeTab === "dashboard" && (
              <div className="space-y-6">
                
                {/* Stats Header Summary */}
                <StatsGrid reports={reports} language={language} />

                {/* Sub-tab Navigation */}
                <div className="flex border-b border-slate-200 gap-2" id="dashboard-sub-tabs">
                  <button
                    type="button"
                    onClick={() => setDashboardSubTab("logs")}
                    className={`pb-3 px-4 text-xs font-bold transition-all border-b-2 cursor-pointer ${
                      dashboardSubTab === "logs"
                        ? "border-blue-600 text-blue-600 font-extrabold"
                        : "border-transparent text-slate-500 hover:text-slate-800 hover:border-slate-350"
                    }`}
                  >
                    {getTranslation(language, "incidentLogsAndInteractiveMapsTab")}
                  </button>
                  <button
                    type="button"
                    onClick={() => setDashboardSubTab("community")}
                    className={`pb-3 px-4 text-xs font-bold transition-all border-b-2 flex items-center gap-1.5 cursor-pointer ${
                      dashboardSubTab === "community"
                        ? "border-blue-600 text-blue-600 font-extrabold"
                        : "border-transparent text-slate-500 hover:text-slate-800 hover:border-slate-350"
                    }`}
                  >
                    <Award size={13} />
                    {getTranslation(language, "communityAndGamificationTab")}
                  </button>
                  <button
                    type="button"
                    onClick={() => setDashboardSubTab("intel")}
                    className={`pb-3 px-4 text-xs font-bold transition-all border-b-2 flex items-center gap-1.5 cursor-pointer ${
                      dashboardSubTab === "intel"
                        ? "border-blue-600 text-blue-600 font-extrabold"
                        : "border-transparent text-slate-500 hover:text-slate-800 hover:border-slate-350"
                    }`}
                  >
                    <Bot size={13} />
                    {getTranslation(language, "authorityIntelAndAIAssistantTab")}
                  </button>
                </div>

                {dashboardSubTab === "logs" && (
                  <div className="space-y-8" id="dashboard-logs-tab">
                    
                    {/* GIS Map Toggle Control & Header */}
                    <div className="bg-slate-50 border border-slate-200/60 rounded-2xl p-4 md:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                      <div className="space-y-1">
                        <h4 className="font-display font-bold text-slate-800 text-sm flex items-center gap-2">
                          <MapPin className="text-teal-600 shrink-0" size={16} />
                          <span>Smart City Incident Map Interface</span>
                        </h4>
                        <p className="text-xs text-slate-500 leading-normal max-w-xl">
                          Toggle the high-precision spatial GIS canvas to visualize realtime incident hotspots, density heatmaps, and priority departments.
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => setIsMapOpen(!isMapOpen)}
                        className={`px-5 py-2.5 rounded-xl text-xs font-bold transition-all shadow-sm flex items-center justify-center gap-2 cursor-pointer shrink-0 border ${
                          isMapOpen
                            ? "bg-slate-800 border-slate-900 text-white hover:bg-slate-900"
                            : "bg-white border-slate-200 text-slate-700 hover:bg-slate-50 hover:border-slate-300"
                        }`}
                      >
                        <MapPin size={14} className={isMapOpen ? "text-teal-400 animate-bounce" : "text-slate-400"} />
                        <span>{isMapOpen ? "Collapse Incident Map" : "View Incident Map"}</span>
                      </button>
                    </div>

                    {/* Expandable Map Container */}
                    <AnimatePresence initial={false}>
                      {isMapOpen && (
                        <motion.div
                          initial={{ height: 0, opacity: 0, scaleY: 0.95 }}
                          animate={{ height: "auto", opacity: 1, scaleY: 1 }}
                          exit={{ height: 0, opacity: 0, scaleY: 0.95 }}
                          transition={{ duration: 0.35, ease: "easeInOut" }}
                          className="overflow-hidden origin-top"
                        >
                          <InteractiveMap 
                            reports={reports}
                            onSelectReport={(id) => {
                              setSelectedReportId(id);
                              setActiveTrackingReportId(null);
                            }}
                            onSetLocationFromMap={(addr) => setPrefilledLocation(addr)}
                            onNavigateToReportForm={() => {
                              setActiveTab("report");
                              setActiveTrackingReportId(null);
                            }}
                            selectedReportId={selectedReportId}
                          />
                        </motion.div>
                      )}
                    </AnimatePresence>

                    {/* Grid layout for Feed vs Detail explorer */}
                    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
                      
                      {/* LEFT SIDE: FEED OF ALL REPORTS */}
                      <div className="lg:col-span-5 space-y-4">
                        <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-3xs">
                          <div className="flex items-center justify-between border-b border-slate-100 pb-3 mb-3">
                            <h3 className="font-display font-bold text-slate-800 text-sm">{getTranslation(language, "incidentFeedTitle")}</h3>
                            <span className="text-[10px] bg-slate-100 border border-slate-200 px-2 py-0.5 rounded-full font-bold text-slate-500">
                              {getTranslation(language, "incidentsLogged", { count: reports.length })}
                            </span>
                          </div>

                          {reports.length === 0 ? (
                            <div className="text-center py-16 text-xs text-slate-400 italic">{getTranslation(language, "noIncidentsLogged")}</div>
                          ) : (
                            <div className="space-y-3 max-h-[700px] overflow-y-auto pr-1">
                              {reports.map((reportItem) => {
                                const isSelected = selectedReportId === reportItem.id;
                                const category = reportItem.agent1_output?.category || "Analyzing Infrastructure";
                                const criticality = reportItem.agent3_output?.criticality_level || "Medium";
                                const score = reportItem.agent3_output?.priority_score;
                                return (
                                  <div
                                    key={reportItem.id}
                                    className={`w-full p-3.5 rounded-2xl border transition-all flex flex-col sm:flex-row gap-3.5 relative group ${
                                      isSelected 
                                        ? "bg-slate-50/70 border-teal-500 shadow-3xs ring-1 ring-teal-500/20" 
                                        : "bg-white hover:bg-slate-50 border-slate-200"
                                    }`}
                                  >
                                    {/* Thumbnail */}
                                    <div className="h-20 w-20 sm:h-24 sm:w-24 rounded-xl overflow-hidden shrink-0 border border-slate-100 bg-slate-50 relative">
                                      {isVideoUrl(reportItem.photo) ? (
                                        <video
                                          src={reportItem.photo}
                                          className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105 bg-black"
                                        />
                                      ) : (
                                        <img
                                          src={reportItem.photo}
                                          alt={category}
                                          className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
                                          referrerPolicy="no-referrer"
                                        />
                                      )}
                                      {/* Floating category marker icon */}
                                      <div className="absolute top-1 left-1 bg-white/90 backdrop-blur-xs p-1 rounded-lg shadow-3xs flex items-center justify-center border border-slate-100">
                                        {getCategoryIcon(category)}
                                      </div>
                                    </div>

                                    {/* Summary details */}
                                    <div className="min-w-0 flex-1 flex flex-col justify-between space-y-2">
                                      <div>
                                        <div className="flex items-start justify-between gap-2">
                                          <span className="font-display font-bold text-xs text-slate-800 truncate block">
                                            {category}
                                          </span>
                                          <span className={`inline-flex rounded-full border px-2 py-0.5 text-[9px] font-bold leading-none shrink-0 ${getStatusBadgeClass(reportItem.status)}`}>
                                            {reportItem.status}
                                          </span>
                                        </div>
                                        <p className="text-[10px] text-slate-500 line-clamp-1 mt-0.5 flex items-center gap-1 font-medium">
                                          <MapPin size={10} className="shrink-0 text-slate-400" />
                                          <span className="truncate">{reportItem.location}</span>
                                        </p>
                                      </div>

                                      {/* Sub-row: Reporter & submission time */}
                                      <div className="flex items-center justify-between gap-2 border-t border-slate-50 pt-2 flex-wrap">
                                        <div className="flex items-center gap-1.5 min-w-0">
                                          <div className="h-5 w-5 rounded-full bg-slate-100 border border-slate-200 flex items-center justify-center text-[9px] font-bold text-slate-600 uppercase shrink-0">
                                            {reportItem.reporter_name.slice(0, 2)}
                                          </div>
                                          <span className="text-[10px] font-semibold text-slate-600 truncate">{reportItem.reporter_name}</span>
                                          {getReporterBadges(reportItem.reporter_name).slice(0, 1).map((b) => (
                                            <BadgeTag key={b} badge={b} />
                                          ))}
                                        </div>

                                        <div className="flex items-center gap-1 text-[10px] text-slate-400 font-medium">
                                          <Clock size={10} className="text-slate-300" />
                                          <span>{formatRelativeTime(reportItem.timestamp)}</span>
                                        </div>
                                      </div>

                                      {/* Bottom row: Priority & Quick View */}
                                      <div className="flex items-center justify-between gap-2 pt-1">
                                        <div className="flex items-center gap-1.5 shrink-0">
                                          <span className={`rounded-lg border text-[9px] px-2 py-0.5 font-bold shrink-0 flex items-center gap-1 ${getCriticalityBadgeClass(criticality)}`}>
                                            <span>{criticality}</span>
                                          </span>
                                          {score !== undefined && (
                                            <span className="text-[9px] font-mono font-bold bg-slate-100 border border-slate-200 text-slate-500 px-1.5 py-0.5 rounded-md">
                                              Score: {score}
                                            </span>
                                          )}
                                        </div>

                                        <button
                                          type="button"
                                          onClick={() => {
                                            setSelectedReportId(reportItem.id);
                                            setActiveTrackingReportId(null);
                                          }}
                                          className={`px-2.5 py-1.5 rounded-lg text-[10px] font-bold transition-all flex items-center gap-1 cursor-pointer border ${
                                            isSelected
                                              ? "bg-teal-600 border-teal-600 text-white hover:bg-teal-700"
                                              : "bg-slate-50 border-slate-200 text-slate-600 hover:bg-slate-100 hover:border-slate-300"
                                          }`}
                                        >
                                          <Eye size={10} className={isSelected ? "text-white" : "text-slate-400"} />
                                          <span>{isSelected ? "Viewing" : "Quick View"}</span>
                                        </button>
                                      </div>
                                    </div>
                                  </div>
                                );
                              })}
                            </div>
                          )}
                        </div>

                        {/* MY SECURED CLOUD AUDITS CARD (Firestore) */}
                        <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-3xs space-y-4">
                          <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                            <div>
                              <h3 className="font-display font-bold text-slate-800 text-sm flex items-center gap-1.5">
                                <Lock className="text-blue-600" size={16} />
                                <span>{getTranslation(language, "secureCloudSectionTitle")}</span>
                              </h3>
                              <p className="text-[10px] text-slate-500 mt-0.5">{getTranslation(language, "secureCloudSectionSubtitle")}</p>
                            </div>
                            <span className="text-[10px] bg-blue-50 border border-blue-200 px-2 py-0.5 rounded-full font-bold text-blue-600 flex items-center gap-1">
                              <CloudLightning size={10} className="animate-pulse" />
                              <span>{cloudReports.length} Synced</span>
                            </span>
                          </div>

                          {cloudReports.length === 0 ? (
                            <div className="text-center py-8 text-xs text-slate-400 italic">
                              No cloud audit logs saved yet. Submit a new report to back it up in your Firestore vault automatically.
                            </div>
                          ) : (
                            <div className="space-y-2 max-h-[220px] overflow-y-auto pr-1">
                              {cloudReports.map((cloudItem) => (
                                <div key={cloudItem.id} className="p-2.5 rounded-xl bg-slate-50 border border-slate-150 flex items-center justify-between gap-3 text-xs">
                                  <div className="min-w-0 flex-1">
                                    <div className="flex items-center gap-1.5">
                                      <span className="font-mono font-bold text-[10px] text-blue-600 truncate">ID: {cloudItem.reportId}</span>
                                      <span className="text-[9px] bg-emerald-100 text-emerald-800 font-bold px-1.5 py-0.5 rounded-sm">Secure</span>
                                    </div>
                                    <p className="text-[10px] text-slate-600 mt-1 truncate"><strong>Ref:</strong> {cloudItem.description || "CityLens Pothole Incident"}</p>
                                    <span className="text-[9px] text-slate-400 font-medium block mt-0.5">Logged: {new Date(cloudItem.timestamp).toLocaleString()}</span>
                                  </div>
                                  <div className="flex flex-col items-end shrink-0 gap-1.5">
                                    <span className="text-[9px] font-bold uppercase tracking-wider text-emerald-600 bg-emerald-50 border border-emerald-150 px-2 py-0.5 rounded-md flex items-center gap-1">
                                      <CheckCircle2 size={10} />
                                      <span>Active Sync</span>
                                    </span>
                                  </div>
                                </div>
                              ))}
                            </div>
                          )}
                        </div>

                      </div>

                      {/* RIGHT SIDE: SELECTED REPORT DETAILS OR LEADERBOARD */}
                      <div className="lg:col-span-7">
                        {selectedReport ? (
                          <div className="space-y-4">
                            {/* Back out or clear details */}
                            <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-3xs space-y-4">
                              <div className="flex items-start justify-between border-b border-slate-100 pb-4">
                                <div>
                                  <div className="flex items-center gap-2">
                                    <span className="text-[10px] font-mono text-slate-400 font-bold uppercase">{selectedReport.id}</span>
                                    <span className={`inline-flex rounded-full border px-2 py-0.5 text-[10px] font-bold ${getStatusBadgeClass(selectedReport.status)}`}>
                                      {selectedReport.status}
                                    </span>
                                  </div>
                                  <h3 className="font-display font-black text-slate-800 text-lg mt-1">
                                    {selectedReport.agent1_output?.category || "Analyzing Infrastructure"}
                                  </h3>
                                </div>
                                <button
                                  type="button"
                                  onClick={() => setSelectedReportId(null)}
                                  className="p-1 rounded-full text-slate-400 hover:text-slate-600 hover:bg-slate-50 transition-colors cursor-pointer"
                                  title="Show Leaderboard"
                                >
                                  <XCircle size={20} />
                                </button>
                              </div>

                              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                <div className="h-44 w-full rounded-xl overflow-hidden border border-slate-100 bg-slate-50">
                                  {isVideoUrl(selectedReport.photo) ? (
                                    <video
                                      src={selectedReport.photo}
                                      controls
                                      className="h-full w-full object-contain bg-black"
                                    />
                                  ) : (
                                    <img
                                      src={selectedReport.photo}
                                      alt="Selected incident"
                                      className="h-full w-full object-cover"
                                      referrerPolicy="no-referrer"
                                    />
                                  )}
                                </div>
                                <div className="space-y-2.5 flex flex-col justify-between">
                                  <div className="space-y-2">
                                    <div className="text-xs text-slate-700 font-medium italic">
                                      "{selectedReport.description}"
                                    </div>
                                    <div className="space-y-1 text-slate-500 text-xs">
                                      <div className="flex items-center gap-1.5">
                                        <MapPin size={12} className="text-slate-400" />
                                        <span className="font-medium">{selectedReport.location}</span>
                                      </div>
                                      <div className="flex items-center gap-1.5">
                                        <Clock size={12} className="text-slate-400" />
                                        <span>{new Date(selectedReport.timestamp).toLocaleString()}</span>
                                      </div>
                                    </div>
                                  </div>

                                  <div className="bg-slate-50 rounded-xl p-3 border border-slate-100 flex justify-between items-center mt-2">
                                    <div>
                                      <span className="text-[9px] uppercase tracking-wider text-slate-400 block font-bold">Logged By</span>
                                      <span className="text-xs font-bold text-slate-700">{selectedReport.reporter_name}</span>
                                    </div>
                                    <div className="flex gap-1.5">
                                      {getReporterBadges(selectedReport.reporter_name).map((badge) => (
                                        <BadgeTag key={badge} badge={badge} />
                                      ))}
                                    </div>
                                  </div>
                                </div>
                              </div>
                            </div>
                            
                            {/* Community Connect features (Upvotes, Peer Verifications, Discussions, and Proposing Solutions) */}
                            <ReportCommunityFeatures 
                              report={selectedReport} 
                              onRefresh={fetchData} 
                            />

                            {/* Agent Trail Breakdown for Selected Report */}
                            <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-3xs">
                              <AgentTrail report={selectedReport} language={language} onReportUpdated={fetchData} />
                            </div>
                          </div>
                        ) : (
                          /* LEADERBOARD VIEW */
                          <Leaderboard profiles={reporters} />
                        )}
                      </div>

                    </div>

                    {/* Incident Analytics & Priority Donut charts */}
                    <AnalyticsDashboard reports={reports} />

                  </div>
                )}

                {dashboardSubTab === "community" && (
                  <div className="space-y-6" id="dashboard-community-tab">
                    <CommunityDashboard reports={reports} reporters={reporters} language={language} onReportUpdated={fetchData} />
                  </div>
                )}

                {dashboardSubTab === "intel" && (
                  /* INTEL AND AI ASSISTANT VIEW WITH PREDICTIVE MAPPING */
                  <div className="space-y-8" id="dashboard-intel-tab">
                    
                    {/* Gemini-Powered Predictive Intelligence */}
                    <CivicIntelligence reports={reports} reportsCount={reports.length} />

                    {/* Authority Summaries and Chat Assistant */}
                    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
                      
                      {/* LEFT PANEL: AUTHORITY INSIGHTS REPORT */}
                      <div className="lg:col-span-8">
                        <AuthorityInsights reportsCount={reports.length} />
                      </div>

                      {/* RIGHT PANEL: CHAT SEARCH ASSISTANT */}
                      <div className="lg:col-span-4 space-y-4">
                        <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-3xs space-y-2">
                          <h4 className="font-display font-bold text-slate-800 text-sm flex items-center gap-1.5">
                            <Bot className="text-teal-600 animate-pulse" size={16} /> Interactive Chat Search
                          </h4>
                          <p className="text-xs text-slate-500 leading-relaxed">
                            Enter natural language questions below to query the municipal database (e.g. active locations, top categories, or priority counts).
                          </p>
                        </div>
                        <AISearchAssistant />
                      </div>

                    </div>
                  </div>
                )}
              </div>
            )}

            {activeTab === "authority" && (
              <AuthorityDashboard reports={reports} language={language} onRefreshReports={fetchData} />
            )}
          </>
        )}
      </main>

      {/* FOOTER */}
      <footer className="bg-white border-t border-slate-200 py-6 mt-12">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 text-center text-xs text-slate-400">
          <p>© 2026 CivicMind AI • Powered by Google Gemini Multi-Agent Cooperative Pipeline</p>
          <p className="mt-1 font-mono text-[9px] uppercase tracking-wider">All calculations compiled server-side with zero browser API exposure</p>
        </div>
      </footer>
    </div>
  );
}
