import React, { useState, useEffect, useCallback } from "react";
import useSpeechRecognition from "../hooks/useSpeechRecognition";
import useAudioRecorder from "../hooks/useAudioRecorder";
import AudioVisualizer from "../components/dictation/AudioVisualizer";
import CorrectionHighlighter from "../components/dictation/CorrectionHighlighter";
import VoiceCommandBar from "../components/dictation/VoiceCommandBar";
import DictationStatsCard from "../components/dictation/DictationStatsCard";
import { processDictation } from "../services/dictationProcessor";
import { saveDictation, getDictationStats } from "../services/dictationService";
import { MEDICAL_DICTIONARY, DEFAULT_TEMPLATES, CATEGORIES } from "../data/medicalDictionary";

/* ═══════════════════════════════════════════════════════════════════
   Design tokens
   ═══════════════════════════════════════════════════════════════════ */
const C = {
  bg: "#060d09",
  surface: "#0c1a11",
  card: "#0f2318",
  border: "#1a3d28",
  borderL: "#245a38",
  accent: "#4ade80",
  green600: "#16a34a",
  green900: "#14532d",
  text: "#e8f5e9",
  textDim: "#8bae96",
  textMut: "#4a6e56",
  red: "#ef4444"
};

export default function MedicalDictation() {
  const [selectedDept, setSelectedDept] = useState("haematology");
  const [selectedTemplateId, setSelectedTemplateId] = useState("");
  const [isSaving, setIsSaving] = useState(false);
  const [saveMessage, setSaveMessage] = useState(null);
  const [lastCommand, setLastCommand] = useState("");
  const [rawText, setRawText] = useState("");
  const [processedResult, setProcessedResult] = useState({ processedText: "", corrections: [] });
  const [wordsToday, setWordsToday] = useState(0);

  // Live stats from Firestore
  const [stats, setStats] = useState({ total: 0, thisMonth: 0, avgDurationSec: 0 });

  const {
    isListening,
    start: startListening,
    stop: stopListening,
    resetTranscript,
    transcript,
    interimTranscript,
    isSupported
  } = useSpeechRecognition();

  useEffect(() => {
    if (!transcript) return;
    setRawText(transcript);
    const res = processDictation(transcript, MEDICAL_DICTIONARY);
    setProcessedResult(res);
    
    if (transcript.toLowerCase().endsWith("period")) setLastCommand("PERIOD");
    else if (transcript.toLowerCase().endsWith("new paragraph")) setLastCommand("PARAGRAPH");
  }, [transcript]);

  const {
    startRecording,
    stopRecording,
    audioLevel,
    duration
  } = useAudioRecorder();

  // Load stats from Firestore on mount
  useEffect(() => {
    async function loadStats() {
      try {
        const s = await getDictationStats("default_user");
        setStats(s);
      } catch (e) {
        console.warn("Could not load stats from Firestore:", e.message);
      }
    }
    loadStats();
  }, []);

  const handleToggleRecord = () => {
    if (isListening) {
      stopListening();
      stopRecording();
    } else {
      startListening();
      startRecording();
    }
  };

  const handleClearPage = useCallback(() => {
    // Stop recording if active
    if (isListening) {
      stopListening();
      stopRecording();
    }
    resetTranscript();
    setRawText("");
    setProcessedResult({ processedText: "", corrections: [] });
    setLastCommand("");
    setSaveMessage(null);
  }, [isListening, stopListening, stopRecording, resetTranscript]);

  const showMessage = (text, type) => {
    setSaveMessage({ text, type });
    setTimeout(() => setSaveMessage(null), 3000);
  };

  const handleSaveDraft = async () => {
    if (!processedResult.processedText) return;
    setIsSaving(true);
    try {
      await saveDictation({
        userId: "default_user",
        title: processedResult.processedText.substring(0, 60),
        rawText,
        processedText: processedResult.processedText,
        corrections: processedResult.corrections,
        department: selectedDept,
        templateId: selectedTemplateId,
        status: "draft",
        durationSec: duration,
        wordCount: processedResult.processedText.split(" ").filter(w => w).length
      });
      showMessage("✅ Draft saved to database!", "success");
      // Refresh stats
      const s = await getDictationStats("default_user");
      setStats(s);
    } catch (e) {
      console.error(e);
      showMessage("❌ Failed to save: " + e.message, "error");
    }
    setIsSaving(false);
  };

  const handleFinalize = async () => {
    if (!processedResult.processedText) return;
    setIsSaving(true);
    try {
      const wordCount = processedResult.processedText.split(" ").filter(w => w).length;
      await saveDictation({
        userId: "default_user",
        title: processedResult.processedText.substring(0, 60),
        rawText,
        processedText: processedResult.processedText,
        corrections: processedResult.corrections,
        department: selectedDept,
        templateId: selectedTemplateId,
        status: "finalized",
        durationSec: duration,
        wordCount
      });
      showMessage("✅ Dictation finalized and saved!", "success");
      setWordsToday(prev => prev + wordCount);
      // Refresh stats
      const s = await getDictationStats("default_user");
      setStats(s);
      // Clear the workspace
      resetTranscript();
      setRawText("");
      setProcessedResult({ processedText: "", corrections: [] });
    } catch (e) {
      console.error(e);
      showMessage("❌ Failed to finalize: " + e.message, "error");
    }
    setIsSaving(false);
  };

  const handleCopy = () => {
    navigator.clipboard.writeText(processedResult.processedText);
    showMessage("📋 Copied to clipboard!", "success");
  };

  const formatTime = (secs) => {
    const m = Math.floor(secs / 60).toString().padStart(2, "0");
    const s = (secs % 60).toString().padStart(2, "0");
    return `${m}:${s}`;
  };

  const formatAvgDur = (secs) => {
    if (!secs) return "0:00";
    const m = Math.floor(secs / 60);
    const s = secs % 60;
    return `${m}:${s.toString().padStart(2, "0")}`;
  };

  if (!isSupported) {
    return <div style={{ padding: 40, color: C.text }}>Speech recognition is not supported in this browser. Please use Chrome or Edge.</div>;
  }

  return (
    <div style={{ display: "flex", height: "100%", padding: 24, gap: 24, background: C.bg }}>
      
      {/* ── Left Panel: Recording ── */}
      <div style={{ flex: "0 0 45%", display: "flex", flexDirection: "column", gap: 24 }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
          <div>
            <h1 style={{ fontSize: 28, fontWeight: 700, margin: 0, color: C.text }}>Eden Melodies</h1>
            <div style={{ color: C.accent, fontSize: 14, fontWeight: 500, letterSpacing: 1 }}>AI MEDICAL DICTATION</div>
          </div>
          {/* ── CLEAR PAGE BUTTON ── */}
          <button 
            onClick={handleClearPage}
            style={{
              padding: "10px 24px", 
              background: "rgba(239,68,68,0.15)", 
              color: C.red,
              border: `1px solid rgba(239,68,68,0.3)`,
              borderRadius: 8, 
              fontSize: 14, 
              fontWeight: 600, 
              cursor: "pointer",
              transition: "all 0.2s",
              display: "flex",
              alignItems: "center",
              gap: 8
            }}
          >
            🗑️ Clear Page
          </button>
        </div>

        {/* Live Stats from DB */}
        <div style={{ display: "flex", gap: 12 }}>
          <DictationStatsCard icon="🎙️" label="Total" value={String(stats.total)} trend={null} />
          <DictationStatsCard icon="📅" label="This Month" value={String(stats.thisMonth)} trend={null} />
          <DictationStatsCard icon="⏱️" label="Avg Dur" value={formatAvgDur(stats.avgDurationSec)} trend={null} />
          <DictationStatsCard icon="📝" label="Words Today" value={String(wordsToday)} trend={null} />
        </div>

        <div style={{ 
          flex: 1, 
          background: `rgba(15,35,24,0.6)`, 
          backdropFilter: "blur(12px)", 
          border: `1px solid ${C.border}`,
          borderRadius: 14,
          padding: 32,
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          justifyContent: "center",
          position: "relative"
        }}>
          
          <button 
            onClick={handleToggleRecord}
            style={{
              width: 100, height: 100, borderRadius: "50%",
              background: isListening ? C.green600 : C.green900,
              border: `2px solid ${isListening ? C.accent : C.borderL}`,
              fontSize: 40,
              cursor: "pointer",
              display: "flex", alignItems: "center", justifyContent: "center",
              boxShadow: isListening ? `0 0 40px rgba(74,222,128,0.4)` : "none",
              animation: isListening ? "pulse-glow 2s infinite" : "none",
              transition: "all 0.3s ease",
              marginBottom: 20
            }}
          >
            🎙️
          </button>
          
          <div style={{ fontSize: 32, fontWeight: 600, color: C.text, fontFamily: "monospace" }}>
            {formatTime(duration)}
          </div>
          <div style={{ fontSize: 14, color: isListening ? C.accent : C.textMut, marginTop: 8 }}>
            {isListening ? "Listening & Recording..." : "Click microphone to start"}
          </div>

          <div style={{ width: "100%", marginTop: 40, height: 80 }}>
            <AudioVisualizer audioLevel={audioLevel} isActive={isListening} />
          </div>
          
          <div style={{ width: "100%", marginTop: 24 }}>
            <VoiceCommandBar isListening={isListening} lastCommand={lastCommand} />
          </div>

        </div>

        <div style={{ 
          height: 120, 
          background: C.surface, 
          borderRadius: 10, 
          padding: 16, 
          border: `1px solid ${C.border}`,
          overflowY: "auto",
          fontSize: 13,
          color: C.textDim,
          lineHeight: 1.6
        }}>
          <div style={{ fontSize: 10, textTransform: "uppercase", color: C.textMut, marginBottom: 8, fontWeight: 600 }}>Raw API Transcript</div>
          {transcript} <span style={{ color: C.textMut }}>{interimTranscript}</span>
        </div>
      </div>

      {/* ── Right Panel: Editor ── */}
      <div style={{ 
        flex: 1, 
        background: `rgba(15,35,24,0.6)`, 
        backdropFilter: "blur(12px)", 
        border: `1px solid ${C.border}`,
        borderRadius: 14,
        display: "flex",
        flexDirection: "column",
        overflow: "hidden"
      }}>
        
        {/* Save Message Toast */}
        {saveMessage && (
          <div style={{ 
            padding: "10px 20px", 
            background: saveMessage.type === "success" ? "rgba(22,163,74,0.2)" : "rgba(239,68,68,0.2)",
            color: saveMessage.type === "success" ? C.accent : C.red,
            fontSize: 13, fontWeight: 600,
            borderBottom: `1px solid ${C.border}`,
            textAlign: "center"
          }}>
            {saveMessage.text}
          </div>
        )}

        {/* Toolbar */}
        <div style={{ 
          padding: 16, 
          borderBottom: `1px solid ${C.border}`,
          display: "flex",
          gap: 12,
          alignItems: "center",
          flexWrap: "wrap"
        }}>
          <select 
            value={selectedDept} 
            onChange={e => setSelectedDept(e.target.value)}
            style={{ 
              background: C.bg, color: C.text, padding: "8px 12px", 
              borderRadius: 8, border: `1px solid ${C.border}`, fontSize: 13 
            }}
          >
            {CATEGORIES.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
          </select>
          
          <select 
            value={selectedTemplateId} 
            onChange={e => setSelectedTemplateId(e.target.value)}
            style={{ 
              background: C.bg, color: C.text, padding: "8px 12px", 
              borderRadius: 8, border: `1px solid ${C.border}`, fontSize: 13 
            }}
          >
            <option value="">No Template (Free Text)</option>
            {DEFAULT_TEMPLATES.map(t => <option key={t.id} value={t.id}>{t.name}</option>)}
          </select>

          <div style={{ flex: 1 }} />

          <button onClick={handleCopy} 
            disabled={!processedResult.processedText}
            style={{ 
              padding: "8px 16px", color: C.textDim, fontSize: 13, cursor: "pointer",
              background: "transparent", border: `1px solid ${C.border}`, borderRadius: 6,
              opacity: processedResult.processedText ? 1 : 0.4
            }}>📋 Copy</button>
          
          <button 
            onClick={handleSaveDraft}
            disabled={isSaving || !processedResult.processedText}
            style={{ 
              padding: "8px 16px", background: C.borderL, color: C.text, 
              borderRadius: 8, fontSize: 13, fontWeight: 500, cursor: "pointer",
              border: "none",
              opacity: (isSaving || !processedResult.processedText) ? 0.5 : 1
            }}
          >
            {isSaving ? "Saving..." : "💾 Save Draft"}
          </button>
          
          <button 
            onClick={handleFinalize}
            disabled={isSaving || !processedResult.processedText}
            style={{ 
              padding: "8px 16px", background: C.green600, color: "#fff", 
              borderRadius: 8, fontSize: 13, fontWeight: 600, cursor: "pointer",
              border: "none",
              boxShadow: `0 0 12px rgba(22,163,74,0.4)`,
              opacity: (isSaving || !processedResult.processedText) ? 0.5 : 1
            }}
          >
            ✅ Finalize
          </button>
        </div>

        {/* Editor Area */}
        <div style={{ flex: 1, padding: 24, overflowY: "auto", fontSize: 15, lineHeight: 1.8, color: C.text }}>
          {processedResult.processedText ? (
            <CorrectionHighlighter 
              text={processedResult.processedText} 
              corrections={processedResult.corrections} 
              onRevert={(c) => console.log("Revert", c)}
            />
          ) : (
            <div style={{ color: C.textMut, fontStyle: "italic", textAlign: "center", marginTop: 80 }}>
              <div style={{ fontSize: 48, marginBottom: 16 }}>🎙️</div>
              <div style={{ fontSize: 16 }}>Start dictating to see text appear here.</div>
              <div style={{ fontSize: 13, marginTop: 8 }}>Medical terminology will be automatically detected and formatted.</div>
            </div>
          )}
        </div>

        {/* Status Bar */}
        <div style={{ 
          padding: "12px 24px", 
          borderTop: `1px solid ${C.border}`,
          display: "flex",
          gap: 24,
          fontSize: 12,
          color: C.textDim,
          background: C.surface
        }}>
          <div>Words: <span style={{ color: C.text }}>{processedResult.processedText.split(" ").filter(w=>w).length}</span></div>
          <div>Corrections: <span style={{ color: C.accent }}>{processedResult.corrections.length}</span></div>
          <div>Dept: <span style={{ color: C.accent }}>{selectedDept}</span></div>
          <div style={{ flex: 1 }} />
          <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
            <div style={{ width: 8, height: 8, borderRadius: "50%", background: isListening ? C.accent : C.textMut }} />
            {isListening ? "Listening" : "Ready"}
          </div>
        </div>

      </div>
    </div>
  );
}
