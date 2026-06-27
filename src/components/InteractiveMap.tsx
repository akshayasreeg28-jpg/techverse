import React, { useState, useMemo, useEffect, useRef } from "react";
import { Report, isVideoUrl } from "../types";
import { 
  MapPin, 
  Layers, 
  Flame, 
  Filter, 
  X, 
  CheckCircle, 
  AlertTriangle,
  Grid,
  Search,
  Map as MapIcon,
  Navigation,
  ShieldAlert,
  Building
} from "lucide-react";
import L from "leaflet";

interface InteractiveMapProps {
  reports: Report[];
  onSelectReport: (id: string) => void;
  onSetLocationFromMap?: (address: string) => void;
  onNavigateToReportForm?: () => void;
  selectedReportId?: string | null;
}

// Coordinate hashing mapping for Chennai landmarks
const locationsToCoordinates: Record<string, [number, number]> = {
  "metro station": [13.0818, 80.2714],
  "metro central": [13.0818, 80.2714],
  "beach road": [13.0427, 80.2811],
  "coast": [13.0427, 80.2811],
  "beach": [13.0427, 80.2811],
  "anna school": [13.0615, 80.2520],
  "west sector": [13.0615, 80.2520],
  "flyover": [13.0732, 80.2605],
  "underpass": [13.0732, 80.2605]
};

// Deterministic hashing helper to assign consistent Lat/Lng in Chennai city
export const getLatLong = (report: Report): [number, number] => {
  if (report.lat !== undefined && report.lng !== undefined && report.lat !== null && report.lng !== null) {
    return [report.lat, report.lng];
  }

  const loc = (report.location || "").toLowerCase();
  
  for (const [key, coords] of Object.entries(locationsToCoordinates)) {
    if (loc.includes(key)) {
      return coords;
    }
  }
  
  let hash = 0;
  const str = report.id + (report.location || "");
  for (let i = 0; i < str.length; i++) {
    hash = (hash << 5) - hash + str.charCodeAt(i);
    hash |= 0;
  }
  const seed = Math.abs(hash);
  
  // Distribute within Chennai bounds (lat: 13.040 to 13.090, lng: 80.220 to 80.280)
  const lat = 13.0400 + (seed % 500) / 10000;
  const lng = 80.2200 + ((seed >> 2) % 600) / 10000;
  
  return [lat, lng];
};

const getMarkerColorByReport = (report: Report) => {
  const category = report.agent1_output?.category || "";
  switch (category) {
    case "Pothole": 
      return "#f97316"; // Orange
    case "Water Leakage": 
      return "#3b82f6"; // Blue
    case "Garbage Accumulation": 
      return "#10b981"; // Green
    case "Broken Streetlight": 
      return "#eab308"; // Yellow
    case "Structural Hazard": 
    case "Damaged Road Sign": 
      return "#ef4444"; // Red
    default: 
      // Fallback to criticality level if category is not analyzed yet
      const level = report.agent3_output?.criticality_level;
      switch (level) {
        case "Critical": return "#ef4444"; // Red
        case "High": return "#f97316"; // Orange
        case "Medium": return "#eab308"; // Yellow
        case "Low": return "#10b981"; // Green
        default: return "#64748b"; // Neutral Slate for raw/un-analyzed
      }
  }
};

const getMarkerEmojiByReport = (r: Report) => {
  const category = r.agent1_output?.category || "";
  switch (category) {
    case "Pothole": return "🕳️";
    case "Water Leakage": return "💧";
    case "Garbage Accumulation": return "🗑️";
    case "Broken Streetlight": return "💡";
    case "Damaged Road Sign": return "🛑";
    case "Structural Hazard": return "🏗️";
    default: return "⚠️";
  }
};

export function InteractiveMap({ 
  reports, 
  onSelectReport, 
  onSetLocationFromMap,
  onNavigateToReportForm,
  selectedReportId
}: InteractiveMapProps) {
  // Leaflet references
  const mapRef = useRef<L.Map | null>(null);
  const [mapInstance, setMapInstance] = useState<L.Map | null>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const markersLayerRef = useRef<L.LayerGroup | null>(null);
  const markerRefs = useRef<Record<string, L.Marker>>({});

  // Effect to fly to selected report and open its popup
  useEffect(() => {
    if (selectedReportId && mapInstance) {
      const rep = reports.find(r => r.id === selectedReportId);
      if (rep) {
        const coords = getLatLong(rep);
        mapInstance.flyTo(coords, 16, { animate: true, duration: 1.2 });
        
        // Open popup after flyTo completes
        setTimeout(() => {
          const m = markerRefs.current[selectedReportId];
          if (m) {
            m.openPopup();
          }
        }, 1000);
      }
    }
  }, [selectedReportId, reports, mapInstance]);

  // States
  const [selectedCategory, setSelectedCategory] = useState<string>("All");
  const [selectedStatus, setSelectedStatus] = useState<string>("All");
  const [selectedPriority, setSelectedPriority] = useState<string>("All");
  const [selectedDepartment, setSelectedDepartment] = useState<string>("All");
  const [searchQuery, setSearchQuery] = useState<string>("");
  
  const [clusterMode, setClusterMode] = useState<boolean>(true);
  const [heatmapMode, setHeatmapMode] = useState<boolean>(false);
  const [placedMarker, setPlacedMarker] = useState<{ lat: number; lng: number; address: string } | null>(null);
  const [mapLoading, setMapLoading] = useState<boolean>(true);

  // Expose react state callback to global window so vanilla Leaflet popups can call it
  useEffect(() => {
    (window as any).selectReportFromMap = (id: string) => {
      onSelectReport(id);
    };
    return () => {
      delete (window as any).selectReportFromMap;
    };
  }, [onSelectReport]);

  // Sync / initial location map set
  useEffect(() => {
    let timer: any = null;
    const linkId = "leaflet-style";
    if (!document.getElementById(linkId)) {
      const link = document.createElement("link");
      link.id = linkId;
      link.rel = "stylesheet";
      link.href = "https://unpkg.com/leaflet@1.9.4/dist/leaflet.css";
      document.head.appendChild(link);
    }

    if (containerRef.current && !mapRef.current) {
      const map = L.map(containerRef.current, {
        zoomControl: true,
        scrollWheelZoom: true
      }).setView([13.065, 80.255], 13); // Chennai center

      L.tileLayer("https://{s}.basemaps.cartocdn.com/light_all/{z}/{x}/{y}{r}.png", {
        attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors &copy; <a href="https://carto.com/attributions">CARTO</a>',
        subdomains: "abcd",
        maxZoom: 20
      }).addTo(map);

      mapRef.current = map;
      setMapInstance(map);
      
      // Delay disabling of skeleton loading to ensure map assets and base grids fully render
      timer = setTimeout(() => {
        setMapLoading(false);
      }, 750);

      // Click to pin a new submission coordinate spot
      map.on("click", (e) => {
        const { lat, lng } = e.latlng;
        const mockNames = ["Park Bypass Road", "High Street Junction", "Market Lane Hub", "Bypass Flyover Corner", "Avenue Block 4", "Crescent Boulevard"];
        const areas = ["Metro Central", "Anna Nagar Sector", "Coastal Marina Sector", "South Boulevard"];
        
        let hash = Math.round((lat + lng) * 100000);
        const streetName = mockNames[Math.abs(hash) % mockNames.length];
        const areaName = areas[Math.abs(hash >> 2) % areas.length];
        const address = `${streetName}, ${areaName} (Simulated GPS: ${lat.toFixed(4)}, ${lng.toFixed(4)})`;
        
        setPlacedMarker({ lat, lng, address });
        if (onSetLocationFromMap) {
          onSetLocationFromMap(address);
        }
      });
    }

    return () => {
      clearTimeout(timer);
      if (mapRef.current) {
        mapRef.current.remove();
        mapRef.current = null;
        setMapInstance(null);
      }
    };
  }, []);

  // Filter reports
  const filteredReports = useMemo(() => {
    return reports.filter((r) => {
      const matchCat = selectedCategory === "All" || r.agent1_output?.category === selectedCategory;
      const matchStatus = selectedStatus === "All" || r.status === selectedStatus;
      const matchPriority = selectedPriority === "All" || r.agent3_output?.criticality_level === selectedPriority;
      const matchDept = selectedDepartment === "All" || r.agent3_output?.department === selectedDepartment;
      
      const textMatch = searchQuery === "" || 
        r.location.toLowerCase().includes(searchQuery.toLowerCase()) ||
        r.description.toLowerCase().includes(searchQuery.toLowerCase()) ||
        (r.agent1_output?.category || "").toLowerCase().includes(searchQuery.toLowerCase());

      return matchCat && matchStatus && matchPriority && matchDept && textMatch;
    });
  }, [reports, selectedCategory, selectedStatus, selectedPriority, selectedDepartment, searchQuery]);

  // Compute standard grid-distance based clustering
  const clusters = useMemo(() => {
    if (!clusterMode) {
      return filteredReports.map(r => ({
        type: "individual" as const,
        report: r,
        position: getLatLong(r)
      }));
    }

    const gridSize = 0.007; // roughly 700 meters
    const groups: Record<string, typeof filteredReports> = {};

    filteredReports.forEach(r => {
      const [lat, lng] = getLatLong(r);
      const gridX = Math.round(lat / gridSize);
      const gridY = Math.round(lng / gridSize);
      const key = `${gridX}_${gridY}`;
      if (!groups[key]) {
        groups[key] = [];
      }
      groups[key].push(r);
    });

    return Object.values(groups).map(reportsInGroup => {
      if (reportsInGroup.length === 1) {
        return {
          type: "individual" as const,
          report: reportsInGroup[0],
          position: getLatLong(reportsInGroup[0])
        };
      }
      
      // Center of gravity
      let sumLat = 0, sumLng = 0;
      reportsInGroup.forEach(r => {
        const [lat, lng] = getLatLong(r);
        sumLat += lat;
        sumLng += lng;
      });
      const avgLat = sumLat / reportsInGroup.length;
      const avgLng = sumLng / reportsInGroup.length;
      
      return {
        type: "cluster" as const,
        reports: reportsInGroup,
        position: [avgLat, avgLng] as [number, number]
      };
    });
  }, [filteredReports, clusterMode]);

  // Update Markers inside map
  useEffect(() => {
    const map = mapInstance;
    if (!map) return;

    if (!markersLayerRef.current) {
      markersLayerRef.current = L.layerGroup().addTo(map);
    } else {
      markersLayerRef.current.clearLayers();
    }

    const layerGroup = markersLayerRef.current;
    markerRefs.current = {};

    // Heatmap Overlay layer
    if (heatmapMode) {
      filteredReports.forEach((r) => {
        const pos = getLatLong(r);
        const level = r.agent3_output?.criticality_level;
        let radius = 300;
        let fillColor = "#3b82f6";
        let fillOpacity = 0.15;
        
        if (level === "Critical") {
          radius = 450;
          fillColor = "#ef4444";
          fillOpacity = 0.25;
        } else if (level === "High") {
          radius = 380;
          fillColor = "#f97316";
          fillOpacity = 0.2;
        } else if (level === "Medium") {
          radius = 300;
          fillColor = "#eab308";
          fillOpacity = 0.15;
        } else if (level === "Low") {
          radius = 220;
          fillColor = "#10b981";
          fillOpacity = 0.1;
        }

        L.circle(pos, {
          radius,
          fillColor,
          fillOpacity,
          stroke: false,
          interactive: false
        }).addTo(layerGroup);
      });
    }

    // Interactive markers & clusters
    clusters.forEach((node) => {
      const [lat, lng] = node.position;

      if (node.type === "individual") {
        const r = node.report;
        const color = getMarkerColorByReport(r);

        const emoji = getMarkerEmojiByReport(r);
        const icon = L.divIcon({
          className: "custom-leaflet-marker",
          html: `<div style="
            background-color: ${color};
            width: 28px;
            height: 28px;
            border-radius: 50%;
            border: 2px solid white;
            box-shadow: 0 2px 8px rgba(0,0,0,0.25);
            cursor: pointer;
            display: flex;
            align-items: center;
            justify-content: center;
            font-size: 14px;
            line-height: 1;
          ">${emoji}</div>`,
          iconSize: [28, 28],
          iconAnchor: [14, 14],
          popupAnchor: [0, -14]
        });

        const isVideo = isVideoUrl(r.photo);
        const mediaHTML = isVideo 
          ? `<video src="${r.photo}" style="width: 100%; height: 100%; object-fit: cover; background-color: black;" autoplay muted loop playsinline></video>`
          : `<img src="${r.photo}" style="width: 100%; height: 100%; object-fit: cover;" referrerpolicy="no-referrer" />`;

        const popupHTML = `
          <div style="font-family: sans-serif; font-size: 11px; color: #1e293b; width: 190px; padding: 2px;">
            <div style="height: 85px; width: 100%; border-radius: 6px; overflow: hidden; border: 1px solid #e2e8f0; margin-bottom: 6px; background-color: #f8fafc;">
              ${mediaHTML}
            </div>
            <div style="margin-bottom: 4px;">
              <div style="display: flex; align-items: center; justify-content: space-between; gap: 4px;">
                <span style="font-weight: 800; font-size: 12px; color: #0f172a; text-overflow: ellipsis; overflow: hidden; white-space: nowrap; max-width: 120px;">${r.agent1_output?.category || "Analyzing"}</span>
                <span style="background-color: #f1f5f9; border: 1px solid #cbd5e1; border-radius: 4px; padding: 1px 4px; font-size: 8px; font-weight: 700; color: #475569;">${r.status}</span>
              </div>
              <p style="margin: 3px 0 6px 0; font-style: italic; color: #475569; overflow: hidden; display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; line-height: 1.3;">"${r.description}"</p>
            </div>
            <div style="border-top: 1px solid #f1f5f9; padding-top: 5px; font-size: 9px; line-height: 1.4;">
              <div style="display: flex; justify-content: space-between; margin-bottom: 1.5px;">
                <span style="color: #94a3b8; font-weight: 700; text-transform: uppercase;">Priority:</span>
                <span style="color: #ef4444; font-weight: 800;">${r.agent3_output?.criticality_level || "Analyzing"}</span>
              </div>
              <div style="display: flex; justify-content: space-between; margin-bottom: 1.5px;">
                <span style="color: #94a3b8; font-weight: 700; text-transform: uppercase;">Reporter:</span>
                <span style="color: #475569; font-weight: 700; max-width: 100px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap;">${r.reporter_name}</span>
              </div>
            </div>
            <div style="color: #64748b; font-size: 8.5px; font-weight: 500; margin-top: 4px; display: flex; align-items: center; gap: 2px;">
              <span>📍</span>
              <span style="white-space: nowrap; overflow: hidden; text-overflow: ellipsis; max-width: 170px;">${r.location}</span>
            </div>
            <button onclick="window.selectReportFromMap('${r.id}')" style="width: 100%; padding: 5px 0; background-color: #2563eb; border: none; color: white; font-weight: 800; border-radius: 6px; cursor: pointer; margin-top: 8px; font-size: 10px; transition: background-color 0.2s;">
              View full details
            </button>
          </div>
        `;

        const hazardCategory = r.agent1_output?.video_analysis?.HazardCategory || r.agent1_output?.category || "Analyzing";
        const severityEstimate = r.agent1_output?.video_analysis?.SeverityEstimate || r.agent3_output?.criticality_level || "Analyzing";

        let severityColor = "#94a3b8";
        const lowerSeverity = severityEstimate.toLowerCase();
        if (lowerSeverity.includes("critical")) {
          severityColor = "#ef4444";
        } else if (lowerSeverity.includes("high")) {
          severityColor = "#f97316";
        } else if (lowerSeverity.includes("medium") || lowerSeverity.includes("moderate") || lowerSeverity.includes("med")) {
          severityColor = "#facc15";
        } else if (lowerSeverity.includes("low") || lowerSeverity.includes("minor")) {
          severityColor = "#4ade80";
        }

        const tooltipHTML = `
          <div style="
            font-family: system-ui, -apple-system, sans-serif;
            padding: 6px 10px;
            background-color: #0f172a;
            color: #f8fafc;
            border-radius: 8px;
            box-shadow: 0 4px 12px rgba(0, 0, 0, 0.15);
            border: 1px solid #334155;
            pointer-events: none;
            min-width: 140px;
          ">
            <div style="margin-bottom: 4px;">
              <span style="display: block; font-size: 8px; font-weight: 700; text-transform: uppercase; color: #94a3b8; letter-spacing: 0.05em;">Hazard Category</span>
              <span style="font-size: 11px; font-weight: 700; color: #38bdf8;">${hazardCategory}</span>
            </div>
            <div>
              <span style="display: block; font-size: 8px; font-weight: 700; text-transform: uppercase; color: #94a3b8; letter-spacing: 0.05em;">Severity Estimate</span>
              <span style="font-size: 11px; font-weight: 800; color: ${severityColor};">${severityEstimate}</span>
            </div>
          </div>
        `;

        const individualMarker = L.marker([lat, lng], { icon })
          .bindPopup(popupHTML, { closeButton: true })
          .bindTooltip(tooltipHTML, { direction: "top", sticky: true, className: "custom-marker-tooltip" })
          .addTo(layerGroup);
        
        markerRefs.current[r.id] = individualMarker;

      } else {
        // Render clustered marker count
        const count = node.reports.length;
        const icon = L.divIcon({
          className: "custom-cluster-marker",
          html: `<div style="
            background-color: rgba(37, 99, 235, 0.22);
            width: 32px;
            height: 32px;
            border-radius: 50%;
            display: flex;
            align-items: center;
            justify-content: center;
            border: 2px solid #2563eb;
            cursor: pointer;
          ">
            <div style="
              background-color: #2563eb;
              width: 24px;
              height: 24px;
              border-radius: 50%;
              color: white;
              font-size: 11px;
              font-family: monospace;
              font-weight: 800;
              display: flex;
              align-items: center;
              justify-content: center;
            ">${count}</div>
          </div>`,
          iconSize: [32, 32],
          iconAnchor: [16, 16]
        });

        const clusterMarker = L.marker([lat, lng], { icon });
        clusterMarker.on("click", (e) => {
          L.DomEvent.stopPropagation(e);
          map.flyTo([lat, lng], map.getZoom() + 2);
        });
        clusterMarker.addTo(layerGroup);
      }
    });

    // Submitter Placed marker
    if (placedMarker) {
      const pinIcon = L.divIcon({
        className: "custom-placed-pin",
        html: `<div style="position: relative;">
          <div style="
            background-color: #ec4899;
            width: 15px;
            height: 15px;
            border-radius: 50%;
            border: 2px solid white;
            box-shadow: 0 0 10px #ec4899;
          "></div>
          <div style="
            position: absolute;
            top: 14px;
            left: 5px;
            width: 4px;
            height: 10px;
            background-color: #ec4899;
            border-radius: 2px;
          "></div>
        </div>`,
        iconSize: [15, 24],
        iconAnchor: [7, 24]
      });

      L.marker([placedMarker.lat, placedMarker.lng], { icon: pinIcon })
        .bindPopup(`<div style="font-family: sans-serif; font-size: 11px; color: #0f172a; padding: 2px; width: 150px;">
          <span style="font-weight: 800; color: #ec4899; font-size: 8.5px; text-transform: uppercase; letter-spacing: 0.5px;">Custom submission pin</span>
          <p style="margin: 4px 0 0 0; font-weight: 600; font-size: 10.5px; color: #334155;">${placedMarker.address}</p>
        </div>`)
        .addTo(layerGroup);
    }
  }, [clusters, heatmapMode, placedMarker, filteredReports, mapInstance]);

  // Handle flyTo when search query corresponds to landmarks, reports, or free-text geocoding
  const handleSearchSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const q = searchQuery.trim().toLowerCase();
    if (!q) return;

    let found = false;

    // (a) First try to match against existing report locations
    const matchingReport = reports.find(r => 
      r.location.toLowerCase().includes(q) || 
      (r.agent1_output?.category || "").toLowerCase().includes(q)
    );
    if (matchingReport) {
      const coords = getLatLong(matchingReport);
      mapRef.current?.flyTo(coords, 16, { animate: true });
      onSelectReport(matchingReport.id); // Open report details as well
      found = true;
    }

    if (!found) {
      // (b) Try to match our hardcoded landmark keywords
      for (const [key, coords] of Object.entries(locationsToCoordinates)) {
        if (key.includes(q) || q.includes(key)) {
          mapRef.current?.flyTo(coords, 15, { animate: true });
          found = true;
          break;
        }
      }
    }

    if (!found) {
      // (c) Try live OSM Nominatim geocoding
      try {
        console.log(`[Search Geocode] Querying Nominatim for search query: "${q}"`);
        const url = `https://nominatim.openstreetmap.org/search?q=${encodeURIComponent(q + ", Chennai, India")}&format=json&limit=1`;
        const res = await fetch(url, {
          headers: {
            "User-Agent": "CivicMind-AI-Platform/1.0 (akshayasreeg28@gmail.com)"
          }
        });
        if (res.ok) {
          const data = await res.json();
          if (data && data.length > 0) {
            const lat = parseFloat(data[0].lat);
            const lon = parseFloat(data[0].lon);
            mapRef.current?.flyTo([lat, lon], 15, { animate: true });
            
            // Place custom marker there so user can submit or view
            setPlacedMarker({ lat, lng: lon, address: data[0].display_name });
            if (onSetLocationFromMap) {
              onSetLocationFromMap(data[0].display_name);
            }
            found = true;
          }
        }
      } catch (err) {
        console.error("Locate geocoding error:", err);
      }
    }

    if (!found) {
      alert(`No matches found for "${searchQuery}". Try typing a Chennai landmark or street (e.g. "Anna School" or "Beach Road").`);
    }
  };

  const categories = ["All", "Pothole", "Water Leakage", "Garbage Accumulation", "Broken Streetlight", "Damaged Road Sign", "Structural Hazard"];
  const statuses = ["All", "New", "Analyzing", "Processed", "Duplicate-Merged"];
  const priorities = ["All", "Low", "Medium", "High", "Critical"];
  const departments = [
    "All", 
    "Roads & Infrastructure Department", 
    "Water Board", 
    "Electricity Department", 
    "Sanitation Department", 
    "Public Safety Department"
  ];

  return (
    <div className="bg-white border border-slate-200/90 rounded-2xl p-5 shadow-sm space-y-4">
      
      {/* OPERATIONS MAP HEADER */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-slate-100 pb-4">
        <div>
          <h3 className="font-display font-black text-slate-800 text-sm flex items-center gap-1.5 uppercase tracking-wide">
            <MapIcon className="text-blue-600" size={16} />
            Smart City Operations Map Center
          </h3>
          <p className="text-[10px] text-slate-500 mt-0.5">Real-time geospatial visualization, incident clustering, and heatmaps on live OpenStreetMap tiles.</p>
        </div>

        {/* View mode buttons */}
        <div className="flex items-center gap-2 flex-wrap">
          <button
            onClick={() => setClusterMode(!clusterMode)}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-[10px] font-bold border transition-all cursor-pointer ${
              clusterMode 
                ? "bg-slate-800 text-white border-slate-800 shadow-xs" 
                : "bg-white text-slate-600 border-slate-200 hover:bg-slate-50"
            }`}
          >
            <Layers size={11} />
            <span>{clusterMode ? "Clustering: ON" : "Individual Spots"}</span>
          </button>
          
          <button
            onClick={() => setHeatmapMode(!heatmapMode)}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-[10px] font-bold border transition-all cursor-pointer ${
              heatmapMode 
                ? "bg-rose-600 text-white border-rose-600 shadow-xs animate-pulse" 
                : "bg-white text-slate-600 border-slate-200 hover:bg-slate-50"
            }`}
          >
            <Flame size={11} />
            <span>Heatmap {heatmapMode ? "ON" : "OFF"}</span>
          </button>
        </div>
      </div>

      {/* TACTICAL SEARCH & MULTI-FILTERS BAR */}
      <div className="space-y-3 bg-slate-50 p-4 rounded-xl border border-slate-150">
        
        {/* Search row */}
        <form onSubmit={handleSearchSubmit} className="flex gap-2">
          <div className="relative flex-1">
            <Search className="absolute left-3 top-2.5 text-slate-400" size={14} />
            <input 
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search map landmarks (e.g. 'Marina', 'School') or description..."
              className="w-full bg-white border border-slate-200 rounded-lg pl-9 pr-3 py-1.5 text-xs font-semibold focus:outline-hidden focus:ring-1 focus:ring-blue-500"
            />
          </div>
          <button 
            type="submit"
            className="bg-blue-600 hover:bg-blue-700 text-white px-3.5 py-1.5 rounded-lg text-xs font-bold transition-colors cursor-pointer flex items-center gap-1 shrink-0"
          >
            <Navigation size={11} />
            <span>Locate</span>
          </button>
        </form>

        {/* Dropdowns filters row */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
          {/* Category */}
          <div className="flex flex-col gap-1">
            <span className="text-[9px] font-bold text-slate-400 uppercase tracking-wider flex items-center gap-1">
              <Filter size={10} /> Category
            </span>
            <select
              value={selectedCategory}
              onChange={(e) => setSelectedCategory(e.target.value)}
              className="w-full bg-white border border-slate-200 rounded-lg text-[10.5px] font-semibold text-slate-700 py-1.5 px-2 focus:ring-1 focus:ring-blue-500 cursor-pointer"
            >
              {categories.map(c => <option key={c} value={c}>{c}</option>)}
            </select>
          </div>

          {/* Status */}
          <div className="flex flex-col gap-1">
            <span className="text-[9px] font-bold text-slate-400 uppercase tracking-wider flex items-center gap-1">
              <CheckCircle size={10} /> Status
            </span>
            <select
              value={selectedStatus}
              onChange={(e) => setSelectedStatus(e.target.value)}
              className="w-full bg-white border border-slate-200 rounded-lg text-[10.5px] font-semibold text-slate-700 py-1.5 px-2 focus:ring-1 focus:ring-blue-500 cursor-pointer"
            >
              {statuses.map(s => <option key={s} value={s}>{s === "Duplicate-Merged" ? "Duplicate" : s}</option>)}
            </select>
          </div>

          {/* Priority */}
          <div className="flex flex-col gap-1">
            <span className="text-[9px] font-bold text-slate-400 uppercase tracking-wider flex items-center gap-1">
              <ShieldAlert size={10} /> Severity
            </span>
            <select
              value={selectedPriority}
              onChange={(e) => setSelectedPriority(e.target.value)}
              className="w-full bg-white border border-slate-200 rounded-lg text-[10.5px] font-semibold text-slate-700 py-1.5 px-2 focus:ring-1 focus:ring-blue-500 cursor-pointer"
            >
              {priorities.map(p => <option key={p} value={p}>{p}</option>)}
            </select>
          </div>

          {/* Department */}
          <div className="flex flex-col gap-1">
            <span className="text-[9px] font-bold text-slate-400 uppercase tracking-wider flex items-center gap-1">
              <Building size={10} /> Department
            </span>
            <select
              value={selectedDepartment}
              onChange={(e) => setSelectedDepartment(e.target.value)}
              className="w-full bg-white border border-slate-200 rounded-lg text-[10.5px] font-semibold text-slate-700 py-1.5 px-2 focus:ring-1 focus:ring-blue-500 cursor-pointer"
            >
              {departments.map(d => (
                <option key={d} value={d}>
                  {d === "All" ? "All Departments" : d.replace(" Department", "")}
                </option>
              ))}
            </select>
          </div>
        </div>

      </div>

      {/* THE MAP GRID CANVAS */}
      <div className="relative border border-slate-200 rounded-xl overflow-hidden shadow-xs h-[350px] md:h-[450px]">
        <div 
          ref={containerRef} 
          className="w-full h-full bg-slate-100 z-10"
          style={{ minHeight: "100%" }}
        />

        {mapLoading && (
          <div className="absolute inset-0 bg-slate-50 z-30 flex flex-col items-center justify-center p-6 text-center">
            {/* Simulated Map Streets Background */}
            <div className="absolute inset-0 opacity-10 pointer-events-none bg-[radial-gradient(#000_1px,transparent_1px)] [background-size:16px_16px] [mask-image:radial-gradient(ellipse_50%_50%_at_50%_50%,#000_60%,transparent_100%)]" />
            <div className="absolute inset-0 opacity-5 pointer-events-none" style={{ backgroundImage: "linear-gradient(0deg, #ccc 1px, transparent 1px), linear-gradient(90deg, #ccc 1px, transparent 1px)", backgroundSize: "40px 40px" }} />
            
            {/* Glowing radar center locator pin */}
            <div className="relative mb-4 flex items-center justify-center">
              <div className="absolute w-16 h-16 bg-teal-500/10 rounded-full animate-ping" />
              <div className="absolute w-28 h-28 bg-teal-500/5 rounded-full animate-ping [animation-delay:0.3s]" />
              <div className="w-12 h-12 rounded-full bg-white border border-teal-200 shadow-md flex items-center justify-center text-teal-600 relative z-10">
                <MapPin size={22} className="animate-bounce" />
              </div>
            </div>
            
            <h5 className="font-display font-bold text-slate-800 text-sm tracking-wide">Syncing GIS Space Engine</h5>
            <p className="text-[11px] text-slate-400 mt-1 max-w-xs leading-normal font-medium">Loading Chennai coordinates, establishing neural agency pipelines, and mapping category clusters...</p>
            
            <div className="w-48 bg-slate-200 h-1.5 rounded-full overflow-hidden mt-5 relative">
              <div className="bg-teal-600 h-full rounded-full absolute left-0 top-0 animate-pulse w-3/4" />
            </div>
          </div>
        )}

        {/* MAP ACTIONS SUGGESTION PIN-CARD */}
        {placedMarker && (
          <div className="absolute bottom-3 right-3 left-3 md:left-auto md:max-w-xs bg-slate-900 border border-slate-700/60 rounded-xl p-3 shadow-lg text-white flex items-center justify-between gap-3 animate-slide-up z-20">
            <div className="min-w-0 space-y-0.5">
              <span className="text-[8px] font-bold text-pink-400 uppercase tracking-widest block font-mono">Map PIN Placed</span>
              <p className="text-[10px] font-semibold truncate text-slate-100">{placedMarker.address}</p>
              <p className="text-[8px] text-slate-400 font-mono">Coordinates: {placedMarker.lat.toFixed(4)}, {placedMarker.lng.toFixed(4)}</p>
            </div>
            
            <div className="flex gap-2 shrink-0">
              <button 
                onClick={() => setPlacedMarker(null)}
                className="p-1 rounded bg-slate-850 hover:bg-slate-800 text-slate-400 hover:text-white transition-colors cursor-pointer"
                title="Clear Pin"
              >
                <X size={12} />
              </button>
              
              {onNavigateToReportForm && (
                <button
                  onClick={onNavigateToReportForm}
                  className="bg-pink-600 hover:bg-pink-700 text-white px-2.5 py-1 rounded text-[9px] font-bold shadow-xs transition-all cursor-pointer flex items-center gap-1"
                >
                  <MapPin size={9} />
                  <span>Use Location</span>
                </button>
              )}
            </div>
          </div>
        )}
      </div>

      {/* OPERATIONS LEGEND */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 text-[10px] text-slate-500 pt-1">
        <div className="flex items-center gap-2 flex-wrap">
          <span className="font-semibold text-slate-700 font-mono shrink-0">Incident Color Codes:</span>
          <div className="flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-full bg-orange-500 border border-white shadow-2xs" /><span>Pothole</span></div>
          <div className="flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-full bg-blue-500 border border-white shadow-2xs" /><span>Water Leakage</span></div>
          <div className="flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-full bg-emerald-500 border border-white shadow-2xs" /><span>Garbage</span></div>
          <div className="flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-full bg-yellow-400 border border-white shadow-2xs" /><span>Streetlight</span></div>
          <div className="flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-full bg-red-500 border border-white shadow-2xs" /><span>Structural</span></div>
        </div>

        <div className="flex items-center gap-1 bg-slate-50 text-slate-500 border border-slate-100 rounded-lg px-2 py-0.5 font-medium shrink-0">
          <Grid size={11} className="text-slate-400" />
          <span>Click on any tile location to pin municipal GPS coordinates instantly</span>
        </div>
      </div>

    </div>
  );
}
