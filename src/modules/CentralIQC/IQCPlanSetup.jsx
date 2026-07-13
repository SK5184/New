import React, { useState, useEffect } from "react";
import { db } from "../../firebase";
import { collection, addDoc, getDocs, query, where, deleteDoc, doc } from "firebase/firestore";

const QC_FORMATS = [
  "Quantitative (3 Level)",
  "Quantitative (2 Level)",
  "Qualitative (Pos/Int/Neg)",
  "Qualitative (Pos/Neg)",
  "Microbiology (2 Pos, 1 Neg)",
  "Antibiotic Breakpoint (CLSI)"
];

const S = {
  card: { background: "#fff", border: "1px solid #E2E8F0", borderRadius: 8, padding: 20, marginBottom: 20 },
  cardTitle: { fontSize: 16, fontWeight: 700, color: "#1E293B", marginBottom: 16, borderBottom: "1px solid #E2E8F0", paddingBottom: 8 },
  grid: (cols) => ({ display: "grid", gridTemplateColumns: `repeat(${cols}, 1fr)`, gap: 16, marginBottom: 16 }),
  label: { fontSize: 12, fontWeight: 600, color: "#475569", display: "block", marginBottom: 6 },
  inp: { padding: "8px 12px", border: "1px solid #CBD5E1", borderRadius: 6, fontSize: 13, background: "#F8FAFC", color: "#1E293B", width: "100%", boxSizing: "border-box", outline: "none" },
  btn: (bg = "#0F6E56") => ({ padding: "8px 16px", background: bg, color: "#FFF", border: "none", borderRadius: 6, fontSize: 13, fontWeight: 600, cursor: "pointer", transition: "opacity 0.2s" }),
  table: { width: "100%", borderCollapse: "collapse", fontSize: 13 },
  th: { background: "#F1F5F9", padding: "10px 14px", textAlign: "left", fontWeight: 600, color: "#475569", borderBottom: "2px solid #E2E8F0" },
  td: { padding: "10px 14px", borderBottom: "1px solid #E2E8F0", color: "#334155" }
};

export default function IQCPlanSetup({ department }) {
  const [plans, setPlans] = useState([]);
  const [loading, setLoading] = useState(false);
  const [form, setForm] = useState({
    instrument: "",
    parameter: "",
    qcMaterial: "",
    manufacturer: "",
    lotNumber: "",
    expiryDate: "",
    qcFormat: QC_FORMATS[0],
    frequency: "Daily",
    levels: [{ levelName: "Level 1", targetMean: "", targetSd: "" }]
  });

  const loadPlans = async () => {
    setLoading(true);
    try {
      const q = query(collection(db, "iqcPlans"), where("department", "==", department));
      const snap = await getDocs(q);
      const data = snap.docs.map(d => ({ id: d.id, ...d.data() }));
      setPlans(data);
    } catch (err) {
      console.error(err);
    }
    setLoading(false);
  };

  useEffect(() => { loadPlans(); }, [department]);

  const handleFormatChange = (format) => {
    let newLevels = [];
    if (format.includes("3 Level")) {
      newLevels = [
        { levelName: "Level 1", targetMean: "", targetSd: "" },
        { levelName: "Level 2", targetMean: "", targetSd: "" },
        { levelName: "Level 3", targetMean: "", targetSd: "" }
      ];
    } else if (format.includes("2 Level")) {
      newLevels = [
        { levelName: "Level 1", targetMean: "", targetSd: "" },
        { levelName: "Level 2", targetMean: "", targetSd: "" }
      ];
    } else if (format === "Qualitative (Pos/Int/Neg)") {
      newLevels = [
        { levelName: "Positive Control", targetMean: "Positive", targetSd: "N/A" },
        { levelName: "Intermediate Control", targetMean: "Intermediate", targetSd: "N/A" },
        { levelName: "Negative Control", targetMean: "Negative", targetSd: "N/A" }
      ];
    } else if (format === "Qualitative (Pos/Neg)") {
      newLevels = [
        { levelName: "Positive Control", targetMean: "Positive", targetSd: "N/A" },
        { levelName: "Negative Control", targetMean: "Negative", targetSd: "N/A" }
      ];
    } else if (format === "Microbiology (2 Pos, 1 Neg)") {
      newLevels = [
        { levelName: "Positive Control 1", targetMean: "Positive", targetSd: "N/A" },
        { levelName: "Positive Control 2", targetMean: "Positive", targetSd: "N/A" },
        { levelName: "Negative Control", targetMean: "Negative", targetSd: "N/A" }
      ];
    } else if (format === "Antibiotic Breakpoint (CLSI)") {
      newLevels = [
        { levelName: "S (Susceptible)", targetMean: "≥ 15mm", targetSd: "N/A" },
        { levelName: "I (Intermediate)", targetMean: "11-14mm", targetSd: "N/A" },
        { levelName: "R (Resistant)", targetMean: "≤ 10mm", targetSd: "N/A" }
      ];
    }

    setForm(prev => ({ ...prev, qcFormat: format, levels: newLevels }));
  };

  const handleLevelChange = (index, field, value) => {
    const updated = [...form.levels];
    updated[index][field] = value;
    setForm(prev => ({ ...prev, levels: updated }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    try {
      const payload = { ...form, department, createdAt: new Date().toISOString() };
      await addDoc(collection(db, "iqcPlans"), payload);
      alert("IQC Plan successfully registered.");
      setForm({ ...form, parameter: "", lotNumber: "" }); // Reset some fields
      loadPlans();
    } catch (err) {
      console.error(err);
      alert("Failed to save plan.");
    }
  };

  const handleDelete = async (id) => {
    if(window.confirm("Are you sure you want to delete this IQC Plan?")) {
      await deleteDoc(doc(db, "iqcPlans", id));
      loadPlans();
    }
  };

  return (
    <div>
      <div style={S.card}>
        <div style={S.cardTitle}>Register New IQC Plan Parameter</div>
        <form onSubmit={handleSubmit}>
          <div style={S.grid(4)}>
            <div>
              <label style={S.label}>Instrument / Analyzer *</label>
              <input style={S.inp} value={form.instrument} onChange={e => setForm({...form, instrument: e.target.value})} required placeholder="e.g. Cobas 6000" />
            </div>
            <div>
              <label style={S.label}>Test Parameter *</label>
              <input style={S.inp} value={form.parameter} onChange={e => setForm({...form, parameter: e.target.value})} required placeholder="e.g. Glucose" />
            </div>
            <div>
              <label style={S.label}>QC Material Name *</label>
              <input style={S.inp} value={form.qcMaterial} onChange={e => setForm({...form, qcMaterial: e.target.value})} required placeholder="e.g. PreciControl ClinChem" />
            </div>
            <div>
              <label style={S.label}>Manufacturer</label>
              <input style={S.inp} value={form.manufacturer} onChange={e => setForm({...form, manufacturer: e.target.value})} placeholder="e.g. Roche" />
            </div>
          </div>
          
          <div style={S.grid(4)}>
            <div>
              <label style={S.label}>Lot Number *</label>
              <input style={S.inp} value={form.lotNumber} onChange={e => setForm({...form, lotNumber: e.target.value})} required />
            </div>
            <div>
              <label style={S.label}>Expiry Date *</label>
              <input type="date" style={S.inp} value={form.expiryDate} onChange={e => setForm({...form, expiryDate: e.target.value})} required />
            </div>
            <div>
              <label style={S.label}>QC Format Type *</label>
              <select style={S.inp} value={form.qcFormat} onChange={e => handleFormatChange(e.target.value)}>
                {QC_FORMATS.map(f => <option key={f}>{f}</option>)}
              </select>
            </div>
            <div>
              <label style={S.label}>Frequency</label>
              <select style={S.inp} value={form.frequency} onChange={e => setForm({...form, frequency: e.target.value})}>
                <option>Daily</option>
                <option>Per Shift (8 hours)</option>
                <option>Weekly</option>
                <option>Monthly</option>
              </select>
            </div>
          </div>

          <div style={{ background: "#F1F5F9", padding: 16, borderRadius: 8, marginBottom: 16 }}>
            <h4 style={{ margin: "0 0 12px 0", fontSize: 13, color: "#1E293B" }}>Level Configurations</h4>
            {form.levels.map((lvl, idx) => (
              <div key={idx} style={{ ...S.grid(3), marginBottom: 8 }}>
                <div>
                  <label style={S.label}>Level Indicator</label>
                  <input style={S.inp} value={lvl.levelName} readOnly disabled />
                </div>
                <div>
                  <label style={S.label}>Target Mean / Expected Result</label>
                  <input style={S.inp} value={lvl.targetMean} onChange={e => handleLevelChange(idx, "targetMean", e.target.value)} required />
                </div>
                <div>
                  <label style={S.label}>Target SD (if applicable)</label>
                  <input style={S.inp} value={lvl.targetSd} onChange={e => handleLevelChange(idx, "targetSd", e.target.value)} placeholder="Leave N/A for qualitative" />
                </div>
              </div>
            ))}
          </div>

          <button type="submit" style={S.btn()}>Save IQC Plan</button>
        </form>
      </div>

      <div style={S.card}>
        <div style={S.cardTitle}>Active IQC Plans for {department}</div>
        <table style={S.table}>
          <thead>
            <tr>
              <th style={S.th}>Instrument</th>
              <th style={S.th}>Parameter</th>
              <th style={S.th}>Format</th>
              <th style={S.th}>Lot No</th>
              <th style={S.th}>Expiry</th>
              <th style={S.th}>Levels</th>
              <th style={S.th}>Action</th>
            </tr>
          </thead>
          <tbody>
            {plans.map(p => (
              <tr key={p.id}>
                <td style={S.td}>{p.instrument}</td>
                <td style={{ ...S.td, fontWeight: 600 }}>{p.parameter}</td>
                <td style={S.td}>{p.qcFormat}</td>
                <td style={S.td}>{p.lotNumber}</td>
                <td style={S.td}>{p.expiryDate}</td>
                <td style={S.td}>{p.levels.length} Levels</td>
                <td style={S.td}>
                  <button onClick={() => handleDelete(p.id)} style={S.btn("#EF4444")}>Remove</button>
                </td>
              </tr>
            ))}
            {plans.length === 0 && <tr><td colSpan="7" style={{ textAlign: "center", padding: 20 }}>No plans registered.</td></tr>}
          </tbody>
        </table>
      </div>
    </div>
  );
}
