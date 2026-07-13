// MachineMaintenanceConsole.jsx
// ISO 15189:2022 §6.4.6 Compliant Central Machine Maintenance Console

import React, { useState, useEffect, useCallback } from "react";
import { useAuth } from "../../context/AuthContext";
import { db } from "../../firebase";
import { collection, getDocs } from "firebase/firestore";
import {
  loadTasksMaster, saveTaskMasterItem, seedDefaultTasks, deleteTaskMasterItem,
  saveMaintenanceRun, loadMaintenanceRuns, verifyRunLog, qualityVerifyRunLog
} from "./machineMaintenanceService";

const S = {
  wrap: { fontFamily: "'Inter',system-ui,sans-serif", padding: "0 0 24px" },
  card: { background: "#fff", border: "0.5px solid #E0DDD6", borderRadius: 12, overflow: "hidden", marginBottom: 20 },
  cardHeader: { padding: "14px 20px", borderBottom: "0.5px solid #E0DDD6", background: "#FAFAF8", display: "flex", alignItems: "center", justifyContent: "space-between" },
  cardTitle: { fontSize: 14, fontWeight: 600, color: "#2C2C2A" },
  cardBody: { padding: 20 },
  inp: {
    padding: "8px 12px", border: "0.5px solid #D3D1C7", borderRadius: 6, fontSize: 12.5,
    background: "#fff", color: "#2C2C2A", width: "100%", boxSizing: "border-box", outline: "none"
  },
  btn: (bg, color) => ({
    padding: "7px 14px", background: bg || "#0F6E56", color: color || "#E1F5EE",
    border: "none", borderRadius: 6, fontSize: 12.5, fontWeight: 500, cursor: "pointer", outline: "none"
  }),
  grid: (cols) => ({
    display: "grid", gridTemplateColumns: `repeat(${cols}, 1fr)`, gap: 14, marginBottom: 14
  }),
  label: { fontSize: 11, fontWeight: 500, color: "#5F5E5A", display: "block", marginBottom: 4 },
  table: { width: "100%", borderCollapse: "collapse", fontSize: 12.5 },
  th: { padding: "9px 12px", borderBottom: "0.5px solid #E0DDD6", color: "#888780", fontWeight: 500, textAlign: "left", background: "#FAFAF8" },
  td: { padding: "11px 12px", borderBottom: "0.5px solid #F1EFE8", color: "#2C2C2A" },
  subTabs: { display: "flex", borderBottom: "0.5px solid #E0DDD6", marginBottom: 20, gap: 16 },
  subTabBtn: (active) => ({
    padding: "10px 4px", fontSize: 13, background: "none", border: "none",
    borderBottom: active ? "2.5px solid #0F6E56" : "2.5px solid transparent",
    color: active ? "#0F6E56" : "#64748B", fontWeight: active ? 600 : 400, cursor: "pointer", outline: "none"
  }),
  badge: (status) => {
    let bg = "#F5F5F5", color = "#6B7280";
    if (status === "Pending Verification") { bg = "#FEF3C7"; color = "#D97706"; }
    else if (status === "Verified") { bg = "#D1FAE5"; color = "#059669"; }
    else if (status === "Quality Verified") { bg = "#DBEAFE"; color = "#2563EB"; }
    return { padding: "3px 8px", borderRadius: 12, fontSize: 11, fontWeight: 600, background: bg, color };
  }
};

export default function MachineMaintenanceConsole({ department }) {
  const { name: currentUserName, role } = useAuth();
  const [activeSubTab, setActiveSubTab] = useState("checklist"); // "checklist" | "verification" | "history" | "config"
  const [equipmentList, setEquipmentList] = useState([]);
  const [selectedEqId, setSelectedEqId] = useState("");
  const [selectedFreq, setSelectedFreq] = useState("Daily");
  const [tasks, setTasks] = useState([]);
  const [checklistValues, setChecklistValues] = useState({});
  const [historyLogs, setHistoryLogs] = useState([]);
  const [selectedDept, setSelectedDept] = useState(department || "Biochemistry");

  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [expandedLogId, setExpandedLogId] = useState(null);

  // Task config state
  const [newConfigTaskName, setNewConfigTaskName] = useState("");
  const [newConfigFreq, setNewConfigFreq] = useState("Daily");

  // Run form operator sign-off
  const [operatorName, setOperatorName] = useState(currentUserName || "");
  const [remarks, setRemarks] = useState("");

  const isBME = role === "Biomedical Admin" || role === "Biomedical Engineer" || role === "Admin" || role === "Managing Director";
  const isQuality = role === "Quality Manager" || role === "Admin" || role === "Managing Director";

  const DEPARTMENTS = ["Biochemistry", "Haematology", "Clinical Pathology", "Serology", "Microbiology", "Histopathology", "Molecular Biology", "Flow Cytometry", "Cytogenetics", "Molecular Genetics"];

  const matchesDepartment = (eqDept, formDept) => {
    if (!eqDept || !formDept) return false;
    const d1 = eqDept.toLowerCase().trim();
    const d2 = formDept.toLowerCase().trim();
    if (d1 === d2) return true;
    if (d1.includes("biochem") && d2.includes("biochem")) return true;
    if (d1.includes("haematology") && d2.includes("haematology")) return true;
    if (d1.includes("haematology") && d2.includes("hematology")) return true;
    if (d1.includes("hematology") && d2.includes("haematology")) return true;
    if (d1.includes("microbiol") && d2.includes("microbiol")) return true;
    if (d1.includes("serology") && d2.includes("serology")) return true;
    if (d1.includes("flow cytom") && d2.includes("flow cytom")) return true;
    if (d1.includes("cytogen") && d2.includes("cytogen")) return true;
    if (d1.includes("clinical path") && d2.includes("clinical path")) return true;
    if (d1.includes("histopath") && d2.includes("histopath")) return true;
    if (d1.includes("molecular") && d2.includes("molecular")) return true;
    return false;
  };

  // Load equipment
  const loadEquipment = useCallback(async () => {
    try {
      const snap = await getDocs(collection(db, "equipmentList"));
      const list = snap.docs.map(doc => ({ id: doc.id, ...doc.data() }));
      setEquipmentList(list);
    } catch (e) {
      console.error("Error fetching equipment master:", e);
    }
  }, []);

  useEffect(() => {
    loadEquipment();
  }, [loadEquipment]);

  // Filter equipment based on selected department (either lock-scoped or selected in master view)
  const filteredEquipment = equipmentList.filter(eq =>
    matchesDepartment(eq.department, selectedDept)
  );

  // Automatically select the first equipment when department changes
  useEffect(() => {
    if (filteredEquipment.length > 0) {
      setSelectedEqId(filteredEquipment[0].id);
    } else {
      setSelectedEqId("");
    }
  }, [selectedDept, equipmentList]);

  // Load checklist tasks for selected equipment
  const loadChecklistTasks = useCallback(async () => {
    if (!selectedEqId) {
      setTasks([]);
      return;
    }
    setLoading(true);
    try {
      const list = await loadTasksMaster(selectedEqId);
      setTasks(list);
      
      // Initialize checklist value states
      const initialVals = {};
      list.filter(t => t.frequency === selectedFreq).forEach(t => {
        initialVals[t.id] = false;
      });
      setChecklistValues(initialVals);
    } catch (e) {
      console.error(e);
    }
    setLoading(false);
  }, [selectedEqId, selectedFreq]);

  useEffect(() => {
    loadChecklistTasks();
  }, [loadChecklistTasks]);

  // Load history logs
  const loadHistory = useCallback(async () => {
    setLoading(true);
    try {
      const logs = await loadMaintenanceRuns(department ? selectedDept : null, null);
      setHistoryLogs(logs);
    } catch (e) {
      console.error(e);
    }
    setLoading(false);
  }, [department, selectedDept]);

  useEffect(() => {
    loadHistory();
  }, [loadHistory, activeSubTab]);

  const handleCheckboxToggle = (taskId) => {
    setChecklistValues(prev => ({ ...prev, [taskId]: !prev[taskId] }));
  };

  // Submit completed maintenance checklist run
  const handleRunSubmit = async (e) => {
    e.preventDefault();
    if (!selectedEqId || !operatorName.trim()) {
      alert("Please select equipment and sign operator name.");
      return;
    }
    const selectedEq = equipmentList.find(eq => eq.id === selectedEqId);
    if (!selectedEq) return;

    const filteredTasks = tasks.filter(t => t.frequency === selectedFreq);
    if (filteredTasks.length === 0) {
      alert("No tasks configured for the selected frequency. Add tasks in Configuration tab first.");
      return;
    }

    setSaving(true);
    try {
      const taskStates = filteredTasks.map(t => ({
        taskId: t.id,
        taskName: t.taskName,
        checked: !!checklistValues[t.id]
      }));

      await saveMaintenanceRun({
        equipmentId: selectedEqId,
        equipmentName: selectedEq.name,
        assetCode: selectedEq.assetCode || "",
        department: selectedEq.department,
        frequency: selectedFreq,
        tasks: taskStates,
        loggedBy: operatorName,
        remarks: remarks
      });

      alert("Maintenance Checklist Log successfully submitted.");
      setRemarks("");
      loadHistory();
    } catch (e) {
      console.error(e);
      alert("Failed to submit checklist run log.");
    }
    setSaving(false);
  };

  // Biomedical Verification handler
  const handleVerify = async (logId) => {
    const ok = window.confirm("Verify that this maintenance run has been performed satisfactorily?");
    if (!ok) return;
    try {
      await verifyRunLog(logId, currentUserName || "BME Engineer");
      alert("Log successfully verified.");
      loadHistory();
    } catch (e) {
      console.error(e);
      alert("Error verifying maintenance log.");
    }
  };

  // Quality Monthly Verification handler
  const handleQualityVerify = async (logId) => {
    const ok = window.confirm("Perform monthly compliance verification on this maintenance run?");
    if (!ok) return;
    try {
      await qualityVerifyRunLog(logId, currentUserName || "Quality Manager");
      alert("Monthly Quality Verification signed successfully.");
      loadHistory();
    } catch (e) {
      console.error(e);
      alert("Error signing Quality verification.");
    }
  };

  // Config: Add task to master
  const handleAddTaskMaster = async (e) => {
    e.preventDefault();
    if (!selectedEqId || !newConfigTaskName.trim()) return;
    setSaving(true);
    try {
      await saveTaskMasterItem(selectedEqId, newConfigTaskName, newConfigFreq);
      setNewConfigTaskName("");
      loadChecklistTasks();
      alert("Task successfully added to Master checklist.");
    } catch (e) {
      console.error(e);
      alert("Error adding task.");
    }
    setSaving(false);
  };

  // Config: Delete task from master
  const handleDeleteTaskMaster = async (taskId) => {
    const ok = window.confirm("Are you sure you want to remove this task from the master checklist?");
    if (!ok) return;
    try {
      await deleteTaskMasterItem(taskId);
      loadChecklistTasks();
      alert("Task removed successfully.");
    } catch (e) {
      console.error(e);
    }
  };

  // Config: Seed default tasks
  const handleSeedDefaults = async () => {
    if (!selectedEqId) return;
    const ok = window.confirm("Seed 17 standard daily, monthly, and post-maintenance compliance tasks for this equipment?");
    if (!ok) return;
    setSaving(true);
    try {
      await seedDefaultTasks(selectedEqId);
      loadChecklistTasks();
      alert("Default tasks successfully seeded.");
    } catch (e) {
      console.error(e);
      alert("Error seeding default tasks.");
    }
    setSaving(false);
  };

  return (
    <div style={S.wrap}>
      {/* Sub tabs navigation */}
      <div style={S.subTabs}>
        <button style={S.subTabBtn(activeSubTab === "checklist")} onClick={() => setActiveSubTab("checklist")}>
          📋 Run Maintenance Log
        </button>
        {(isBME || isQuality) && (
          <button style={S.subTabBtn(activeSubTab === "verification")} onClick={() => setActiveSubTab("verification")}>
            🔍 Pending Verification ({historyLogs.filter(h => h.status !== "Quality Verified").length})
          </button>
        )}
        <button style={S.subTabBtn(activeSubTab === "history")} onClick={() => setActiveSubTab("history")}>
          🗂 History Log Register
        </button>
        {(isBME || isQuality) && (
          <button style={S.subTabBtn(activeSubTab === "config")} onClick={() => setActiveSubTab("config")}>
            ⚙ Config Task Master
          </button>
        )}
      </div>

      {/* Select Department (Only visible to admins/BME if department prop is not locked) */}
      {!department && (
        <div style={{ ...S.card, padding: 14, background: "#EEF2FF", borderColor: "#C7D2FE", display: "flex", gap: 16, alignItems: "center", marginBottom: 16 }}>
          <div style={{ fontSize: 13, fontWeight: 600, color: "#3730A3" }}>Active Laboratory Department Filter:</div>
          <select style={{ ...S.inp, width: 220 }} value={selectedDept} onChange={e => setSelectedDept(e.target.value)}>
            {DEPARTMENTS.map(d => <option key={d} value={d}>{d}</option>)}
          </select>
        </div>
      )}

      {/* ── SUB-TAB 1: RUN CHECKLIST LOG ── */}
      {activeSubTab === "checklist" && (
        <div style={S.grid(filteredEquipment.length > 0 ? "1.2fr 1fr" : 1)}>
          {filteredEquipment.length === 0 ? (
            <div style={{ ...S.card, padding: 40, textAlign: "center", color: "#64748B" }}>
              No equipment found for {selectedDept}. Register equipment under Biomedical Master data first.
            </div>
          ) : (
            <>
              {/* Checklist form */}
              <div style={S.card}>
                <div style={S.cardHeader}><span style={S.cardTitle}>Execute Maintenance Checklist Run</span></div>
                <form onSubmit={handleRunSubmit} style={S.cardBody}>
                  <div style={S.grid(2)}>
                    <div>
                      <label style={S.label}>Select Instrument *</label>
                      <select style={S.inp} value={selectedEqId} onChange={e => setSelectedEqId(e.target.value)} required>
                        {filteredEquipment.map(eq => (
                          <option key={eq.id} value={eq.id}>{eq.name} ({eq.assetCode})</option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label style={S.label}>Checklist Interval Frequency *</label>
                      <select style={S.inp} value={selectedFreq} onChange={e => setSelectedFreq(e.target.value)} required>
                        <option>Daily</option>
                        <option>Weekly</option>
                        <option>Monthly</option>
                        <option>After Maintenance</option>
                      </select>
                    </div>
                  </div>

                  <div style={{ margin: "20px 0" }}>
                    <div style={{ fontSize: 12, fontWeight: 600, color: "#475569", marginBottom: 12, borderBottom: "0.5px solid #F1EFE8", paddingBottom: 6 }}>
                      {selectedFreq} Checklist Tasks Items:
                    </div>
                    {loading ? (
                      <div style={{ padding: 20, textAlign: "center", color: "#64748B", fontSize: 12 }}>Loading tasks...</div>
                    ) : tasks.filter(t => t.frequency === selectedFreq).length === 0 ? (
                      <div style={{ background: "#FAFAF8", padding: 20, borderRadius: 8, border: "0.5px solid #E0DDD6", textAlign: "center" }}>
                        <div style={{ fontSize: 12, color: "#64748B", marginBottom: 8 }}>No tasks configured for this equipment & frequency.</div>
                        {(isBME || isQuality) && (
                          <button type="button" onClick={handleSeedDefaults} style={S.btn("#0F6E56", "#E1F5EE")}>
                            Seed Default ISO Tasks
                          </button>
                        )}
                      </div>
                    ) : (
                      <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
                        {tasks.filter(t => t.frequency === selectedFreq).map(t => (
                          <label key={t.id} style={{ display: "flex", alignItems: "flex-start", gap: 10, fontSize: 13, cursor: "pointer", padding: "6px 8px", borderRadius: 6, background: checklistValues[t.id] ? "#ECFDF5" : "#FAFAF8", border: checklistValues[t.id] ? "0.5px solid #A7F3D0" : "0.5px solid #E2E8F0", transition: "all 0.15s ease" }}>
                            <input type="checkbox" checked={!!checklistValues[t.id]} onChange={() => handleCheckboxToggle(t.id)} style={{ marginTop: 3 }} />
                            <span>{t.taskName}</span>
                          </label>
                        ))}
                      </div>
                    )}
                  </div>

                  <div style={S.grid(2)}>
                    <div>
                      <label style={S.label}>Technologist Signature *</label>
                      <input style={S.inp} value={operatorName} onChange={e => setOperatorName(e.target.value)} required placeholder="Initials/Name" />
                    </div>
                    <div>
                      <label style={S.label}>Deviation Remarks / Action Taken</label>
                      <input style={S.inp} value={remarks} onChange={e => setRemarks(e.target.value)} placeholder="e.g. Cleared sampler block" />
                    </div>
                  </div>

                  <div style={{ display: "flex", justifyContent: "flex-end", marginTop: 16 }}>
                    <button type="submit" style={S.btn()} disabled={saving}>
                      {saving ? "Submitting Log..." : "Submit Log Checklist"}
                    </button>
                  </div>
                </form>
              </div>

              {/* Quick instructions panel */}
              <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
                <div style={{ ...S.card, padding: 16, background: "#FAFAF8" }}>
                  <div style={{ fontSize: 13, fontWeight: 600, color: "#1F2937", marginBottom: 6 }}>ISO 15189:2022 §6.4.6 Maintenance Requirements</div>
                  <div style={{ fontSize: 12, color: "#4B5563", lineHeight: "1.5" }}>
                    Maintenance logs are legally binding records of quality assurance. Make sure to:
                    <ul style={{ paddingLeft: 16, marginTop: 4 }}>
                      <li>Verify column and sampler leakages daily.</li>
                      <li>Flush waste lines and check solvent reservoirs.</li>
                      <li>Escalate any failures to Biomedical using a Breakdown log.</li>
                      <li>Maintain monthly verification sign-offs.</li>
                    </ul>
                  </div>
                </div>
              </div>
            </>
          )}
        </div>
      )}

      {/* ── SUB-TAB 2: PENDING VERIFICATION ── */}
      {activeSubTab === "verification" && (
        <div style={S.card}>
          <div style={S.cardHeader}><span style={S.cardTitle}>Checklists Pending Engineering & Quality Verification</span></div>
          <div style={{ padding: 0 }}>
            <table style={S.table}>
              <thead>
                <tr>
                  <th style={S.th}>Equipment</th>
                  <th style={S.th}>Frequency</th>
                  <th style={S.th}>Logged At</th>
                  <th style={S.th}>Operator</th>
                  <th style={S.th}>Status</th>
                  <th style={S.th} style={{ textAlign: "right" }}>Actions</th>
                </tr>
              </thead>
              <tbody>
                {historyLogs.filter(h => h.status !== "Quality Verified").length === 0 ? (
                  <tr><td colSpan="6" style={{ ...S.td, textAlign: "center", padding: 30, color: "#64748B" }}>No runs pending verification.</td></tr>
                ) : (
                  historyLogs.filter(h => h.status !== "Quality Verified").map(log => (
                    <tr key={log.id}>
                      <td style={S.td}>
                        <div style={{ fontWeight: 600 }}>{log.equipmentName}</div>
                        <div style={{ fontSize: 11, color: "#64748B", marginTop: 2 }}>Code: {log.assetCode || "—"}</div>
                      </td>
                      <td style={S.td}>{log.frequency}</td>
                      <td style={S.td}>{new Date(log.loggedAt).toLocaleString("en-IN")}</td>
                      <td style={S.td}>{log.loggedBy}</td>
                      <td style={S.td}><span style={S.badge(log.status)}>{log.status}</span></td>
                      <td style={S.td} style={{ textAlign: "right" }}>
                        <div style={{ display: "inline-flex", gap: 8 }}>
                          {log.status === "Pending Verification" && isBME && (
                            <button onClick={() => handleVerify(log.id)} style={S.btn("#D97706", "#FFF")}>
                              ✓ Verify Run
                            </button>
                          )}
                          {log.status === "Verified" && isQuality && (
                            <button onClick={() => handleQualityVerify(log.id)} style={S.btn("#2563EB", "#FFF")}>
                              🛡 Quality Monthly Sign
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* ── SUB-TAB 3: HISTORY REGISTER ── */}
      {activeSubTab === "history" && (
        <div style={S.card}>
          <div style={S.cardHeader}><span style={S.cardTitle}>Activity Logs & Verification History</span></div>
          <div style={{ padding: 0 }}>
            <table style={S.table}>
              <thead>
                <tr>
                  <th style={S.th}>Date & Operator</th>
                  <th style={S.th}>Equipment</th>
                  <th style={S.th}>Frequency</th>
                  <th style={S.th}>Status</th>
                  <th style={S.th}>Verification Signatures</th>
                  <th style={S.th} style={{ textAlign: "right" }}>Checklist</th>
                </tr>
              </thead>
              <tbody>
                {historyLogs.length === 0 ? (
                  <tr><td colSpan="6" style={{ ...S.td, textAlign: "center", padding: 30, color: "#64748B" }}>No maintenance logs recorded.</td></tr>
                ) : (
                  historyLogs.map(log => {
                    const expanded = expandedLogId === log.id;
                    const itemsDone = log.tasks?.filter(t => t.checked).length || 0;
                    const totalItems = log.tasks?.length || 0;
                    return (
                      <React.Fragment key={log.id}>
                        <tr>
                          <td style={S.td}>
                            <div style={{ fontWeight: 600 }}>{new Date(log.loggedAt).toLocaleDateString("en-IN")}</div>
                            <div style={{ fontSize: 11, color: "#64748B", marginTop: 2 }}>By: {log.loggedBy}</div>
                          </td>
                          <td style={S.td}>
                            <div style={{ fontWeight: 600 }}>{log.equipmentName}</div>
                            <div style={{ fontSize: 11, color: "#64748B" }}>Code: {log.assetCode || "—"}</div>
                          </td>
                          <td style={S.td}>{log.frequency}</td>
                          <td style={S.td}><span style={S.badge(log.status)}>{log.status}</span></td>
                          <td style={S.td}>
                            <div style={{ fontSize: 11.5, color: "#475569" }}>
                              {log.verifiedBy && <div>⚙ BME: {log.verifiedBy} ({new Date(log.verifiedAt).toLocaleDateString("en-IN")})</div>}
                              {log.qualityVerifiedBy && <div style={{ color: "#2563EB", marginTop: 2 }}>🛡 Quality: {log.qualityVerifiedBy} ({new Date(log.qualityVerifiedAt).toLocaleDateString("en-IN")})</div>}
                              {!log.verifiedBy && !log.qualityVerifiedBy && <div style={{ color: "#94A3B8" }}>No verification signs logged.</div>}
                            </div>
                          </td>
                          <td style={S.td} style={{ textAlign: "right" }}>
                            <button onClick={() => setExpandedLogId(expanded ? null : log.id)} style={S.btn("#FAFAF8", "#475569")}>
                              {expanded ? "Hide Details ✕" : `View (${itemsDone}/${totalItems} items)`}
                            </button>
                          </td>
                        </tr>
                        {expanded && (
                          <tr>
                            <td colSpan="6" style={{ ...S.td, background: "#F8FAFC", padding: "16px 24px" }}>
                              <div style={{ fontSize: 13, fontWeight: 600, color: "#334155", marginBottom: 8 }}>Checklist Run Details:</div>
                              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10 }}>
                                {log.tasks?.map((t, idx) => (
                                  <div key={idx} style={{ display: "flex", alignItems: "center", gap: 8, fontSize: 12 }}>
                                    <span style={{ color: t.checked ? "#10B981" : "#EF4444", fontWeight: 700 }}>
                                      {t.checked ? "✓ Done" : "✗ Not Done"}
                                    </span>
                                    <span style={{ color: "#475569" }}>{t.taskName}</span>
                                  </div>
                                ))}
                              </div>
                              {log.remarks && (
                                <div style={{ marginTop: 12, borderTop: "0.5px solid #E2E8F0", paddingTop: 8, fontSize: 12, color: "#475569" }}>
                                  <strong>Deviation / Actions Remarks:</strong> {log.remarks}
                                </div>
                              )}
                            </td>
                          </tr>
                        )}
                      </React.Fragment>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* ── SUB-TAB 4: CONFIG TASK MASTER ── */}
      {activeSubTab === "config" && (isBME || isQuality) && (
        <div style={S.grid("1.2fr 1fr")}>
          {/* Config form */}
          <div style={S.card}>
            <div style={S.cardHeader}><span style={S.cardTitle}>Configure Tasks Master Checklist</span></div>
            <div style={S.cardBody}>
              <div style={{ marginBottom: 16 }}>
                <label style={S.label}>Select Instrument to Configure *</label>
                <select style={S.inp} value={selectedEqId} onChange={e => setSelectedEqId(e.target.value)} required>
                  {filteredEquipment.map(eq => (
                    <option key={eq.id} value={eq.id}>{eq.name} ({eq.assetCode})</option>
                  ))}
                </select>
              </div>

              {selectedEqId && (
                <form onSubmit={handleAddTaskMaster} style={{ borderTop: "0.5px solid #F1EFE8", paddingTop: 16 }}>
                  <div style={{ fontSize: 13, fontWeight: 600, color: "#475569", marginBottom: 12 }}>Add Checklist Task:</div>
                  <div style={S.grid("2fr 1fr")}>
                    <div>
                      <label style={S.label}>Task Checklist Item Name *</label>
                      <input style={S.inp} value={newConfigTaskName} onChange={e => setNewConfigTaskName(e.target.value)} required placeholder="e.g. Check columns for leakage" />
                    </div>
                    <div>
                      <label style={S.label}>Log Frequency *</label>
                      <select style={S.inp} value={newConfigFreq} onChange={e => setNewConfigFreq(e.target.value)} required>
                        <option>Daily</option>
                        <option>Weekly</option>
                        <option>Monthly</option>
                        <option>After Maintenance</option>
                      </select>
                    </div>
                  </div>
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginTop: 12 }}>
                    <button type="button" onClick={handleSeedDefaults} style={S.btn("#FAFAF8", "#475569")}>
                      Seed 17 Default ISO Tasks
                    </button>
                    <button type="submit" style={S.btn()} disabled={saving}>
                      {saving ? "Adding..." : "+ Add Task to Master"}
                    </button>
                  </div>
                </form>
              )}
            </div>
          </div>

          {/* Configured checklists summary */}
          <div style={S.card}>
            <div style={S.cardHeader}><span style={S.cardTitle}>Current Configured Tasks</span></div>
            <div style={{ padding: 0, maxHeight: 400, overflowY: "auto" }}>
              {tasks.length === 0 ? (
                <div style={{ padding: 30, textAlign: "center", color: "#64748B", fontSize: 12 }}>No tasks configured yet. Seed defaults above to start.</div>
              ) : (
                <table style={S.table}>
                  <thead>
                    <tr>
                      <th style={S.th}>Task Checklist Name</th>
                      <th style={S.th}>Freq.</th>
                      <th style={S.th} style={{ textAlign: "right" }}>Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {tasks.map(t => (
                      <tr key={t.id}>
                        <td style={S.td}>{t.taskName}</td>
                        <td style={S.td}>{t.frequency}</td>
                        <td style={S.td} style={{ textAlign: "right" }}>
                          <button onClick={() => handleDeleteTaskMaster(t.id)} style={{ background: "none", border: "none", color: "#EF4444", cursor: "pointer", fontSize: 14 }}>
                            ✕
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
