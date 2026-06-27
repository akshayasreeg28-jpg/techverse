import React, { useState, useEffect, useRef } from "react";
import { MapPin, Loader2, Landmark } from "lucide-react";
import { Report } from "../types";

interface LocationAutocompleteProps {
  value: string;
  onChange: (val: string) => void;
  placeholder?: string;
  reports?: Report[];
}

const COMMON_CHENNAI_LOCATIONS = [
  "Anna Nagar Main Road, Anna Nagar",
  "Anna Nagar West, Anna Nagar",
  "Anna Nagar Bus Stand, Anna Nagar",
  "Anna Nagar Metro Station, Anna Nagar",
  "Anna Nagar Roundabout, Anna Nagar",
  "Marina Beach Road near Light House, Triplicane",
  "Marina Beach Promenade, Chennai",
  "GST Road, Guindy",
  "Kathipara Flyover Junction, Guindy",
  "T-Nagar Commercial Hub Roundabout, T-Nagar",
  "Pondy Bazaar Pedestrian Plaza, T-Nagar",
  "Adyar Bridge Overpass, Adyar",
  "Besant Nagar Elliot's Beach, Adyar",
  "Central Railway Station Road, Periamet",
  "Phoenix Marketcity Highway Road, Velachery",
  "OMR IT Corridor Road, Thoraipakkam"
];

export function LocationAutocomplete({
  value,
  onChange,
  placeholder = "E.g., Anna Nagar Main Road",
  reports = []
}: LocationAutocompleteProps) {
  const [inputValue, setInputValue] = useState(value);
  const [suggestions, setSuggestions] = useState<Array<{ text: string; source: "history" | "preset" | "live" }>>([]);
  const [isOpen, setIsOpen] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);
  const debounceTimerRef = useRef<NodeJS.Timeout | null>(null);

  // Keep internal state in sync with external value changes
  useEffect(() => {
    setInputValue(value);
  }, [value]);

  // Click outside to close suggestion dropdown
  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
        setIsOpen(false);
      }
    }
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  const fetchSuggestions = async (query: string) => {
    if (!query.trim()) {
      setSuggestions([]);
      setIsLoading(false);
      return;
    }

    setIsLoading(true);
    const lowercaseQuery = query.toLowerCase();

    // 1. Get unique reported locations from existing database
    const previousLocations = Array.from(
      new Set(
        reports
          .map((r) => r.location)
          .filter((loc) => loc && loc.toLowerCase().includes(lowercaseQuery))
      )
    ).map((loc) => ({ text: loc, source: "history" as const }));

    // 2. Filter preset landmarks
    const presetLocations = COMMON_CHENNAI_LOCATIONS.filter((loc) =>
      loc.toLowerCase().includes(lowercaseQuery)
    ).map((loc) => ({ text: loc, source: "preset" as const }));

    // Merge history and preset suggestions first
    let mergedSuggestions = [...previousLocations, ...presetLocations];

    // Remove duplicates from merged lists
    const uniqueMap = new Map<string, "history" | "preset" | "live" >();
    mergedSuggestions.forEach((item) => {
      if (!uniqueMap.has(item.text.toLowerCase())) {
        uniqueMap.set(item.text.toLowerCase(), item.source);
      }
    });

    let currentResults = Array.from(uniqueMap.entries()).map(([low, source]) => {
      // Find original casing
      const original = mergedSuggestions.find((x) => x.text.toLowerCase() === low)?.text || low;
      return { text: original, source };
    });

    // 3. If query is long enough, query OpenStreetMap Nominatim live!
    if (query.length >= 3) {
      try {
        const url = `https://nominatim.openstreetmap.org/search?q=${encodeURIComponent(query + ", Chennai, India")}&format=json&limit=4`;
        const response = await fetch(url, {
          headers: {
            "User-Agent": "CivicMind-AI-Platform/1.0"
          }
        });
        if (response.ok) {
          const data = (await response.json()) as any[];
          const liveCoords = data.map((item: any) => {
            // Shorten display name to be more friendly
            const parts = item.display_name.split(",");
            const shortName = parts.slice(0, 3).join(",").trim();
            return { text: shortName, source: "live" as const };
          });

          // Add live suggestions ensuring no exact duplicates
          liveCoords.forEach((liveItem) => {
            if (!uniqueMap.has(liveItem.text.toLowerCase())) {
              uniqueMap.set(liveItem.text.toLowerCase(), "live");
              currentResults.push(liveItem);
            }
          });
        }
      } catch (err) {
        console.warn("Error fetching live geocoding suggestions:", err);
      }
    }

    // Sort to prioritize reported locations (history) and exact starts
    currentResults.sort((a, b) => {
      const aStarts = a.text.toLowerCase().startsWith(lowercaseQuery);
      const bStarts = b.text.toLowerCase().startsWith(lowercaseQuery);
      if (aStarts && !bStarts) return -1;
      if (!aStarts && bStarts) return 1;

      // Prioritize source: history > preset > live
      const priority = { history: 3, preset: 2, live: 1 };
      return priority[b.source] - priority[a.source];
    });

    // Limit to top 5 suggestions as per requirements
    setSuggestions(currentResults.slice(0, 5));
    setIsLoading(false);
  };

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const newVal = e.target.value;
    setInputValue(newVal);
    onChange(newVal);
    setIsOpen(true);

    if (debounceTimerRef.current) {
      clearTimeout(debounceTimerRef.current);
    }

    setIsLoading(true);
    debounceTimerRef.current = setTimeout(() => {
      fetchSuggestions(newVal);
    }, 400);
  };

  const handleSelectSuggestion = (suggestionText: string) => {
    setInputValue(suggestionText);
    onChange(suggestionText);
    setIsOpen(false);
  };

  return (
    <div ref={dropdownRef} className="relative w-full">
      <div className="relative">
        <MapPin className="absolute left-3 top-3 text-slate-400" size={16} />
        <input
          id="issue-location"
          type="text"
          value={inputValue}
          onChange={handleInputChange}
          onFocus={() => {
            setIsOpen(true);
            if (!suggestions.length && inputValue) {
              fetchSuggestions(inputValue);
            }
          }}
          placeholder={placeholder}
          className="w-full pl-9 pr-10 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-hidden focus:border-teal-500 focus:ring-1 focus:ring-teal-500 transition-colors bg-slate-50/20"
          autoComplete="off"
        />
        {isLoading && (
          <div className="absolute right-3 top-3 text-slate-400 animate-spin">
            <Loader2 size={16} />
          </div>
        )}
      </div>

      {isOpen && (inputValue.trim() !== "") && (
        <div className="absolute z-50 w-full mt-1.5 bg-white border border-slate-200 rounded-xl shadow-lg overflow-hidden max-h-60 overflow-y-auto">
          {isLoading && suggestions.length === 0 ? (
            <div className="p-4 text-center text-xs text-slate-500 flex items-center justify-center gap-2">
              <Loader2 className="animate-spin text-teal-600" size={14} />
              <span>Searching locations...</span>
            </div>
          ) : suggestions.length === 0 ? (
            <div className="p-4 text-center text-xs text-slate-400">
              No matching locations found. You can continue typing manually.
            </div>
          ) : (
            <div className="py-1">
              <div className="px-3 py-1 text-[10px] font-bold text-slate-400 uppercase tracking-wider bg-slate-50/50">
                Suggested Locations
              </div>
              {suggestions.map((suggestion, index) => (
                <button
                  key={index}
                  type="button"
                  onClick={() => handleSelectSuggestion(suggestion.text)}
                  className="w-full text-left px-3.5 py-2.5 hover:bg-slate-50 flex items-center gap-2.5 transition-colors border-b border-slate-50 last:border-0"
                >
                  {suggestion.source === "history" ? (
                    <MapPin size={14} className="text-emerald-500 shrink-0" />
                  ) : suggestion.source === "preset" ? (
                    <Landmark size={14} className="text-teal-500 shrink-0" />
                  ) : (
                    <MapPin size={14} className="text-blue-400 shrink-0" />
                  )}
                  <div className="flex flex-col min-w-0">
                    <span className="text-xs font-medium text-slate-700 truncate">
                      {suggestion.text}
                    </span>
                    <span className="text-[10px] text-slate-400">
                      {suggestion.source === "history"
                        ? "Previously reported hotspot"
                        : suggestion.source === "preset"
                        ? "Verified civic landmark"
                        : "Live map address"}
                    </span>
                  </div>
                </button>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
