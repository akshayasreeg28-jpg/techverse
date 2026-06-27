import React, { useState, useRef, DragEvent, ChangeEvent, useEffect } from "react";
import { 
  Upload, 
  X, 
  MapPin, 
  Text, 
  User, 
  AlertCircle, 
  Loader2, 
  Mic, 
  MicOff, 
  Globe, 
  Sparkles, 
  Search, 
  Navigation, 
  Check, 
  Smile, 
  ShieldAlert, 
  HelpCircle,
  Award
} from "lucide-react";
import { LocationAutocomplete } from "./LocationAutocomplete";
import { VoiceReporter } from "./VoiceReporter";
import { Report } from "../types";
import { getTranslation, Language } from "../lib/translations";
import L from "leaflet";

interface ReportFormProps {
  onSubmitSuccess: (reportId: string) => void;
  initialLocation?: string;
  reports?: Report[];
  language?: Language;
  currentUser?: any;
}

interface AIResult {
  category: string;
  location: string;
  severity: "Low" | "Medium" | "High" | "Critical";
  department: string;
  description: string;
}

export function ReportForm({ onSubmitSuccess, initialLocation = "", reports = [], language = "en", currentUser }: ReportFormProps) {
  const [description, setDescription] = useState("");
  const [location, setLocation] = useState(initialLocation);
  const [reporterName, setReporterName] = useState(currentUser?.displayName || "");
  const [photoBase64, setPhotoBase64] = useState<string | null>(null);
  const [dragActive, setDragActive] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isFileReading, setIsFileReading] = useState(false);

  // Sync with currentUser changes
  useEffect(() => {
    if (currentUser?.displayName) {
      setReporterName(currentUser.displayName);
    }
  }, [currentUser]);

  // Geographic coordinates for submission precision
  const [lat, setLat] = useState<number | undefined>(undefined);
  const [lng, setLng] = useState<number | undefined>(undefined);

  // Map Modal Selection States
  const [isMapModalOpen, setIsMapModalOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [isGeocoding, setIsGeocoding] = useState(false);
  const mapContainerRef = useRef<HTMLDivElement>(null);
  const mapInstanceRef = useRef<L.Map | null>(null);
  const markerInstanceRef = useRef<L.Marker | null>(null);

  // Voice Complaining Submission States
  const [voiceActive, setVoiceActive] = useState(false);

  // Image Authenticity Rejection details
  const [rejectionDetails, setRejectionDetails] = useState<{
    image_status: string;
    authenticity_score: number;
    validation_reason: string;
    moderation_status?: string;
  } | null>(null);

  // Sync with initialLocation changes from the map
  useEffect(() => {
    if (initialLocation) {
      setLocation(initialLocation);
    }
  }, [initialLocation]);

  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleDrag = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    if (e.type === "dragenter" || e.type === "dragover") {
      setDragActive(true);
    } else if (e.type === "dragleave") {
      setDragActive(false);
    }
  };

  const processFile = (file: File) => {
    // 50MB limit
    if (file.size > 50 * 1024 * 1024) {
      setError("File size exceeds the 50MB limit. Please upload a smaller file.");
      return;
    }

    const isImage = file.type.startsWith("image/");
    const isVideo = file.type.startsWith("video/");

    if (!isImage && !isVideo) {
      setError("Please upload an image file (PNG, JPG, WEBP) or a video file (MP4, MOV).");
      return;
    }

    setIsFileReading(true);
    setError(null);

    const reader = new FileReader();
    reader.onload = () => {
      const result = reader.result;
      if (typeof result === "string" && (result.startsWith("data:image/") || result.startsWith("data:video/"))) {
        setPhotoBase64(result);
        setError(null);
        setRejectionDetails(null); // Clear previous rejection
      } else {
        setError("Please try uploading the file again.");
      }
      setIsFileReading(false);
    };
    reader.onerror = () => {
      setError("Please try uploading the file again.");
      setIsFileReading(false);
    };
    reader.readAsDataURL(file);
  };

  const handleDrop = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    setDragActive(false);

    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
      processFile(e.dataTransfer.files[0]);
    }
  };

  const handleFileChange = (e: ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      processFile(e.target.files[0]);
    }
  };

  const onButtonClick = () => {
    fileInputRef.current?.click();
  };

  const removeImage = () => {
    setPhotoBase64(null);
    setRejectionDetails(null);
    if (fileInputRef.current) {
      fileInputRef.current.value = "";
    }
  };

  // LEAFLET MODAL MAP ACTIONS
  useEffect(() => {
    let mapTimer: any = null;
    if (isMapModalOpen && mapContainerRef.current) {
      // Ensure leaflet styles are injected
      const linkId = "leaflet-style";
      if (!document.getElementById(linkId)) {
        const link = document.createElement("link");
        link.id = linkId;
        link.rel = "stylesheet";
        link.href = "https://unpkg.com/leaflet@1.9.4/dist/leaflet.css";
        document.head.appendChild(link);
      }

      // Small delay to let modal layout complete before initializing Leaflet
      mapTimer = setTimeout(() => {
        const initialLat = lat || 13.065;
        const initialLng = lng || 80.255;

        const map = L.map(mapContainerRef.current!, {
          zoomControl: true,
          scrollWheelZoom: true
        }).setView([initialLat, initialLng], 14);

        L.tileLayer("https://{s}.basemaps.cartocdn.com/light_all/{z}/{x}/{y}{r}.png", {
          attribution: '&copy; OpenStreetMap &copy; CARTO',
          subdomains: "abcd",
          maxZoom: 20
        }).addTo(map);

        const customPin = L.divIcon({
          className: "custom-map-modal-pin",
          html: `<div style="
            background-color: #ec4899;
            width: 24px;
            height: 24px;
            border-radius: 50%;
            border: 3px solid white;
            box-shadow: 0 2px 10px rgba(236,72,153,0.4);
            display: flex;
            align-items: center;
            justify-content: center;
            color: white;
            font-size: 11px;
          ">📍</div>`,
          iconSize: [24, 24],
          iconAnchor: [12, 12]
        });

        const marker = L.marker([initialLat, initialLng], {
          icon: customPin,
          draggable: true
        }).addTo(map);

        // Map Click to drop marker
        map.on("click", (e) => {
          const { lat: clickLat, lng: clickLng } = e.latlng;
          marker.setLatLng([clickLat, clickLng]);
          reverseGeocode(clickLat, clickLng);
        });

        // Marker Drag end to fine-tune
        marker.on("dragend", () => {
          const pos = marker.getLatLng();
          reverseGeocode(pos.lat, pos.lng);
        });

        mapInstanceRef.current = map;
        markerInstanceRef.current = marker;

        // Force resize recalculation
        map.invalidateSize();
      }, 300);
    }

    return () => {
      clearTimeout(mapTimer);
      if (mapInstanceRef.current) {
        mapInstanceRef.current.remove();
        mapInstanceRef.current = null;
      }
      markerInstanceRef.current = null;
    };
  }, [isMapModalOpen]);

  // Reverse Geocode helper
  const reverseGeocode = async (latitude: number, longitude: number) => {
    setLat(latitude);
    setLng(longitude);
    try {
      const url = `https://nominatim.openstreetmap.org/reverse?lat=${latitude}&lon=${longitude}&format=json`;
      const res = await fetch(url, {
        headers: { "User-Agent": "CivicMind-AI-Platform/1.0" }
      });
      if (res.ok) {
        const data = await res.json();
        if (data && data.display_name) {
          const parts = data.display_name.split(",");
          const cleanAddress = parts.slice(0, 3).join(",").trim();
          setSearchQuery(cleanAddress);
        }
      }
    } catch (err) {
      console.warn("Reverse geocoding error:", err);
    }
  };

  // Search Address in Map Modal
  const handleMapSearch = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!searchQuery.trim()) return;

    setIsGeocoding(true);
    try {
      const url = `https://nominatim.openstreetmap.org/search?q=${encodeURIComponent(searchQuery + ", Chennai, India")}&format=json&limit=1`;
      const res = await fetch(url, {
        headers: { "User-Agent": "CivicMind-AI-Platform/1.0" }
      });
      if (res.ok) {
        const data = await res.json();
        if (data && data.length > 0) {
          const sLat = parseFloat(data[0].lat);
          const sLng = parseFloat(data[0].lon);

          setLat(sLat);
          setLng(sLng);

          if (mapInstanceRef.current && markerInstanceRef.current) {
            mapInstanceRef.current.setView([sLat, sLng], 15);
            markerInstanceRef.current.setLatLng([sLat, sLng]);
          }
        }
      }
    } catch (err) {
      console.error("Geocoding map error:", err);
    } finally {
      setIsGeocoding(false);
    }
  };

  // Confirm Selection
  const confirmLocationFromMap = () => {
    if (lat && lng) {
      const displayLocation = searchQuery || `Simulated spot near Chennai (${lat.toFixed(4)}, ${lng.toFixed(4)})`;
      setLocation(displayLocation);
    }
    setIsMapModalOpen(false);
  };



  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setRejectionDetails(null);

    if (!photoBase64) {
      setError("Please upload a photo or video of the incident.");
      return;
    }

    if (!photoBase64.startsWith("data:image/") && !photoBase64.startsWith("data:video/")) {
      setError("Please try uploading a valid image or video file.");
      return;
    }

    if (!description.trim()) {
      setError("Please describe the issue.");
      return;
    }
    if (!location.trim()) {
      setError("Please provide an approximate location.");
      return;
    }

    setIsSubmitting(true);

    try {
      const response = await fetch("/api/reports", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          photo: photoBase64,
          description: description.trim(),
          location: location.trim(),
          reporter_name: reporterName.trim() || "Anonymous",
          lat,
          lng
        }),
      });

      if (!response.ok) {
        const errData = await response.json();
        
        // Handle image authenticity / AI moderation rejection
        if (response.status === 422 && errData.image_status) {
          setRejectionDetails({
            image_status: errData.image_status,
            authenticity_score: errData.authenticity_score,
            validation_reason: errData.validation_reason,
            moderation_status: errData.moderation_status
          });
          throw new Error("Submission rejected by AI Security Agents.");
        }
        
        throw new Error(errData.error || "Failed to submit report.");
      }

      const reportData = await response.json();
      
      // Clear form on success
      setDescription("");
      setLocation("");
      setReporterName("");
      setPhotoBase64(null);
      setLat(undefined);
      setLng(undefined);
      
      onSubmitSuccess(reportData.id);
    } catch (err: any) {
      setError(err.message || "An error occurred during submission. Please try again.");
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="space-y-5">
      
      {/* HANDS-FREE VOICE ASSISTANT COMPANION LAUNCHER */}
      <div className="bg-linear-to-r from-teal-50 to-indigo-50 border border-teal-100 rounded-2xl p-4 flex flex-col sm:flex-row items-center justify-between gap-4 shadow-3xs">
        <div className="flex items-center gap-3">
          <div className="h-10 w-10 rounded-full bg-teal-100 flex items-center justify-center text-teal-600 shadow-2xs shrink-0 animate-pulse">
            <Mic size={18} />
          </div>
          <div>
            <h4 className="font-display font-bold text-slate-800 text-xs uppercase tracking-wide">Hands-Free Speech Submissions</h4>
            <p className="text-[10px] text-slate-500 mt-0.5 font-medium">Speak in English, Tamil, or Tanglish to automatically draft, classify, and format reports.</p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => setVoiceActive(!voiceActive)}
          className={`px-3.5 py-1.5 rounded-xl text-[10px] font-bold border transition-all cursor-pointer flex items-center gap-1.5 ${
            voiceActive
              ? "bg-slate-850 text-white border-slate-900"
              : "bg-white text-slate-600 border-slate-200 hover:bg-slate-50"
          }`}
        >
          <Sparkles size={11} className={voiceActive ? "text-yellow-300" : "text-slate-400"} />
          <span>{voiceActive ? "Hide Speech Console" : "Open Speech Console"}</span>
        </button>
      </div>

      {/* VOICE RECORDING DRAWER */}
      {voiceActive && (
        <VoiceReporter 
          language={language}
          onTranscriptProcessed={(result) => {
            setDescription(result.description);
            setLocation(result.location);
            setVoiceActive(false);
          }}
          onRawTextUsed={(text) => {
            setDescription(text);
          }}
        />
      )}

      {/* FORM START */}
      <form id="report-submission-form" onSubmit={handleSubmit} className="space-y-5 bg-white p-6 rounded-2xl border border-slate-200/80 shadow-xs relative">
        
        <div>
          <h3 className="font-display text-lg font-bold text-slate-800">{getTranslation(language, "submitCivicIncidentTitle")}</h3>
          <p className="text-xs text-slate-500 mt-0.5">{getTranslation(language, "submitCivicIncidentSubtitle")}</p>
        </div>

        {/* ERROR STATE */}
        {error && (
          <div className="rounded-xl bg-rose-50 border border-rose-200 p-3.5 flex items-start gap-2 text-xs text-rose-850">
            <AlertCircle className="shrink-0 mt-0.5 text-rose-600" size={16} />
            <div className="space-y-1">
              <span className="font-bold">{error}</span>
              {rejectionDetails && (
                <div className="bg-white/65 p-3 rounded-lg border border-rose-100 mt-2 space-y-2 text-[11px] text-slate-700">
                  <div className="flex items-center gap-1.5 font-bold text-rose-700">
                    <ShieldAlert size={13} />
                    <span>AI Gatekeeper Rejection Audit</span>
                  </div>
                  
                  <div className="flex gap-4 font-mono text-[9px] font-bold">
                    <div>
                      <span className="text-slate-400 block">AUTHENTICITY:</span>
                      <span className={`${rejectionDetails.authenticity_score >= 60 ? "text-emerald-600" : "text-rose-600"}`}>
                        {rejectionDetails.authenticity_score} / 100
                      </span>
                    </div>
                    <div>
                      <span className="text-slate-400 block">IMAGE STATUS:</span>
                      <span className="text-rose-600">{rejectionDetails.image_status}</span>
                    </div>
                  </div>

                  <p className="italic leading-relaxed">
                    "{rejectionDetails.validation_reason}"
                  </p>

                  <span className="block font-bold text-[10px] text-rose-800 uppercase mt-2">
                    Action Required: Please upload a recent, raw physical camera capture of the local problem.
                  </span>
                </div>
              )}
            </div>
          </div>
        )}

        {/* PHOTO / VIDEO UPLOAD */}
        <div className="space-y-2">
          <label className="block text-xs font-bold uppercase tracking-wider text-slate-500">
            {photoBase64 && photoBase64.startsWith("data:video/") ? "Video of Incident" : getTranslation(language, "photoOfIncidentLabel")}
          </label>
          {photoBase64 ? (
            <div className="relative group rounded-xl border border-slate-200 overflow-hidden bg-slate-50 h-56 flex items-center justify-center">
              {photoBase64.startsWith("data:video/") ? (
                <video 
                  src={photoBase64} 
                  controls
                  className="h-full w-full object-contain bg-black"
                />
              ) : (
                <img 
                  src={photoBase64} 
                  alt="Uploaded incident" 
                  className="h-full w-full object-cover"
                  referrerPolicy="no-referrer"
                />
              )}
              <button
                type="button"
                onClick={removeImage}
                className="absolute top-2 right-2 p-1.5 rounded-full bg-slate-900/80 text-white hover:bg-slate-900 transition-colors cursor-pointer z-10"
                title="Remove file"
              >
                <X size={16} />
              </button>
            </div>
          ) : (
            <div
              id="drag-drop-zone"
              onDragEnter={handleDrag}
              onDragOver={handleDrag}
              onDragLeave={handleDrag}
              onDrop={handleDrop}
              onClick={isFileReading ? undefined : onButtonClick}
              className={`cursor-pointer border-2 border-dashed rounded-xl p-6 flex flex-col items-center justify-center text-center transition-all min-h-56 ${
                dragActive 
                  ? "border-teal-500 bg-teal-50/50 text-teal-700" 
                  : "border-slate-300 hover:border-slate-400 bg-slate-50/50 hover:bg-slate-50"
              } ${isFileReading ? "pointer-events-none opacity-85" : ""}`}
            >
              <input
                ref={fileInputRef}
                type="file"
                id="photo-file-input"
                className="hidden"
                accept="image/*,video/mp4,video/quicktime,video/mov"
                onChange={handleFileChange}
                disabled={isFileReading}
              />
              {isFileReading ? (
                <div className="flex flex-col items-center justify-center py-4">
                  <Loader2 className="h-10 w-10 animate-spin text-teal-600 mb-3" />
                  <p className="font-semibold text-sm text-slate-700">Reading and processing file...</p>
                  <p className="text-xs text-slate-400 mt-1">Please wait while the file is prepared (Max 50MB)</p>
                </div>
              ) : (
                <>
                  <div className="p-3 bg-white rounded-full border border-slate-200 shadow-2xs text-slate-400 mb-3">
                    <Upload size={24} className={dragActive ? "text-teal-500" : ""} />
                  </div>
                  <p className="font-semibold text-sm text-slate-700">Drag & drop photo or video here</p>
                  <p className="text-xs text-slate-400 mt-1">{getTranslation(language, "clickToBrowse")}</p>
                  <p className="text-[10px] text-slate-400 mt-4 uppercase font-semibold">Supports PNG, JPG, WEBP, MP4, MOV (Max 50MB)</p>
                </>
              )}
            </div>
          )}
        </div>

        {/* DESCRIPTION */}
        <div className="space-y-1.5">
          <label htmlFor="issue-description" className="block text-xs font-bold uppercase tracking-wider text-slate-500">{getTranslation(language, "incidentDescriptionLabel")}</label>
          <div className="relative">
            <Text className="absolute left-3 top-3.5 text-slate-400" size={16} />
            <textarea
              id="issue-description"
              rows={3}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder={getTranslation(language, "incidentDescriptionPlaceholder")}
              className="w-full pl-9 pr-4 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-hidden focus:border-teal-500 focus:ring-1 focus:ring-teal-500 transition-colors bg-slate-50/20"
            />
          </div>
        </div>

        {/* LOCATION AUTOCOMPLETE WITH SELECT ON MAP BUTTON */}
        <div className="space-y-1.5">
          <div className="flex items-center justify-between">
            <label htmlFor="issue-location" className="block text-xs font-bold uppercase tracking-wider text-slate-500">{getTranslation(language, "approximateLocationLabel")}</label>
            
            {/* SELECT ON MAP TRIGGER */}
            <button
              type="button"
              onClick={() => setIsMapModalOpen(true)}
              className="inline-flex items-center gap-1 text-[10px] font-bold text-pink-600 hover:text-pink-700 hover:underline transition-colors cursor-pointer"
            >
              <MapPin size={10} className="animate-bounce" />
              <span>{getTranslation(language, "selectViewOnMapBtn")}</span>
            </button>
          </div>
          
          <div className="flex flex-col sm:flex-row gap-2">
            <div className="flex-1">
              <LocationAutocomplete
                value={location}
                onChange={(val) => {
                  setLocation(val);
                  setLat(undefined);
                  setLng(undefined);
                }}
                placeholder={getTranslation(language, "locationFieldPlaceholder")}
                reports={reports}
              />
            </div>
          </div>
          {lat && lng && (
            <p className="text-[9px] text-slate-400 font-mono flex items-center gap-1.5">
              <span className="inline-block h-1.5 w-1.5 rounded-full bg-emerald-500" />
              <span>GPS Coordinates Synchronized: {lat.toFixed(5)}, {lng.toFixed(5)} (Finetuned Spot)</span>
            </p>
          )}
        </div>

        {/* REPORTER NAME */}
        <div className="space-y-1.5">
          <div className="flex items-center justify-between">
            <label htmlFor="reporter-name" className="block text-xs font-bold uppercase tracking-wider text-slate-500">{getTranslation(language, "yourNameOptionalLabel")}</label>
            <span className="text-[10px] text-slate-400 italic flex items-center gap-1">
              <Award size={10} className="text-amber-500" />
              <span>{getTranslation(language, "earnBadgesPointsSubtitle")}</span>
            </span>
          </div>
          <div className="relative">
            <User className="absolute left-3 top-3 text-slate-400" size={16} />
            <input
              id="reporter-name"
              type="text"
              value={reporterName}
              onChange={(e) => setReporterName(e.target.value)}
              placeholder={getTranslation(language, "yourNamePlaceholderText")}
              className="w-full pl-9 pr-4 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-hidden focus:border-teal-500 focus:ring-1 focus:ring-teal-500 transition-colors bg-slate-50/20"
            />
          </div>
        </div>

        {/* SUBMIT BUTTON */}
        <button
          type="submit"
          disabled={isSubmitting}
          id="submit-report-button"
          className="w-full cursor-pointer bg-teal-600 hover:bg-teal-700 text-white font-semibold py-3 px-4 rounded-xl transition-colors shadow-sm flex items-center justify-center gap-2 disabled:bg-teal-400 disabled:cursor-not-allowed text-sm shadow-teal-500/10"
        >
          {isSubmitting ? (
            <>
              <Loader2 size={16} className="animate-spin" />
              {getTranslation(language, "initializingPipelineBtn")}
            </>
          ) : (
            getTranslation(language, "reportIssueAndLaunchAgentsBtn")
          )}
        </button>
      </form>

      {/* INTERACTIVE MAP SELECTION MODAL */}
      {isMapModalOpen && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4 z-55 animate-fade-in">
          <div className="bg-white rounded-2xl w-full max-w-2xl border border-slate-200 overflow-hidden shadow-xl flex flex-col h-[500px] md:h-[600px]">
            
            {/* Modal Header */}
            <div className="p-4 border-b border-slate-100 flex items-center justify-between bg-slate-50">
              <div>
                <h4 className="font-display font-black text-slate-800 text-xs uppercase tracking-wide flex items-center gap-1.5">
                  <MapPin className="text-pink-600 animate-bounce" size={14} />
                  Finetune Location Coordinates
                </h4>
                <p className="text-[10px] text-slate-500 mt-0.5">Drag the pink marker, zoom and pan, or search places to select GPS coordinates.</p>
              </div>
              <button
                type="button"
                onClick={() => setIsMapModalOpen(false)}
                className="p-1.5 rounded-lg border border-slate-200 text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition-all cursor-pointer"
              >
                <X size={14} />
              </button>
            </div>

            {/* Modal Search Bar */}
            <div className="p-3 bg-slate-50 border-b border-slate-150">
              <form onSubmit={handleMapSearch} className="flex gap-2">
                <div className="relative flex-1">
                  <Search className="absolute left-3 top-2.5 text-slate-400" size={12} />
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Search Chennai landmarks or street corners (e.g. 'Marina Beach')..."
                    className="w-full bg-white border border-slate-200 rounded-lg pl-8 pr-3 py-1.5 text-xs font-semibold focus:outline-hidden"
                  />
                </div>
                <button
                  type="submit"
                  disabled={isGeocoding}
                  className="bg-slate-800 hover:bg-slate-900 text-white px-3 py-1.5 rounded-lg text-xs font-bold transition-all flex items-center gap-1 shrink-0 cursor-pointer"
                >
                  {isGeocoding ? <Loader2 size={11} className="animate-spin" /> : <Navigation size={11} />}
                  <span>Locate</span>
                </button>
              </form>
            </div>

            {/* Modal Map Canvas container */}
            <div className="flex-1 relative bg-slate-100">
              <div 
                ref={mapContainerRef} 
                className="absolute inset-0 z-10" 
                style={{ width: "100%", height: "100%" }}
              />
            </div>

            {/* Modal Footer Controls */}
            <div className="p-4 border-t border-slate-100 bg-slate-50 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="text-[10px] text-slate-500 font-mono">
                {lat && lng ? (
                  <span>Selected GPS: {lat.toFixed(5)}, {lng.toFixed(5)}</span>
                ) : (
                  <span>Click on map to drop custom pin</span>
                )}
              </div>

              <div className="flex gap-2 shrink-0 justify-end">
                <button
                  type="button"
                  onClick={() => setIsMapModalOpen(false)}
                  className="px-3 py-2 border border-slate-200 rounded-xl text-xs font-bold text-slate-500 hover:bg-slate-100 transition-all cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={confirmLocationFromMap}
                  className="bg-pink-600 hover:bg-pink-700 text-white px-4 py-2 rounded-xl text-xs font-bold shadow-xs transition-all cursor-pointer flex items-center gap-1"
                >
                  <Check size={12} />
                  <span>Confirm Selected Location</span>
                </button>
              </div>
            </div>

          </div>
        </div>
      )}

    </div>
  );
}
