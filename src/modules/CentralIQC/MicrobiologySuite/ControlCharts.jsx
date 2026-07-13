import React, { useState } from "react";

const S = {
  card: { background: "#fff", border: "1px solid #E2E8F0", borderRadius: 8, padding: 20 },
  header: { display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 20 },
  title: { fontSize: 16, fontWeight: 700, margin: 0, color: "#0F172A" },
  grid: { display: "grid", gridTemplateColumns: "1fr 1fr", gap: 16, marginBottom: 20 },
  label: { display: "block", fontSize: 12, fontWeight: 600, color: "#475569", marginBottom: 6 },
  input: { width: "100%", padding: "8px 12px", border: "1px solid #CBD5E1", borderRadius: 6, fontSize: 13, boxSizing: "border-box" },
  chartArea: { height: 300, background: "#F8FAFC", border: "1px dashed #CBD5E1", borderRadius: 8, display: "flex", flexDirection: "column", justifyContent: "center", alignItems: "center", position: "relative", overflow: "hidden" },
  btn: { padding: "8px 16px", background: "#0F6E56", color: "#fff", border: "none", borderRadius: 6, fontWeight: 600, cursor: "pointer", fontSize: 13 }
};

// Mock data generator for a generic Shewhart control chart
const generateMockData = () => {
  const data = [];
  for(let i=0; i<30; i++) {
    data.push({
      day: i+1,
      value: 10 + (Math.random() * 4 - 2) // mean 10, range 8-12
    });
  }
  return data;
};

export default function ControlCharts() {
  const [metric, setMetric] = useState("ast_mic");
  const [data, setData] = useState(generateMockData());

  const handleGenerate = () => {
    setData(generateMockData());
  };

  const mean = 10;
  const upperSD = 11.5;
  const lowerSD = 8.5;

  return (
    <div style={S.card}>
      <div style={S.header}>
        <h3 style={S.title}>Shewhart Control Charts & Trend Analysis</h3>
      </div>
      
      <div style={S.grid}>
        <div>
          <label style={S.label}>QC Metric Type</label>
          <select style={S.input} value={metric} onChange={e => setMetric(e.target.value)}>
            <option value="ast_mic">AST Quantitative (MIC / Zone)</option>
            <option value="maldi">MALDI-TOF Confidence Scores</option>
            <option value="media">Culture Media (Pass/Fail Rate)</option>
            <option value="stain">Staining (Categorical Pass Rate)</option>
          </select>
        </div>
        <div>
          <label style={S.label}>Time Period</label>
          <select style={S.input}>
            <option>Last 30 Days</option>
            <option>Last 3 Months</option>
            <option>Year to Date</option>
          </select>
        </div>
      </div>
      
      <button style={{...S.btn, marginBottom: 20}} onClick={handleGenerate}>Generate Chart</button>

      <div style={S.chartArea}>
        {/* Simple visual mock of a control chart using SVG */}
        <svg width="100%" height="100%" viewBox="0 0 800 300" preserveAspectRatio="none">
          <line x1="0" y1="50" x2="800" y2="50" stroke="#EF4444" strokeWidth="2" strokeDasharray="5,5" /> {/* +3 SD */}
          <line x1="0" y1="100" x2="800" y2="100" stroke="#F59E0B" strokeWidth="1" strokeDasharray="3,3" /> {/* +2 SD */}
          <line x1="0" y1="150" x2="800" y2="150" stroke="#10B981" strokeWidth="2" /> {/* Mean */}
          <line x1="0" y1="200" x2="800" y2="200" stroke="#F59E0B" strokeWidth="1" strokeDasharray="3,3" /> {/* -2 SD */}
          <line x1="0" y1="250" x2="800" y2="250" stroke="#EF4444" strokeWidth="2" strokeDasharray="5,5" /> {/* -3 SD */}
          
          <polyline
            points={data.map((d, i) => `${(i / 29) * 800},${300 - ((d.value - 6) / 8) * 300}`).join(" ")}
            fill="none"
            stroke="#0F172A"
            strokeWidth="2"
          />
          
          {data.map((d, i) => {
            const x = (i / 29) * 800;
            const y = 300 - ((d.value - 6) / 8) * 300;
            return <circle key={i} cx={x} cy={y} r="4" fill="#0F6E56" />;
          })}
        </svg>

        <div style={{ position: "absolute", top: 10, left: 10, background: "rgba(255,255,255,0.9)", padding: "4px 8px", borderRadius: 4, fontSize: 11, fontWeight: 600, border: "1px solid #CBD5E1" }}>
          Target (Mean): {mean} | UCL: {upperSD} | LCL: {lowerSD}
        </div>
      </div>
      
      <p style={{ fontSize: 12, color: "#64748B", marginTop: 12 }}>
        * Rules engine is active. Any run violating CLSI/Westgard logic will automatically trigger a CAPA draft.
      </p>
    </div>
  );
}
