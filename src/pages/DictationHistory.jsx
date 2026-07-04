import React, { useState, useEffect } from "react";
import { db } from "../firebase";
import { collection, getDocs, query, orderBy, limit, where, doc, updateDoc, serverTimestamp } from "firebase/firestore";

const C = {
  bg: "#060d09", surface: "#0c1a11", card: "#0f2318",
  border: "#1a3d28", borderL: "#245a38",
  accent: "#4ade80", green600: "#16a34a",
  text: "#e8f5e9", textDim: "#8bae96", textMut: "#4a6e56",
  red: "#ef4444"
};

export default function DictationHistory() {
  const [filter, setFilter] = useState("");
  const [deptFilter, setDeptFilter] = useState("all");
  const [statusFilter, setStatusFilter] = useState("all");
  const [dictations, setDictations] = useState([]);
  const [loading, setLoading] = useState(true);
  const [expandedId, setExpandedId] = useState(null);

  // Load dictations from Firestore
  useEffect(() => {
    async function loadDictations() {
      setLoading(true);
      try {
        const constraints = [
          where("archived", "==", false),
          orderBy("createdAt", "desc"),
          limit(50)
        ];
        const q = query(collection(db, "dictations"), ...constraints);
        const snapshot = await getDocs(q);
        const docs = snapshot.docs.map(d => ({ id: d.id, ...d.data() }));
        setDictations(docs);
      } catch (e) {
        console.warn("Could not load dictations:", e.message);
        setDictations([]);
      }
      setLoading(false);
    }
    loadDictations();
  }, []);

  const handleArchive = async (id) => {
    try {
      await updateDoc(doc(db, "dictations", id), {
        archived: true,
        archivedAt: serverTimestamp()
      });
      setDictations(prev => prev.filter(d => d.id !== id));
    } catch (e) {
      console.error("Archive failed:", e);
    }
  };

  const filtered = dictations.filter(d => {
    const matchesText = d.title?.toLowerCase().includes(filter.toLowerCase()) ||
                        d.processedText?.toLowerCase().includes(filter.toLowerCase());
    const matchesDept = deptFilter === "all" || d.department === deptFilter;
    const matchesStatus = statusFilter === "all" || d.status === statusFilter;
    return matchesText && matchesDept && matchesStatus;
  });

  const formatDate = (ts) => {
    if (!ts) return "—";
    const d = ts.toDate ? ts.toDate() : new Date(ts);
    return d.toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" });
  };

  const formatDuration = (secs) => {
    if (!secs) return "—";
    const m = Math.floor(secs / 60);
    const s = secs % 60;
    return `${m}:${String(s).padStart(2, "0")}`;
  };

  return (
    <div style={{ padding: 32, height: "100%", overflowY: "auto", background: C.bg, color: C.text }}>
      <h2 style={{ margin: "0 0 8px 0", fontSize: 24 }}>📋 Dictation History</h2>
      <p style={{ color: C.textMut, margin: "0 0 24px 0", fontSize: 14 }}>
        {loading ? "Loading from database..." : `${filtered.length} dictation${filtered.length !== 1 ? "s" : ""} found`}
      </p>

      <div style={{ display: "flex", gap: 12, marginBottom: 32 }}>
        <input 
          placeholder="Search dictations..."
          value={filter}
          onChange={e => setFilter(e.target.value)}
          style={{ 
            flex: 1, background: C.surface, border: `1px solid ${C.border}`, 
            padding: "10px 16px", borderRadius: 8, color: C.text, fontSize: 14
          }}
        />
        <select 
          value={deptFilter} 
          onChange={e => setDeptFilter(e.target.value)}
          style={{ background: C.surface, border: `1px solid ${C.border}`, color: C.text, padding: "0 16px", borderRadius: 8 }}
        >
          <option value="all">All Departments</option>
          <option value="haematology">Haematology</option>
          <option value="microbiology">Microbiology</option>
          <option value="biochemistry">Biochemistry</option>
          <option value="histopathology">Histopathology</option>
          <option value="cytology">Cytology</option>
          <option value="neurosurgery">Neurosurgery</option>
          <option value="quality">Quality</option>
        </select>
        <select 
          value={statusFilter}
          onChange={e => setStatusFilter(e.target.value)}
          style={{ background: C.surface, border: `1px solid ${C.border}`, color: C.text, padding: "0 16px", borderRadius: 8 }}
        >
          <option value="all">All Statuses</option>
          <option value="draft">Draft</option>
          <option value="finalized">Finalized</option>
        </select>
      </div>

      {loading ? (
        <div style={{ textAlign: "center", padding: 60, color: C.textMut }}>
          <div style={{ fontSize: 32, marginBottom: 12 }}>⏳</div>
          Loading dictations from database...
        </div>
      ) : filtered.length === 0 ? (
        <div style={{ textAlign: "center", padding: 60, color: C.textMut }}>
          <div style={{ fontSize: 32, marginBottom: 12 }}>📭</div>
          {dictations.length === 0 ? "No dictations yet. Start dictating to see your history here." : "No matching dictations found."}
        </div>
      ) : (
        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 16 }}>
          {filtered.map(d => (
            <div key={d.id} 
              onClick={() => setExpandedId(expandedId === d.id ? null : d.id)}
              style={{ 
                background: `rgba(15,35,24,0.6)`, border: `1px solid ${C.border}`, 
                borderRadius: 12, padding: 20, cursor: "pointer",
                transition: "all 0.2s"
              }}>
              <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 12 }}>
                <span style={{ fontSize: 12, background: C.surface, padding: "4px 8px", borderRadius: 4, color: C.accent }}>
                  {d.department || "—"}
                </span>
                <span style={{ 
                  fontSize: 12, padding: "4px 8px", borderRadius: 4,
                  background: d.status === "finalized" ? "rgba(22,163,74,0.2)" : "rgba(250,204,21,0.2)",
                  color: d.status === "finalized" ? C.accent : "#facc15"
                }}>{d.status}</span>
              </div>
              <div style={{ fontSize: 16, fontWeight: 600, marginBottom: 8 }}>
                {d.title || "Untitled dictation"}
              </div>
              <div style={{ display: "flex", gap: 16, fontSize: 12, color: C.textMut }}>
                <span>📅 {formatDate(d.createdAt)}</span>
                <span>⏱️ {formatDuration(d.durationSec)}</span>
                <span>📝 {d.wordCount || "—"} words</span>
              </div>

              {/* Expanded view */}
              {expandedId === d.id && (
                <div style={{ marginTop: 16, paddingTop: 16, borderTop: `1px solid ${C.border}` }}>
                  <div style={{ fontSize: 13, color: C.textDim, lineHeight: 1.6, maxHeight: 150, overflowY: "auto", marginBottom: 12 }}>
                    {d.processedText || d.rawText || "No text content"}
                  </div>
                  <div style={{ display: "flex", gap: 8 }}>
                    <button onClick={(e) => { 
                      e.stopPropagation(); 
                      navigator.clipboard.writeText(d.processedText || d.rawText || ""); 
                    }} style={{ 
                      padding: "6px 12px", fontSize: 12, background: C.surface, 
                      color: C.textDim, border: `1px solid ${C.border}`, borderRadius: 6, cursor: "pointer" 
                    }}>📋 Copy</button>
                    <button onClick={(e) => { 
                      e.stopPropagation(); 
                      handleArchive(d.id); 
                    }} style={{ 
                      padding: "6px 12px", fontSize: 12, background: "rgba(239,68,68,0.1)", 
                      color: C.red, border: `1px solid rgba(239,68,68,0.2)`, borderRadius: 6, cursor: "pointer" 
                    }}>🗑️ Archive</button>
                  </div>
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
