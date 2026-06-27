import React, { useState, useEffect, useRef } from "react";
import { 
  Mic, 
  MicOff, 
  Sparkles, 
  AlertCircle, 
  Trash2, 
  Check, 
  Loader2 
} from "lucide-react";
import { motion, AnimatePresence } from "motion/react";
import { Language } from "../lib/translations";

interface AIResult {
  category: string;
  location: string;
  severity: "Low" | "Medium" | "High" | "Critical";
  department: string;
  description: string;
}

interface VoiceReporterProps {
  language?: Language;
  onTranscriptProcessed: (result: AIResult) => void;
  onRawTextUsed: (text: string) => void;
}

export function VoiceReporter({ language = "en", onTranscriptProcessed, onRawTextUsed }: VoiceReporterProps) {
  const [isRecording, setIsRecording] = useState(false);
  const [voiceLanguage, setVoiceLanguage] = useState<"en-IN" | "ta-IN" | "hi-IN">("en-IN");
  const [voiceTranscript, setVoiceTranscript] = useState("");
  const [voiceError, setVoiceError] = useState<string | null>(null);
  const [isVoiceProcessing, setIsVoiceProcessing] = useState(false);
  const [voiceResult, setVoiceResult] = useState<AIResult | null>(null);
  const recognitionRef = useRef<any>(null);

  // Sync spoken language with application language selection initially
  useEffect(() => {
    if (language === "ta") {
      setVoiceLanguage("ta-IN");
    } else if (language === "hi") {
      setVoiceLanguage("hi-IN");
    } else {
      setVoiceLanguage("en-IN");
    }
  }, [language]);

  // Cleanup speech recognition on unmount
  useEffect(() => {
    return () => {
      if (recognitionRef.current) {
        try {
          recognitionRef.current.onstart = null;
          recognitionRef.current.onresult = null;
          recognitionRef.current.onerror = null;
          recognitionRef.current.onend = null;
          recognitionRef.current.stop();
        } catch (e) {
          console.error("Cleanup error:", e);
        }
      }
    };
  }, []);

  const startRecording = () => {
    const SpeechRecognition = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    if (!SpeechRecognition) {
      setVoiceError("Speech recognition is not supported in this browser (Safari/Firefox may have limited support). Please type your complaint directly in the transcript box.");
      return;
    }

    if (recognitionRef.current) {
      try {
        recognitionRef.current.onstart = null;
        recognitionRef.current.onresult = null;
        recognitionRef.current.onerror = null;
        recognitionRef.current.onend = null;
        recognitionRef.current.stop();
      } catch (e) {
        console.warn("Stopping previous recognition instance:", e);
      }
    }

    try {
      setVoiceError(null);
      const rec = new SpeechRecognition();
      rec.continuous = true;
      rec.interimResults = true;
      rec.lang = voiceLanguage;

      let finalTranscript = "";

      rec.onstart = () => {
        setIsRecording(true);
        setVoiceTranscript("");
        setVoiceResult(null);
      };

      rec.onresult = (e: any) => {
        let interimTranscript = "";
        for (let i = e.resultIndex; i < e.results.length; ++i) {
          if (e.results[i].isFinal) {
            finalTranscript += e.results[i][0].transcript + " ";
          } else {
            interimTranscript += e.results[i][0].transcript;
          }
        }
        const currentTranscript = (finalTranscript + interimTranscript).trim();
        setVoiceTranscript(currentTranscript);
      };

      rec.onerror = (err: any) => {
        console.error("Speech Recognition Error Event:", err);
        setIsRecording(false);
        const errorType = err.error || (err.err && err.err.error) || "";
        
        if (errorType === "not-allowed") {
          setVoiceError("Microphone access denied. If you are inside an iframe, please open this app in a new tab (click the icon in the top right corner) to grant microphone permission.");
        } else if (errorType === "no-speech") {
          setVoiceError("No speech detected. Please speak clearly into your microphone.");
        } else if (errorType === "network") {
          setVoiceError("Network error occurred during speech recognition. Please check your internet connection.");
        } else if (errorType === "audio-capture") {
          setVoiceError("No microphone found or audio capture failed. Please verify your hardware settings.");
        } else if (errorType === "service-not-allowed") {
          setVoiceError("Speech recognition service is not allowed or restricted by your browser policies.");
        } else {
          setVoiceError(`Speech Recognition: ${errorType || err.message || "Connection interrupted. Speak closer to the microphone."}`);
        }
      };

      rec.onend = () => {
        setIsRecording(false);
      };

      recognitionRef.current = rec;
      rec.start();
    } catch (err: any) {
      console.error("Failed to start SpeechRecognition:", err);
      setVoiceError(`Failed to initiate speech recognition session: ${err.message || "Unknown error"}`);
    }
  };

  const stopRecording = () => {
    if (recognitionRef.current) {
      try {
        recognitionRef.current.stop();
      } catch (e) {
        console.warn("Error stopping recognition:", e);
      }
    }
    setIsRecording(false);
    
    // Automatically trigger AI extraction after stopping if transcript has content
    if (voiceTranscript.trim()) {
      processVoiceComplaint(voiceTranscript.trim());
    }
  };

  const handleVoiceLanguageChange = (lang: "en-IN" | "ta-IN" | "hi-IN") => {
    setVoiceLanguage(lang);
    if (isRecording) {
      if (recognitionRef.current) {
        try {
          recognitionRef.current.onstart = null;
          recognitionRef.current.onresult = null;
          recognitionRef.current.onerror = null;
          recognitionRef.current.onend = null;
          recognitionRef.current.stop();
        } catch (e) {
          console.warn("Stopping recognition on language change:", e);
        }
      }
      setTimeout(() => {
        const SpeechRecognition = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
        if (SpeechRecognition) {
          setVoiceError(null);
          const rec = new SpeechRecognition();
          rec.continuous = true;
          rec.interimResults = true;
          rec.lang = lang;

          let finalTranscript = "";

          rec.onstart = () => {
            setIsRecording(true);
          };

          rec.onresult = (e: any) => {
            let interimTranscript = "";
            for (let i = e.resultIndex; i < e.results.length; ++i) {
              if (e.results[i].isFinal) {
                finalTranscript += e.results[i][0].transcript + " ";
              } else {
                interimTranscript += e.results[i][0].transcript;
              }
            }
            const currentTranscript = (finalTranscript + interimTranscript).trim();
            setVoiceTranscript(currentTranscript);
          };

          rec.onerror = (err: any) => {
            console.error("Speech Recognition Error Event:", err);
            setIsRecording(false);
            const errorType = err.error || "";
            if (errorType === "not-allowed") {
              setVoiceError("Microphone access denied. Please open in a new tab.");
            } else if (errorType === "no-speech") {
              setVoiceError("No speech detected. Please speak clearly.");
            } else {
              setVoiceError(`Speech Recognition Error: ${errorType || "Connection issue"}`);
            }
          };

          rec.onend = () => {
            setIsRecording(false);
          };

          recognitionRef.current = rec;
          try {
            rec.start();
          } catch (e: any) {
            console.error("Failed to start speech recognition after language switch:", e);
          }
        }
      }, 150);
    }
  };

  const clearTranscript = () => {
    setVoiceTranscript("");
    setVoiceResult(null);
    setVoiceError(null);
  };

  const processVoiceComplaint = async (transcriptText: string) => {
    if (!transcriptText.trim()) return;
    setIsVoiceProcessing(true);
    setVoiceError(null);
    try {
      const response = await fetch("/api/voice-process", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ transcript: transcriptText, lang: language })
      });

      if (!response.ok) {
        throw new Error("Failed to process voice transcript");
      }

      const result = await response.json();
      setVoiceResult(result);
    } catch (err: any) {
      console.error("Voice processing error:", err);
      setVoiceError(`Failed to run AI Voice extraction: ${err.message || "Unknown error"}`);
    } finally {
      setIsVoiceProcessing(false);
    }
  };

  const applyVoiceResults = () => {
    if (voiceResult) {
      onTranscriptProcessed(voiceResult);
    }
  };

  const applyRawText = () => {
    if (voiceTranscript.trim()) {
      onRawTextUsed(voiceTranscript.trim());
    }
  };

  const hasSpeechSupport = typeof window !== "undefined" && (!!(window as any).SpeechRecognition || !!(window as any).webkitSpeechRecognition);

  return (
    <div id="voice-reporter-component" className="bg-slate-900 text-white rounded-2xl p-5 border border-slate-800 space-y-4">
      {/* Header */}
      <div className="flex items-center justify-between border-b border-white/10 pb-3">
        <div className="flex items-center gap-2">
          <Mic className="text-teal-400" size={16} />
          <span className="font-display font-bold text-xs text-slate-200 uppercase tracking-wide">Speech Intake Terminal</span>
        </div>

        {/* Language Selection Toggle */}
        <div className="flex items-center gap-1.5 bg-slate-800 p-0.5 rounded-lg border border-white/5 text-[9px] font-bold">
          <button
            type="button"
            onClick={() => handleVoiceLanguageChange("en-IN")}
            className={`px-2 py-1 rounded-md transition-colors ${voiceLanguage === "en-IN" ? "bg-teal-500 text-white" : "text-slate-400 hover:text-white"}`}
          >
            English
          </button>
          <button
            type="button"
            onClick={() => handleVoiceLanguageChange("ta-IN")}
            className={`px-2 py-1 rounded-md transition-colors ${voiceLanguage === "ta-IN" ? "bg-teal-500 text-white" : "text-slate-400 hover:text-white"}`}
          >
            தமிழ்
          </button>
          <button
            type="button"
            onClick={() => handleVoiceLanguageChange("hi-IN")}
            className={`px-2 py-1 rounded-md transition-colors ${voiceLanguage === "hi-IN" ? "bg-teal-500 text-white" : "text-slate-400 hover:text-white"}`}
          >
            हिन्दी
          </button>
        </div>
      </div>

      {/* Browser Speech API availability warning */}
      {!hasSpeechSupport && (
        <div className="bg-amber-950/40 border border-amber-800/40 rounded-xl p-3.5 text-amber-200 text-xs flex items-start gap-2 text-left">
          <AlertCircle className="shrink-0 mt-0.5 text-amber-400" size={14} />
          <div>
            <span className="font-bold block text-[10px] uppercase tracking-wider text-amber-400">Speech Recognition Unavailable</span>
            <p className="text-[10px] text-amber-300/95 leading-relaxed mt-0.5">
              Web Speech API is not supported in this browser. You can still type your complaint manually in the box below and click the AI extraction button to automatically generate your report.
            </p>
          </div>
        </div>
      )}

      {/* Mic Trigger & Waveform visualization */}
      <div className="flex flex-col items-center justify-center py-6 text-center space-y-4 bg-slate-950/40 rounded-xl border border-white/5">
        {isRecording ? (
          <div className="space-y-4 flex flex-col items-center">
            {/* Listening Indicator with Waves */}
            <div className="flex items-center gap-1.5 text-[10px] font-bold tracking-wider text-teal-400 uppercase">
              <span className="h-2 w-2 rounded-full bg-teal-500 animate-pulse" />
              <span>● Listening Live</span>
            </div>

            {/* Live Waveform Animation */}
            <div className="flex items-end justify-center gap-1 h-10 py-1.5 px-4 bg-slate-900/60 rounded-xl border border-white/5">
              <span className="w-1 h-2 bg-teal-400 rounded-full soundwave-bar" />
              <span className="w-1 h-5 bg-teal-400 rounded-full soundwave-bar" />
              <span className="w-1 h-3 bg-teal-400 rounded-full soundwave-bar" />
              <span className="w-1 h-6 bg-teal-400 rounded-full soundwave-bar" />
              <span className="w-1 h-4 bg-teal-400 rounded-full soundwave-bar" />
              <span className="w-1 h-6 bg-teal-400 rounded-full soundwave-bar" />
              <span className="w-1 h-3 bg-teal-400 rounded-full soundwave-bar" />
              <span className="w-1 h-1.5 bg-teal-400 rounded-full soundwave-bar" />
            </div>

            <div className="relative flex items-center justify-center">
              <div className="absolute w-12 h-12 bg-red-500/20 rounded-full animate-ping" />
              <button
                type="button"
                onClick={stopRecording}
                className="h-10 w-10 bg-red-600 hover:bg-red-700 rounded-full flex items-center justify-center text-white cursor-pointer shadow-md shadow-red-500/20 relative z-10 transition-transform active:scale-95"
                title="Stop Recording"
              >
                <MicOff size={16} />
              </button>
            </div>
            <p className="text-[10px] text-slate-400 italic max-w-sm">"Speak clearly about pothole, leaking pipes, streetlights, or trash pile..."</p>
          </div>
        ) : (
          <div className="space-y-3 flex flex-col items-center">
            {hasSpeechSupport ? (
              <>
                <button
                  type="button"
                  onClick={startRecording}
                  className="h-12 w-12 bg-teal-500 hover:bg-teal-600 rounded-full flex items-center justify-center text-white cursor-pointer shadow-md shadow-teal-500/20 transition-all active:scale-95 hover:scale-105"
                  title="Start Recording"
                >
                  <Mic size={20} />
                </button>
                <p className="text-[11px] font-bold text-slate-300">Click microphone to start continuous dictation</p>
                <p className="text-[10px] text-slate-400 max-w-sm">Chennai speech engine processes mixed-bilingual statements automatically.</p>
              </>
            ) : (
              <div className="text-slate-500 py-2">
                <MicOff size={24} className="mx-auto text-slate-600" />
                <p className="text-[10px] font-bold text-slate-400 mt-2">Manual Complaint Entry Active</p>
              </div>
            )}
          </div>
        )}

        {/* Voice Error Display */}
        {voiceError && (
          <div className="bg-red-950/60 border border-red-800/40 rounded-xl p-3.5 max-w-lg w-full text-left space-y-1.5 text-red-200 text-xs">
            <span className="text-[8px] font-bold uppercase tracking-widest text-red-400 block">Speech Assistant Warning:</span>
            <p className="leading-relaxed font-medium text-red-300">{voiceError}</p>
          </div>
        )}

        {/* Editable Transcript Textarea */}
        <div className="w-full max-w-lg text-left space-y-1.5 px-4">
          <div className="flex items-center justify-between">
            <span className="text-[8px] font-bold uppercase tracking-widest text-slate-400">Speech / Complaint Transcript (Editable):</span>
            {voiceTranscript && (
              <button
                type="button"
                onClick={clearTranscript}
                className="text-[9px] font-bold text-red-400 hover:text-red-300 transition-colors flex items-center gap-1 cursor-pointer"
              >
                <Trash2 size={10} />
                <span>Clear Transcript</span>
              </button>
            )}
          </div>
          <textarea
            value={voiceTranscript}
            onChange={(e) => setVoiceTranscript(e.target.value)}
            className="w-full bg-slate-900 border border-white/10 rounded-xl p-3.5 text-xs text-slate-100 placeholder-slate-500 focus:outline-none focus:border-teal-500 font-medium min-h-[90px] resize-y leading-relaxed"
            placeholder="No transcript captured yet. Click the mic to speak, or manually type your complaint here..."
          />
          
          {/* Action buttons */}
          {voiceTranscript.trim() && (
            <div className="flex justify-end gap-2 pt-1.5">
              <button
                type="button"
                onClick={applyRawText}
                className="text-[10px] font-bold text-slate-300 hover:text-white bg-slate-800 hover:bg-slate-750 border border-white/5 px-2.5 py-1.5 rounded-lg transition-colors cursor-pointer"
              >
                Use Raw Text
              </button>
              <button
                type="button"
                onClick={() => processVoiceComplaint(voiceTranscript)}
                disabled={isVoiceProcessing}
                className="bg-teal-500 hover:bg-teal-600 disabled:opacity-50 text-white px-3 py-1.5 rounded-lg text-[10px] font-bold transition-all shadow-xs flex items-center gap-1 cursor-pointer"
              >
                {isVoiceProcessing ? <Loader2 size={11} className="animate-spin" /> : <Sparkles size={11} />}
                <span>Run AI Extraction & Prefill</span>
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Processing Feedback */}
      {isVoiceProcessing && (
        <div className="flex items-center justify-center gap-2 text-xs text-teal-400 py-2 animate-pulse">
          <Loader2 size={14} className="animate-spin" />
          <span>Analyzing speech, scrubbing dialects, and generating structured schemas...</span>
        </div>
      )}

      {/* Pre-fill AI results card */}
      <AnimatePresence>
        {voiceResult && (
          <motion.div 
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 10 }}
            className="bg-slate-950/70 border border-slate-800 rounded-xl p-4 space-y-3"
          >
            <div className="flex items-center gap-1 text-teal-400">
              <Sparkles size={13} />
              <span className="text-[10px] font-bold uppercase tracking-wider">AI Speech Diagnostics Extraction</span>
            </div>

            <div className="grid grid-cols-2 gap-3 text-[10px] bg-slate-900/60 p-3 rounded-lg border border-white/5 font-mono">
              <div>
                <span className="text-slate-400 block">Detected Category:</span>
                <span className="text-teal-300 font-bold block">{voiceResult.category}</span>
              </div>
              <div>
                <span className="text-slate-400 block">Target Location:</span>
                <span className="text-teal-300 font-bold block truncate">{voiceResult.location}</span>
              </div>
              <div>
                <span className="text-slate-400 block">Severity:</span>
                <span className="text-teal-300 font-bold block">{voiceResult.severity}</span>
              </div>
              <div>
                <span className="text-slate-400 block">Department Dispatch:</span>
                <span className="text-teal-300 font-bold block truncate">{voiceResult.department}</span>
              </div>
            </div>

            <div className="space-y-1">
              <span className="text-[9px] text-slate-400 block">Cleaned Incident Summary:</span>
              <p className="text-xs text-slate-200 leading-relaxed italic">"{voiceResult.description}"</p>
            </div>

            <div className="flex justify-end gap-2 pt-1 border-t border-white/5">
              <button
                type="button"
                onClick={applyVoiceResults}
                className="bg-teal-500 hover:bg-teal-600 text-white px-3 py-1.5 rounded-lg text-[10px] font-bold transition-all shadow-xs flex items-center gap-1 cursor-pointer"
              >
                <Check size={11} />
                <span>Apply & Prefill Form</span>
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
