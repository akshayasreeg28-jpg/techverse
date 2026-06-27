import React from "react";
import { Award, Shield, CheckCircle } from "lucide-react";

interface BadgeTagProps {
  badge: string;
  size?: "sm" | "md";
  key?: any;
}

export function BadgeTag({ badge, size = "sm" }: BadgeTagProps) {
  const isSm = size === "sm";
  const paddingClass = isSm ? "px-2 py-0.5 text-[10px]" : "px-3 py-1 text-xs";
  const iconSize = isSm ? 12 : 14;

  if (badge === "Reporter") {
    return (
      <span
        id={`badge-reporter-${badge}`}
        className={`inline-flex items-center gap-1 font-semibold rounded-full bg-blue-50 text-blue-700 border border-blue-200 ${paddingClass}`}
      >
        <Award size={iconSize} className="text-blue-500 animate-pulse" />
        Reporter
      </span>
    );
  }

  if (badge === "Verifier") {
    return (
      <span
        id={`badge-verifier-${badge}`}
        className={`inline-flex items-center gap-1 font-semibold rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 ${paddingClass}`}
      >
        <CheckCircle size={iconSize} className="text-emerald-500" />
        Verifier
      </span>
    );
  }

  if (badge === "Community Hero") {
    return (
      <span
        id={`badge-hero-${badge}`}
        className={`inline-flex items-center gap-1 font-semibold rounded-full bg-amber-50 text-amber-700 border border-amber-200 shadow-sm ${paddingClass}`}
      >
        <Shield size={iconSize} className="text-amber-500 animate-bounce" />
        Community Hero
      </span>
    );
  }

  return null;
}
