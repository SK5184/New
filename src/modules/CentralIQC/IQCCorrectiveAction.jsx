import React, { useState, useEffect } from "react";
import { db } from "../../firebase";
import { collection, getDocs, doc, updateDoc, query, where, orderBy } from "firebase/firestore";

const ROOT_CAUSES = [
  "Reagent deterioration / expired",
  "Calibration issue / Shift",
  "Instrument malfunction",
  "QC material deterioration / improper storage",
  "Operator error / Pipetting issue",
  "Environmental conditions (Temp/Humidity)",
  "Water quality / contamination"
];

const S = {
  card: { background: "#fff", border: "1px solid #E2E8F0", borderRadius: 8, padding: 20, marginBottom: 20 },
  cardTitle: { fontSize: 16, fontWeight: 700, color: "#1E293B", marginBottom: 16, borderBottom: "1px solid #E2E8F0", paddingBottom: 8 },
  label: { fontSize: 12, fontWeight: 600, color: "#475569", display: "block", marginBottom: 6 },
  inp: { padding: "8px 12px", border: "1px solid #CBD5E1", borderRadius: 6, fontSize: 13, background: "#F8FAFC", color: "#1E293B", width: "100%", boxSizing: "border-box", outline: "none", marginBottom: 12 },
  btn: (bg = "#0F6E56") => ({ padding: "8px 16px", background: bg, color: "#FFF", border: "none", borderRadius: 6, fontSize: 13, fontWeight: 600, cursor: "pointer", transition: "opacity 0.2s" }),
  badge: (status) => ({
    display: "inline-block", padding: "4px 8px", borderRadius: 4, fontSize: 11, fontWeight: 700,
    background: status === "Open" ? "#FEE2E2" : "#DCFCE7",
    color: status === "Open" ? "#B91C1C" : "#15803D"
  })
};

export default function IQCCorrectiveAction({ department }) {
  const [rejects, setRejects] = useState([]);
  const [loading, setLoading] = useState(false);
  const [editingId, setEditingId] = useState(null);
  
  const [capaForm, setCapaForm] = useState({
    rootCause: ROOT_CAUSES[0],
    correctiveAction: "",
    preventiveAction: ""
  });

  const loadRejects = async () => {
    setLoading(true);
    try {
      const q = query(collection(db, "iqcResults"), where("department", "==", department), where("overallStatus", "==", "Reject"), orderBy("createdAt", "desc"));
      const snap = await getDocs(q);
      setRejects(snap.docs.map(d => ({ id: d.id, ...d.data() })));
    } catch (err) {
      console.error(err);
    }
    setLoading(false);
  };

  useEffect(() => { loadRejects(); }, [department]);

  const handleSubmitCapa = async (id) => {
    try {
      await updateDoc(doc(db, "iqcResults", id), {
        capaStatus: "Closed",
        rootCause: capaForm.rootCause,
        correctiveAction: capaForm.correctiveAction,
        preventiveAction: capaForm.preventiveAction,
        capaClosedAt: new Date().toISOString(),
        capaClosedBy: "Authorized Supervisor"
      });
      alert("CAPA documented and closed successfully.");
      setEditingId(null);
      loadRejects();
    } catch (err) {
      console.error(err);
      alert("Failed to save CAPA.");
    }
  };

  return (
    <div>
      <div style={S.card}>
        <div style={S.cardTitle}>Corrective & Preventive Action (CAPA) Workflow - NABL 112</div>
        <p style={{ fontSize: 13, color: "#64748B", marginBottom: 20 }}>
          Any IQC run generating a "Reject" status (e.g., 1_3s, 2_2s, R_4s violation) automatically creates an open ticket here.
        </p>

        {loading && <p>Loading outliers...</p>}
        {rejects.length === 0 && !loading && (
          <div style={{ padding: 24, background: "#F1F5F9", textAlign: "center", borderRadius: 8, color: "#475569" }}>
            No pending or historical IQC rejections found for {department}.
          </div>
        )}

        {rejects.map(r => {
          const isOpen = r.capaStatus !== "Closed";
          return (
            <div key={r.id} style={{ background: isOpen ? "#FFF" : "#F8FAFC", border: isOpen ? "1px solid #FCA5A5" : "1px solid #E2E8F0", borderRadius: 8, padding: 16, marginBottom: 16 }}>
              <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 12 }}>
                <div>
                  <h4 style={{ margin: "0 0 4px 0", color: "#0F172A" }}>{r.parameter} ({r.instrument})</h4>
                  <span style={{ fontSize: 12, color: "#64748B" }}>Run Date: {new Date(r.createdAt).toLocaleString()} | Operator: {r.operator}</span>
                </div>
                <span style={S.badge(isOpen ? "Open" : "Closed")}>
                  {isOpen ? "CAPA Required" : "CAPA Closed"}
                </span>
              </div>

              {/* Display Violations */}
              <div style={{ background: "#FEE2E2", padding: 12, borderRadius: 6, marginBottom: 16 }}>
                 <span style={{ fontSize: 12, fontWeight: 700, color: "#B91C1C", display: "block", marginBottom: 4 }}>Outlier Reasons:</span>
                 {Object.keys(r.results).map(lvlIdx => {
                    const res = r.results[lvlIdx];
                    if (res.status === "Reject" && res.violations) {
                      return res.violations.map((v, i) => (
                        <div key={`${lvlIdx}-${i}`} style={{ fontSize: 12, color: "#991B1B" }}>
                          • Level {parseInt(lvlIdx)+1}: {v.rule} ({v.desc})
                        </div>
                      ));
                    }
                    return null;
                 })}
              </div>

              {isOpen ? (
                editingId === r.id ? (
                  <div style={{ marginTop: 16, borderTop: "1px solid #E2E8F0", paddingTop: 16 }}>
                    <label style={S.label}>Root Cause Category *</label>
                    <select style={S.inp} value={capaForm.rootCause} onChange={e => setCapaForm({...capaForm, rootCause: e.target.value})}>
                      {ROOT_CAUSES.map(c => <option key={c}>{c}</option>)}
                    </select>

                    <label style={S.label}>Immediate Corrective Action Taken *</label>
                    <textarea style={{...S.inp, height: 60}} value={capaForm.correctiveAction} onChange={e => setCapaForm({...capaForm, correctiveAction: e.target.value})} placeholder="e.g. Recalibrated instrument and repeated QC..." required />

                    <label style={S.label}>Preventive Action (Optional)</label>
                    <textarea style={{...S.inp, height: 60}} value={capaForm.preventiveAction} onChange={e => setCapaForm({...capaForm, preventiveAction: e.target.value})} placeholder="e.g. Schedule earlier maintenance cycle..." />

                    <div style={{ display: "flex", gap: 12 }}>
                      <button onClick={() => handleSubmitCapa(r.id)} style={S.btn("#0F6E56")}>Authorize & Close CAPA</button>
                      <button onClick={() => setEditingId(null)} style={S.btn("#94A3B8")}>Cancel</button>
                    </div>
                  </div>
                ) : (
                  <button onClick={() => setEditingId(r.id)} style={S.btn("#EF4444")}>Document CAPA</button>
                )
              ) : (
                <div style={{ background: "#F1F5F9", padding: 12, borderRadius: 6 }}>
                  <div style={{ fontSize: 12, marginBottom: 4 }}><strong>Root Cause:</strong> {r.rootCause}</div>
                  <div style={{ fontSize: 12, marginBottom: 4 }}><strong>Corrective Action:</strong> {r.correctiveAction}</div>
                  {r.preventiveAction && <div style={{ fontSize: 12, marginBottom: 4 }}><strong>Preventive Action:</strong> {r.preventiveAction}</div>}
                  <div style={{ fontSize: 11, color: "#64748B", marginTop: 8 }}>Closed by: {r.capaClosedBy} on {new Date(r.capaClosedAt).toLocaleString()}</div>
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
