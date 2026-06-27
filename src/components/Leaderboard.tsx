import React from "react";
import { ReporterProfile } from "../types";
import { BadgeTag } from "./BadgeTag";
import { Trophy, Medal, Award, Flame } from "lucide-react";

interface LeaderboardProps {
  profiles: ReporterProfile[];
}

export function Leaderboard({ profiles }: LeaderboardProps) {
  // Take top 8 contributors
  const topProfiles = profiles.slice(0, 8);

  const getRankIcon = (index: number) => {
    if (index === 0) return <Trophy className="text-amber-500 animate-bounce" size={18} />;
    if (index === 1) return <Medal className="text-slate-400" size={18} />;
    if (index === 2) return <Award className="text-amber-700" size={18} />;
    return <span className="text-xs font-bold text-slate-400 font-mono">#{index + 1}</span>;
  };

  return (
    <div id="reporters-leaderboard" className="bg-white rounded-2xl border border-slate-200 p-5 shadow-xs">
      <div className="flex items-center gap-2 border-b border-slate-100 pb-3 mb-4">
        <Trophy className="text-amber-500" size={20} />
        <div>
          <h4 className="font-display font-bold text-slate-800 text-sm">Community Leaderboard</h4>
          <p className="text-[10px] text-slate-500">Citizen contributors ranked by points earned</p>
        </div>
      </div>

      {topProfiles.length === 0 ? (
        <div className="text-center py-6 text-xs text-slate-400 italic">No community contributions yet. Be the first to report!</div>
      ) : (
        <div className="space-y-3">
          {topProfiles.map((profile, index) => (
            <div
              key={profile.name}
              className={`flex items-center justify-between p-3 rounded-xl border transition-all ${
                index === 0 
                  ? "bg-amber-50/40 border-amber-200/60" 
                  : "bg-slate-50/50 hover:bg-slate-50 border-slate-100/80"
              }`}
            >
              <div className="flex items-center gap-3">
                <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-white border border-slate-100 shadow-3xs">
                  {getRankIcon(index)}
                </div>
                <div>
                  <div className="flex items-center gap-1.5 flex-wrap">
                    <span className="font-semibold text-xs text-slate-800">{profile.name}</span>
                    {profile.badges.map((badge) => (
                      <BadgeTag key={badge} badge={badge} />
                    ))}
                  </div>
                  <div className="flex items-center gap-2 text-[10px] text-slate-500 mt-1">
                    <span>📝 {profile.reportCount} {profile.reportCount === 1 ? "report" : "reports"}</span>
                    <span>•</span>
                    <span>👥 {profile.duplicateCount} {profile.duplicateCount === 1 ? "duplicate" : "duplicates"}</span>
                    {profile.verificationCount !== undefined && profile.verificationCount > 0 && (
                      <>
                        <span>•</span>
                        <span>✅ {profile.verificationCount} {profile.verificationCount === 1 ? "verify" : "verifies"}</span>
                      </>
                    )}
                  </div>
                </div>
              </div>
              <div className="text-right">
                <span className="font-mono text-sm font-bold text-slate-800 flex items-center gap-1 justify-end">
                  <Flame size={14} className="text-orange-500 shrink-0" />
                  {profile.points}
                </span>
                <span className="text-[9px] text-slate-400 block uppercase font-bold tracking-wider">PTS</span>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
