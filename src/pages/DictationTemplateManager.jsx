import React from "react";
import { DEFAULT_TEMPLATES } from "../data/medicalDictionary";

const C = {
  bg: "#060d09", surface: "#0c1a11", card: "#0f2318",
  border: "#1a3d28", borderL: "#245a38",
  accent: "#4ade80", green600: "#16a34a",
  text: "#e8f5e9", textDim: "#8bae96", textMut: "#4a6e56"
};

export default function DictationTemplateManager() {
  return (
    <div style={{ padding: 32, height: "100%", overflowY: "auto", background: C.bg, color: C.text }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 32 }}>
        <div>
          <h2 style={{ margin: "0 0 8px 0", fontSize: 24 }}>📝 Report Templates</h2>
          <p style={{ color: C.textMut, margin: 0, fontSize: 14 }}>Manage structured dictation templates</p>
        </div>
        <button style={{ 
          background: C.green600, color: "#fff", border: "none", 
          padding: "10px 20px", borderRadius: 8, fontWeight: 600, cursor: "pointer"
        }}>
          + Create Template
        </button>
      </div>

      <div style={{ fontSize: 12, fontWeight: 600, color: C.textMut, textTransform: "uppercase", marginBottom: 16 }}>Built-in Templates</div>
      
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(300px, 1fr))", gap: 16 }}>
        {DEFAULT_TEMPLATES.map(t => (
          <div key={t.id} style={{ 
            background: `rgba(15,35,24,0.6)`, border: `1px solid ${C.border}`, 
            borderRadius: 12, padding: 20
          }}>
            <div style={{ fontSize: 12, color: C.accent, marginBottom: 8, textTransform: "uppercase" }}>{t.department}</div>
            <div style={{ fontSize: 16, fontWeight: 600, marginBottom: 16 }}>{t.name}</div>
            
            <div style={{ fontSize: 12, color: C.textDim, marginBottom: 8 }}>Fields:</div>
            <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
              {t.fields.map(f => (
                <div key={f.id} style={{ fontSize: 13, background: C.surface, padding: "6px 10px", borderRadius: 6, color: C.text }}>
                  {f.label} {f.required && <span style={{ color: C.accent }}>*</span>}
                </div>
              ))}
            </div>
            
            <button style={{ 
              marginTop: 20, width: "100%", padding: 8, background: "transparent", 
              border: `1px solid ${C.borderL}`, color: C.textDim, borderRadius: 6, cursor: "pointer"
            }}>Preview</button>
          </div>
        ))}
      </div>
    </div>
  );
}
