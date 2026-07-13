import StoreModule from "../StoreModule";
import { useSearchParams } from "react-router-dom";
import EQASConsole from "../EQASConsole";
import QualityIndicatorsLog from "../QualityIndicatorsLog";
// SerologyDashboard.jsx
// ISO 15189:2022 & ISO 27001:2022 Compliant Serology Module

import { useState, useEffect, useCallback } from "react";
import { useAuth } from "../../../context/AuthContext";
import { db } from "../../../firebase";
import {
  collection, addDoc, getDocs, doc, getDoc,
  updateDoc, query, where, orderBy, serverTimestamp
} from "firebase/firestore";
import { calculateLinearRegression, calculateBlandAltman } from "../../../utils/biochemHelpers";
import WeeklyDutyRoster from "../../../components/Common/WeeklyDutyRoster";
import TemperatureDashboard from "../../../modules/TemperatureMonitoring/TemperatureDashboard";
import SampleRejectionDashboard from "../SampleRejection/SampleRejectionDashboard";
import MachineMaintenanceConsole from "../../../modules/MachineMaintenance/MachineMaintenanceConsole";

import CentralIQCDashboard from "../../../modules/CentralIQC/CentralIQCDashboard";
import LotVerificationDashboard from "../../../modules/LotVerification/LotVerificationDashboard";
import SampleRetentionView from "../biochemistry/SampleRetentionView";
import IntraDeptMeetingForm from "../IntraDeptMeetingForm";
import SampleIntegrityChecks from "../SampleIntegrityChecks";
import WorkHandover from "../../WorkHandover";
import ReagentCalibrationDashboard from "../../../modules/ReagentCalibration/ReagentCalibrationDashboard";
import ErrorRecords from "../ErrorRecords";

const S = {
  wrap: { fontFamily: "'Inter',system-ui,sans-serif", background: "#F7F6F2", minHeight: "100vh", display: "flex" },
  sidebar: { width: 260, background: "#fff", borderRight: "0.5px solid #E0DDD6", display: "flex", flexDirection: "column", height: "100vh", position: "sticky", top: 0, overflowY: "auto" },
  content: { flex: 1, overflowY: "auto", padding: "20px 24px" },
  navItem: (active) => ({
    display: "flex", alignItems: "center", gap: 10, padding: "9px 16px", cursor: "pointer", fontSize: 12,
    color: active ? "#9D174D" : "#5F5E5A",
    background: active ? "#FDF2F8" : "transparent",
    borderLeft: active ? "4px solid #EC4899" : "4px solid transparent",
    fontWeight: active ? 600 : 400,
    transition: "all 0.15s ease"
  }),
  sectionHeader: { padding: "12px 16px 4px", fontSize: 9.5, fontWeight: 700, textTransform: "uppercase", letterSpacing: "0.08em", color: "#B4B2A9" },
  card: { background: "#fff", border: "0.5px solid #E0DDD6", borderRadius: 12, overflow: "hidden", marginBottom: 20 },
  cardHeader: { padding: "12px 16px", borderBottom: "0.5px solid #E0DDD6", background: "#FAFAF8", display: "flex", alignItems: "center", justifyContent: "space-between" },
  cardTitle: { fontSize: 13, fontWeight: 600, color: "#2C2C2A" },
  cardBody: { padding: 16 },
  inp: {
    padding: "7px 10px", border: "0.5px solid #D3D1C7", borderRadius: 6, fontSize: 12,
    background: "#fff", color: "#2C2C2A", width: "100%", boxSizing: "border-box", outline: "none"
  },
  btn: (bg, color) => ({
    padding: "6px 12px", background: bg || "#EC4899", color: color || "#FDF2F8",
    border: "none", borderRadius: 6, fontSize: 12, fontWeight: 500, cursor: "pointer", outline: "none"
  }),
  table: { width: "100%", borderCollapse: "collapse", fontSize: 12 },
  th: { padding: "8px 12px", borderBottom: "0.5px solid #E0DDD6", color: "#888780", fontWeight: 500, textAlign: "left", background: "#FAFAF8" },
  td: { padding: "10px 12px", borderBottom: "0.5px solid #F1EFE8", color: "#2C2C2A" },
  grid: (cols) => ({
    display: "grid", gridTemplateColumns: `repeat(${cols}, 1fr)`, gap: 12, marginBottom: 12
  }),
  label: { fontSize: 11, fontWeight: 500, color: "#5F5E5A", display: "block", marginBottom: 4 }
};

const TABS = [
  // GENERAL & PERSONNEL
  { key: "roster", label: "Weekly Duty Roster", icon: "📅", cat: "General & Personnel" },
  { key: "responsibility_matrix", label: "Responsibility & Auth Matrix", icon: "🔑", cat: "General & Personnel" },
  { key: "cont_edu", label: "Continuing Education", icon: "📘", cat: "General & Personnel" },
  { key: "training_effectiveness", label: "Training Effectiveness", icon: "🎓", cat: "General & Personnel" },
  { key: "intra_dept_meeting", label: "Intra-Dept Meeting Form", icon: "🤝", cat: "General & Personnel" },

  // PRE EXAMINATION PROCESS
  { key: "sample_stability", label: "Stored Sample Stability Verification", icon: "📥", cat: "Pre Examination Process" },
  { key: "sample_rejection", label: "Sample Rejection Log", icon: "❌", cat: "Pre Examination Process" },
  { key: "sample_retention", label: "Sample Retention Policy", icon: "📁", cat: "Pre Examination Process" },
  { key: "serology_temp_monitoring", label: "Temperature & Humidity Monitoring", icon: "🌡️", cat: "Pre Examination Process" },
  { key: "pending_handover", label: "Pending Work Handover", icon: "🔄", cat: "Pre Examination Process" },
  { key: "non_conformance", label: "Non-Conformance", icon: "⚠️", cat: "Pre Examination Process" },
  { key: "housekeeping", label: "Housekeeping Connection", icon: "🧹", cat: "Pre Examination Process" },
  { key: "serology_store_module", label: "Store Module", icon: "📦", cat: "Pre Examination Process" },

  // EXAMINATION PROCESS
  { key: "advisory", label: "Advisory Services Form", icon: "📖", cat: "Examination Process" },
  { key: "lot_verification", label: "Lot-to-Lot Verification", icon: "⚖️", cat: "Examination Process" },
  { key: "inter_machine_comp", label: "Inter-machine Comparability", icon: "🔄", cat: "Examination Process" },
  { key: "reagent_calibration", label: "Reagent Calibration", icon: "🧪", cat: "Examination Process" },
  { key: "error_records", label: "Error Records", icon: "⚠️", cat: "Examination Process" },
  { key: "critical_result", label: "Critical Result log", icon: "📞", cat: "Examination Process" },
  { key: "serology_quality_indicators", label: "Quality Indicators Log", icon: "📈", cat: "Examination Process" },
  { key: "revised_report", label: "Revised Report Log", icon: "📝", cat: "Examination Process" },

  // INTERNAL QUALITY CONTROL
  { key: "central_iqc", label: "Central IQC Module", icon: "🌐", cat: "Internal Quality Control" },

  // EXTERNAL QUALITY PROGRAM (EQAS)
  { key: "serology_eqa_program", label: "EQAS Program Overview", icon: "🌐", cat: "External Quality (EQAS)" },
  { key: "serology_eqa_sample_details", label: "EQA Sample Registry", icon: "📦", cat: "External Quality (EQAS)" },
  { key: "serology_trend_shift_eqa", label: "Trend & Shift - EQA", icon: "📈", cat: "External Quality (EQAS)" },
  { key: "serology_corrective_eqa", label: "Corrective Actions: EQA", icon: "🛠️", cat: "External Quality (EQAS)" },
  { key: "serology_eqa_alternative", label: "EQA Alternate Methods", icon: "➗", cat: "External Quality (EQAS)" },

  // EQUIPMENT MAINTENANCE
  { key: "calibration_board", label: "Calibration Status Board", icon: "🖥️", cat: "Equipment Maintenance" },
  { key: "method_comp", label: "Method/Instrument Comp", icon: "⚖️", cat: "Equipment Maintenance" },
  { key: "machine_maintenance", label: "Machine Maintenance", icon: "🔧", cat: "Equipment Maintenance" },
  { key: "ext_audit", label: "External Audit Eval", icon: "📋", cat: "Equipment Maintenance" },
  { key: "int_audit", label: "Internal Audit Eval", icon: "📋", cat: "Equipment Maintenance" },
  { key: "kit_inserts", label: "Kit Inserts Archive", icon: "📁", cat: "Equipment Maintenance" }
];

export default function SerologyDashboard({ role, userName }) {
  const [searchParams] = useSearchParams();
  const queryTab = searchParams.get("tab");
  const [activeTab, setActiveTab] = useState(queryTab || "roster");
  useEffect(() => {
    const tab = searchParams.get("tab");
    if (tab) {
      setActiveTab(tab);
      const tabObj = TABS.find(t => t.key === tab);
      
    }
  }, [searchParams]);

  const [featureFlags, setFeatureFlags] = useState({});
  const [employees, setEmployees] = useState([]);
  const [testList, setTestList] = useState([]);
  const [logs, setLogs] = useState([]);
  
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);

  

  // Forms
  const [testForm, setTestForm] = useState({
    testName: "", equipment: "Alinity CI 1", method: "CMIA",
    unit: "S/CO", refRanges: "Non-reactive (<1.0)", criticalLow: "Reactive (>1.0)", criticalHigh: "Reactive (>1.0)",
    qcMean: "1.0", qcSD: "0.05"
  });

  const [iqcForm, setIqcForm] = useState({
    testId: "", level: "Level 1", value: "", mean: "", sd: "", lotNumber: "LOT-SR-26"
  });

  const [genericForm, setGenericForm] = useState({
    inspector: userName || "", val: "", status: "Pass", remarks: ""
  });

  const [lotInput, setLotInput] = useState({
    currentLotName: "LOT-SR-A", newLotName: "LOT-SR-B",
    pts: Array.from({ length: 20 }, (_, i) => ({ id: `S${String(i+1).padStart(3,"0")}`, cur: (10 + Math.random()*2).toFixed(2), new: (10 + Math.random()*2).toFixed(2) }))
  });
  const [lotResult, setLotResult] = useState(null);

  const loadInitial = useCallback(async () => {
    setLoading(true);
    try {
      const settingsSnap = await getDoc(doc(db, "appSettings", "features"));
      if (settingsSnap.exists()) setFeatureFlags(settingsSnap.data());
      
      const empSnap = await getDocs(collection(db, "employees"));
      setEmployees(empSnap.docs.map(d => ({ id: d.id, ...d.data() })));

      const testSnap = await getDocs(query(collection(db, "testMaster"), where("department", "==", "Serology")));
      const loadedTests = testSnap.docs.map(d => ({ id: d.id, ...d.data() }));
      setTestList(loadedTests);
      
      if (loadedTests.length > 0) {
        setIqcForm(prev => ({
          ...prev,
          testId: loadedTests[0].id,
          mean: loadedTests[0].qcMean || "",
          sd: loadedTests[0].qcSD || "",
          unit: loadedTests[0].unit || ""
        }));
      }
    } catch (e) {
      console.warn(e);
    } finally {
      setLoading(false);
    }
  }, []);

  const loadTabRecords = useCallback(async () => {
    try {
      
        const snap = await getDocs(query(collection(db, "interactiveLogs"), where("department", "==", "Serology"), where("featureKey", "==", `ser_${activeTab}`), orderBy("createdAt", "desc")));
        setLogs(snap.docs.map(d => ({ id: d.id, ...d.data() })));
      
    } catch (e) {
      console.warn(e);
    }
  }, [activeTab]);

  useEffect(() => {
    loadInitial();
  }, [loadInitial]);

  useEffect(() => {
    loadTabRecords();
  }, [loadTabRecords]);

  useEffect(() => {
    const x = lotInput.pts.map(p => parseFloat(p.cur) || 0);
    const y = lotInput.pts.map(p => parseFloat(p.new) || 0);
    const regression = calculateLinearRegression(x, y);
    const bland = calculateBlandAltman(x, y);
    setLotResult({ regression, bland });
  }, [lotInput.pts]);

  ;

  const handleAddTest = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      await addDoc(collection(db, "testMaster"), {
        ...testForm,
        department: "Serology",
        createdAt: serverTimestamp(),
        createdBy: userName || "Admin"
      });
      alert("Test Master record added.");
      setTestForm({
        testName: "", equipment: "Alinity CI 1", method: "CMIA",
        unit: "S/CO", refRanges: "Non-reactive (<1.0)", criticalLow: "Reactive (>1.0)", criticalHigh: "Reactive (>1.0)",
        qcMean: "1.0", qcSD: "0.05"
      });
      loadInitial();
    } catch (e) {
      console.error(e);
    } finally {
      setSaving(false);
    }
  };

  const handleGenericLogSubmit = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      await addDoc(collection(db, "interactiveLogs"), {
        department: "Serology",
        featureKey: `ser_${activeTab}`,
        createdAt: serverTimestamp(),
        createdBy: userName || "Staff",
        data: {
          date: new Date().toISOString().split("T")[0],
          inspector: genericForm.inspector,
          val: genericForm.val,
          status: genericForm.status,
          remarks: genericForm.remarks
        }
      });
      alert("Log successfully recorded.");
      setGenericForm({ inspector: userName || "", val: "", status: "Pass", remarks: "" });
      loadTabRecords();
    } catch (e) {
      console.error(e);
    } finally {
      setSaving(false);
    }
  };

  const triggerBreakdownReport = async (eqName) => {
    const details = window.prompt(`Report equipment breakdown for ${eqName}. Please enter failure details:`);
    if (!details) return;
    try {
      await addDoc(collection(db, "actionRequests"), {
        addressedDepartment: "Biomedical",
        status: "Open",
        equipment: eqName,
        details: `Reported from Serology: ${details}`,
        createdAt: serverTimestamp(),
        createdBy: userName || "Staff"
      });
      alert(`Breakdown request logged with Biomedical Engineering for ${eqName}.`);
    } catch (e) {
      console.error(e);
    }
  };

  const triggerCAPARequest = async (title, val) => {
    const confirm = window.confirm(`Failed quality check detected (${val}). Would you like to log a CAPA request with the Quality Department?`);
    if (!confirm) return;
    try {
      await addDoc(collection(db, "capa"), {
        source: "Serology IQC Failure",
        details: `IQC run for ${title} yielded value ${val} which exceeds limit.`,
        status: "Open",
        createdAt: serverTimestamp(),
        createdBy: userName || "Staff"
      });
      alert("CAPA Corrective Action Request successfully logged.");
    } catch (e) {
      console.error(e);
    }
  };

  const visibleItems = TABS.filter(item => featureFlags[`ser_${item.key}`] !== false);
  const categories = [
    "General & Personnel", 
    "Pre Examination Process", 
    "Examination Process", 
    "Internal Quality Control", 
    "External Quality (EQAS)", 
    "Equipment Maintenance"
  ];

  return (
    <div style={S.wrap}>
      {/* Side Navigation */}
      <div style={S.sidebar}>
        <div style={{ padding: "14px 16px", borderBottom: "0.5px solid #E0DDD6" }}>
          <div style={{ fontSize: 13, fontWeight: 600, color: "#9D174D" }}>Serology Console</div>
          <div style={{ fontSize: 9.5, color: "#EC4899", marginTop: 2, fontWeight: 500 }}>ISO 15189:2022 Monitoring</div>
        </div>
        {categories.map(cat => {
          const items = visibleItems.filter(i => i.cat === cat);
          if (items.length === 0) return null;
          return (
            <div key={cat}>
              <div style={S.sectionHeader}>{cat}</div>
              {items.map(item => (
                <div
                  key={item.key}
                  style={S.navItem(activeTab === item.key)}
                  onClick={() => setActiveTab(item.key)}
                >
                  <span>{item.icon}</span>
                  <span>{item.label}</span>
                </div>
              ))}
            </div>
          );
        })}
      </div>

      {/* Main Content Pane */}
      <div style={S.content}>
        {activeTab === "central_iqc" && <CentralIQCDashboard />}
        {activeTab === "lot_verification" && <LotVerificationDashboard departmentOverride="Serology" />}
        {activeTab === "inter_machine_comp" && <LotVerificationDashboard departmentOverride="Serology" initialTab="comparability" />}
        {activeTab === "reagent_calibration" && <ReagentCalibrationDashboard department="Serology" />}
        {activeTab === "error_records" && <ErrorRecords department="Serology" />}
        {activeTab === "intra_dept_meeting" && <IntraDeptMeetingForm department="Serology" />}
        {activeTab === "sample_stability" && <SampleIntegrityChecks department="Serology" />}
        {activeTab === "sample_rejection" && <SampleRejectionDashboard department="Serology" />}
        {activeTab === "sample_retention" && <SampleRetentionView department="Serology" />}
        {activeTab === "serology_temp_monitoring" && <TemperatureDashboard department="Serology" />}
        {activeTab === "pending_handover" && <WorkHandover department="Serology" />}
        {activeTab === "machine_maintenance" && <MachineMaintenanceConsole department="Serology" />}
        {activeTab === "serology_quality_indicators" && <QualityIndicatorsLog department="Serology" />}
        {activeTab === "serology_store_module" && <StoreModule department="Serology" role={role} userName={typeof userName !== 'undefined' ? userName : ''} />}

        {/* Weekly Duty Roster */}
        {activeTab === "roster" && (
          <WeeklyDutyRoster department="Serology" role={role} userName={userName} />
        )}

        {/* Dynamic Generic Forms & Logs */}
        {activeTab !== "central_iqc" && activeTab !== "lot_verification" && activeTab !== "inter_machine_comp" && activeTab !== "reagent_calibration" && activeTab !== "error_records" && activeTab !== "intra_dept_meeting" && activeTab !== "sample_stability" && activeTab !== "sample_rejection" && activeTab !== "sample_retention" && activeTab !== "serology_temp_monitoring" && activeTab !== "pending_handover" && activeTab !== "machine_maintenance" && activeTab !== "serology_quality_indicators" && activeTab !== "serology_store_module" && activeTab !== "roster" && !activeTab.endsWith("_eqa_program") && !activeTab.endsWith("_eqa_sample_details") && !activeTab.endsWith("_trend_shift_eqa") && !activeTab.endsWith("_corrective_eqa") && !activeTab.endsWith("_eqa_alternative") && (
          <div>
            <div style={S.card}>
              <div style={S.cardHeader}>
                <span style={S.cardTitle}>Log New Entry — {TABS.find(t => t.key === activeTab)?.label}</span>
                {activeTab.startsWith("maint_") && (
                  <button style={S.btn("#FFF5F5", "#A32D2D")} onClick={() => triggerBreakdownReport(TABS.find(t => t.key === activeTab)?.label)}>
                    🚨 Report Equipment Breakdown
                  </button>
                )}
              </div>
              <div style={S.cardBody}>
                <form onSubmit={handleGenericLogSubmit}>
                  <div style={S.grid(3)}>
                    <div>
                      <span style={S.label}>Inspector / Operator</span>
                      <input style={S.inp} value={genericForm.inspector} readOnly />
                    </div>
                    <div>
                      <span style={S.label}>Status / Observation</span>
                      <select style={S.inp} value={genericForm.status} onChange={e => setGenericForm(p => ({ ...p, status: e.target.value }))}>
                        <option value="Pass">Pass / Normal</option>
                        <option value="Fail">Fail / Outlier</option>
                        <option value="N/A">Not Applicable</option>
                      </select>
                    </div>
                    <div>
                      <span style={S.label}>Value / Measurement (if any)</span>
                      <input style={S.inp} value={genericForm.val} onChange={e => setGenericForm(p => ({ ...p, val: e.target.value }))} placeholder="e.g. 4°C, 0.45 OD" />
                    </div>
                  </div>
                  <div style={{ marginBottom: 12 }}>
                    <span style={S.label}>Remarks / Actions taken</span>
                    <input style={S.inp} value={genericForm.remarks} onChange={e => setGenericForm(p => ({ ...p, remarks: e.target.value }))} placeholder="Details or comments..." />
                  </div>
                  <div style={{ display: "flex", justifyContent: "flex-end" }}>
                    <button style={S.btn()} type="submit" disabled={saving}>Save Log</button>
                  </div>
                </form>
              </div>
            </div>

            {/* Historical logs */}
            <div style={S.card}>
              <div style={S.cardHeader}><span style={S.cardTitle}>Historical Log History</span></div>
              <div style={S.cardBody}>
                <table style={S.table}>
                  <thead>
                    <tr>
                      <th style={S.th}>Date</th>
                      <th style={S.th}>Inspector</th>
                      <th style={S.th}>Status</th>
                      <th style={S.th}>Value</th>
                      <th style={S.th}>Remarks</th>
                      <th style={S.th}>Supportive Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {logs.length === 0 ? (
                      <tr><td colSpan="6" style={{ ...S.td, textAlign: "center", color: "#888780" }}>No audit logs recorded for this category yet.</td></tr>
                    ) : (
                      logs.map(log => {
                        const d = log.data || {};
                        return (
                          <tr key={log.id}>
                            <td style={S.td}>{d.date || log.createdAt?.toDate?.().toISOString().split("T")[0] || "—"}</td>
                            <td style={S.td}>{d.inspector || log.createdBy}</td>
                            <td style={S.td}>
                              <span style={{
                                padding: "2px 8px", borderRadius: 10, fontSize: 10, fontWeight: 600,
                                background: d.status === "Pass" ? "#E1F5EE" : "#FFF5F5",
                                color: d.status === "Pass" ? "#085041" : "#A32D2D"
                              }}>{d.status}</span>
                            </td>
                            <td style={S.td}>{d.val || "—"}</td>
                            <td style={S.td}>{d.remarks || "—"}</td>
                            <td style={S.td}>
                              {d.status === "Fail" && (
                                <button
                                  onClick={() => triggerCAPARequest(TABS.find(t => t.key === activeTab)?.label, d.val || "Fail")}
                                  style={{ ...S.btn("#FFF5F5", "#A32D2D"), padding: "2px 6px", fontSize: 10 }}
                                >
                                  ⚠️ Raise CAPA
                                </button>
                              )}
                            </td>
                          </tr>
                        );
                      })
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}
        {/* ── SUB-FEATURE: EQAS CONSOLE ── */}
        {activeTab && (activeTab.endsWith("_eqa_program") || activeTab.endsWith("_eqa_sample_details") || activeTab.endsWith("_trend_shift_eqa") || activeTab.endsWith("_corrective_eqa") || activeTab.endsWith("_eqa_alternative")) && (
          <EQASConsole department="Serology" initialTab={activeTab} />
        )}
        </div>
    </div>
  );
}