import React, { useState } from "react";
import { MEDICAL_DICTIONARY, CATEGORIES } from "../data/medicalDictionary";

const C = {
  bg: "#060d09", surface: "#0c1a11", card: "#0f2318",
  border: "#1a3d28", borderL: "#245a38",
  accent: "#4ade80", green600: "#16a34a",
  text: "#e8f5e9", textDim: "#8bae96", textMut: "#4a6e56"
};

export default function CustomDictionaryManager() {
  const [filter, setFilter] = useState("");
  const [catFilter, setCatFilter] = useState("all");

  const terms = MEDICAL_DICTIONARY.filter(t => 
    (catFilter === "all" || t.category === catFilter) && 
    (t.term.toLowerCase().includes(filter.toLowerCase()) || 
     t.aliases.some(a => a.toLowerCase().includes(filter.toLowerCase())))
  );

  return (
    <div style={{ padding: 32, height: "100%", overflowY: "auto", background: C.bg, color: C.text }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 32 }}>
        <div>
          <h2 style={{ margin: "0 0 8px 0", fontSize: 24 }}>📖 Medical Dictionary</h2>
          <p style={{ color: C.textMut, margin: 0, fontSize: 14 }}>{MEDICAL_DICTIONARY.length} specialized laboratory terms</p>
        </div>
        <button style={{ 
          background: C.green600, color: "#fff", border: "none", 
          padding: "10px 20px", borderRadius: 8, fontWeight: 600, cursor: "pointer"
        }}>
          + Add Custom Term
        </button>
      </div>

      <div style={{ display: "flex", gap: 12, marginBottom: 24, flexWrap: "wrap" }}>
        <button onClick={() => setCatFilter("all")} style={{
          padding: "6px 12px", borderRadius: 20, fontSize: 13,
          background: catFilter === "all" ? "rgba(74,222,128,0.2)" : C.surface,
          color: catFilter === "all" ? C.accent : C.text, border: `1px solid ${C.border}`
        }}>All ({MEDICAL_DICTIONARY.length})</button>
        {CATEGORIES.map(c => (
          <button key={c.id} onClick={() => setCatFilter(c.id)} style={{
            padding: "6px 12px", borderRadius: 20, fontSize: 13,
            background: catFilter === c.id ? "rgba(74,222,128,0.2)" : C.surface,
            color: catFilter === c.id ? C.accent : C.text, border: `1px solid ${C.border}`
          }}>
            {c.icon} {c.name} ({MEDICAL_DICTIONARY.filter(t => t.category === c.id).length})
          </button>
        ))}
      </div>

      <input 
        placeholder="Search terms or aliases..."
        value={filter}
        onChange={e => setFilter(e.target.value)}
        style={{ 
          width: "100%", background: C.surface, border: `1px solid ${C.border}`, 
          padding: "12px 16px", borderRadius: 8, color: C.text, fontSize: 15,
          marginBottom: 24
        }}
      />

      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(300px, 1fr))", gap: 16 }}>
        {terms.map((t, i) => (
          <div key={i} style={{ 
            background: `rgba(15,35,24,0.6)`, border: `1px solid ${C.border}`, 
            borderRadius: 12, padding: 20
          }}>
            <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 12 }}>
              <div style={{ fontSize: 18, fontWeight: 600 }}>{t.term}</div>
              {t.abbreviation && <div style={{ fontSize: 12, background: C.borderL, padding: "2px 6px", borderRadius: 4 }}>{t.abbreviation}</div>}
            </div>
            <div style={{ fontSize: 13, color: C.textDim, marginBottom: 8 }}>{t.description}</div>
            <div style={{ fontSize: 11, color: C.textMut, marginTop: 12 }}>
              Aliases: {t.aliases.join(", ")}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
