import React, { useState, useEffect } from "react";
import { getStrainsForPlatform, getPanelForPlatformAndStrain, verifyQcResult } from "./utils/CLSIVerificationEngine";
import { triggerCapa } from "./utils/QCRulesAndCAPA";

const S = {
  card: { background: "#fff", border: "1px solid #E2E8F0", borderRadius: 8, padding: 20 },
  header: { display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 20 },
  title: { fontSize: 16, fontWeight: 700, margin: 0, color: "#0F172A" },
  grid: { display: "grid", gridTemplateColumns: "1fr 1fr", gap: 16, marginBottom: 20 },
  label: { display: "block", fontSize: 12, fontWeight: 600, color: "#475569", marginBottom: 6 },
  input: { width: "100%", padding: "8px 12px", border: "1px solid #CBD5E1", borderRadius: 6, fontSize: 13, boxSizing: "border-box" },
  btn: { padding: "8px 16px", background: "#0F6E56", color: "#fff", border: "none", borderRadius: 6, fontWeight: 600, cursor: "pointer", fontSize: 13, display: "flex", alignItems: "center", gap: 6 },
  btnSecondary: { padding: "8px 16px", background: "#F1F5F9", color: "#475569", border: "1px solid #CBD5E1", borderRadius: 6, fontWeight: 600, cursor: "pointer", fontSize: 13 },
  table: { width: "100%", borderCollapse: "collapse", fontSize: 13, marginTop: 16 },
  th: { padding: "10px 12px", textAlign: "left", background: "#F8FAFC", borderBottom: "1px solid #E2E8F0", color: "#475569", fontWeight: 600 },
  td: { padding: "10px 12px", borderBottom: "1px solid #F1F5F9", color: "#1E293B" },
  badge: (status) => ({
    padding: "4px 8px", borderRadius: 4, fontSize: 11, fontWeight: 600,
    background: status === "Pass" ? "#DCFCE7" : status === "Fail" ? "#FEE2E2" : "#F1F5F9",
    color: status === "Pass" ? "#166534" : status === "Fail" ? "#991B1B" : "#475569",
    display: "inline-block"
  }),
  resultBox: { padding: 12, background: "#F8FAFC", border: "1px solid #E2E8F0", borderRadius: 6, marginTop: 16, fontSize: 13 }
};

const PLATFORMS = ["Adagio", "VITEK 2", "MLRS", "Antiba", "Manual (Kirby-Bauer)", "Other"];

export default function AntibioticASTQC() {
  const [platform, setPlatform] = useState("Adagio");
  const [clsiVersion, setClsiVersion] = useState("2026");
  
  const availableStrains = getStrainsForPlatform(platform, clsiVersion);
  const [organism, setOrganism] = useState(availableStrains[0] || "");

  const [panel, setPanel] = useState([]);
  const [results, setResults] = useState({});
  const [isVerifying, setIsVerifying] = useState(false);
  const [globalStatus, setGlobalStatus] = useState(null); // 'Pass', 'Fail'
  const [isSimulating, setIsSimulating] = useState(false);

  // Load panel when platform or organism changes
  useEffect(() => {
    if (!organism) {
      setPanel([]);
      return;
    }
    const newPanel = getPanelForPlatformAndStrain(platform, organism, clsiVersion);
    setPanel(newPanel);
    
    // Initialize results state
    const initialResults = {};
    newPanel.forEach(p => {
      initialResults[p.id] = { value: "", status: null, reason: "" };
    });
    setResults(initialResults);
    setGlobalStatus(null);
  }, [platform, organism, clsiVersion]);

  // Ensure organism resets when platform changes
  useEffect(() => {
    if (availableStrains.length > 0 && !availableStrains.includes(organism)) {
      setOrganism(availableStrains[0]);
    } else if (availableStrains.length === 0) {
      setOrganism("");
    }
  }, [platform, availableStrains]);

  const handleValueChange = (id, value) => {
    setResults(prev => ({
      ...prev,
      [id]: { ...prev[id], value, status: null, reason: "" }
    }));
  };

  const handleSimulateHandshake = () => {
    setIsSimulating(true);
    setTimeout(() => {
      const newResults = { ...results };
      panel.forEach(p => {
        // Generate a random acceptable value most of the time, occasionally a failure
        const isPass = Math.random() > 0.15;
        let val;
        if (p.testType === "Zone") {
          const range = p.maxRange - p.minRange;
          val = isPass 
            ? Math.round(p.minRange + Math.random() * range) 
            : Math.round(p.minRange - 1 - Math.random() * 5); // fail value
        } else {
          // MIC - use small increments
          val = isPass 
            ? (p.minRange + Math.random() * (p.maxRange - p.minRange)).toFixed(3)
            : (p.maxRange * 2).toFixed(3); // fail value
        }
        newResults[p.id] = { ...newResults[p.id], value: val.toString() };
      });
      setResults(newResults);
      setIsSimulating(false);
    }, 800);
  };

  const handleVerify = () => {
    setIsVerifying(true);
    let allPass = true;
    let anyFail = false;
    const updatedResults = { ...results };

    panel.forEach(p => {
      const res = verifyQcResult(p, updatedResults[p.id].value);
      updatedResults[p.id] = {
        ...updatedResults[p.id],
        status: res.status,
        reason: res.reason
      };

      if (res.status === "Fail") {
        allPass = false;
        anyFail = true;
        // Trigger CAPA for each failure asynchronously
        triggerCapa(`AST QC Failure: ${p.antibiotic} ${p.testType} for ${organism}`, res.reason);
      } else if (res.status === "Unknown") {
        allPass = false;
      }
    });

    setResults(updatedResults);
    setGlobalStatus(anyFail ? "Fail" : allPass ? "Pass" : null);
    setIsVerifying(false);

    if (anyFail) {
      alert("Verification Failed for one or more antibiotics! NCR Drafts created automatically.");
    }
  };

  const handleSubmit = () => {
    if (!globalStatus) {
      alert("Please verify ranges before submitting.");
      return;
    }
    alert("AST QC Panel documentation submitted and securely logged.");
  };

  return (
    <div style={S.card}>
      <div style={S.header}>
        <h3 style={S.title}>Antibiotic Susceptibility QC (AST Panel)</h3>
      </div>
      
      <div style={S.grid}>
        <div>
          <label style={S.label}>Platform / Method</label>
          <select style={S.input} value={platform} onChange={e => setPlatform(e.target.value)}>
            {PLATFORMS.map(p => <option key={p} value={p}>{p}</option>)}
          </select>
        </div>
        <div>
          <label style={S.label}>CLSI Active Version</label>
          <select style={S.input} value={clsiVersion} onChange={e => setClsiVersion(e.target.value)}>
            <option value="2025">2025</option>
            <option value="2026">2026 (Active)</option>
          </select>
        </div>
        <div style={{ gridColumn: "span 2" }}>
          <label style={S.label}>Control Organism</label>
          <select style={S.input} value={organism} onChange={e => setOrganism(e.target.value)}>
            <option value="">-- Select Strain --</option>
            {availableStrains.map(s => <option key={s} value={s}>{s}</option>)}
          </select>
        </div>
      </div>

      {panel.length > 0 ? (
        <>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginTop: 24, marginBottom: 8 }}>
            <h4 style={{ fontSize: 14, margin: 0, color: "#1E293B" }}>Predefined Antibiotic Panel</h4>
            <button style={S.btnSecondary} onClick={handleSimulateHandshake} disabled={isSimulating}>
              {isSimulating ? "⏳ Fetching..." : "🔌 Auto-populate from Handshake"}
            </button>
          </div>
          
          <table style={S.table}>
            <thead>
              <tr>
                <th style={S.th}>Antibiotic Name</th>
                <th style={S.th}>Disk Content</th>
                <th style={S.th}>Test Type</th>
                <th style={S.th}>Target Range</th>
                <th style={S.th}>Measured Value</th>
                <th style={S.th}>Status</th>
              </tr>
            </thead>
            <tbody>
              {panel.map(p => {
                const res = results[p.id] || { value: "", status: null };
                return (
                  <tr key={p.id}>
                    <td style={S.td}><strong>{p.antibiotic}</strong></td>
                    <td style={S.td}>{p.diskContent}</td>
                    <td style={S.td}>{p.testType}</td>
                    <td style={S.td} style={{ fontSize: 12, color: "#64748B" }}>
                      {p.minRange} - {p.maxRange}
                    </td>
                    <td style={S.td}>
                      <input 
                        style={{ ...S.input, width: 90, padding: "6px 10px" }} 
                        type="number" 
                        step="0.001" 
                        value={res.value} 
                        onChange={e => handleValueChange(p.id, e.target.value)} 
                      />
                    </td>
                    <td style={S.td}>
                      {res.status ? (
                        <span style={S.badge(res.status)} title={res.reason}>{res.status}</span>
                      ) : (
                        <span style={{ fontSize: 12, color: "#94A3B8" }}>Pending</span>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>

          <div style={{ display: "flex", justifyContent: "space-between", marginTop: 24 }}>
            <button style={{ ...S.btn, background: "#1E293B" }} onClick={handleVerify} disabled={isVerifying}>
              {isVerifying ? "Verifying..." : "✔️ Verify against CLSI Ranges"}
            </button>
            <button style={S.btn} onClick={handleSubmit}>
              💾 Submit & Document
            </button>
          </div>
        </>
      ) : (
        <div style={{ padding: 40, textAlign: "center", background: "#F8FAFC", borderRadius: 8, border: "1px dashed #CBD5E1", color: "#64748B" }}>
          No predefined QC panel found for this Platform and Organism.
        </div>
      )}

      {globalStatus && (
        <div style={{ ...S.resultBox, borderColor: globalStatus === "Pass" ? "#86EFAC" : "#FCA5A5", background: globalStatus === "Pass" ? "#F0FDF4" : "#FEF2F2" }}>
          <strong>Global Panel Status: </strong> 
          <span style={{ color: globalStatus === "Pass" ? "#166534" : "#991B1B" }}>
            {globalStatus === "Pass" ? "All controls passed." : "One or more controls failed limits. Nonconformity reported."}
          </span>
        </div>
      )}
    </div>
  );
}
