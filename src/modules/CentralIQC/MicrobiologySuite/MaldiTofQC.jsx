import React, { useState } from "react";
import { useAuth } from "../../../context/AuthContext";

const S = {
  card: { background: "#fff", border: "1px solid #E2E8F0", borderRadius: 8, padding: 20 },
  header: { display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 20 },
  title: { fontSize: 16, fontWeight: 700, margin: 0, color: "#0F172A" },
  grid: { display: "grid", gridTemplateColumns: "1fr 1fr", gap: 16, marginBottom: 20 },
  label: { display: "block", fontSize: 12, fontWeight: 600, color: "#475569", marginBottom: 6 },
  input: { width: "100%", padding: "8px 12px", border: "1px solid #CBD5E1", borderRadius: 6, fontSize: 13, boxSizing: "border-box" },
  btn: { padding: "8px 16px", background: "#0F6E56", color: "#fff", border: "none", borderRadius: 6, fontWeight: 600, cursor: "pointer", fontSize: 13 },
  tabs: { display: "flex", gap: 12, marginBottom: 16 },
  tabBtn: (active) => ({
    padding: "6px 12px",
    background: active ? "#E1F5EE" : "#F1F5F9",
    color: active ? "#0F6E56" : "#64748B",
    border: "none",
    borderRadius: 4,
    fontSize: 12,
    fontWeight: 600,
    cursor: "pointer"
  })
};

const BRUKER_STRAINS = [
  "Escherichia coli ATCC 25922",
  "Pseudomonas aeruginosa ATCC 27853",
  "Staphylococcus aureus ATCC 25923",
  "Enterococcus faecalis ATCC 29212",
  "Klebsiella pneumoniae ATCC 700603",
  "Proteus mirabilis ATCC 29906",
  "Candida albicans ATCC 90028" // simplified list for mock
];

export default function MaldiTofQC() {
  const { name } = useAuth();
  const [scheduleType, setScheduleType] = useState("Daily"); // Daily, Weekly
  
  const [qcData, setQcData] = useState({
    date: new Date().toISOString().split("T")[0],
    instrument: "Bruker Microflex LT",
    operator: name || "Technician",
    calibration: "Pass",
    strain: "Escherichia coli ATCC 25922",
    score: "",
    expected: "Escherichia coli",
    actual: ""
  });

  const getStatus = (score) => {
    if (!score) return "N/A";
    const val = parseFloat(score);
    if (val >= 2.00) return "✅ High Confidence Identification";
    if (val >= 1.70) return "⚠️ Low Confidence Identification";
    return "❌ No Reliable Identification";
  };

  const handleSave = () => {
    alert(`Saved ${scheduleType} MALDI-TOF QC record.`);
  };

  return (
    <div style={S.card}>
      <div style={S.header}>
        <h3 style={S.title}>MALDI-TOF Identification QC</h3>
      </div>

      <div style={S.tabs}>
        <button style={S.tabBtn(scheduleType === "Daily")} onClick={() => {
          setScheduleType("Daily");
          setQcData({...qcData, strain: "Escherichia coli ATCC 25922", expected: "Escherichia coli"});
        }}>Daily QC (E. coli)</button>
        <button style={S.tabBtn(scheduleType === "Weekly")} onClick={() => {
          setScheduleType("Weekly");
          setQcData({...qcData, strain: BRUKER_STRAINS[0], expected: "Escherichia coli"});
        }}>Weekly QC (Bruker Panel)</button>
      </div>

      <div style={S.grid}>
        <div>
          <label style={S.label}>Date</label>
          <input style={S.input} type="date" value={qcData.date} onChange={e => setQcData({...qcData, date: e.target.value})} />
        </div>
        <div>
          <label style={S.label}>Instrument</label>
          <input style={S.input} type="text" value={qcData.instrument} readOnly style={{...S.input, background: "#F1F5F9"}} />
        </div>
        
        <div>
          <label style={S.label}>Calibration Status (BTS)</label>
          <select style={S.input} value={qcData.calibration} onChange={e => setQcData({...qcData, calibration: e.target.value})}>
            <option value="Pass">Pass</option>
            <option value="Fail">Fail</option>
          </select>
        </div>
        <div>
          <label style={S.label}>Control Strain</label>
          {scheduleType === "Daily" ? (
            <input style={{...S.input, background: "#F1F5F9"}} type="text" value={qcData.strain} readOnly />
          ) : (
            <select style={S.input} value={qcData.strain} onChange={e => {
              const strainName = e.target.value.split(" ")[0] + " " + e.target.value.split(" ")[1];
              setQcData({...qcData, strain: e.target.value, expected: strainName});
            }}>
              {BRUKER_STRAINS.map(s => <option key={s} value={s}>{s}</option>)}
            </select>
          )}
        </div>

        <div>
          <label style={S.label}>Confidence Score (0.00 - 3.00)</label>
          <input style={S.input} type="number" step="0.01" min="0" max="3" placeholder="e.g. 2.34" value={qcData.score} onChange={e => setQcData({...qcData, score: e.target.value})} />
        </div>
        <div>
          <label style={S.label}>Actual Identification</label>
          <input style={S.input} type="text" placeholder={`Expected: ${qcData.expected}`} value={qcData.actual} onChange={e => setQcData({...qcData, actual: e.target.value})} />
        </div>

        <div style={{ gridColumn: "1 / -1" }}>
          <label style={S.label}>System Interpretation</label>
          <div style={{ padding: 12, background: "#F8FAFC", borderRadius: 6, border: "1px solid #E2E8F0", fontSize: 13, fontWeight: 600 }}>
            {getStatus(qcData.score)}
          </div>
        </div>
      </div>

      <button style={S.btn} onClick={handleSave}>Save QC Result</button>
    </div>
  );
}
