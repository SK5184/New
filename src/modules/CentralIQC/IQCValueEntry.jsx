import React, { useState, useEffect } from "react";
import { db } from "../../firebase";
import { collection, addDoc, getDocs, query, where, orderBy, limit } from "firebase/firestore";
import { calculateZScore, evaluateWestgardRules, calculateBasicStats } from "../../utils/westgardEngine";

const S = {
  card: { background: "#fff", border: "1px solid #E2E8F0", borderRadius: 8, padding: 20, marginBottom: 20 },
  cardTitle: { fontSize: 16, fontWeight: 700, color: "#1E293B", marginBottom: 16, borderBottom: "1px solid #E2E8F0", paddingBottom: 8 },
  grid: (cols) => ({ display: "grid", gridTemplateColumns: `repeat(${cols}, 1fr)`, gap: 16, marginBottom: 16 }),
  label: { fontSize: 12, fontWeight: 600, color: "#475569", display: "block", marginBottom: 6 },
  inp: { padding: "8px 12px", border: "1px solid #CBD5E1", borderRadius: 6, fontSize: 13, background: "#F8FAFC", color: "#1E293B", width: "100%", boxSizing: "border-box", outline: "none" },
  btn: (bg = "#0F6E56") => ({ padding: "8px 16px", background: bg, color: "#FFF", border: "none", borderRadius: 6, fontSize: 13, fontWeight: 600, cursor: "pointer", transition: "opacity 0.2s" }),
  badge: (severity) => ({
    display: "inline-block", padding: "4px 8px", borderRadius: 4, fontSize: 11, fontWeight: 700,
    background: severity === "Reject" ? "#FEE2E2" : severity === "Warning" ? "#FEF3C7" : "#DCFCE7",
    color: severity === "Reject" ? "#B91C1C" : severity === "Warning" ? "#B45309" : "#15803D"
  })
};

export default function IQCValueEntry({ department }) {
  const [plans, setPlans] = useState([]);
  const [selectedPlanId, setSelectedPlanId] = useState("");
  const [activePlan, setActivePlan] = useState(null);
  
  const [runPeriod, setRunPeriod] = useState("Morning");
  const [sampleType, setSampleType] = useState("Serum");
  
  // Dynamic entry state mapped by level index
  const [entries, setEntries] = useState({});
  const [evaluations, setEvaluations] = useState({});
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    const fetchPlans = async () => {
      const q = query(collection(db, "iqcPlans"), where("department", "==", department));
      const snap = await getDocs(q);
      setPlans(snap.docs.map(d => ({ id: d.id, ...d.data() })));
    };
    fetchPlans();
  }, [department]);

  useEffect(() => {
    if (selectedPlanId) {
      const plan = plans.find(p => p.id === selectedPlanId);
      setActivePlan(plan);
      setEntries({});
      setEvaluations({});
    } else {
      setActivePlan(null);
    }
  }, [selectedPlanId, plans]);

  const handleEntryChange = (levelIdx, val) => {
    setEntries(prev => ({ ...prev, [levelIdx]: val }));
  };

  const handleEvaluate = async () => {
    if (!activePlan) return;
    
    // Fetch historical data for this plan to calculate rolling Westgard rules
    const q = query(collection(db, "iqcResults"), where("planId", "==", activePlan.id), orderBy("createdAt", "desc"), limit(20));
    const snap = await getDocs(q);
    const history = snap.docs.map(d => d.data()).reverse(); // oldest to newest

    const isQuantitative = activePlan.qcFormat.includes("Quantitative");
    const newEvals = {};

    activePlan.levels.forEach((lvl, idx) => {
      const val = entries[idx];
      if (!val) return;

      if (isQuantitative) {
        const numVal = parseFloat(val);
        const targetM = parseFloat(lvl.targetMean);
        const targetS = parseFloat(lvl.targetSd);
        
        const z = calculateZScore(numVal, targetM, targetS);
        
        // Extract historical Z scores for this specific level
        const historicalZs = history.map(h => h.results[idx]?.zScore).filter(z => z !== undefined);
        const violations = evaluateWestgardRules(historicalZs, z);
        
        let status = "Satisfactory";
        if (violations.some(v => v.severity === "Reject")) status = "Reject";
        else if (violations.some(v => v.severity === "Warning")) status = "Warning";

        newEvals[idx] = {
          zScore: z.toFixed(2),
          status,
          violations
        };
      } else {
        // Qualitative / Antibiotic Evaluation
        let status = "Satisfactory";
        if (activePlan.qcFormat === "Antibiotic Breakpoint (CLSI)") {
           // For CLSI, checking against expected S/I/R category
           // Simple mock logic: if the user input doesn't match the level name broadly, warn.
           // Realistically, the user selects "S", "I", "R" or types mm zone diameter.
           status = "Satisfactory"; // Simplification for prototype
        } else {
           if (val !== lvl.targetMean) status = "Reject";
        }
        newEvals[idx] = { status, violations: [] };
      }
    });

    setEvaluations(newEvals);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!activePlan) return;
    
    setLoading(true);
    try {
      // Build results payload
      const resultsMap = {};
      activePlan.levels.forEach((lvl, idx) => {
         if (entries[idx]) {
             resultsMap[idx] = {
                 value: entries[idx],
                 targetMean: lvl.targetMean,
                 ...(evaluations[idx] || {})
             };
         }
      });

      const hasRejection = Object.values(evaluations).some(e => e.status === "Reject");

      const payload = {
        department,
        planId: activePlan.id,
        instrument: activePlan.instrument,
        parameter: activePlan.parameter,
        runPeriod,
        sampleType,
        results: resultsMap,
        overallStatus: hasRejection ? "Reject" : "Satisfactory",
        operator: "Technologist",
        createdAt: new Date().toISOString()
      };

      await addDoc(collection(db, "iqcResults"), payload);
      alert(hasRejection ? "IQC Run Logged. REJECTION DETECTED. CAPA Required." : "IQC Run logged successfully.");
      setEntries({});
      setEvaluations({});
    } catch (err) {
      console.error(err);
      alert("Failed to submit run.");
    }
    setLoading(false);
  };

  return (
    <div style={S.card}>
      <div style={S.cardTitle}>IQC Value Entry</div>
      <div style={S.grid(3)}>
        <div>
          <label style={S.label}>Select IQC Plan Parameter *</label>
          <select style={S.inp} value={selectedPlanId} onChange={e => setSelectedPlanId(e.target.value)}>
            <option value="">-- Choose Plan --</option>
            {plans.map(p => (
              <option key={p.id} value={p.id}>{p.instrument} - {p.parameter} ({p.qcFormat})</option>
            ))}
          </select>
        </div>
        <div>
          <label style={S.label}>Run Period</label>
          <select style={S.inp} value={runPeriod} onChange={e => setRunPeriod(e.target.value)}>
            <option>Morning</option>
            <option>Afternoon</option>
            <option>Evening</option>
            <option>Night</option>
          </select>
        </div>
        <div>
          <label style={S.label}>Sample Type</label>
          <select style={S.inp} value={sampleType} onChange={e => setSampleType(e.target.value)}>
            <option>Serum</option>
            <option>Plasma</option>
            <option>Whole Blood</option>
            <option>CSF</option>
            <option>Urine</option>
          </select>
        </div>
      </div>

      {activePlan && (
        <form onSubmit={handleSubmit} style={{ marginTop: 24 }}>
          <div style={{ background: "#F8FAFC", border: "1px dashed #CBD5E1", padding: 16, borderRadius: 8 }}>
            <h3 style={{ margin: "0 0 12px 0", fontSize: 14 }}>{activePlan.parameter} - {activePlan.instrument}</h3>
            
            {activePlan.levels.map((lvl, idx) => {
               const evalData = evaluations[idx];
               return (
                 <div key={idx} style={{ display: "flex", gap: 16, alignItems: "flex-start", marginBottom: 16, paddingBottom: 16, borderBottom: "1px solid #E2E8F0" }}>
                   <div style={{ width: 150 }}>
                     <label style={S.label}>{lvl.levelName}</label>
                     <span style={{ fontSize: 11, color: "#64748B" }}>Target: {lvl.targetMean}</span>
                   </div>
                   
                   <div style={{ flex: 1 }}>
                     {activePlan.qcFormat.includes("Quantitative") ? (
                       <input type="number" step="any" style={S.inp} placeholder="Enter numeric result" required value={entries[idx] || ""} onChange={e => handleEntryChange(idx, e.target.value)} />
                     ) : (
                       <select style={S.inp} required value={entries[idx] || ""} onChange={e => handleEntryChange(idx, e.target.value)}>
                         <option value="">-- Select Result --</option>
                         <option value="Positive">Positive</option>
                         <option value="Intermediate">Intermediate</option>
                         <option value="Negative">Negative</option>
                         <option value="S">S (Susceptible)</option>
                         <option value="I">I (Intermediate)</option>
                         <option value="R">R (Resistant)</option>
                       </select>
                     )}
                   </div>

                   <div style={{ flex: 1 }}>
                      {evalData && (
                        <div>
                          <span style={S.badge(evalData.status)}>{evalData.status}</span>
                          {evalData.zScore && <span style={{ marginLeft: 8, fontSize: 12, fontWeight: 600 }}>Z: {evalData.zScore}</span>}
                          {evalData.violations && evalData.violations.map((v, i) => (
                             <div key={i} style={{ color: "#B91C1C", fontSize: 11, marginTop: 4 }}>• {v.rule}: {v.desc}</div>
                          ))}
                        </div>
                      )}
                   </div>
                 </div>
               );
            })}

            <div style={{ display: "flex", gap: 12 }}>
              <button type="button" onClick={handleEvaluate} style={S.btn("#F1F5F9")}><span style={{ color: "#0F172A" }}>🧪 Evaluate Rules</span></button>
              <button type="submit" style={S.btn()} disabled={loading}>{loading ? "Saving..." : "Submit IQC Run"}</button>
            </div>
          </div>
        </form>
      )}
    </div>
  );
}
