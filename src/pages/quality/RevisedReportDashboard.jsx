// RevisedReportDashboard.jsx
import { useState, useEffect, useCallback } from "react";
import { useAuth } from "../../context/AuthContext";
import { 
  createRevisionRequest, getRevisedReports, 
  authorizeRevision, logRevisionNotification, getRevisionAuditTrail 
} from "./revisedReportService";

export default function RevisedReportDashboard({ department }) {
  const { role, userName } = useAuth();
  
  const [activeSubTab, setActiveSubTab] = useState("overview");
  const [revisions, setRevisions] = useState([]);
  const [auditLogs, setAuditLogs] = useState([]);
  const [selectedDept, setSelectedDept] = useState(department || "Biochemistry");
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);

  // Form State: Request
  const [requestForm, setRequestForm] = useState({
    patientName: "",
    patientId: "",
    originalReportNumber: "",
    originalReportDate: new Date().toISOString().split("T")[0],
    testName: "",
    originalResult: "",
    revisedResult: "",
    reason: ""
  });

  // Notification State
  const [selectedRep, setSelectedRep] = useState(null);
  const [notifyForm, setNotifyForm] = useState({
    recipient: "",
    method: "Telephone",
    dateTime: new Date().toISOString().slice(0, 16)
  });

  // Search/Filters
  const [searchQuery, setSearchQuery] = useState("");
  const [filterStatus, setFilterStatus] = useState("All");

  // Evidence Attachments State (Max 7 documents)
  const [attachments, setAttachments] = useState([]);

  const handleFileSelection = (e) => {
    const files = Array.from(e.target.files);
    if (attachments.length + files.length > 7) {
      alert("You can attach a maximum of 7 documents/evidence files.");
      return;
    }

    const newAttachments = [...attachments];
    files.forEach(file => {
      const reader = new FileReader();
      reader.onload = (event) => {
        if (newAttachments.some(att => att.name === file.name && att.size === file.size)) return;
        newAttachments.push({
          name: file.name,
          size: file.size,
          type: file.type,
          base64: file.size < 150000 ? event.target.result : ""
        });
        setAttachments([...newAttachments]);
      };
      reader.readAsDataURL(file);
    });
  };

  const removeAttachment = (index) => {
    setAttachments(attachments.filter((_, idx) => idx !== index));
  };

  const loadData = useCallback(async () => {
    setLoading(true);
    const revs = await getRevisedReports(department ? department : "All");
    const audits = await getRevisionAuditTrail();

    // Sort
    revs.sort((a, b) => new Date(b.createdAt?.seconds * 1000) - new Date(a.createdAt?.seconds * 1000));
    audits.sort((a, b) => new Date(b.timestamp?.seconds * 1000) - new Date(a.timestamp?.seconds * 1000));

    setRevisions(revs);
    setAuditLogs(audits);
    setLoading(false);
  }, [department]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  // Technologist creates revision request
  const handleRequestSubmit = async (e) => {
    e.preventDefault();
    if (!requestForm.patientName || !requestForm.patientId || !requestForm.originalReportNumber || !requestForm.reason) {
      alert("Please fill in Patient Name, ID, Accession Number, and Reason for Revision.");
      return;
    }

    setSaving(true);
    try {
      await createRevisionRequest({
        ...requestForm,
        department: department || selectedDept,
        revisedBy: userName || "Technologist",
        attachments: attachments
      });
      alert("Revised report request submitted successfully. Awaiting HOD approval.");
      setAttachments([]);
      setRequestForm({
        patientName: "",
        patientId: "",
        originalReportNumber: "",
        originalReportDate: new Date().toISOString().split("T")[0],
        testName: "",
        originalResult: "",
        revisedResult: "",
        reason: ""
      });
      loadData();
      setActiveSubTab("overview");
    } catch (err) {
      alert("Error submitting request. Please try again.");
    } finally {
      setSaving(false);
    }
  };

  // HOD/Admin authorizes request
  const handleAuthorize = async (reportId) => {
    if (!window.confirm("Are you sure you want to authorize this report revision?")) return;
    
    setSaving(true);
    try {
      await authorizeRevision(reportId, userName || "HOD / Approver");
      alert("Revision authorized successfully. Clinician notification is now required.");
      loadData();
    } catch (err) {
      alert("Error authorizing revision.");
    } finally {
      setSaving(false);
    }
  };

  // Log user communication
  const handleNotificationSubmit = async (e) => {
    e.preventDefault();
    if (!selectedRep || !notifyForm.recipient) {
      alert("Please select a report and fill in the Recipient details.");
      return;
    }

    setSaving(true);
    try {
      await logRevisionNotification(selectedRep.id, {
        ...notifyForm,
        loggedBy: userName || "Quality Executive"
      });
      alert("Notification communication logged. This revision case is now closed.");
      setSelectedRep(null);
      setNotifyForm({
        recipient: "",
        method: "Telephone",
        dateTime: new Date().toISOString().slice(0, 16)
      });
      loadData();
    } catch (err) {
      alert("Error logging notification.");
    } finally {
      setSaving(false);
    }
  };

  // Export to CSV
  const handleExportCSV = () => {
    const headers = "New Report No,Original Report No,Patient ID,Patient Name,Department,Test,Revision Date,Status,Notification Method\n";
    const rows = filteredRevisions.map(r => 
      `"${r.newReportNumber}","${r.originalReportNumber}","${r.patientId}","${r.patientName}","${r.department}","${r.testName}","${r.revisionDate || ""}","${r.status}","${r.notificationMethod || ""}"`
    ).join("\n");
    const blob = new Blob([headers + rows], { type: "text/csv" });
    const url = window.URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.setAttribute("href", url);
    a.setAttribute("download", `Revised_Reports_${department || "Global"}_${new Date().toISOString().split("T")[0]}.csv`);
    a.click();
  };

  // Filtering
  const filteredRevisions = revisions.filter(r => {
    const matchDept = !department ? (selectedDept === "All" || r.department === selectedDept) : true;
    const matchStatus = filterStatus === "All" || r.status === filterStatus;
    const matchSearch = r.patientName?.toLowerCase().includes(searchQuery.toLowerCase()) ||
                        r.patientId?.toLowerCase().includes(searchQuery.toLowerCase()) ||
                        r.originalReportNumber?.toLowerCase().includes(searchQuery.toLowerCase()) ||
                        r.testName?.toLowerCase().includes(searchQuery.toLowerCase());
    return matchDept && matchStatus && matchSearch;
  });

  // KPI aggregates
  const totalRevs = filteredRevisions.length;
  const pendingAuthCount = filteredRevisions.filter(r => r.status === "Pending Authorization").length;
  const pendingNotifCount = filteredRevisions.filter(r => r.status === "Authorized").length;
  const closedCount = filteredRevisions.filter(r => r.status === "Closed").length;

  // Stats analysis for reason codes
  const reasonBreakdown = filteredRevisions.reduce((acc, r) => {
    const reason = r.reason?.toLowerCase() || "other";
    let category = "Clerical Error";
    if (reason.includes("hemoly") || reason.includes("sample") || reason.includes("clot")) category = "Pre-Analytical Exception";
    else if (reason.includes("calibrat") || reason.includes("control") || reason.includes("reagent")) category = "Analytical Deviation";
    else if (reason.includes("delay") || reason.includes("print")) category = "Post-Analytical Shift";

    acc[category] = (acc[category] || 0) + 1;
    return acc;
  }, {});

  const S = {
    wrap: { fontFamily: "'Inter', sans-serif" },
    tabBar: { display: "flex", gap: 6, borderBottom: "1.5px solid #E2E8F0", marginBottom: 16 },
    tab: (active) => ({
      padding: "8px 16px", cursor: "pointer", fontSize: 12.5, fontWeight: active ? 600 : 400,
      color: active ? "#0F6E56" : "#475569",
      borderBottom: active ? "3px solid #0F6E56" : "3px solid transparent",
      background: "transparent", border: "none", outline: "none"
    }),
    statGrid: { display: "grid", gridTemplateColumns: "repeat(4, 1fr)", gap: 14, marginBottom: 20 },
    statCard: (bg, border) => ({
      background: bg || "#fff", border: `0.5px solid ${border || "#CBD5E1"}`, borderRadius: 10, padding: 14,
      display: "flex", flexDirection: "column", gap: 4
    }),
    statNum: (color) => ({ fontSize: 24, fontWeight: 700, color: color || "#1E293B" }),
    statLabel: { fontSize: 10.5, fontWeight: 500, color: "#64748B", textTransform: "uppercase" },
    card: { background: "#fff", border: "0.5px solid #CBD5E1", borderRadius: 12, overflow: "hidden", marginBottom: 20 },
    cardHeader: { padding: "12px 16px", borderBottom: "0.5px solid #CBD5E1", background: "#F8FAFC", display: "flex", alignItems: "center", justifyContent: "space-between" },
    cardTitle: { fontSize: 13, fontWeight: 600, color: "#1E293B" },
    cardBody: { padding: 16 },
    inp: { padding: "6px 10px", border: "0.5px solid #CBD5E1", borderRadius: 6, fontSize: 12, width: "100%", boxSizing: "border-box", outline: "none" },
    label: { fontSize: 11, fontWeight: 500, color: "#475569", display: "block", marginBottom: 4 },
    btn: (bg, color) => ({
      padding: "6px 14px", background: bg || "#0F6E56", color: color || "#FFF",
      border: "none", borderRadius: 6, fontSize: 12, fontWeight: 500, cursor: "pointer", outline: "none"
    }),
    table: { width: "100%", borderCollapse: "collapse", fontSize: 12 },
    th: { padding: "8px 12px", borderBottom: "0.5px solid #CBD5E1", color: "#475569", fontWeight: 600, textAlign: "left", background: "#F8FAFC" },
    td: { padding: "10px 12px", borderBottom: "0.5px solid #F1F5F9", color: "#1E293B" },
    badge: (status) => {
      const colors = {
        "Pending Authorization": { bg: "#FFF2CC", color: "#7F6000" },
        Authorized: { bg: "#E8F0FE", color: "#1A73E8" },
        Closed: { bg: "#E2F0D9", color: "#385723" }
      };
      const c = colors[status] || { bg: "#F1F5F9", color: "#475569" };
      return {
        padding: "2px 8px", borderRadius: 12, fontSize: 10.5, fontWeight: 600,
        background: c.bg, color: c.color, border: `0.5px solid ${c.color}`
      };
    }
  };

  const DEPT_OPTS = [
    "Biochemistry", "Haematology", "Microbiology", "Serology", 
    "Flow Cytometry", "Cytogenetics", "Clinical Pathology", 
    "Histopathology", "Molecular Biology", "Molecular Genetics"
  ];

  return (
    <div style={S.wrap}>
      {/* Top dashboard layout header */}
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 16 }}>
        <div>
          <h2 style={{ margin: 0, fontSize: 16, fontWeight: 700, color: "#1E293B" }}>
            ISO 15189:2022 Central Revised Reports Log
          </h2>
          <p style={{ margin: "2px 0 0", fontSize: 11, color: "#64748B" }}>
            Traceability and audit monitoring of amended, corrected, and revised laboratory outputs.
          </p>
        </div>
        
        {/* Filters */}
        <div style={{ display: "flex", gap: 10, alignItems: "center" }}>
          {!department ? (
            <select 
              value={selectedDept} 
              onChange={e => setSelectedDept(e.target.value)}
              style={{ padding: "4px 8px", border: "0.5px solid #CBD5E1", borderRadius: 6, fontSize: 12 }}
            >
              <option value="All">All Departments</option>
              {DEPT_OPTS.map(d => <option key={d} value={d}>{d}</option>)}
            </select>
          ) : (
            <span style={{ fontSize: 11, background: "#D1FAE5", color: "#065F46", padding: "4px 10px", borderRadius: 6, fontWeight: 600 }}>
              🏢 {department} Dashboard Scope
            </span>
          )}
          <button onClick={loadData} style={S.btn("#64748B", "#FFF")}>🔄 Refresh</button>
        </div>
      </div>

      {/* Tabs */}
      <div style={S.tabBar}>
        <button onClick={() => setActiveSubTab("overview")} style={S.tab(activeSubTab === "overview")}>
          📊 Analytics & Indicators
        </button>
        <button onClick={() => setActiveSubTab("request")} style={S.tab(activeSubTab === "request")}>
          ➕ File Revision Request
        </button>
        <button onClick={() => setActiveSubTab("approvals")} style={S.tab(activeSubTab === "approvals")}>
          🔑 Pending HOD Sign-offs ({pendingAuthCount})
        </button>
        <button onClick={() => setActiveSubTab("notifications")} style={S.tab(activeSubTab === "notifications")}>
          📞 Clinician Communications ({pendingNotifCount})
        </button>
        <button onClick={() => setActiveSubTab("audit")} style={S.tab(activeSubTab === "audit")}>
          📋 Audit Trail & Search
        </button>
      </div>

      {activeSubTab === "overview" && (
        <div>
          {/* Stats grid */}
          <div style={S.statGrid}>
            <div style={S.statCard(null, null)}>
              <span style={S.statLabel}>Total Revisions</span>
              <span style={S.statNum()}>{totalRevs}</span>
              <span style={{ fontSize: 9.5, color: "#64748B" }}>Total logged cases</span>
            </div>
            <div style={S.statCard(null, null)}>
              <span style={S.statLabel}>Pending HOD Sign-off</span>
              <span style={S.statNum("#B45309")}>{pendingAuthCount}</span>
              <span style={{ fontSize: 9.5, color: "#B45309" }}>Requires authorized review</span>
            </div>
            <div style={S.statCard(null, null)}>
              <span style={S.statLabel}>Awaiting Notification</span>
              <span style={S.statNum("#1D4ED8")}>{pendingNotifCount}</span>
              <span style={{ fontSize: 9.5, color: "#1D4ED8", fontWeight: 600 }}>Clinician alert required</span>
            </div>
            <div style={S.statCard("#ECFDF5", "#A7F3D0")}>
              <span style={S.statLabel}>Closed Files</span>
              <span style={S.statNum("#047857")}>{closedCount}</span>
              <span style={{ fontSize: 9.5, color: "#047857", fontWeight: 600 }}>ISO §7.10 compliant</span>
            </div>
          </div>

          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 20 }}>
            {/* Reason codes bar chart */}
            <div style={S.card}>
              <div style={S.cardHeader}>
                <span style={S.cardTitle}>Revision Reason Code Analysis</span>
              </div>
              <div style={S.cardBody}>
                {Object.keys(reasonBreakdown).length === 0 ? (
                  <div style={{ padding: 20, textAlign: "center", color: "#64748B", fontSize: 12 }}>
                    No revised report logs recorded yet.
                  </div>
                ) : (
                  <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
                    {Object.entries(reasonBreakdown).map(([category, count]) => {
                      const pct = Math.round((count / totalRevs) * 100);
                      return (
                        <div key={category}>
                          <div style={{ display: "flex", justifyContent: "space-between", fontSize: 11.5, marginBottom: 4 }}>
                            <span style={{ fontWeight: 600, color: "#334155" }}>{category}</span>
                            <span style={{ fontWeight: 700, color: "#475569" }}>{count} ({pct}%)</span>
                          </div>
                          <div style={{ width: "100%", height: 8, background: "#E2E8F0", borderRadius: 20, overflow: "hidden" }}>
                            <div style={{
                              width: `${pct}%`, height: "100%",
                              background: category.includes("Clerical") ? "#DC2626" : category.includes("Analytical") ? "#3B82F6" : "#0F6E56",
                              borderRadius: 20
                            }} />
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>

            {/* ISO Compliance info */}
            <div style={S.card}>
              <div style={S.cardHeader}>
                <span style={S.cardTitle}>ISO 15189:2022 Reporting Standards</span>
              </div>
              <div style={S.cardBody}>
                <div style={{ display: "flex", flexDirection: "column", gap: 10, fontSize: 12, color: "#475569" }}>
                  <div>
                    <strong>§7.4.1.3 Amended Reports</strong>
                    <p style={{ margin: "2px 0 0", color: "#64748B", fontSize: 11.5 }}>
                      Amended/revised results must remain traceable. The original results must be retained, and the new report must contain the revision date, authorizer, and reason.
                    </p>
                  </div>
                  <div>
                    <strong>Notification Mandate</strong>
                    <p style={{ margin: "2px 0 0", color: "#64748B", fontSize: 11.5 }}>
                      Any change in report results that impacts patient care requires direct communication to the ordering clinician. The name, date, time, and method must be recorded.
                    </p>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {activeSubTab === "request" && (
        <div style={S.card}>
          <div style={S.cardHeader}>
            <span style={S.cardTitle}>File Report Revision Request</span>
            <span style={{ fontSize: 10, background: "#FEE2E2", color: "#991B1B", padding: "2px 8px", borderRadius: 12 }}>
              Traceable Request Entry
            </span>
          </div>
          <div style={S.cardBody}>
            <form onSubmit={handleRequestSubmit}>
              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12, marginBottom: 12 }}>
                <div>
                  <span style={S.label}>Patient Name *</span>
                  <input 
                    style={S.inp} 
                    required 
                    value={requestForm.patientName} 
                    onChange={e => setRequestForm({...requestForm, patientName: e.target.value})} 
                  />
                </div>
                <div>
                  <span style={S.label}>Patient ID / MRN *</span>
                  <input 
                    style={S.inp} 
                    required 
                    value={requestForm.patientId} 
                    onChange={e => setRequestForm({...requestForm, patientId: e.target.value})} 
                  />
                </div>
              </div>

              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12, marginBottom: 12 }}>
                <div>
                  <span style={S.label}>Original Report / Accession Number *</span>
                  <input 
                    style={S.inp} 
                    placeholder="e.g. LAB-2026-001245" 
                    required 
                    value={requestForm.originalReportNumber} 
                    onChange={e => setRequestForm({...requestForm, originalReportNumber: e.target.value})} 
                  />
                </div>
                <div>
                  <span style={S.label}>Original Report Date</span>
                  <input 
                    type="date"
                    style={S.inp} 
                    value={requestForm.originalReportDate} 
                    onChange={e => setRequestForm({...requestForm, originalReportDate: e.target.value})} 
                  />
                </div>
              </div>

              <div style={{ marginBottom: 12 }}>
                <span style={S.label}>Assay / Test Name(s) *</span>
                <input 
                  style={S.inp} 
                  placeholder="e.g. Serum Potassium" 
                  required 
                  value={requestForm.testName} 
                  onChange={e => setRequestForm({...requestForm, testName: e.target.value})} 
                />
              </div>

              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12, marginBottom: 12 }}>
                <div>
                  <span style={S.label}>Original Results *</span>
                  <textarea 
                    style={{...S.inp, height: 60, resize: "none"}} 
                    placeholder="e.g. Potassium: 6.8 mmol/L" 
                    required 
                    value={requestForm.originalResult} 
                    onChange={e => setRequestForm({...requestForm, originalResult: e.target.value})} 
                  />
                </div>
                <div>
                  <span style={S.label}>Revised Results *</span>
                  <textarea 
                    style={{...S.inp, height: 60, resize: "none"}} 
                    placeholder="e.g. Potassium: 4.8 mmol/L (Initial value hemolysed artifact)" 
                    required 
                    value={requestForm.revisedResult} 
                    onChange={e => setRequestForm({...requestForm, revisedResult: e.target.value})} 
                  />
                </div>
              </div>

              <div style={{ marginBottom: 16 }}>
                <span style={S.label}>Mandatory Reason for Revision *</span>
                <input 
                  style={S.inp} 
                  placeholder="e.g. In vitro cell lysis artifact causing false high Potassium. redrawn sample verified." 
                  required 
                  value={requestForm.reason} 
                  onChange={e => setRequestForm({...requestForm, reason: e.target.value})} 
                />
              </div>

              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: 20, marginTop: 12 }}>
                {/* Bottom Left: Evidence Attachments */}
                <div style={{ flex: 1, maxWidth: "60%" }}>
                  <span style={S.label}>Supporting Attachments / Evidence (Max 7 files)</span>
                  <input 
                    type="file" 
                    multiple 
                    onChange={handleFileSelection} 
                    style={{ fontSize: 11, color: "#475569" }}
                    disabled={attachments.length >= 7}
                  />
                  {attachments.length > 0 && (
                    <div style={{ marginTop: 8, display: "flex", flexWrap: "wrap", gap: 6 }}>
                      {attachments.map((file, idx) => (
                        <div key={idx} style={{ display: "flex", alignItems: "center", gap: 6, background: "#F1F5F9", border: "0.5px solid #CBD5E1", padding: "4px 8px", borderRadius: 6, fontSize: 11 }}>
                          <span style={{ color: "#334155" }}>📎 {file.name.length > 15 ? file.name.substring(0, 12) + "..." : file.name}</span>
                          <button 
                            type="button" 
                            onClick={() => removeAttachment(idx)}
                            style={{ background: "none", border: "none", color: "#EF4444", cursor: "pointer", fontSize: 10, fontWeight: 600, padding: 0 }}
                          >
                            ×
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                {/* Bottom Right: Submit Button */}
                <div style={{ display: "flex", alignItems: "flex-end", height: "100%", paddingTop: 16 }}>
                  <button type="submit" disabled={saving} style={S.btn(null, null)}>
                    {saving ? "Submitting Request..." : "✓ Submit Revision Request"}
                  </button>
                </div>
              </div>
            </form>
          </div>
        </div>
      )}

      {activeSubTab === "approvals" && (
        <div style={S.card}>
          <div style={S.cardHeader}>
            <span style={S.cardTitle}>Authorized Sign-off Panel (Supervisor/HOD)</span>
            <span style={{ fontSize: 10, background: "#FFF2CC", color: "#7F6000", padding: "2px 8px", borderRadius: 12 }}>
              Awaiting sign-off: {pendingAuthCount}
            </span>
          </div>
          <div style={{ overflowX: "auto" }}>
            {filteredRevisions.filter(r => r.status === "Pending Authorization").length === 0 ? (
              <div style={{ padding: 30, textAlign: "center", color: "#64748B" }}>No pending revisions requiring authorization.</div>
            ) : (
              <table style={S.table}>
                <thead>
                  <tr>
                    <th style={S.th}>Accession</th>
                    <th style={S.th}>Patient Details</th>
                    <th style={S.th}>Original vs Revised</th>
                    <th style={S.th}>Revision Reason</th>
                    <th style={S.th}>Requested By</th>
                    <th style={S.th}>Sign-off</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredRevisions.filter(r => r.status === "Pending Authorization").map(r => (
                    <tr key={r.id}>
                      <td style={{ ...S.td, fontWeight: 600 }}>
                        <div>{r.originalReportNumber}</div>
                        <div style={{ fontSize: 10, color: "#1D4ED8", fontFamily: "monospace" }}>→ {r.newReportNumber}</div>
                      </td>
                      <td style={S.td}>
                        <div><strong>{r.patientName}</strong></div>
                        <div style={{ fontSize: 10, color: "#64748B" }}>ID: {r.patientId} | Dept: {r.department}</div>
                      </td>
                      <td style={S.td}>
                        <div style={{ color: "#991B1B" }}><strong>Original:</strong> {r.originalResult}</div>
                        <div style={{ color: "#166534", marginTop: 4 }}><strong>Revised:</strong> {r.revisedResult}</div>
                        {r.attachments && r.attachments.length > 0 && (
                          <div style={{ marginTop: 6, display: "flex", flexWrap: "wrap", gap: 4 }}>
                            {r.attachments.map((file, idx) => (
                              <span key={idx} style={{ fontSize: 9.5, background: "#EFF6FF", color: "#1D4ED8", border: "0.5px solid #BFDBFE", padding: "2px 6px", borderRadius: 4, display: "inline-block" }} title={file.name}>
                                📎 {file.name.length > 12 ? file.name.substring(0, 9) + "..." : file.name}
                              </span>
                            ))}
                          </div>
                        )}
                      </td>
                      <td style={{ ...S.td, color: "#B45309", fontWeight: 500 }}>"{r.reason}"</td>
                      <td style={S.td}>{r.revisedBy}</td>
                      <td style={S.td}>
                        <button 
                          onClick={() => handleAuthorize(r.id)}
                          disabled={saving}
                          style={S.btn("#0F6E56", "#FFF")}
                        >
                          Approve & Issue
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        </div>
      )}

      {activeSubTab === "notifications" && (
        <div style={{ display: "grid", gridTemplateColumns: "1.2fr 1fr", gap: 20 }}>
          {/* Pending notification list */}
          <div style={S.card}>
            <div style={S.cardHeader}>
              <span style={S.cardTitle}>Authorized Revisions Needing Clinician Alerts</span>
            </div>
            <div style={{ overflowX: "auto" }}>
              {filteredRevisions.filter(r => r.status === "Authorized").length === 0 ? (
                <div style={{ padding: 30, textAlign: "center", color: "#64748B" }}>No pending clinician notifications.</div>
              ) : (
                <table style={S.table}>
                  <thead>
                    <tr>
                      <th style={S.th}>Accession</th>
                      <th style={S.th}>Patient</th>
                      <th style={S.th}>Revised Result</th>
                      <th style={S.th}>Action</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredRevisions.filter(r => r.status === "Authorized").map(r => (
                      <tr key={r.id}>
                        <td style={S.td}>{r.newReportNumber}</td>
                        <td style={S.td}>{r.patientName}</td>
                        <td style={{ ...S.td, color: "#166534" }}>{r.revisedResult}</td>
                        <td style={S.td}>
                          <button 
                            onClick={() => setSelectedRep(r)}
                            style={S.btn(selectedRep?.id === r.id ? "#64748B" : "#1A73E8", "#FFF")}
                          >
                            Select to Log
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </div>
          </div>

          {/* Notification form */}
          <div style={S.card}>
            <div style={S.cardHeader}>
              <span style={S.cardTitle}>Log Clinician Alert / Notification</span>
            </div>
            <div style={S.cardBody}>
              {selectedRep ? (
                <form onSubmit={handleNotificationSubmit}>
                  <div style={{ background: "#EFF6FF", border: "0.5px solid #BFDBFE", borderRadius: 8, padding: 10, marginBottom: 12, fontSize: 11.5 }}>
                    <strong>Selected Patient:</strong> {selectedRep.patientName} ({selectedRep.patientId})
                    <br /><strong>New Report:</strong> {selectedRep.newReportNumber}
                  </div>

                  <div style={{ marginBottom: 12 }}>
                    <span style={S.label}>Clinician / Doctor Notified *</span>
                    <input 
                      style={S.inp} 
                      placeholder="e.g. Dr. Ramesh Kumar"
                      required 
                      value={notifyForm.recipient} 
                      onChange={e => setNotifyForm({...notifyForm, recipient: e.target.value})} 
                    />
                  </div>

                  <div style={{ marginBottom: 12 }}>
                    <span style={S.label}>Notification Method</span>
                    <select 
                      style={S.inp} 
                      value={notifyForm.method} 
                      onChange={e => setNotifyForm({...notifyForm, method: e.target.value})}
                    >
                      <option value="Telephone">Telephone Call</option>
                      <option value="Email">Email Delivery</option>
                      <option value="LIS Notification">LIS Auto-Alert</option>
                      <option value="Printed Copy">Printed copy delivered</option>
                      <option value="WhatsApp">WhatsApp alert</option>
                      <option value="Other">Other / Oral Handover</option>
                    </select>
                  </div>

                  <div style={{ marginBottom: 16 }}>
                    <span style={S.label}>Date & Time Notified</span>
                    <input 
                      type="datetime-local" 
                      style={S.inp} 
                      value={notifyForm.dateTime} 
                      onChange={e => setNotifyForm({...notifyForm, dateTime: e.target.value})} 
                    />
                  </div>

                  <button type="submit" disabled={saving} style={{...S.btn(null, null), width: "100%"}}>
                    {saving ? "Logging alert..." : "✓ Log Notification & Close Request"}
                  </button>
                </form>
              ) : (
                <div style={{ padding: 30, textAlign: "center", color: "#64748B", fontSize: 12 }}>
                  Select a revised report from the left panel to document clinician alert details.
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {activeSubTab === "audit" && (
        <div>
          {/* Search filters */}
          <div style={{
            display: "flex", gap: 12, marginBottom: 14, background: "#fff",
            padding: 12, borderRadius: 8, border: "0.5px solid #CBD5E1", flexWrap: "wrap", alignItems: "center"
          }}>
            <div style={{ display: "flex", flexDirection: "column", gap: 3, flex: 1 }}>
              <span style={{ fontSize: 9.5, fontWeight: 600, color: "#64748B" }}>Search Patient / Accession ID / Test</span>
              <input 
                type="text" 
                placeholder="Search..." 
                value={searchQuery}
                onChange={e => setSearchQuery(e.target.value)}
                style={{ padding: "5px 10px", border: "0.5px solid #CBD5E1", borderRadius: 6, fontSize: 12 }}
              />
            </div>

            <div style={{ display: "flex", flexDirection: "column", gap: 3 }}>
              <span style={{ fontSize: 9.5, fontWeight: 600, color: "#64748B" }}>Filter Status</span>
              <select 
                value={filterStatus} 
                onChange={e => setFilterStatus(e.target.value)}
                style={{ padding: "5px 10px", border: "0.5px solid #CBD5E1", borderRadius: 6, fontSize: 12 }}
              >
                <option value="All">All statuses</option>
                <option value="Pending Authorization">Pending Authorization</option>
                <option value="Authorized">Authorized (Pending notification)</option>
                <option value="Closed">Closed</option>
              </select>
            </div>

            <button onClick={handleExportCSV} style={S.btn("#E2E8F0", "#334155")}>
              📥 Export CSV
            </button>
          </div>

          {/* Audit trail list */}
          <div style={S.card}>
            <div style={S.cardHeader}>
              <span style={S.cardTitle}>Quality Audit Log (ISO 15189:2022 §7.4.1)</span>
              <span style={{ fontSize: 10, background: "#E2E8F0", padding: "2px 8px", borderRadius: 12 }}>
                Found: {filteredRevisions.length}
              </span>
            </div>
            <div style={{ overflowX: "auto" }}>
              {filteredRevisions.length === 0 ? (
                <div style={{ padding: 30, textAlign: "center", color: "#64748B" }}>No revision records matching search filters.</div>
              ) : (
                <table style={S.table}>
                  <thead>
                    <tr>
                      <th style={S.th}>New Report ID</th>
                      <th style={S.th}>Original Report ID</th>
                      <th style={S.th}>Patient Name</th>
                      <th style={S.th}>Test / Assay</th>
                      <th style={S.th}>Original Result</th>
                      <th style={S.th}>Revised Result</th>
                      <th style={S.th}>Revision Details</th>
                      <th style={S.th}>Notification Sign-off</th>
                      <th style={S.th}>Status</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredRevisions.map(r => (
                      <tr key={r.id}>
                        <td style={{ ...S.td, fontWeight: 600, color: "#DC2626" }}>{r.newReportNumber}</td>
                        <td style={S.td}>{r.originalReportNumber}</td>
                        <td style={S.td}>
                          <div><strong>{r.patientName}</strong></div>
                          <div style={{ fontSize: 10, color: "#64748B" }}>ID: {r.patientId} | Dept: {r.department}</div>
                        </td>
                        <td style={S.td}>{r.testName}</td>
                        <td style={{ ...S.td, color: "#991B1B", textDecoration: "line-through" }}>{r.originalResult}</td>
                        <td style={{ ...S.td, color: "#166534", fontWeight: 600 }}>{r.revisedResult}</td>
                        <td style={S.td}>
                          <div style={{ fontSize: 10.5, fontWeight: 600 }}>Reason: "{r.reason}"</div>
                          {r.attachments && r.attachments.length > 0 && (
                            <div style={{ marginTop: 6, display: "flex", flexWrap: "wrap", gap: 4 }}>
                              {r.attachments.map((file, idx) => (
                                <span key={idx} style={{ fontSize: 9.5, background: "#EFF6FF", color: "#1D4ED8", border: "0.5px solid #BFDBFE", padding: "2px 6px", borderRadius: 4, display: "inline-block" }} title={file.name}>
                                  📎 {file.name.length > 15 ? file.name.substring(0, 12) + "..." : file.name}
                                </span>
                              ))}
                            </div>
                          )}
                          {r.revisionDate && (
                            <div style={{ fontSize: 9.5, color: "#64748B", marginTop: 4 }}>
                              Authorized: {new Date(r.revisionDate).toLocaleString("en-IN")} by {r.authorizedBy}
                            </div>
                          )}
                        </td>
                        <td style={S.td}>
                          {r.status === "Closed" ? (
                            <div>
                              <div>{r.notifiedPerson}</div>
                              <div style={{ fontSize: 9.5, color: "#64748B" }}>
                                {r.notificationMethod} on {new Date(r.notificationDate).toLocaleString("en-IN")}
                              </div>
                            </div>
                          ) : (
                            <span style={{ fontSize: 10.5, color: "#DC2626", fontWeight: 600 }}>⚠️ Awaiting Clinician Alert</span>
                          )}
                        </td>
                        <td style={S.td}>
                          <span style={S.badge(r.status)}>{r.status}</span>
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
