import React, { useState } from "react";
import { CLSI_MASTER_DB, addPanelEntry, deletePanelEntry } from "../../modules/CentralIQC/MicrobiologySuite/utils/CLSIVerificationEngine";

const S = {
  wrap: { padding: 24, background: "#fff", border: "1px solid #E2E8F0", borderRadius: 12 },
  header: { display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 20 },
  title: { fontSize: 18, fontWeight: 700, margin: 0, color: "#0F172A" },
  btn: { padding: "8px 16px", background: "#0F6E56", color: "#fff", border: "none", borderRadius: 6, fontWeight: 600, cursor: "pointer", fontSize: 13 },
  btnSecondary: { padding: "8px 16px", background: "#F1F5F9", color: "#475569", border: "1px solid #CBD5E1", borderRadius: 6, fontWeight: 600, cursor: "pointer", fontSize: 13 },
  btnDanger: { padding: "4px 8px", background: "#FEE2E2", color: "#991B1B", border: "none", borderRadius: 4, fontWeight: 600, cursor: "pointer", fontSize: 11 },
  table: { width: "100%", borderCollapse: "collapse", fontSize: 13, marginTop: 16 },
  th: { padding: "10px 16px", textAlign: "left", background: "#F8FAFC", borderBottom: "1px solid #E2E8F0", color: "#475569", fontWeight: 600 },
  td: { padding: "10px 16px", borderBottom: "1px solid #F1F5F9", color: "#1E293B" },
  badge: (active) => ({
    padding: "4px 8px", borderRadius: 4, fontSize: 11, fontWeight: 600,
    background: active ? "#DCFCE7" : "#F1F5F9",
    color: active ? "#166534" : "#475569"
  }),
  tabs: { display: "flex", gap: 12, marginBottom: 20, borderBottom: "1px solid #E2E8F0", paddingBottom: 12 },
  tabBtn: (active) => ({
    padding: "8px 16px",
    background: active ? "#E1F5EE" : "transparent",
    color: active ? "#0F6E56" : "#64748B",
    border: "none",
    borderRadius: 6,
    fontWeight: 600,
    cursor: "pointer",
    fontSize: 13
  }),
  grid: { display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: 16, marginBottom: 16 },
  label: { display: "block", fontSize: 12, fontWeight: 600, color: "#475569", marginBottom: 6 },
  input: { width: "100%", padding: "8px 12px", border: "1px solid #CBD5E1", borderRadius: 6, fontSize: 13, boxSizing: "border-box" },
};

const INITIAL_DOC_DB = [
  { year: "2024", file: "CLSI_M100_Ed34.pdf", uploadedBy: "Admin", active: false },
  { year: "2025", file: "CLSI_M100_Ed35.pdf", uploadedBy: "Admin", active: false },
  { year: "2026", file: "CLSI_M100_Ed36_Draft.pdf", uploadedBy: "Quality Manager", active: true }
];

export default function CLSIManagement() {
  const [activeTab, setActiveTab] = useState("master"); // 'vault' or 'master'
  const [docDb, setDocDb] = useState(INITIAL_DOC_DB);
  
  // Master DB State
  const [panelDb, setPanelDb] = useState(CLSI_MASTER_DB);
  const [isAdding, setIsAdding] = useState(false);
  
  // New Entry Form State
  const [form, setForm] = useState({
    platform: "Adagio",
    strain: "Escherichia coli ATCC 25922",
    antibiotic: "",
    diskContent: "10 µg",
    testType: "Zone",
    minRange: "",
    maxRange: "",
    clsiYear: "2026"
  });

  const handleActivate = (year) => {
    setDocDb(docDb.map(item => ({ ...item, active: item.year === year })));
    alert(`CLSI M100 ${year} breakpoints activated globally.`);
  };

  const handleUpload = () => {
    alert("This would open a file picker to upload a new CLSI standard XML/PDF mapping.");
  };

  const handleAddEntry = () => {
    if (!form.antibiotic || !form.minRange || !form.maxRange) {
      alert("Please fill all required fields.");
      return;
    }
    
    // Auto-set Disk Content to N/A if MIC
    const finalDiskContent = form.testType === "MIC" ? "N/A" : form.diskContent;
    
    const entry = {
      ...form,
      diskContent: finalDiskContent,
      minRange: parseFloat(form.minRange),
      maxRange: parseFloat(form.maxRange)
    };
    
    addPanelEntry(entry);
    setPanelDb([...CLSI_MASTER_DB]); // Trigger re-render with updated DB
    setIsAdding(false);
    setForm({ ...form, antibiotic: "", minRange: "", maxRange: "" }); // reset partial
  };

  const handleDeleteEntry = (id) => {
    if(window.confirm("Delete this antibiotic from the QC panel?")) {
      deletePanelEntry(id);
      setPanelDb([...CLSI_MASTER_DB]);
    }
  };

  return (
    <div style={S.wrap}>
      <div style={S.header}>
        <div>
          <h3 style={S.title}>Clinical Standards & Guidelines (CLSI)</h3>
          <p style={{ margin: "4px 0 0", fontSize: 13, color: "#64748B" }}>
            Manage and activate annual CLSI M100 breakpoint standards and instrument panels.
          </p>
        </div>
        {activeTab === "vault" ? (
          <button style={S.btn} onClick={handleUpload}>📥 Upload New CLSI Standard</button>
        ) : (
          <button style={S.btn} onClick={() => setIsAdding(!isAdding)}>
            {isAdding ? "Cancel" : "➕ Add Antibiotic to Panel"}
          </button>
        )}
      </div>

      <div style={S.tabs}>
        <button style={S.tabBtn(activeTab === "vault")} onClick={() => setActiveTab("vault")}>
          📄 Document Vault
        </button>
        <button style={S.tabBtn(activeTab === "master")} onClick={() => setActiveTab("master")}>
          ⚙️ Antibiotic QC Master
        </button>
      </div>

      {activeTab === "vault" && (
        <table style={S.table}>
          <thead>
            <tr>
              <th style={S.th}>Release Year</th>
              <th style={S.th}>Source Document</th>
              <th style={S.th}>Uploaded By</th>
              <th style={S.th}>System Status</th>
              <th style={S.th}>Action</th>
            </tr>
          </thead>
          <tbody>
            {docDb.map((row) => (
              <tr key={row.year}>
                <td style={S.td}><strong>{row.year}</strong></td>
                <td style={S.td}>{row.file}</td>
                <td style={S.td}>{row.uploadedBy}</td>
                <td style={S.td}>
                  <span style={S.badge(row.active)}>{row.active ? "Active" : "Archived"}</span>
                </td>
                <td style={S.td}>
                  {!row.active && (
                    <button style={S.btnSecondary} onClick={() => handleActivate(row.year)}>
                      Activate
                    </button>
                  )}
                  {row.active && <span style={{fontSize: 12, color: "#166534", fontWeight: 600}}>In Use Globally</span>}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}

      {activeTab === "master" && (
        <div>
          {isAdding && (
            <div style={{ background: "#F8FAFC", padding: 16, borderRadius: 8, border: "1px solid #E2E8F0", marginBottom: 20 }}>
              <h4 style={{ margin: "0 0 16px 0", fontSize: 14 }}>Create New Panel Entry</h4>
              <div style={S.grid}>
                <div>
                  <label style={S.label}>Platform / Method</label>
                  <select style={S.input} value={form.platform} onChange={e => setForm({...form, platform: e.target.value})}>
                    <option>Adagio</option>
                    <option>VITEK 2</option>
                    <option>MLRS</option>
                    <option>Antiba</option>
                    <option>Manual (Kirby-Bauer)</option>
                    <option>Other</option>
                  </select>
                </div>
                <div style={{ gridColumn: "span 2" }}>
                  <label style={S.label}>ATCC Control Strain</label>
                  <input style={S.input} type="text" placeholder="e.g. Escherichia coli ATCC 25922" value={form.strain} onChange={e => setForm({...form, strain: e.target.value})} />
                </div>
                <div>
                  <label style={S.label}>Antibiotic Name</label>
                  <input style={S.input} type="text" placeholder="e.g. Meropenem" value={form.antibiotic} onChange={e => setForm({...form, antibiotic: e.target.value})} />
                </div>
                <div>
                  <label style={S.label}>Test Type</label>
                  <select style={S.input} value={form.testType} onChange={e => setForm({...form, testType: e.target.value})}>
                    <option value="Zone">Zone Diameter (mm)</option>
                    <option value="MIC">MIC (µg/mL)</option>
                  </select>
                </div>
                <div>
                  <label style={S.label}>Disk Content</label>
                  <input 
                    style={{ ...S.input, background: form.testType === "MIC" ? "#E2E8F0" : "#fff" }} 
                    type="text" 
                    placeholder="e.g. 10 µg" 
                    value={form.testType === "MIC" ? "N/A" : form.diskContent} 
                    onChange={e => setForm({...form, diskContent: e.target.value})} 
                    disabled={form.testType === "MIC"}
                  />
                </div>
                <div>
                  <label style={S.label}>Min Range Limit</label>
                  <input style={S.input} type="number" step="0.001" placeholder="e.g. 15" value={form.minRange} onChange={e => setForm({...form, minRange: e.target.value})} />
                </div>
                <div>
                  <label style={S.label}>Max Range Limit</label>
                  <input style={S.input} type="number" step="0.001" placeholder="e.g. 21" value={form.maxRange} onChange={e => setForm({...form, maxRange: e.target.value})} />
                </div>
                <div>
                  <label style={S.label}>CLSI Active Year</label>
                  <select style={S.input} value={form.clsiYear} onChange={e => setForm({...form, clsiYear: e.target.value})}>
                    <option>2025</option>
                    <option>2026</option>
                  </select>
                </div>
              </div>
              <button style={S.btn} onClick={handleAddEntry}>Save Entry to Master</button>
            </div>
          )}

          <table style={S.table}>
            <thead>
              <tr>
                <th style={S.th}>Platform</th>
                <th style={S.th}>ATCC Strain</th>
                <th style={S.th}>Antibiotic</th>
                <th style={S.th}>Disk</th>
                <th style={S.th}>Type</th>
                <th style={S.th}>Acceptable Range</th>
                <th style={S.th}>CLSI</th>
                <th style={S.th}>Action</th>
              </tr>
            </thead>
            <tbody>
              {panelDb.map(row => (
                <tr key={row.id}>
                  <td style={S.td}><strong>{row.platform}</strong></td>
                  <td style={S.td}>{row.strain}</td>
                  <td style={S.td}><strong>{row.antibiotic}</strong></td>
                  <td style={S.td}>{row.diskContent}</td>
                  <td style={S.td}>{row.testType}</td>
                  <td style={S.td} style={{ fontSize: 12, color: "#0F6E56", fontWeight: 700 }}>
                    {row.minRange} - {row.maxRange} {row.testType === "Zone" ? "mm" : "µg/mL"}
                  </td>
                  <td style={S.td}>{row.clsiYear}</td>
                  <td style={S.td}>
                    <button style={S.btnDanger} onClick={() => handleDeleteEntry(row.id)}>Delete</button>
                  </td>
                </tr>
              ))}
              {panelDb.length === 0 && (
                <tr>
                  <td colSpan="8" style={{ ...S.td, textAlign: "center", color: "#64748B", padding: 24 }}>
                    No antibiotics configured in master database.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
