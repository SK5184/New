import React, { useState } from "react";

const C = {
  bg: "#060d09", surface: "#0c1a11", card: "#0f2318",
  border: "#1a3d28", borderL: "#245a38",
  accent: "#4ade80", green600: "#16a34a",
  text: "#e8f5e9", textDim: "#8bae96", textMut: "#4a6e56"
};

const MOCK_DATA = [
  { id: 1, title: "Peripheral Smear showing marked anisocytosis", dept: "Haematology", status: "Finalized", date: "2026-07-03", words: 142, duration: "1:45" },
  { id: 2, title: "Blood culture positive for MRSA", dept: "Microbiology", status: "Draft", date: "2026-07-03", words: 89, duration: "0:55" },
  { id: 3, title: "Breast core biopsy showing invasive carcinoma", dept: "Histopathology", status: "Finalized", date: "2026-07-02", words: 210, duration: "2:30" },
  { id: 4, title: "Elevated HbA1c and lipid profile notes", dept: "Biochemistry", status: "Archived", date: "2026-07-01", words: 45, duration: "0:30" }
];

export default function DictationHistory() {
  const [filter, setFilter] = useState("");

  return (
    <div style={{ padding: 32, height: "100%", overflowY: "auto", background: C.bg, color: C.text }}>
      <h2 style={{ margin: "0 0 8px 0", fontSize: 24 }}>📋 Dictation History</h2>
      <p style={{ color: C.textMut, margin: "0 0 24px 0", fontSize: 14 }}>Browse and manage your past dictations</p>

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
        <select style={{ background: C.surface, border: `1px solid ${C.border}`, color: C.text, padding: "0 16px", borderRadius: 8 }}>
          <option>All Departments</option>
          <option>Haematology</option>
          <option>Microbiology</option>
        </select>
        <select style={{ background: C.surface, border: `1px solid ${C.border}`, color: C.text, padding: "0 16px", borderRadius: 8 }}>
          <option>All Statuses</option>
          <option>Draft</option>
          <option>Finalized</option>
        </select>
      </div>

      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 16 }}>
        {MOCK_DATA.filter(d => d.title.toLowerCase().includes(filter.toLowerCase())).map(doc => (
          <div key={doc.id} style={{ 
            background: `rgba(15,35,24,0.6)`, border: `1px solid ${C.border}`, 
            borderRadius: 12, padding: 20, cursor: "pointer",
            transition: "all 0.2s"
          }}>
            <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 12 }}>
              <span style={{ fontSize: 12, background: C.surface, padding: "4px 8px", borderRadius: 4, color: C.accent }}>{doc.dept}</span>
              <span style={{ 
                fontSize: 12, padding: "4px 8px", borderRadius: 4,
                background: doc.status === "Finalized" ? "rgba(22,163,74,0.2)" : (doc.status === "Draft" ? "rgba(250,204,21,0.2)" : "transparent"),
                color: doc.status === "Finalized" ? C.accent : (doc.status === "Draft" ? "#facc15" : C.textMut)
              }}>{doc.status}</span>
            </div>
            <div style={{ fontSize: 16, fontWeight: 600, marginBottom: 8 }}>{doc.title}</div>
            <div style={{ display: "flex", gap: 16, fontSize: 12, color: C.textMut }}>
              <span>📅 {doc.date}</span>
              <span>⏱️ {doc.duration}</span>
              <span>📝 {doc.words} words</span>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
