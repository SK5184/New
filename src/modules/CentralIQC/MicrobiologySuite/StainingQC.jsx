import React, { useState } from "react";
import { useAuth } from "../../../context/AuthContext";

const S = {
  grid: { display: "grid", gridTemplateColumns: "1fr 3fr", gap: 20 },
  card: { background: "#fff", border: "1px solid #E2E8F0", borderRadius: 8, padding: 20 },
  title: { fontSize: 16, fontWeight: 700, margin: "0 0 16px 0", color: "#0F172A" },
  stainList: { listStyle: "none", margin: 0, padding: 0, display: "flex", flexDirection: "column", gap: 8 },
  stainBtn: (active) => ({
    padding: "10px 16px",
    background: active ? "#E1F5EE" : "#F8FAFC",
    color: active ? "#0F6E56" : "#475569",
    border: active ? "1px solid #0F6E56" : "1px solid #E2E8F0",
    borderRadius: 6,
    cursor: "pointer",
    textAlign: "left",
    fontWeight: active ? 600 : 500,
    fontSize: 13
  }),
  formGrid: { display: "grid", gridTemplateColumns: "1fr 1fr", gap: 16 },
  label: { display: "block", fontSize: 12, fontWeight: 600, color: "#475569", marginBottom: 6 },
  input: { width: "100%", padding: "8px 12px", border: "1px solid #CBD5E1", borderRadius: 6, fontSize: 13, boxSizing: "border-box" },
  btn: { padding: "8px 16px", background: "#0F6E56", color: "#fff", border: "none", borderRadius: 6, fontWeight: 600, cursor: "pointer", fontSize: 13, marginTop: 16 }
};

const STAINS = [
  "Gram Stain",
  "Acid Fast Stain (ZN)",
  "Albert Stain",
  "Ponder Stain",
  "Lactophenol Cotton Blue",
  "India Ink",
  "Giemsa Stain",
  "KOH Preparation"
];

export default function StainingQC() {
  const { name } = useAuth();
  const [activeStain, setActiveStain] = useState(STAINS[0]);
  const [qcData, setQcData] = useState({
    batchNo: "", preparationDate: "", expiryDate: "", qcOrganism: "",
    expectedResult: "", actualResult: "", status: "Pass"
  });

  const handleSave = () => {
    alert(`Saved QC for ${activeStain}`);
    // Reset or append to list (mock functionality)
  };

  return (
    <div style={S.grid}>
      <div style={S.card}>
        <h3 style={S.title}>Staining Methods</h3>
        <ul style={S.stainList}>
          {STAINS.map(stain => (
            <li key={stain}>
              <button style={S.stainBtn(activeStain === stain)} onClick={() => setActiveStain(stain)}>
                {stain}
              </button>
            </li>
          ))}
        </ul>
      </div>

      <div style={S.card}>
        <h3 style={S.title}>{activeStain} - Quality Control Log</h3>
        
        <div style={S.formGrid}>
          <div>
            <label style={S.label}>Date of QC</label>
            <input style={S.input} type="date" defaultValue={new Date().toISOString().split("T")[0]} />
          </div>
          <div>
            <label style={S.label}>Batch Number</label>
            <input style={S.input} type="text" placeholder="e.g. BATCH-092" value={qcData.batchNo} onChange={e => setQcData({...qcData, batchNo: e.target.value})} />
          </div>
          
          <div>
            <label style={S.label}>Preparation Date</label>
            <input style={S.input} type="date" value={qcData.preparationDate} onChange={e => setQcData({...qcData, preparationDate: e.target.value})} />
          </div>
          <div>
            <label style={S.label}>Expiry Date</label>
            <input style={S.input} type="date" value={qcData.expiryDate} onChange={e => setQcData({...qcData, expiryDate: e.target.value})} />
          </div>
          
          <div>
            <label style={S.label}>Control Organism</label>
            <input style={S.input} type="text" placeholder="e.g. S. aureus / E. coli" value={qcData.qcOrganism} onChange={e => setQcData({...qcData, qcOrganism: e.target.value})} />
          </div>
          <div>
            <label style={S.label}>Result Status</label>
            <select style={S.input} value={qcData.status} onChange={e => setQcData({...qcData, status: e.target.value})}>
              <option value="Pass">✅ Pass</option>
              <option value="Fail">❌ Fail (Triggers CAPA)</option>
            </select>
          </div>

          <div style={{ gridColumn: "1 / -1" }}>
            <label style={S.label}>Expected vs Actual Result Observations</label>
            <textarea style={{...S.input, minHeight: 60}} placeholder="Describe expected color/morphology vs what was observed" value={qcData.actualResult} onChange={e => setQcData({...qcData, actualResult: e.target.value})} />
          </div>

          <div>
            <label style={S.label}>Microscopist</label>
            <input style={S.input} type="text" value={name || "Technician"} readOnly style={{...S.input, background: "#F1F5F9"}} />
          </div>
          <div>
            <label style={S.label}>Attach Image</label>
            <input style={S.input} type="file" accept="image/*" />
          </div>
        </div>

        <button style={S.btn} onClick={handleSave}>Save QC Record</button>
      </div>
    </div>
  );
}
