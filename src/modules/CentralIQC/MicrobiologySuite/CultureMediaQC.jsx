import React, { useState, useEffect } from "react";

const S = {
  card: { background: "#fff", border: "1px solid #E2E8F0", borderRadius: 8, padding: 20 },
  header: { display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 20 },
  title: { fontSize: 16, fontWeight: 700, margin: 0, color: "#0F172A" },
  btn: (loading) => ({
    padding: "8px 16px",
    background: loading ? "#94A3B8" : "#0F6E56",
    color: "#fff",
    border: "none",
    borderRadius: 6,
    fontWeight: 600,
    cursor: loading ? "not-allowed" : "pointer",
    fontSize: 13,
    display: "flex",
    alignItems: "center",
    gap: 8
  }),
  tableContainer: { overflowX: "auto", border: "1px solid #E2E8F0", borderRadius: 8 },
  table: { width: "100%", borderCollapse: "collapse", fontSize: 13 },
  th: { padding: "10px 16px", textAlign: "left", background: "#F8FAFC", borderBottom: "1px solid #E2E8F0", color: "#475569", fontWeight: 600 },
  td: { padding: "10px 16px", borderBottom: "1px solid #F1F5F9", color: "#1E293B" },
  badge: (status) => ({
    padding: "4px 8px", borderRadius: 4, fontSize: 11, fontWeight: 600,
    background: status === "Pass" ? "#DCFCE7" : "#FEE2E2",
    color: status === "Pass" ? "#166534" : "#991B1B"
  })
};

// Mock data representing the external Media QC software payload
const MOCK_API_RESPONSE = [
  { id: "MQC-101", media: "Blood Agar", manufacturer: "HiMedia", lot: "LOT-BA-2026A", date: "2026-06-15", sterility: "Pass", growth: "Pass", selectivity: "N/A", overall: "Pass" },
  { id: "MQC-102", media: "MacConkey Agar", manufacturer: "Oxoid", lot: "LOT-MC-2026B", date: "2026-06-16", sterility: "Pass", growth: "Pass", selectivity: "Pass", overall: "Pass" },
  { id: "MQC-103", media: "Chocolate Agar", manufacturer: "HiMedia", lot: "LOT-CH-2026C", date: "2026-06-18", sterility: "Fail", growth: "Fail", selectivity: "N/A", overall: "Fail" },
  { id: "MQC-104", media: "Sabouraud Dextrose Agar", manufacturer: "Thermo", lot: "LOT-SD-2026D", date: "2026-06-20", sterility: "Pass", growth: "Pass", selectivity: "Pass", overall: "Pass" }
];

export default function CultureMediaQC() {
  const [data, setData] = useState([]);
  const [isSyncing, setIsSyncing] = useState(false);
  const [lastSync, setLastSync] = useState(null);

  // Load existing records from mock local storage
  useEffect(() => {
    const cached = localStorage.getItem("micro_media_qc_logs");
    if (cached) setData(JSON.parse(cached));
  }, []);

  const handleApiSync = () => {
    setIsSyncing(true);
    // Simulate API Network Delay
    setTimeout(() => {
      // In a real app, this would be: fetch('/api/external/media-qc').then(...)
      const newData = MOCK_API_RESPONSE;
      setData(newData);
      localStorage.setItem("micro_media_qc_logs", JSON.stringify(newData));
      setLastSync(new Date().toLocaleString());
      setIsSyncing(false);
    }, 1200);
  };

  return (
    <div style={S.card}>
      <div style={S.header}>
        <div>
          <h3 style={S.title}>Culture Media Quality Control</h3>
          <p style={{ margin: "4px 0 0", fontSize: 12, color: "#64748B" }}>
            Integration with external Media QC software. {lastSync && `Last Synced: ${lastSync}`}
          </p>
        </div>
        <button style={S.btn(isSyncing)} onClick={handleApiSync} disabled={isSyncing}>
          {isSyncing ? "⏳ Syncing via API..." : "🔄 Sync External QC Data"}
        </button>
      </div>

      <div style={S.tableContainer}>
        <table style={S.table}>
          <thead>
            <tr>
              <th style={S.th}>Record ID</th>
              <th style={S.th}>Media Name</th>
              <th style={S.th}>Lot Number</th>
              <th style={S.th}>Prep Date</th>
              <th style={S.th}>Sterility</th>
              <th style={S.th}>Growth Promotion</th>
              <th style={S.th}>Overall Status</th>
            </tr>
          </thead>
          <tbody>
            {data.length === 0 ? (
              <tr>
                <td colSpan="7" style={{ ...S.td, textAlign: "center", color: "#94A3B8" }}>
                  No data synced yet. Click "Sync External QC Data" to fetch records.
                </td>
              </tr>
            ) : (
              data.map((row) => (
                <tr key={row.id}>
                  <td style={S.td}>{row.id}</td>
                  <td style={S.td}>{row.media} ({row.manufacturer})</td>
                  <td style={S.td}>{row.lot}</td>
                  <td style={S.td}>{row.date}</td>
                  <td style={S.td}>{row.sterility}</td>
                  <td style={S.td}>{row.growth}</td>
                  <td style={S.td}>
                    <span style={S.badge(row.overall)}>{row.overall}</span>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
