export interface VideoAnalysis {
  HazardCategory: string;
  ExtractedVisualContext: string;
  SeverityEstimate: string;
  "1-sentence executive summary": string;
}

export interface Agent1Output {
  category: string;
  description: string;
  visible_hazards: string[];
  visual_confidence_score: number;
  video_analysis?: VideoAnalysis;
}

export interface Agent2Output {
  is_duplicate: boolean;
  matched_report_id: string | null;
  reasoning: string;
}

export interface Agent3Output {
  priority_score: number;
  criticality_level: string;
  department: string;
  justification: string;
}

export interface Agent4Output {
  complaint_letter: string;
  citizen_update: string;
}

export interface ResolutionVerification {
  resolution_status: "Fully Resolved" | "Partially Resolved" | "Not Resolved" | "Incomplete Repair";
  confidence_score: number;
  explanation: string;
  after_photo?: string;
  verified_at?: string;
  verified_by?: string;
  closing_summary_report?: string;
  notification_sent?: boolean;
}

export interface NGOProgressUpdate {
  id: string;
  ngo_name: string;
  text: string;
  photo?: string;
  timestamp: string;
}

export interface Report {
  id: string;
  photo: string;
  description: string;
  location: string;
  timestamp: string;
  reporter_name: string;
  status: "New" | "Needs Re-upload" | "Duplicate-Merged" | "Processed" | "Analyzing" | "Failed" | "Assigned" | "Work In Progress" | "Awaiting Verification" | "Resolved" | "Community Verified" | "Incomplete Repair - Requires Review";
  current_step: "queued" | "vision" | "duplicate_check" | "priority_routing" | "resolution_drafting" | "done" | "failed";
  points_earned: number;
  upvotes?: number;
  verifications?: number;
  verified_by?: string[];
  comments?: Array<{ id: string; author: string; text: string; timestamp: string }>;
  solutions?: Array<{ id: string; title: string; upvotes: number; creator: string; description: string; status: "Proposed" | "Accepted" | "Under Review" }>;
  agent1_output: Agent1Output | null;
  agent2_output: Agent2Output | null;
  agent3_output: Agent3Output | null;
  agent4_output: Agent4Output | null;
  error_message?: string;
  is_retrying?: boolean;
  retry_attempt?: number;
  is_valid?: boolean;
  processing_status?: "processing" | "done" | "failed";
  lat?: number;
  lng?: number;
  
  // Advanced features fields
  ngo_claimed_by?: string;
  ngo_progress_updates?: NGOProgressUpdate[];
  resolution_verification?: ResolutionVerification;
  estimated_completion_days?: number;
  assigned_department?: string;
}

export interface ReporterProfile {
  name: string;
  points: number;
  reportCount: number;
  duplicateCount: number;
  verificationCount?: number;
  badges: string[];
  streak?: number;
  rank?: number;
  solvedCount?: number;
}

export interface NGOProfile {
  name: string;
  logo: string;
  adoptedCount: number;
  resolvedCount: number;
  impactScore: number;
  volunteerHours: number;
  rank: number;
  badges: string[];
}

export function isVideoUrl(url: string | null | undefined): boolean {
  if (!url) return false;
  if (url.startsWith("data:video/")) return true;
  const cleanUrl = url.split("?")[0].split("#")[0].toLowerCase();
  return cleanUrl.endsWith(".mp4") || cleanUrl.endsWith(".mov") || cleanUrl.endsWith(".webm") || cleanUrl.endsWith(".ogg") || url.includes(".mp4") || url.includes(".mov");
}
