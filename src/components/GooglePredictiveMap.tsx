import React, { useState, useEffect, useRef } from "react";
import { 
  APIProvider, 
  Map, 
  AdvancedMarker, 
  InfoWindow, 
  Pin, 
  useAdvancedMarkerRef,
  useMap
} from "@vis.gl/react-google-maps";
import { db } from "../lib/firebase";
import { collection, getDocs, doc, setDoc } from "firebase/firestore";
import { Report } from "../types";
import { 
  Sparkles, 
  Loader2, 
  AlertTriangle, 
  MapPin, 
  RotateCw, 
  ShieldAlert, 
  Wrench, 
  TrendingUp,
  Info
} from "lucide-react";

// Google Maps API Key Setup
const API_KEY =
  process.env.GOOGLE_MAPS_PLATFORM_KEY ||
  (import.meta as any).env?.VITE_GOOGLE_MAPS_PLATFORM_KEY ||
  (globalThis as any).GOOGLE_MAPS_PLATFORM_KEY ||
  "";

const hasValidKey = Boolean(API_KEY) && API_KEY !== "YOUR_API_KEY";

interface GooglePredictiveMapProps {
  reports: Report[];
  theme: "light" | "dark";
  onSelectReport?: (id: string) => void;
}

// Custom Circle overlay component for Google Maps
interface CircleProps {
  center: google.maps.LatLngLiteral;
  radius: number;
  options?: google.maps.CircleOptions;
}

function CircleOverlay({ center, radius, options }: CircleProps) {
  const map = useMap();
  const circleRef = useRef<google.maps.Circle | null>(null);

  useEffect(() => {
    if (!map) return;

    const circle = new google.maps.Circle({
      map,
      center,
      radius,
      ...options,
    });

    circleRef.current = circle;

    return () => {
      if (circleRef.current) {
        circleRef.current.setMap(null);
        circleRef.current = null;
      }
    };
  }, [map, center, radius, JSON.stringify(options)]);

  return null;
}

// Marker component with individual InfoWindow state
interface MarkerWithWindowProps {
  pin: any;
  localReport: Report | undefined;
  onSelectReport?: (id: string) => void;
}

function MarkerWithWindow({ pin, localReport, onSelectReport }: MarkerWithWindowProps) {
  const [markerRef, marker] = useAdvancedMarkerRef();
  const [open, setOpen] = useState(false);

  const lat = pin.lat || localReport?.lat || 13.0827;
  const lng = pin.lng || localReport?.lng || 80.2707;
  const title = localReport?.location || pin.location || "Active Incident";
  const category = pin.category || localReport?.agent1_output?.category || "Infrastructure issue";
  const severity = pin.severity || localReport?.agent3_output?.criticality_level || "Medium";

  let pinColor = "#f59e0b"; // Medium (amber)
  if (severity.toLowerCase().includes("critical")) {
    pinColor = "#ef4444"; // rose/red
  } else if (severity.toLowerCase().includes("high")) {
    pinColor = "#f97316"; // orange
  } else if (severity.toLowerCase().includes("low") || severity.toLowerCase().includes("minor")) {
    pinColor = "#10b981"; // emerald
  }

  return (
    <>
      <AdvancedMarker 
        ref={markerRef} 
        position={{ lat, lng }} 
        onClick={() => {
          setOpen(true);
          if (localReport && onSelectReport) {
            onSelectReport(localReport.id);
          }
        }}
      >
        <Pin background={pinColor} borderColor="#ffffff" glyphColor="#ffffff" scale={1.1} />
      </AdvancedMarker>
      {open && (
        <InfoWindow anchor={marker} onCloseClick={() => setOpen(false)}>
          <div className="p-2 max-w-64 text-slate-900 font-sans">
            <div className="flex items-center gap-1.5 mb-1">
              <span 
                className="w-2 h-2 rounded-full inline-block shrink-0" 
                style={{ backgroundColor: pinColor }}
              />
              <span className="text-[10px] font-bold text-slate-500 uppercase tracking-wider">
                {category} • {severity}
              </span>
            </div>
            <h4 className="font-bold text-xs text-slate-800 mb-1 leading-tight">{title}</h4>
            <p className="text-[11px] text-slate-600 line-clamp-2 leading-normal mb-1.5">
              {localReport?.description || pin.description || "Active reported civic issue synced in cloud."}
            </p>
            {localReport && (
              <div className="flex items-center justify-between text-[10px] pt-1.5 border-t border-slate-100 mt-1">
                <span className="font-mono text-slate-400">ID: {localReport.id.substring(0, 10)}...</span>
                <span className="text-blue-600 font-semibold cursor-pointer" onClick={() => onSelectReport?.(localReport.id)}>
                  Inspect Detail
                </span>
              </div>
            )}
          </div>
        </InfoWindow>
      )}
    </>
  );
}

export function GooglePredictiveMap({ reports, theme, onSelectReport }: GooglePredictiveMapProps) {
  const [firestorePins, setFirestorePins] = useState<any[]>([]);
  const [isLoadingFirestore, setIsLoadingFirestore] = useState<boolean>(false);
  const [firestoreError, setFirestoreError] = useState<string | null>(null);

  // Predictive clusters states
  const [clusters, setClusters] = useState<any[]>([]);
  const [isAnalyzingClusters, setIsAnalyzingClusters] = useState<boolean>(false);
  const [clusterError, setClusterError] = useState<string | null>(null);
  const [selectedCluster, setSelectedCluster] = useState<any | null>(null);

  const isDark = theme === "dark";

  // Auto-sync local seed reports to Firestore if database is empty
  const syncReportsToFirestore = async (activeLocalReports: Report[]) => {
    try {
      const querySnapshot = await getDocs(collection(db, "reports"));
      if (querySnapshot.empty && activeLocalReports.length > 0) {
        console.log("[GooglePredictiveMap] Firestore is empty. Initializing active reports to Firestore...");
        for (const report of activeLocalReports) {
          const ref = doc(db, "reports", report.id);
          await setDoc(ref, {
            reportId: report.id,
            userId: "system-seed",
            userEmail: "system@civicmind.ai",
            timestamp: report.timestamp,
            status: report.status,
            description: report.description,
            location: report.location,
            category: report.agent1_output?.category || "General Damage",
            lat: report.lat || 13.0827,
            lng: report.lng || 80.2707,
            severity: report.agent3_output?.criticality_level || "Medium"
          });
        }
      }
    } catch (err) {
      console.error("[GooglePredictiveMap] Error during auto-sync:", err);
    }
  };

  // Fetch Firestore Pins
  const loadFirestoreData = async () => {
    try {
      setIsLoadingFirestore(true);
      setFirestoreError(null);
      
      // Auto-sync local reports to Firestore if they do not exist
      await syncReportsToFirestore(reports);

      const querySnapshot = await getDocs(collection(db, "reports"));
      const list: any[] = [];
      querySnapshot.forEach(doc => {
        list.push({ id: doc.id, ...doc.data() });
      });
      setFirestorePins(list);
    } catch (err) {
      console.error("[GooglePredictiveMap] Firestore fetch error:", err);
      setFirestoreError("Could not retrieve active issues from Google Cloud Firestore.");
    } finally {
      setIsLoadingFirestore(false);
    }
  };

  // Run the background Gemini agent spatial analysis
  const runPredictiveAnalysis = async () => {
    try {
      setIsAnalyzingClusters(true);
      setClusterError(null);
      
      const res = await fetch("/api/predictive-risk-clusters", {
        method: "POST",
        headers: { "Content-Type": "application/json" }
      });

      if (!res.ok) {
        throw new Error("Failed to get predictive risk clusters from server.");
      }

      const data = await res.json();
      if (data.clusters) {
        setClusters(data.clusters);
      } else {
        setClusters([]);
      }
    } catch (err: any) {
      console.error("[GooglePredictiveMap] Analysis error:", err);
      setClusterError(err.message || "Failed to analyze risk clusters.");
    } finally {
      setIsAnalyzingClusters(false);
    }
  };

  useEffect(() => {
    loadFirestoreData();
  }, [reports]);

  useEffect(() => {
    // Automatically trigger risk hotspots analysis when map loaded
    runPredictiveAnalysis();
  }, []);

  if (!hasValidKey) {
    return (
      <div className={`p-6 border rounded-2xl flex flex-col items-center justify-center text-center h-96 ${
        isDark ? "bg-slate-900 border-slate-800 text-slate-100" : "bg-white border-slate-200 text-slate-800"
      }`} id="gmp-api-key-required">
        <div className="h-12 w-12 bg-amber-500/10 text-amber-500 rounded-xl flex items-center justify-center mb-4">
          <AlertTriangle size={24} />
        </div>
        <h3 className="font-display font-black text-lg mb-2">Google Maps API Key Required</h3>
        <p className={`text-xs max-w-md leading-relaxed mb-6 ${isDark ? "text-slate-400" : "text-slate-500"}`}>
          An active API Key is required to load Google Maps and display predictive maintenance overlays.
        </p>
        
        <div className={`text-left max-w-sm text-xs p-4 rounded-xl border leading-relaxed space-y-2 mb-6 ${
          isDark ? "bg-slate-950 border-slate-800 text-slate-300" : "bg-slate-50 border-slate-200 text-slate-600"
        }`}>
          <p><strong>Step 1:</strong> <a href="https://console.cloud.google.com/google/maps-apis/start?utm_campaign=gmp-code-assist-ais" target="_blank" rel="noopener noreferrer" className="text-blue-500 underline font-semibold">Get an API Key</a></p>
          <p><strong>Step 2:</strong> Add it as an environment secret in AI Studio:</p>
          <ul className="list-disc pl-5 space-y-1">
            <li>Click <strong>Settings</strong> (⚙️ gear, top right)</li>
            <li>Select <strong>Secrets</strong></li>
            <li>Add <code>GOOGLE_MAPS_PLATFORM_KEY</code> as the name</li>
            <li>Paste your key as the value and save</li>
          </ul>
        </div>
        <button 
          onClick={loadFirestoreData}
          className="bg-blue-600 hover:bg-blue-700 text-white font-bold text-xs px-5 py-2.5 rounded-xl transition-all shadow-3xs cursor-pointer"
        >
          Check Key & Retry
        </button>
      </div>
    );
  }

  // Chennai bounds as default view
  const defaultCenter = { lat: 13.06, lng: 80.24 };

  // Map Styles
  const mapStyle = {
    width: "100%",
    height: "100%",
  };

  // Google Maps standard night and day styled options
  const darkMapStyleId = "b9087c53d9e84605"; // Styled dark map mock ID or use inline styles

  return (
    <div className="relative h-full w-full flex flex-col" id="google-predictive-map-root">
      {/* MAP UTILITY BAR */}
      <div className={`p-3.5 border-b flex flex-wrap gap-2.5 items-center justify-between text-xs z-10 ${
        isDark ? "bg-slate-900/90 border-slate-800" : "bg-slate-50/90 border-slate-200"
      }`}>
        <div className="flex items-center gap-2">
          <ShieldAlert className="text-blue-600 dark:text-blue-400" size={15} />
          <span className={`font-bold uppercase tracking-wider ${isDark ? "text-slate-200" : "text-slate-700"}`}>
            AI-Predictive GIS Maintenance Matrix
          </span>
          {isLoadingFirestore && <Loader2 size={13} className="animate-spin text-blue-500" />}
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={runPredictiveAnalysis}
            disabled={isAnalyzingClusters}
            className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border font-bold hover:shadow-2xs transition-all text-[11px] cursor-pointer disabled:opacity-50 ${
              isDark 
                ? "bg-slate-800 border-slate-700 hover:bg-slate-750 text-slate-200" 
                : "bg-white border-slate-200 hover:bg-slate-50 text-slate-700"
            }`}
            title="Analyze coordinates for degradation zones using Gemini"
          >
            {isAnalyzingClusters ? (
              <Loader2 size={12} className="animate-spin text-blue-500" />
            ) : (
              <Sparkles size={12} className="text-yellow-500" />
            )}
            <span>{isAnalyzingClusters ? "Analyzing..." : "Re-Run AI Analysis"}</span>
          </button>

          <button
            onClick={loadFirestoreData}
            disabled={isLoadingFirestore}
            className={`p-1.5 rounded-lg border hover:shadow-2xs transition-all cursor-pointer ${
              isDark ? "bg-slate-800 border-slate-700 hover:bg-slate-750 text-slate-300" : "bg-white border-slate-200 hover:bg-slate-50 text-slate-600"
            }`}
            title="Sync active issues with Firestore"
          >
            <RotateCw size={13} className={isLoadingFirestore ? "animate-spin" : ""} />
          </button>
        </div>
      </div>

      {/* CORE MAP WINDOW */}
      <div className="flex-1 min-h-0 relative">
        <APIProvider apiKey={API_KEY} version="weekly">
          <Map
            defaultCenter={defaultCenter}
            defaultZoom={11.5}
            mapId="DEMO_MAP_ID"
            internalUsageAttributionIds={["gmp_mcp_codeassist_v1_aistudio"]}
            style={mapStyle}
            gestureHandling="cooperative"
            disableDefaultUI={false}
          >
            {/* Plot Active Firestore pins */}
            {firestorePins.map((pin) => {
              const localReport = reports.find(r => r.id === pin.reportId || r.id === pin.id);
              return (
                <MarkerWithWindow 
                  key={pin.id || pin.reportId} 
                  pin={pin} 
                  localReport={localReport}
                  onSelectReport={onSelectReport}
                />
              );
            })}

            {/* Plot Predictive Risk Hotspot Shaded Circles */}
            {clusters.map((cluster) => {
              const center = { 
                lat: parseFloat(cluster.center?.lat) || 13.0827, 
                lng: parseFloat(cluster.center?.lng) || 80.2707 
              };
              const radius = parseInt(cluster.radius) || 600;
              const severityLower = cluster.severity?.toLowerCase() || "medium";
              
              let fillColor = "#f59e0b"; // amber
              let strokeColor = "#d97706";
              if (severityLower.includes("critical")) {
                fillColor = "#ef4444"; // red
                strokeColor = "#dc2626";
              } else if (severityLower.includes("high")) {
                fillColor = "#f97316"; // orange
                strokeColor = "#ea580c";
              }

              return (
                <React.Fragment key={cluster.id}>
                  {/* Outer glowing border circle */}
                  <CircleOverlay 
                    center={center}
                    radius={radius}
                    options={{
                      fillColor: fillColor,
                      fillOpacity: 0.18,
                      strokeColor: strokeColor,
                      strokeOpacity: 0.8,
                      strokeWeight: 1.5,
                      clickable: true,
                    }}
                  />
                  {/* Small core pulsing marker anchor */}
                  <AdvancedMarker 
                    position={center} 
                    onClick={() => setSelectedCluster(cluster)}
                  >
                    <div className="flex items-center justify-center cursor-pointer animate-pulse">
                      <div className="absolute h-8 w-8 rounded-full opacity-35 bg-red-500 animate-ping" style={{ backgroundColor: fillColor }} />
                      <div className="relative h-4.5 w-4.5 rounded-full flex items-center justify-center text-white text-[8px] font-black border border-white shadow-md shadow-black/40" style={{ backgroundColor: strokeColor }}>
                        AI
                      </div>
                    </div>
                  </AdvancedMarker>
                </React.Fragment>
              );
            })}
          </Map>
        </APIProvider>

        {/* LOADING STATE OVERLAY */}
        {(isLoadingFirestore || isAnalyzingClusters) && (
          <div className="absolute top-3 left-3 bg-slate-900/90 text-slate-100 rounded-lg px-3 py-1.5 border border-slate-800 shadow-lg flex items-center gap-2 text-[11px] pointer-events-none">
            <Loader2 size={12} className="animate-spin text-blue-500" />
            <span>{isAnalyzingClusters ? "Gemini Agent Analyzing Clusters..." : "Syncing Firestore database..."}</span>
          </div>
        )}

        {/* SELECTED CLUSTER REPORT DRAWER / WINDOW */}
        {selectedCluster && (
          <div className={`absolute bottom-3 left-3 right-3 md:left-4 md:right-auto md:w-80 p-4 border rounded-xl shadow-xl backdrop-blur-md z-30 animate-fade-in transition-all ${
            isDark ? "bg-slate-950/95 border-slate-800 text-slate-200" : "bg-white/95 border-slate-200 text-slate-800"
          }`}>
            <div className="flex items-start justify-between gap-2 mb-2">
              <div className="flex items-center gap-1.5">
                <span className={`inline-flex px-1.5 py-0.5 rounded-md text-[9px] font-black uppercase tracking-wider ${
                  selectedCluster.severity.toLowerCase() === "critical"
                    ? "bg-red-500/10 text-red-500 border border-red-500/20"
                    : "bg-orange-500/10 text-orange-500 border border-orange-500/20"
                }`}>
                  {selectedCluster.severity} Risk Hotspot
                </span>
                <span className="text-[10px] text-slate-400 font-bold uppercase font-mono">
                  Score: {selectedCluster.riskScore}%
                </span>
              </div>
              <button 
                onClick={() => setSelectedCluster(null)}
                className="text-slate-400 hover:text-slate-100 font-bold text-xs p-1"
              >
                ✕
              </button>
            </div>

            <h4 className={`font-display font-black text-sm mb-1.5 ${isDark ? "text-white" : "text-slate-900"}`}>
              {selectedCluster.title}
            </h4>
            
            <div className="space-y-2 text-[11px] leading-relaxed">
              <div>
                <span className="text-slate-400 font-bold block uppercase text-[8px] mb-0.5">Primary Culprit</span>
                <span className={`font-semibold ${isDark ? "text-slate-200" : "text-slate-700"}`}>{selectedCluster.category}</span>
              </div>

              <div>
                <span className="text-slate-400 font-bold block uppercase text-[8px] mb-0.5 font-mono">Gemini AI Diagnostics</span>
                <p className={isDark ? "text-slate-300" : "text-slate-600"}>{selectedCluster.description}</p>
              </div>

              <div className={`p-2.5 rounded-lg border ${
                isDark ? "bg-slate-900/50 border-slate-800/80" : "bg-slate-50 border-slate-250"
              }`}>
                <span className="text-blue-500 font-bold block uppercase text-[8px] mb-1 flex items-center gap-1">
                  <Wrench size={10} />
                  Preventative Work Recommendation
                </span>
                <p className={`text-[10px] ${isDark ? "text-slate-300" : "text-slate-700"}`}>{selectedCluster.recommendedAction}</p>
              </div>
            </div>
          </div>
        )}

        {/* MAP LEGEND OVERLAY */}
        <div className={`absolute bottom-3 right-3 p-3 border rounded-xl shadow-lg text-[10px] flex flex-col gap-1.5 font-sans pointer-events-auto z-20 ${
          isDark ? "bg-slate-950/90 border-slate-800 text-slate-400" : "bg-white/95 border-slate-200 text-slate-600"
        }`}>
          <div className="font-bold uppercase tracking-wider text-[8px] text-slate-500 mb-0.5">
            GIS Layer Legend
          </div>
          <div className="flex items-center gap-1.5">
            <span className="h-2 w-2 rounded-full bg-red-500" />
            <span>Critical Issue Pin</span>
          </div>
          <div className="flex items-center gap-1.5">
            <span className="h-2 w-2 rounded-full bg-orange-500" />
            <span>High Issue Pin</span>
          </div>
          <div className="flex items-center gap-1.5">
            <span className="h-2 w-2 rounded-full bg-amber-500" />
            <span>Moderate Issue Pin</span>
          </div>
          <div className="flex items-center gap-1.5">
            <div className="h-2.5 w-2.5 rounded-full bg-red-500/20 border border-red-500/80" />
            <span>AI Risk Hotspot Cluster</span>
          </div>
        </div>
      </div>
    </div>
  );
}
