// EQASConsole.jsx
// MBL QMS — Interactive External Quality Assessment & Alternative Assessment Console
// Compliant with ISO 15189:2022 §7.3.7 requirements.

import React, { useState, useEffect, useMemo, useCallback } from "react";
import { db } from "../../firebase";
import { collection, addDoc, getDocs, doc, updateDoc, query, where, orderBy } from "firebase/firestore";
import { initialTests } from "../../data/testMasterData";

const PROVIDERS = [
  "BIORAD EQAS",
  "CAP Surveys (College of American Pathologists)",
  "RCPA PT (Royal College of Pathologists of Australasia)",
  "CMC Vellore EQAS",
  "AIIMS EQAS",
  "NeuCAP EQAS (Bangalore)",
  "PGIMER EQAS (Chandigarh)",
  "NABL PT",
  "Alternative Methodology (No Formal EQA Available)",
  "Other Approved Indian Provider"
];

const ALTERNATIVES = [
  "Sample Exchange: Participation in sample exchanges with other laboratories.",
  "IQC Comparison: Interlaboratory comparisons of identical IQC materials.",
  "Calibrator Verification: Analysis of manufacturer calibrator/control lot.",
  "Split Testing: Split/blind testing by two persons, analyzers, or methods.",
  "Reference Materials: Analysis of commutable reference materials.",
  "Clinical Correlation: Analysis of samples from clinical correlation studies.",
  "Repository Materials: Analysis of materials from cell/tissue repositories."
];

const S = {
  wrap: { fontFamily: "'Inter',system-ui,sans-serif", background: "#FFF", borderRadius: 12, border: "1px solid #E2E8F0", padding: 24, boxShadow: "0 1px 3px rgba(0,0,0,0.05)", color: "#0F172A" },
  header: { display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 20, borderBottom: "1px solid #E2E8F0", paddingBottom: 16 },
  title: { fontSize: 18, fontWeight: 700, color: "#0F172A", margin: 0 },
  subtitle: { fontSize: 12, color: "#64748B", marginTop: 4 },
  tabs: { display: "flex", gap: 8, borderBottom: "2px solid #E2E8F0", marginBottom: 20 },
  tab: (active) => ({
    padding: "8px 14px",
    background: "transparent",
    border: "none",
    borderBottom: active ? "3px solid #534AB7" : "3px solid transparent",
    color: active ? "#534AB7" : "#64748B",
    fontSize: 13,
    fontWeight: 600,
    cursor: "pointer",
    transition: "all 0.15s",
    outline: "none",
    paddingBottom: 10
  }),
  grid: (cols) => ({ display: "grid", gridTemplateColumns: `repeat(${cols}, 1fr)`, gap: 16, marginBottom: 20 }),
  card: { background: "#F8FAFC", border: "1px solid #E2E8F0", borderRadius: 8, padding: 16, position: "relative" },
  kpiTitle: { fontSize: 10.5, fontWeight: 700, color: "#64748B", textTransform: "uppercase", letterSpacing: "0.5px" },
  kpiValue: { fontSize: 24, fontWeight: 800, color: "#0F172A", marginTop: 4 },
  table: { width: "100%", borderCollapse: "collapse", fontSize: 12.5, marginTop: 10 },
  th: { background: "#F1F5F9", padding: "10px 14px", textAlign: "left", fontWeight: 600, color: "#475569", borderBottom: "2px solid #E2E8F0" },
  td: { padding: "10px 14px", borderBottom: "1px solid #E2E8F0", color: "#334155" },
  badge: (status) => {
    let bg = "#DCFCE7", color = "#15803D";
    if (status === "Marginal") { bg = "#FEF3C7"; color = "#B45309"; }
    else if (status === "Unsatisfactory") { bg = "#FEE2E2"; color = "#B91C1C"; }
    return { display: "inline-block", padding: "3px 8px", borderRadius: 12, fontSize: 10.5, fontWeight: 600, background: bg, color: color };
  },
  inp: { padding: "8px 12px", border: "1px solid #CBD5E1", borderRadius: 8, fontSize: 12, background: "#fff", color: "#1E293B", outline: "none", width: "100%", boxSizing: "border-box" },
  btn: (bg, color) => ({ padding: "8px 16px", background: bg || "#534AB7", color: color || "#FFF", border: "none", borderRadius: 8, fontSize: 12, fontWeight: 600, cursor: "pointer", transition: "opacity 0.2s" }),
  label: { fontSize: 11, fontWeight: 600, color: "#475569", display: "block", marginBottom: 4 }
};

export default function EQASConsole({ department, initialTab }) {
  const [subTab, setSubTab] = useState("overview"); // "overview" | "registry" | "trend" | "corrective" | "alternative"
  const [tests, setTests] = useState([]);
  const [eqaRuns, setEqaRuns] = useState([]);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [modal, setModal] = useState(null); // "entry" | "alternative"
  
  // Selected analyte for trend chart
  const [selectedAnalyte, setSelectedAnalyte] = useState("");
  const [syncing, setSyncing] = useState(false);

  // Corrective action edit states
  const [editingRunId, setEditingRunId] = useState(null);
  const [caText, setCaText] = useState("");
  const [rcChecklist, setRcChecklist] = useState({
    reconstitution: false,
    calibration: false,
    reagentExpired: false,
    pipettingError: false,
    instrumentTemp: false
  });

  // Entry Form states
  const [form, setForm] = useState({
    testCode: "",
    cycleName: "",
    labResult: "",
    targetValue: "",
    acceptableRange: "± 2.0 SD",
    score: "",
    status: "Satisfactory",
    receivedDate: new Date().toISOString().split("T")[0],
    submissionDate: new Date().toISOString().split("T")[0],
    provider: PROVIDERS[0],
    alternativeMethodology: ALTERNATIVES[0],
    peerLabName: "",
    comparatorMethod: ""
  });

  // Sync subTab with initialTab from navigation
  useEffect(() => {
    if (initialTab) {
      if (initialTab.endsWith("_eqa_program")) setSubTab("overview");
      else if (initialTab.endsWith("_eqa_sample_details")) setSubTab("registry");
      else if (initialTab.endsWith("_trend_shift_eqa")) setSubTab("trend");
      else if (initialTab.endsWith("_corrective_eqa")) setSubTab("corrective");
      else if (initialTab.endsWith("_eqa_alternative")) setSubTab("alternative");
    }
  }, [initialTab]);

  // Load database logs & test catalog
  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const cached = localStorage.getItem("mbl_test_master");
      const list = cached ? JSON.parse(cached) : initialTests;
      const deptTests = list.filter(t => t.department === department);
      setTests(deptTests);

      const snap = await getDocs(query(collection(db, "eqaResults"), where("department", "==", department)));
      const logs = snap.docs.map(d => ({ id: d.id, ...d.data() }));
      logs.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
      setEqaRuns(logs);

      // Default selected analyte to first test
      if (deptTests.length > 0 && !selectedAnalyte) {
        setSelectedAnalyte(deptTests[0].mblCode);
      }
    } catch (err) {
      console.error("Failed to load EQAS Console logs:", err);
    }
    setLoading(false);
  }, [department, selectedAnalyte]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  // Handle Analyte selection
  const handleSelectTest = (code) => {
    const t = tests.find(x => x.mblCode === code);
    if (!t) return;
    const isAlternative = t.proficiencyTesting === "Alternative Methodology (No Formal EQA Available)";
    setForm(prev => ({
      ...prev,
      testCode: code,
      provider: isAlternative ? "Alternative Methodology (No Formal EQA Available)" : (t.proficiencyTesting || PROVIDERS[0]),
      alternativeMethodology: isAlternative ? ALTERNATIVES[0] : "",
      cycleName: `Cycle-${new Date().getFullYear()}-03`,
      labResult: "",
      targetValue: "",
      score: "",
      status: "Satisfactory",
      peerLabName: isAlternative ? "Apex Referral Partner" : "",
      comparatorMethod: isAlternative ? "Split Sample AutoAnalyzer" : ""
    }));
  };

  // simulated EQAS Portal Sync
  const handlePortalSync = () => {
    if (!form.testCode) return;
    setSyncing(true);
    setTimeout(() => {
      const isAlternative = form.provider === "Alternative Methodology (No Formal EQA Available)";
      const mockZ = (Math.random() * 3.4 - 1.7).toFixed(2);
      const absZ = Math.abs(parseFloat(mockZ));
      const status = absZ > 3.0 ? "Unsatisfactory" : (absZ > 2.0 ? "Marginal" : "Satisfactory");

      setForm(prev => ({
        ...prev,
        labResult: (100 + parseFloat(mockZ) * 3.5).toFixed(1),
        targetValue: "100.0",
        score: isAlternative ? "" : mockZ,
        status: status,
        acceptableRange: "± 2.0 SD (± 8.0%)"
      }));
      setSyncing(false);
    }, 1000);
  };

  // Submit Result Entry
  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!form.testCode) return;
    setSaving(true);
    try {
      const selectedTestObj = tests.find(t => t.mblCode === form.testCode);
      const isAlternative = form.provider === "Alternative Methodology (No Formal EQA Available)";
      
      const payload = {
        testCode: form.testCode,
        testName: selectedTestObj.testName,
        department: department,
        eqaType: isAlternative ? "Alternative" : "Formal EQAS",
        provider: form.provider,
        alternativeMethodology: isAlternative ? form.alternativeMethodology : "",
        cycleName: form.cycleName,
        labResult: form.labResult,
        targetValue: form.targetValue,
        acceptableRange: form.acceptableRange,
        score: isAlternative ? "" : form.score,
        status: form.status,
        receivedDate: form.receivedDate,
        submissionDate: form.submissionDate,
        peerLabName: form.peerLabName,
        comparatorMethod: form.comparatorMethod,
        correctiveAction: "",
        enteredBy: "Technologist",
        createdAt: new Date().toISOString()
      };

      await addDoc(collection(db, "eqaResults"), payload);
      alert("EQA run entry logged successfully.");
      setModal(null);
      loadData();
    } catch (err) {
      console.error(err);
      alert("Failed to save entry.");
    }
    setSaving(false);
  };

  // Save CAPA action
  const handleSaveCAPA = async (runId) => {
    if (!caText.trim()) return;
    try {
      const rcaReasons = Object.entries(rcChecklist)
        .filter(([_, val]) => val)
        .map(([key]) => key)
        .join(", ");
      
      const capaContent = `Root cause categories: [${rcaReasons}]. Details: ${caText}`;

      await updateDoc(doc(db, "eqaResults", runId), {
        correctiveAction: capaContent
      });
      alert("Corrective action saved.");
      setEditingRunId(null);
      setCaText("");
      setRcChecklist({ reconstitution: false, calibration: false, reagentExpired: false, pipettingError: false, instrumentTemp: false });
      loadData();
    } catch (err) {
      console.error(err);
      alert("Failed to save corrective action.");
    }
  };

  // KPI Computations
  const stats = useMemo(() => {
    const activeRuns = eqaRuns.length;
    if (activeRuns === 0) return { successRate: 100, activeRuns: 0, outliers: 0, pendingCapa: 0, altCount: 0 };
    const satisfactory = eqaRuns.filter(r => r.status === "Satisfactory").length;
    const outliers = eqaRuns.filter(r => r.status !== "Satisfactory").length;
    const pendingCapa = eqaRuns.filter(r => r.status !== "Satisfactory" && !r.correctiveAction).length;
    const altCount = eqaRuns.filter(r => r.eqaType === "Alternative").length;
    return {
      successRate: Math.round((satisfactory / activeRuns) * 100),
      activeRuns,
      outliers,
      pendingCapa,
      altCount
    };
  }, [eqaRuns]);

  // Selected analyte Z-scores for charting
  const selectedAnalyteRuns = useMemo(() => {
    return eqaRuns
      .filter(r => r.testCode === selectedAnalyte && r.eqaType === "Formal EQAS")
      .sort((a, b) => new Date(a.createdAt) - new Date(b.createdAt))
      .slice(-10);
  }, [eqaRuns, selectedAnalyte]);

  // Render SVG Z-Score Trend
  const renderZScoreTrend = () => {
    if (selectedAnalyteRuns.length === 0) {
      return (
        <div style={{ height: 180, display: "flex", alignItems: "center", justifyContent: "center", background: "#F8FAFC", border: "1.5px dashed #CBD5E1", borderRadius: 8 }}>
          <span style={{ fontSize: 12.5, color: "#64748B" }}>No formal EQA results logged for the selected parameter.</span>
        </div>
      );
    }
    const W = 640, H = 180, PAD = { l: 45, r: 20, t: 15, b: 24 };
    const yScale = (v) => H - PAD.b - ((v - (-3.5)) / (3.5 - (-3.5))) * (H - PAD.t - PAD.b); // Range from -3.5 to +3.5
    const xStep = selectedAnalyteRuns.length > 1 ? (W - PAD.l - PAD.r) / (selectedAnalyteRuns.length - 1) : 0;

    const points = selectedAnalyteRuns.map((r, i) => {
      const z = parseFloat(r.score) || 0;
      return { x: PAD.l + i * xStep, y: yScale(z), v: r, z };
    });

    return (
      <svg viewBox={`0 0 ${W} ${H}`} style={{ width: "100%", height: H, background: "#FFF", borderRadius: 8, border: "1px solid #E2E8F0" }}>
        {[-3, -2, 0, 2, 3].map(s => {
          const y = yScale(s);
          const isCenter = s === 0;
          const isOuter = Math.abs(s) === 3;
          const isWarn = Math.abs(s) === 2;
          return (
            <g key={s}>
              <line x1={PAD.l} x2={W - PAD.r} y1={y} y2={y}
                stroke={isCenter ? "#534AB7" : isOuter ? "#EF4444" : isWarn ? "#F59E0B" : "#E2E8F0"}
                strokeWidth={isCenter ? 1.5 : 0.8} strokeDasharray={isCenter ? "none" : "4 4"} />
              <text x={5} y={y + 3} fontSize={8.5} fill="#64748B">{s === 0 ? "Target" : `${s > 0 ? "+" : ""}${s} SDI`}</text>
            </g>
          );
        })}
        {points.length > 1 && (
          <polyline fill="none" stroke="#534AB7" strokeWidth={1.8} points={points.map(p => `${p.x},${p.y}`).join(" ")} />
        )}
        {points.map((p, i) => (
          <g key={i}>
            <circle cx={p.x} cy={p.y} r={5}
              fill={Math.abs(p.z) >= 3 ? "#EF4444" : Math.abs(p.z) >= 2 ? "#F59E0B" : "#10B981"}
              stroke="#FFF" strokeWidth={1.5} />
            <text x={p.x} y={H - 5} fontSize={8} fill="#94A3B8" textAnchor="middle">
              {p.v.cycleName ? p.v.cycleName.slice(-4) : `Run ${i+1}`}
            </text>
          </g>
        ))}
      </svg>
    );
  };

  return (
    <div style={S.wrap}>
      
      {/* Header */}
      <div style={S.header}>
        <div>
          <h3 style={S.title}>{department} External Quality Assessment (EQAS)</h3>
          <div style={S.subtitle}>ISO 15189:2022 §7.3.7 interlaboratory consensus and alternate proficiency verification console.</div>
        </div>
        <button style={S.btn()} onClick={() => {
          setModal("entry");
          if (tests.length > 0) handleSelectTest(tests[0].mblCode);
        }}>
          ➕ Log EQA/Alternate Run
        </button>
      </div>

      {/* Tabs */}
      <div style={S.tabs}>
        <button style={S.tab(subTab === "overview")} onClick={() => setSubTab("overview")}>🌐 Program Overview</button>
        <button style={S.tab(subTab === "registry")} onClick={() => setSubTab("registry")}>📦 EQA Sample Registry</button>
        <button style={S.tab(subTab === "trend")} onClick={() => setSubTab("trend")}>📈 Trend & Shift - EQA</button>
        <button style={S.tab(subTab === "corrective")} onClick={() => setSubTab("corrective")}>🛠️ Corrective Actions (CAPA)</button>
        <button style={S.tab(subTab === "alternative")} onClick={() => setSubTab("alternative")}>➗ Alternate Methods</button>
      </div>

      {/* Sub-Tab 1: Overview */}
      {subTab === "overview" && (
        <div>
          <div style={S.grid(4)}>
            <div style={S.card}>
              <div style={S.kpiTitle}>EQA Success Rate</div>
              <div style={S.kpiValue}>{stats.successRate}%</div>
            </div>
            <div style={S.card}>
              <div style={S.kpiTitle}>Active Runs Checked</div>
              <div style={S.kpiValue}>{stats.activeRuns}</div>
            </div>
            <div style={S.card}>
              <div style={S.kpiTitle}>Outliers Mapped</div>
              <div style={S.kpiValue}>{stats.outliers}</div>
            </div>
            <div style={S.card}>
              <div style={S.kpiTitle}>Alternate Methods</div>
              <div style={S.kpiValue}>{stats.altCount}</div>
            </div>
          </div>

          <div style={{ marginTop: 24 }}>
            <span style={{ fontSize: 13, fontWeight: 700 }}>Department Parameter EQAS Mappings</span>
            <table style={S.table}>
              <thead>
                <tr>
                  <th style={S.th}>Code</th>
                  <th style={S.th}>Test Parameter Name</th>
                  <th style={S.th}>Assigned Provider / Method</th>
                  <th style={S.th}>NABL Code</th>
                </tr>
              </thead>
              <tbody>
                {tests.map(t => (
                  <tr key={t.mblCode}>
                    <td style={S.td}>{t.mblCode}</td>
                    <td style={S.td} style={{ fontWeight: 600 }}>{t.testName}</td>
                    <td style={S.td}>
                      {t.proficiencyTesting || "Alternative Methodology (No Formal EQA Available)"}
                    </td>
                    <td style={S.td}>{t.nablCode || "—"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Sub-Tab 2: EQA Sample Registry */}
      {subTab === "registry" && (
        <div>
          <table style={S.table}>
            <thead>
              <tr>
                <th style={S.th}>Submission Date</th>
                <th style={S.th}>Parameter</th>
                <th style={S.th}>Cycle Name</th>
                <th style={S.th}>Lab Result</th>
                <th style={S.th}>Target/Consensus</th>
                <th style={S.th}>SDI / Z-Score</th>
                <th style={S.th}>Status</th>
              </tr>
            </thead>
            <tbody>
              {eqaRuns.filter(r => r.eqaType === "Formal EQAS").length === 0 ? (
                <tr>
                  <td colSpan={7} style={{ ...S.td, textAlign: "center", color: "#64748B", padding: 24 }}>
                    No formal EQA sample results registered.
                  </td>
                </tr>
              ) : (
                eqaRuns.filter(r => r.eqaType === "Formal EQAS").map(r => (
                  <tr key={r.id}>
                    <td style={S.td}>{r.submissionDate}</td>
                    <td style={S.td} style={{ fontWeight: 600 }}>{r.testName}</td>
                    <td style={S.td}>{r.cycleName}</td>
                    <td style={S.td}>{r.labResult}</td>
                    <td style={S.td}>{r.targetValue}</td>
                    <td style={S.td} style={{ fontWeight: 600, color: Math.abs(parseFloat(r.score)) > 2.0 ? "#EF4444" : "#1E293B" }}>
                      {r.score || "—"}
                    </td>
                    <td style={S.td}><span style={S.badge(r.status)}>{r.status}</span></td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      )}

      {/* Sub-Tab 3: Trend & Shift */}
      {subTab === "trend" && (
        <div>
          <div style={{ display: "flex", gap: 12, alignItems: "center", marginBottom: 16 }}>
            <span style={{ fontSize: 12.5, fontWeight: 600, color: "#475569" }}>Select Parameter for Historical SDI Analysis:</span>
            <select
              style={{ ...S.inp, width: 260 }}
              value={selectedAnalyte}
              onChange={e => setSelectedAnalyte(e.target.value)}
            >
              {tests.filter(t => t.proficiencyTesting !== "Alternative Methodology (No Formal EQA Available)").map(t => (
                <option key={t.mblCode} value={t.mblCode}>{t.testName}</option>
              ))}
            </select>
          </div>
          <div style={{ background: "#FAFAF8", padding: 16, borderRadius: 10, border: "1px solid #E2E8F0" }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 12 }}>
              <span style={{ fontSize: 13, fontWeight: 700 }}>SDI Levey-Jennings Trend Plot</span>
              <span style={{ fontSize: 11, color: "#64748B" }}>ISO 15189 requirement for tracking systemic deviations</span>
            </div>
            {renderZScoreTrend()}
          </div>
        </div>
      )}

      {/* Sub-Tab 4: Corrective Actions */}
      {subTab === "corrective" && (
        <div>
          <span style={{ fontSize: 13, fontWeight: 700 }}>EQA Deviation Corrective Action Register</span>
          <table style={S.table}>
            <thead>
              <tr>
                <th style={S.th}>Date</th>
                <th style={S.th}>Analyte</th>
                <th style={S.th}>Cycle Name</th>
                <th style={S.th}>Z-Score</th>
                <th style={S.th}>Status</th>
                <th style={S.th}>Corrective Action / CAPA Logs</th>
                <th style={S.th} style={{ textAlign: "center" }}>Action</th>
              </tr>
            </thead>
            <tbody>
              {eqaRuns.filter(r => r.status !== "Satisfactory").length === 0 ? (
                <tr>
                  <td colSpan={7} style={{ ...S.td, textAlign: "center", color: "#64748B", padding: 24 }}>
                    No unsatisfactory/marginal outliers recorded. EQA runs in optimal consensus!
                  </td>
                </tr>
              ) : (
                eqaRuns.filter(r => r.status !== "Satisfactory").map(r => (
                  <tr key={r.id}>
                    <td style={S.td}>{r.submissionDate}</td>
                    <td style={S.td} style={{ fontWeight: 600 }}>{r.testName}</td>
                    <td style={S.td}>{r.cycleName}</td>
                    <td style={S.td} style={{ fontWeight: 600, color: "#B91C1C" }}>{r.score || "Alternative Deviation"}</td>
                    <td style={S.td}><span style={S.badge(r.status)}>{r.status}</span></td>
                    <td style={S.td}>
                      {editingRunId === r.id ? (
                        <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
                          <div style={{ display: "flex", flexWrap: "wrap", gap: 8, background: "#FFF", padding: 8, borderRadius: 6, border: "1px solid #CBD5E1" }}>
                            <label style={{ fontSize: 11, display: "flex", alignItems: "center", gap: 4 }}>
                              <input type="checkbox" checked={rcChecklist.reconstitution} onChange={e => setRcChecklist({ ...rcChecklist, reconstitution: e.target.checked })} /> Reconstitution Error
                            </label>
                            <label style={{ fontSize: 11, display: "flex", alignItems: "center", gap: 4 }}>
                              <input type="checkbox" checked={rcChecklist.calibration} onChange={e => setRcChecklist({ ...rcChecklist, calibration: e.target.checked })} /> Calibration Shift
                            </label>
                            <label style={{ fontSize: 11, display: "flex", alignItems: "center", gap: 4 }}>
                              <input type="checkbox" checked={rcChecklist.reagentExpired} onChange={e => setRcChecklist({ ...rcChecklist, reagentExpired: e.target.checked })} /> Reagent Issue
                            </label>
                            <label style={{ fontSize: 11, display: "flex", alignItems: "center", gap: 4 }}>
                              <input type="checkbox" checked={rcChecklist.pipettingError} onChange={e => setRcChecklist({ ...rcChecklist, pipettingError: e.target.checked })} /> Pipetting Error
                            </label>
                          </div>
                          <textarea
                            style={{ ...S.inp, height: 60, fontSize: 11.5 }}
                            placeholder="Enter CAPA details (recalibration, retest results, etc.)..."
                            value={caText}
                            onChange={e => setCaText(e.target.value)}
                          />
                          <div style={{ display: "flex", gap: 6 }}>
                            <button style={S.btn("#10B981")} onClick={() => handleSaveCAPA(r.id)}>Save CAPA</button>
                            <button style={S.btn("#EF4444")} onClick={() => { setEditingRunId(null); setCaText(""); }}>Cancel</button>
                          </div>
                        </div>
                      ) : (
                        <span style={{ fontSize: 12, color: r.correctiveAction ? "#1E293B" : "#B91C1C", fontWeight: r.correctiveAction ? 400 : 600 }}>
                          {r.correctiveAction || "⚠️ Action Required: No Corrective Action logged."}
                        </span>
                      )}
                    </td>
                    <td style={S.td} style={{ textAlign: "center" }}>
                      {editingRunId !== r.id && (
                        <button style={S.btn("#475569")} onClick={() => {
                          setEditingRunId(r.id);
                          setCaText(r.correctiveAction || "");
                        }}>
                          ✏️ Edit CAPA
                        </button>
                      )}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      )}

      {/* Sub-Tab 5: Alternate Methods */}
      {subTab === "alternative" && (
        <div>
          <span style={{ fontSize: 13, fontWeight: 700 }}>Alternate Assessment Register (Inter-laboratory Split / Exchange)</span>
          <table style={S.table}>
            <thead>
              <tr>
                <th style={S.th}>Date</th>
                <th style={S.th}>Analyte</th>
                <th style={S.th}>Methodology</th>
                <th style={S.th}>Comparator Method / Lab</th>
                <th style={S.th}>Lab Result</th>
                <th style={S.th}>Target / Peer Val</th>
                <th style={S.th}>Deviation %</th>
                <th style={S.th}>Status</th>
              </tr>
            </thead>
            <tbody>
              {eqaRuns.filter(r => r.eqaType === "Alternative").length === 0 ? (
                <tr>
                  <td colSpan={8} style={{ ...S.td, textAlign: "center", color: "#64748B", padding: 24 }}>
                    No alternative method comparisons registered.
                  </td>
                </tr>
              ) : (
                eqaRuns.filter(r => r.eqaType === "Alternative").map(r => {
                  const labVal = parseFloat(r.labResult) || 0;
                  const targVal = parseFloat(r.targetValue) || 1;
                  const dev = Math.abs(((labVal - targVal) / targVal) * 100).toFixed(1);
                  return (
                    <tr key={r.id}>
                      <td style={S.td}>{r.submissionDate}</td>
                      <td style={S.td} style={{ fontWeight: 600 }}>{r.testName}</td>
                      <td style={S.td}>{r.alternativeMethodology}</td>
                      <td style={S.td}>{r.peerLabName || r.comparatorMethod}</td>
                      <td style={S.td}>{r.labResult}</td>
                      <td style={S.td}>{r.targetValue}</td>
                      <td style={S.td} style={{ fontWeight: 600 }}>{dev}%</td>
                      <td style={S.td}><span style={S.badge(parseFloat(dev) > 10.0 ? "Unsatisfactory" : "Satisfactory")}>{parseFloat(dev) > 10.0 ? "Action Required" : "Satisfactory"}</span></td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      )}

      {/* Modal Dialog */}
      {modal === "entry" && (
        <div style={{ position: "fixed", top: 0, left: 0, right: 0, bottom: 0, background: "rgba(0,0,0,0.5)", display: "flex", alignItems: "center", justifyContent: "center", zIndex: 1000 }}>
          <div style={{ background: "#FFF", borderRadius: 12, padding: 24, width: 560, maxHeight: "90vh", overflowY: "auto", boxShadow: "0 4px 12px rgba(0,0,0,0.15)" }}>
            <h4 style={{ margin: "0 0 16px 0", fontSize: 15, fontWeight: 700 }}>Log EQA / Alternative Assessment Run</h4>
            
            <form onSubmit={handleSubmit} style={{ display: "flex", flexDirection: "column", gap: 12 }}>
              <div>
                <label style={S.label}>Select Parameter *</label>
                <select
                  style={S.inp}
                  required
                  value={form.testCode}
                  onChange={e => handleSelectTest(e.target.value)}
                >
                  <option value="">-- Choose Analyte --</option>
                  {tests.map(t => (
                    <option key={t.mblCode} value={t.mblCode}>{t.testName} ({t.mblCode})</option>
                  ))}
                </select>
              </div>

              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12 }}>
                <div>
                  <label style={S.label}>EQA Provider / Registry Mode</label>
                  <input style={S.inp} readOnly value={form.provider} />
                </div>
                <div>
                  <label style={S.label}>Cycle Name / Batch Code *</label>
                  <input style={S.inp} required placeholder="e.g. BioRad-2026-C03" value={form.cycleName} onChange={e => setForm({ ...form, cycleName: e.target.value })} />
                </div>
              </div>

              {form.provider === "Alternative Methodology (No Formal EQA Available)" ? (
                <div>
                  <label style={S.label}>Alternate Assessment Methodology *</label>
                  <select style={S.inp} value={form.alternativeMethodology} onChange={e => setForm({ ...form, alternativeMethodology: e.target.value })}>
                    {ALTERNATIVES.map(a => <option key={a} value={a}>{a}</option>)}
                  </select>
                  <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12, marginTop: 10 }}>
                    <div>
                      <label style={S.label}>Peer Lab Name *</label>
                      <input style={S.inp} placeholder="Apex Referral Labs" value={form.peerLabName} onChange={e => setForm({ ...form, peerLabName: e.target.value })} />
                    </div>
                    <div>
                      <label style={S.label}>Comparator Method / Instrument *</label>
                      <input style={S.inp} placeholder="Cobas Pro AutoAnalyzer" value={form.comparatorMethod} onChange={e => setForm({ ...form, comparatorMethod: e.target.value })} />
                    </div>
                  </div>
                </div>
              ) : (
                <div style={{ display: "flex", justifyContent: "flex-end" }}>
                  <button type="button" style={S.btn("#0F766E")} onClick={handlePortalSync} disabled={syncing}>
                    {syncing ? "Fetching EQAS Data..." : "⚡ Sync with Provider Portal"}
                  </button>
                </div>
              )}

              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: 12 }}>
                <div>
                  <label style={S.label}>Lab Result Value *</label>
                  <input style={S.inp} required placeholder="Your result" value={form.labResult} onChange={e => setForm({ ...form, labResult: e.target.value })} />
                </div>
                <div>
                  <label style={S.label}>Target / Peer Mean *</label>
                  <input style={S.inp} required placeholder="Target mean" value={form.targetValue} onChange={e => setForm({ ...form, targetValue: e.target.value })} />
                </div>
                <div>
                  <label style={S.label}>Acceptable Limit Range</label>
                  <input style={S.inp} value={form.acceptableRange} onChange={e => setForm({ ...form, acceptableRange: e.target.value })} />
                </div>
              </div>

              {form.provider !== "Alternative Methodology (No Formal EQA Available)" && (
                <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12 }}>
                  <div>
                    <label style={S.label}>Z-Score / SDI *</label>
                    <input style={S.inp} required placeholder="SDI Value (e.g. 1.24)" value={form.score} onChange={e => setForm({ ...form, score: e.target.value })} />
                  </div>
                  <div>
                    <label style={S.label}>Consensus Status *</label>
                    <select style={S.inp} value={form.status} onChange={e => setForm({ ...form, status: e.target.value })}>
                      <option>Satisfactory</option>
                      <option>Marginal</option>
                      <option>Unsatisfactory</option>
                    </select>
                  </div>
                </div>
              )}

              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12 }}>
                <div>
                  <label style={S.label}>Receipt Date</label>
                  <input type="date" style={S.inp} value={form.receivedDate} onChange={e => setForm({ ...form, receivedDate: e.target.value })} />
                </div>
                <div>
                  <label style={S.label}>Submission Date</label>
                  <input type="date" style={S.inp} value={form.submissionDate} onChange={e => setForm({ ...form, submissionDate: e.target.value })} />
                </div>
              </div>

              <div style={{ display: "flex", justifyContent: "flex-end", gap: 8, marginTop: 12 }}>
                <button type="button" style={S.btn("#94A3B8", "#1E293B")} onClick={() => setModal(null)}>Cancel</button>
                <button type="submit" style={S.btn()} disabled={saving}>{saving ? "Saving Run..." : "Log Result"}</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
