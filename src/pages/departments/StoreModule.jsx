// StoreModule.jsx
// MBL QMS — Department-Specific Store & Requisition ERP Module
// Compliant with ISO 15189:2022 requirements.

import React, { useState, useEffect, useMemo } from "react";
import { db } from "../../firebase";
import { collection, addDoc, onSnapshot, doc, updateDoc, query, where, orderBy, increment } from "firebase/firestore";

const S = {
  wrap: { fontFamily: "'Inter',system-ui,sans-serif", background: "#FFF", borderRadius: 12, border: "1px solid #E2E8F0", padding: 24, boxShadow: "0 1px 3px rgba(0,0,0,0.05)", color: "#0F172A" },
  header: { display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 20, borderBottom: "1px solid #E2E8F0", paddingBottom: 16 },
  title: { fontSize: 18, fontWeight: 700, color: "#0F172A", margin: 0 },
  subtitle: { fontSize: 12, color: "#64748B", marginTop: 4 },
  grid: { display: "grid", gridTemplateColumns: "1fr 1fr", gap: 24, marginBottom: 24 },
  card: { background: "#F8FAFC", border: "1px solid #E2E8F0", borderRadius: 8, padding: 16 },
  cardTitle: { fontSize: 14, fontWeight: 700, color: "#0F172A", marginBottom: 12 },
  table: { width: "100%", borderCollapse: "collapse", fontSize: 12.5 },
  th: { background: "#F1F5F9", padding: "10px 12px", textAlign: "left", fontWeight: 600, color: "#475569", borderBottom: "2px solid #E2E8F0" },
  td: { padding: "10px 12px", borderBottom: "1px solid #E2E8F0", color: "#334155" },
  badge: (bg, color) => ({ display: "inline-block", padding: "3px 8px", borderRadius: 12, fontSize: 10.5, fontWeight: 600, background: bg, color: color }),
  inp: { padding: "8px 12px", border: "1px solid #CBD5E1", borderRadius: 8, fontSize: 12, background: "#fff", color: "#1E293B", outline: "none", width: "100%", boxSizing: "border-box" },
  btn: (bg, color) => ({ padding: "8px 16px", background: bg || "#0F6E56", color: color || "#FFF", border: "none", borderRadius: 8, fontSize: 12, fontWeight: 600, cursor: "pointer", transition: "opacity 0.2s" }),
  label: { fontSize: 11, fontWeight: 600, color: "#475569", display: "block", marginBottom: 4 }
};

export default function StoreModule({ department, role, userName }) {
  const [inventory, setInventory] = useState([]);
  const [indents, setIndents] = useState([]);
  const [loadingInv, setLoadingInv] = useState(true);
  const [loadingIndents, setLoadingIndents] = useState(true);
  const [saving, setSaving] = useState(false);

  // Form state
  const [form, setForm] = useState({
    itemId: "",
    quantity: 1,
    justification: ""
  });

  // 1. Subscribe to central store inventory
  useEffect(() => {
    const q = query(collection(db, "inventory"), orderBy("itemName", "asc"));
    const unsub = onSnapshot(q, (snap) => {
      const items = snap.docs.map(d => ({ id: d.id, ...d.data() }));
      setInventory(items);
      setLoadingInv(false);
    }, (err) => {
      console.error("Failed to load inventory:", err);
      setLoadingInv(false);
    });
    return unsub;
  }, []);

  // 2. Subscribe to this department's raised indents
  useEffect(() => {
    const q = query(
      collection(db, "storeIndents"),
      where("department", "==", department),
      orderBy("createdAt", "desc")
    );
    const unsub = onSnapshot(q, (snap) => {
      const logs = snap.docs.map(d => ({ id: d.id, ...d.data() }));
      setIndents(logs);
      setLoadingIndents(false);
    }, (err) => {
      console.error("Failed to load indents:", err);
      setLoadingIndents(false);
    });
    return unsub;
  }, [department]);

  // Selected item details for display
  const selectedItemObj = useMemo(() => {
    return inventory.find(i => i.id === form.itemId) || null;
  }, [inventory, form.itemId]);

  // Raise Indent Request with Atomic Stock Depletion
  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!form.itemId) {
      alert("Please select an item from stock.");
      return;
    }
    const item = selectedItemObj;
    if (!item) return;

    if (form.quantity <= 0) {
      alert("Quantity must be greater than 0.");
      return;
    }

    if (form.quantity > item.quantity) {
      alert(`Insufficient stock. Only ${item.quantity} ${item.unit} available.`);
      return;
    }

    setSaving(true);
    try {
      // A. Atomically deplete stock in central inventory
      const itemRef = doc(db, "inventory", form.itemId);
      await updateDoc(itemRef, {
        quantity: increment(-form.quantity)
      });

      // B. Create Indent log
      const autoId = "IND-" + new Date().getFullYear() + "-" + String(indents.length + 1).padStart(4, "0");
      const payload = {
        indentNumber: autoId,
        itemId: form.itemId,
        itemName: item.itemName,
        category: item.category,
        quantity: form.quantity,
        unit: item.unit,
        department: department,
        justification: form.justification,
        raisedBy: userName || "Technologist",
        status: "Issued",
        createdAt: new Date().toISOString()
      };
      await addDoc(collection(db, "storeIndents"), payload);

      alert(`Store indent raised successfully. ${form.quantity} ${item.unit} of ${item.itemName} has been issued and depleted from central stock.`);
      setForm({ itemId: "", quantity: 1, justification: "" });
    } catch (err) {
      console.error(err);
      alert("Failed to raise indent.");
    }
    setSaving(false);
  };

  return (
    <div style={S.wrap}>
      {/* Header */}
      <div style={S.header}>
        <div>
          <h3 style={S.title}>{department} Store & Requisition ERP Module</h3>
          <div style={S.subtitle}>ISO 15189:2022 §6.6.3 ERP system for real-time inventory checks and stock indents.</div>
        </div>
      </div>

      <div style={S.grid}>
        {/* Left Card: Central Store Stock Checker */}
        <div style={S.card}>
          <div style={S.cardTitle}>📦 Central Inventory Stock Register</div>
          {loadingInv ? (
            <div style={{ fontSize: 13, color: "#64748B", padding: 12 }}>Loading stock register...</div>
          ) : (
            <div style={{ maxHeight: 360, overflowY: "auto" }}>
              <table style={S.table}>
                <thead>
                  <tr>
                    <th style={S.th}>Item Name</th>
                    <th style={S.th}>Category</th>
                    <th style={S.th} style={{ textAlign: "right" }}>Stock</th>
                    <th style={S.th}>Location</th>
                    <th style={S.th}>Status</th>
                  </tr>
                </thead>
                <tbody>
                  {inventory.map(item => {
                    const isLow = item.quantity <= item.reorderLevel;
                    return (
                      <tr key={item.id}>
                        <td style={S.td} style={{ fontWeight: 600 }}>{item.itemName}</td>
                        <td style={S.td}>{item.category}</td>
                        <td style={S.td} style={{ textAlign: "right", fontWeight: 700, color: isLow ? "#DC2626" : "#0F172A" }}>
                          {item.quantity} {item.unit}
                        </td>
                        <td style={S.td}>{item.location || "Main Store"}</td>
                        <td style={S.td}>
                          <span style={S.badge(isLow ? "#FEF2F2" : "#F0FDF4", isLow ? "#991B1B" : "#166534")}>
                            {isLow ? "Low Stock" : "In Stock"}
                          </span>
                        </td>
                      </tr>
                    );
                  })}
                  {inventory.length === 0 && (
                    <tr>
                      <td colSpan={5} style={{ ...S.td, textAlign: "center", color: "#64748B" }}>No inventory items registered centrally.</td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          )}
        </div>

        {/* Right Card: Raise Stock Indent */}
        <div style={S.card}>
          <div style={S.cardTitle}>📥 Raise Store Indent Request</div>
          <form onSubmit={handleSubmit} style={{ display: "flex", flexDirection: "column", gap: 12 }}>
            <div>
              <label style={S.label}>Select Item from Store *</label>
              <select
                style={S.inp}
                required
                value={form.itemId}
                onChange={e => setForm({ ...form, itemId: e.target.value })}
              >
                <option value="">-- Choose Item --</option>
                {inventory.map(item => (
                  <option key={item.id} value={item.id} disabled={item.quantity <= 0}>
                    {item.itemName} (Avail: {item.quantity} {item.unit})
                  </option>
                ))}
              </select>
            </div>

            {selectedItemObj && (
              <div style={{ background: "#F1F5F9", padding: "10px 14px", borderRadius: 8, fontSize: 11.5, display: "flex", justifyContent: "space-between" }}>
                <span><strong>Storage Location:</strong> {selectedItemObj.location || "Main Store"}</span>
                <span><strong>Reorder Alert Trigger:</strong> {selectedItemObj.reorderLevel} {selectedItemObj.unit}</span>
              </div>
            )}

            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12 }}>
              <div>
                <label style={S.label}>Quantity to Indent *</label>
                <input
                  style={S.inp}
                  type="number"
                  min={1}
                  required
                  value={form.quantity}
                  onChange={e => setForm({ ...form, quantity: parseInt(e.target.value) || 1 })}
                />
              </div>
              <div>
                <label style={S.label}>Indent Status</label>
                <input style={{ ...S.inp, background: "#E2E8F0" }} readOnly value="Issued (Auto-Depleted)" />
              </div>
            </div>

            <div>
              <label style={S.label}>Justification / Intended Use</label>
              <textarea
                style={{ ...S.inp, height: 60 }}
                value={form.justification}
                onChange={e => setForm({ ...form, justification: e.target.value })}
                placeholder="e.g. Daily routine validation runs..."
              />
            </div>

            <div style={{ display: "flex", justifyContent: "flex-end", marginTop: 8 }}>
              <button type="submit" style={S.btn()} disabled={saving}>
                {saving ? "Processing Indent..." : "⚡ Submit Store Indent"}
              </button>
            </div>
          </form>
        </div>
      </div>

      {/* Bottom Section: Indent History */}
      <div>
        <span style={{ fontSize: 13, fontWeight: 700, display: "block", marginBottom: 12 }}>📋 Department Indent Log & Issue History</span>
        {loadingIndents ? (
          <div style={{ fontSize: 12.5, color: "#64748B", padding: 12 }}>Loading history...</div>
        ) : (
          <table style={S.table}>
            <thead>
              <tr>
                <th style={S.th}>Indent Number</th>
                <th style={S.th}>Item Details</th>
                <th style={S.th}>Quantity Issued</th>
                <th style={S.th}>Raised By</th>
                <th style={S.th}>Date & Time</th>
                <th style={S.th}>Justification</th>
                <th style={S.th}>Status</th>
              </tr>
            </thead>
            <tbody>
              {indents.map(ind => (
                <tr key={ind.id}>
                  <td style={S.td}><code>{ind.indentNumber}</code></td>
                  <td style={S.td} style={{ fontWeight: 600 }}>{ind.itemName}</td>
                  <td style={S.td}>{ind.quantity} {ind.unit}</td>
                  <td style={S.td}>{ind.raisedBy}</td>
                  <td style={S.td}>{new Date(ind.createdAt).toLocaleString()}</td>
                  <td style={S.td}>{ind.justification || "—"}</td>
                  <td style={S.td}>
                    <span style={S.badge("#E0F2FE", "#0369A1")}>
                      {ind.status}
                    </span>
                  </td>
                </tr>
              ))}
              {indents.length === 0 && (
                <tr>
                  <td colSpan={7} style={{ ...S.td, textAlign: "center", color: "#64748B" }}>No indents raised by this department yet.</td>
                </tr>
              )}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}
