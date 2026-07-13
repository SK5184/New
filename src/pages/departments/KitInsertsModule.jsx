import React, { useState, useEffect } from "react";
import { db, storage } from "../../firebase";
import { collection, addDoc, getDocs, query, where } from "firebase/firestore";
import { ref, uploadBytes, getDownloadURL } from "firebase/storage";

const CATEGORIES = ["Reagent", "QC", "Calibrator"];

const S = {
  wrap: { fontFamily: "'Inter',system-ui,sans-serif", background: "#FFF", borderRadius: 12, border: "1px solid #E2E8F0", padding: 24, boxShadow: "0 1px 3px rgba(0,0,0,0.05)", color: "#0F172A" },
  header: { display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 20, borderBottom: "1px solid #E2E8F0", paddingBottom: 16 },
  title: { fontSize: 18, fontWeight: 700, color: "#0F172A", margin: 0 },
  subtitle: { fontSize: 13, color: "#64748B", marginTop: 4 },
  tabs: { display: "flex", gap: 12, borderBottom: "2px solid #E2E8F0", marginBottom: 20 },
  tab: (active) => ({
    padding: "8px 16px",
    background: "transparent",
    border: "none",
    borderBottom: active ? "3px solid #0F6E56" : "3px solid transparent",
    color: active ? "#0F6E56" : "#64748B",
    fontSize: 14,
    fontWeight: 600,
    cursor: "pointer",
    transition: "all 0.15s",
    outline: "none",
    paddingBottom: 10
  }),
  card: { background: "#F8FAFC", border: "1px solid #E2E8F0", borderRadius: 8, padding: 16, marginBottom: 20 },
  cardTitle: { fontSize: 14, fontWeight: 700, color: "#1E293B", marginBottom: 12, display: "block" },
  grid: (cols) => ({ display: "grid", gridTemplateColumns: `repeat(${cols}, 1fr)`, gap: 16, marginBottom: 16 }),
  label: { fontSize: 12, fontWeight: 600, color: "#475569", display: "block", marginBottom: 6 },
  inp: { padding: "10px 12px", border: "1px solid #CBD5E1", borderRadius: 8, fontSize: 13, background: "#fff", color: "#1E293B", outline: "none", width: "100%", boxSizing: "border-box" },
  btn: (bg = "#0F6E56", color = "#FFF") => ({ padding: "10px 18px", background: bg, color: color, border: "none", borderRadius: 8, fontSize: 13, fontWeight: 600, cursor: "pointer", transition: "opacity 0.2s" }),
  table: { width: "100%", borderCollapse: "collapse", fontSize: 13, marginTop: 10 },
  th: { background: "#F1F5F9", padding: "12px 14px", textAlign: "left", fontWeight: 600, color: "#475569", borderBottom: "2px solid #E2E8F0" },
  td: { padding: "12px 14px", borderBottom: "1px solid #E2E8F0", color: "#334155" },
  badge: (isActive) => ({
    display: "inline-block", padding: "4px 10px", borderRadius: 12, fontSize: 11, fontWeight: 600,
    background: isActive ? "#E1F5EE" : "#F1F5F9",
    color: isActive ? "#0F6E56" : "#64748B"
  })
};

export default function KitInsertsModule({ department, role, userName }) {
  const [activeCategory, setActiveCategory] = useState("Reagent");
  const [documents, setDocuments] = useState([]);
  const [loading, setLoading] = useState(false);
  
  // Upload Form State
  const [uploading, setUploading] = useState(false);
  const [form, setForm] = useState({
    itemName: "",
    version: "1.0",
    effectiveDate: new Date().toISOString().split("T")[0],
    expiryDate: "",
    remarks: ""
  });
  const [file, setFile] = useState(null);

  const loadDocuments = async () => {
    setLoading(true);
    try {
      const q = query(
        collection(db, "kitInserts"),
        where("department", "==", department)
      );
      const snap = await getDocs(q);
      const docs = snap.docs.map(doc => ({ id: doc.id, ...doc.data() }));
      docs.sort((a, b) => new Date(b.uploadedAt) - new Date(a.uploadedAt));
      setDocuments(docs);
    } catch (error) {
      console.error("Error loading kit inserts:", error);
    }
    setLoading(false);
  };

  useEffect(() => {
    loadDocuments();
  }, [department]);

  const handleFileChange = (e) => {
    if (e.target.files[0]) {
      setFile(e.target.files[0]);
    }
  };

  const handleUpload = async (e) => {
    e.preventDefault();
    if (!file) {
      alert("Please select a document file to attach.");
      return;
    }
    if (!form.itemName) {
      alert("Please provide the Item/Lot Name.");
      return;
    }
    
    setUploading(true);
    try {
      // 1. Upload to Firebase Storage
      const fileRef = ref(storage, `kit_inserts/${department}/${Date.now()}_${file.name}`);
      const snapshot = await uploadBytes(fileRef, file);
      const downloadURL = await getDownloadURL(snapshot.ref);

      // 2. Save metadata to Firestore (Document Control Procedure)
      const payload = {
        department,
        category: activeCategory,
        itemName: form.itemName,
        version: form.version,
        effectiveDate: form.effectiveDate,
        expiryDate: form.expiryDate,
        remarks: form.remarks,
        fileName: file.name,
        fileUrl: downloadURL,
        uploadedBy: userName || "Technologist",
        uploadedAt: new Date().toISOString(),
        status: "Active"
      };

      await addDoc(collection(db, "kitInserts"), payload);
      alert(`${activeCategory} insert uploaded and logged successfully in Document Control.`);
      
      // Reset form
      setForm({
        itemName: "",
        version: "1.0",
        effectiveDate: new Date().toISOString().split("T")[0],
        expiryDate: "",
        remarks: ""
      });
      setFile(null);
      // reset file input
      document.getElementById("fileUploadInput").value = "";
      
      // Refresh list
      loadDocuments();
    } catch (error) {
      console.error("Upload failed:", error);
      alert("Failed to upload the document. Please ensure you have storage permissions setup in Firebase.");
    }
    setUploading(false);
  };

  // Filter documents by the currently active category tab
  const activeDocuments = documents.filter(doc => doc.category === activeCategory);

  return (
    <div style={S.wrap}>
      <div style={S.header}>
        <div>
          <h2 style={S.title}>Kit Inserts & Document Control</h2>
          <p style={S.subtitle}>Upload, track, and archive package inserts for Reagents, QCs, and Calibrators.</p>
        </div>
        <button onClick={loadDocuments} style={S.btn("#F1F5F9", "#475569")}>🔄 Refresh Registry</button>
      </div>

      <div style={S.tabs}>
        {CATEGORIES.map(cat => (
          <button
            key={cat}
            style={S.tab(activeCategory === cat)}
            onClick={() => setActiveCategory(cat)}
          >
            {cat} Inserts
          </button>
        ))}
      </div>

      <div style={S.card}>
        <span style={S.cardTitle}>Document Control Upload: {activeCategory}</span>
        <form onSubmit={handleUpload}>
          <div style={S.grid(3)}>
            <div>
              <label style={S.label}>{activeCategory} Name / Lot Number *</label>
              <input style={S.inp} placeholder={`e.g. ${activeCategory} Lot 12345`} value={form.itemName} onChange={e => setForm({ ...form, itemName: e.target.value })} required />
            </div>
            <div>
              <label style={S.label}>Document Revision / Version *</label>
              <input style={S.inp} placeholder="e.g. 1.0 or v2" value={form.version} onChange={e => setForm({ ...form, version: e.target.value })} required />
            </div>
            <div>
              <label style={S.label}>Effective Date *</label>
              <input type="date" style={S.inp} value={form.effectiveDate} onChange={e => setForm({ ...form, effectiveDate: e.target.value })} required />
            </div>
          </div>
          <div style={S.grid(3)}>
            <div>
              <label style={S.label}>Expiry Date / Valid Until</label>
              <input type="date" style={S.inp} value={form.expiryDate} onChange={e => setForm({ ...form, expiryDate: e.target.value })} />
            </div>
            <div>
              <label style={S.label}>Attach Evidence / PDF File *</label>
              <input type="file" id="fileUploadInput" accept=".pdf, image/*, .doc, .docx" style={{...S.inp, padding: "7px 12px"}} onChange={handleFileChange} required />
            </div>
            <div>
              <label style={S.label}>Remarks (Optional)</label>
              <input style={S.inp} placeholder="Any specific instructions..." value={form.remarks} onChange={e => setForm({ ...form, remarks: e.target.value })} />
            </div>
          </div>
          <button type="submit" style={S.btn()} disabled={uploading}>
            {uploading ? "Uploading Document..." : `Upload & Register ${activeCategory} Insert`}
          </button>
        </form>
      </div>

      <div style={S.card}>
        <span style={S.cardTitle}>Master Registry: {activeCategory} Inserts</span>
        <div style={{ overflowX: "auto" }}>
          <table style={S.table}>
            <thead>
              <tr>
                <th style={S.th}>Item Name / Lot</th>
                <th style={S.th}>Version</th>
                <th style={S.th}>Effective Date</th>
                <th style={S.th}>Expiry Date</th>
                <th style={S.th}>Uploaded By</th>
                <th style={S.th}>Status</th>
                <th style={S.th}>Attachment</th>
              </tr>
            </thead>
            <tbody>
              {activeDocuments.length === 0 ? (
                <tr>
                  <td colSpan="7" style={{ textAlign: "center", padding: "20px", color: "#64748B" }}>
                    No {activeCategory.toLowerCase()} inserts registered yet.
                  </td>
                </tr>
              ) : (
                activeDocuments.map(doc => {
                  const isExpired = doc.expiryDate && new Date(doc.expiryDate) < new Date();
                  return (
                    <tr key={doc.id}>
                      <td style={{ ...S.td, fontWeight: 600 }}>{doc.itemName}</td>
                      <td style={S.td}>v{doc.version}</td>
                      <td style={S.td}>{new Date(doc.effectiveDate).toLocaleDateString()}</td>
                      <td style={S.td}>
                        {doc.expiryDate ? new Date(doc.expiryDate).toLocaleDateString() : "N/A"}
                      </td>
                      <td style={S.td}>{doc.uploadedBy}</td>
                      <td style={S.td}>
                        <span style={S.badge(!isExpired)}>
                          {isExpired ? "Archived / Expired" : "Active"}
                        </span>
                      </td>
                      <td style={S.td}>
                        {doc.fileUrl ? (
                          <a href={doc.fileUrl} target="_blank" rel="noopener noreferrer" style={{ color: "#0F6E56", textDecoration: "none", fontWeight: 600 }}>
                            📄 View File
                          </a>
                        ) : (
                          "No File"
                        )}
                      </td>
                    </tr>
                  )
                })
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
