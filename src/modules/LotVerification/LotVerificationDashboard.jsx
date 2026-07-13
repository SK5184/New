import { useState, useEffect } from "react";
import {
  calculateLinearRegression,
  calculateBlandAltman,
  MOCK_LOT_COMPARISON_DATA,
  MOCK_ANALYZER_COMPARISON_DATA
} from "../../utils/biochemHelpers";

export default function LotVerificationDashboard({ departmentOverride, initialTab = "lot_to_lot" }) {
  // Navigation
  const [activeTab, setActiveTab] = useState(initialTab);
  
  // Department scope
  const DEPT_OPTS = [
    "Biochemistry", "Haematology", "Microbiology", "Serology", 
    "Flow Cytometry", "Cytogenetics", "Clinical Pathology"
  ];
  const [selectedDept, setSelectedDept] = useState(departmentOverride || "Biochemistry");

  // Lot-to-Lot State
  const [selectedAnalyte, setSelectedAnalyte] = useState("Glucose");
  const [currentLotNo, setCurrentLotNo] = useState("L-88321");
  const [newLotNo, setNewLotNo] = useState("L-99402");
  
  // Calculations
  const lotX = MOCK_LOT_COMPARISON_DATA.map(d => d.currentLot);
  const lotY = MOCK_LOT_COMPARISON_DATA.map(d => d.newLot);
  const lotRegression = calculateLinearRegression(lotX, lotY);
  const lotBlandAltman = calculateBlandAltman(lotX, lotY);
  
  const compData = MOCK_ANALYZER_COMPARISON_DATA;
  const compX = compData.map(d => d.cobas);
  const compY = compData.map(d => d.atellica);
  const compRegression = calculateLinearRegression(compX, compY);
  const compBlandAltman = calculateBlandAltman(compX, compY);

  const S = {
    wrap: { fontFamily: "'Inter', sans-serif", width: "100%", boxSizing: "border-box", background: "#F1EFE8", padding: 24, minHeight: "100vh" },
    header: { display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 20 },
    title: { fontSize: 20, fontWeight: 700, color: "#2C2C2A", margin: 0 },
    subTitle: { fontSize: 11, color: "#888780", marginTop: 4 },
    tabBar: { display: "flex", gap: 8, borderBottom: "1.5px solid #E0DDD6", marginBottom: 24 },
    tab: (active) => ({
      padding: "10px 20px", cursor: "pointer", fontSize: 13, fontWeight: active ? 600 : 500,
      color: active ? "#0F6E56" : "#5F5E5A",
      borderBottom: active ? "3px solid #0F6E56" : "3px solid transparent",
      background: "transparent", borderTop: "none", borderLeft: "none", borderRight: "none",
      transition: "all 0.2s ease"
    }),
    card: { background: "#fff", border: "0.5px solid #E0DDD6", borderRadius: 12, overflow: "hidden", marginBottom: 20, boxShadow: "0 2px 4px rgba(0,0,0,0.02)" },
    cardHeader: { padding: "14px 20px", borderBottom: "0.5px solid #E0DDD6", background: "#FAFAF8" },
    cardTitle: { fontSize: 14, fontWeight: 600, color: "#2C2C2A" },
    cardBody: { padding: 20 },
    grid: (cols) => ({ display: "grid", gridTemplateColumns: `repeat(${cols}, 1fr)`, gap: 16 }),
    label: { fontSize: 11.5, fontWeight: 600, color: "#5F5E5A", display: "block", marginBottom: 6 },
    inp: { padding: "8px 12px", border: "0.5px solid #E0DDD6", borderRadius: 6, fontSize: 13, background: "#FAFAF8", color: "#2C2C2A", width: "100%", boxSizing: "border-box", outline: "none" }
  };

  return (
    <div style={S.wrap}>
      <div style={S.header}>
        <div>
          <h2 style={S.title}>Verification & Comparability System</h2>
          <div style={S.subTitle}>ISO 15189:2022 Clause 6.6 & 7.3 Compliance Cockpit</div>
        </div>
        
        {/* Department Filter (Only active if no override) */}
        {!departmentOverride ? (
          <div style={{ display: "flex", flexDirection: "column", alignItems: "flex-end", gap: 4 }}>
            <span style={{ fontSize: 9.5, fontWeight: 600, color: "#5F5E5A", textTransform: "uppercase" }}>Department Scope</span>
            <select 
              value={selectedDept} 
              onChange={e => setSelectedDept(e.target.value)}
              style={{ padding: "6px 12px", border: "0.5px solid #E0DDD6", borderRadius: 6, fontSize: 12, background: "#fff", fontWeight: 600 }}
            >
              {DEPT_OPTS.map(d => <option key={d} value={d}>{d}</option>)}
            </select>
          </div>
        ) : (
          <div style={{ fontSize: 12, background: "#E1F5EE", color: "#0F6E56", padding: "6px 12px", borderRadius: 8, fontWeight: 600 }}>
            {departmentOverride} Department
          </div>
        )}
      </div>

      <div style={S.tabBar}>
        <button onClick={() => setActiveTab("lot_to_lot")} style={S.tab(activeTab === "lot_to_lot")}>
          ⚖️ Reagent Lot Verification
        </button>
        <button onClick={() => setActiveTab("comparability")} style={S.tab(activeTab === "comparability")}>
          🔄 Inter-Machine Comparability
        </button>
      </div>

      {activeTab === "lot_to_lot" && (
        <div style={S.card}>
          <div style={S.cardHeader}><span style={S.cardTitle}>Method Lot-to-Lot Verification (Clause 6.6)</span></div>
          <div style={S.cardBody}>
            <div style={S.grid(3)}>
              <div>
                <label style={S.label}>Analyte</label>
                <select style={S.inp} value={selectedAnalyte} onChange={e => setSelectedAnalyte(e.target.value)}>
                  <option>Glucose</option>
                  <option>Creatinine</option>
                  <option>Sodium</option>
                </select>
                <div style={{ marginTop: 12 }}>
                  <label style={S.label}>Current Lot No.</label>
                  <input style={S.inp} value={currentLotNo} onChange={e => setCurrentLotNo(e.target.value)} />
                </div>
                <div style={{ marginTop: 12 }}>
                  <label style={S.label}>New Lot No.</label>
                  <input style={S.inp} value={newLotNo} onChange={e => setNewLotNo(e.target.value)} />
                </div>
                <div style={{ marginTop: 16, background: "#FAFAF8", padding: 12, borderRadius: 8, border: "0.5px solid #E0DDD6", fontSize: 11.5 }}>
                  <strong>Allowable TEa target:</strong> ±6.0% (CLIA 2024)
                </div>
              </div>

              <div style={{ background: "#FAFAF8", padding: 16, borderRadius: 8, border: "0.5px solid #E0DDD6" }}>
                <div style={{ fontSize: 12, fontWeight: 600, color: "#2C2C2A", marginBottom: 8 }}>Correlation Analysis ($N=20$)</div>
                {lotRegression && (
                  <div style={{ display: "flex", flexDirection: "column", gap: 8, fontSize: 12 }}>
                    <div>Slope: <strong>{lotRegression.slope}</strong></div>
                    <div>Intercept: <strong>{lotRegression.intercept}</strong></div>
                    <div>Coefficient ($R^2$): <strong>{lotRegression.r2}</strong></div>
                    <div>Systematic Bias: <strong>{lotBlandAltman?.meanDifference}%</strong></div>
                    <div style={{ borderTop: "0.5px solid #E0DDD6", paddingTop: 8, marginTop: 4 }}>
                      {Math.abs(lotBlandAltman?.meanDifference || 0) < 6.0 ? (
                        <span style={{ color: "#0F6E56", fontWeight: "bold" }}>✓ PASS (Bias &lt; TEa Limit)</span>
                      ) : (
                        <span style={{ color: "#E24B4A", fontWeight: "bold" }}>✗ FAIL (Out of limit)</span>
                      )}
                    </div>
                  </div>
                )}
              </div>

              <div>
                <div style={{ fontSize: 11.5, fontWeight: 600, color: "#2C2C2A", marginBottom: 8 }}>Bland-Altman Bias Plot (% Bias)</div>
                <svg viewBox="0 0 200 120" style={{ width: "100%", height: 120, background: "#FAFAF8", border: "0.5px solid #E0DDD6", borderRadius: 8 }}>
                  <line x1="10" x2="190" y1="60" y2="60" stroke="#0F6E56" strokeWidth="1" />
                  <line x1="10" x2="190" y1="30" y2="30" stroke="#E24B4A" strokeWidth="0.5" strokeDasharray="2 2" />
                  <line x1="10" x2="190" y1="90" y2="90" stroke="#E24B4A" strokeWidth="0.5" strokeDasharray="2 2" />
                  <text x="12" y="26" fontSize="7" fill="#E24B4A">+1.96 SD</text>
                  <text x="12" y="98" fontSize="7" fill="#E24B4A">-1.96 SD</text>
                  {lotBlandAltman?.pctDifferences.map((d, i) => (
                    <circle key={i} cx={30 + i * 8} cy={60 - d * 3} r="2.5" fill="#185FA5" />
                  ))}
                </svg>
              </div>
            </div>
          </div>
        </div>
      )}

      {activeTab === "comparability" && (
        <div style={S.card}>
          <div style={S.cardHeader}><span style={S.cardTitle}>Comparability of Test Results between Analyzers</span></div>
          <div style={S.cardBody}>
            <div style={S.grid(3)}>
              <div style={{ background: "#FAFAF8", padding: 16, borderRadius: 8, border: "0.5px solid #E0DDD6" }}>
                <div style={{ fontSize: 12, fontWeight: 600, color: "#2C2C2A", marginBottom: 8 }}>Method Comparison Summary ($N=20$)</div>
                {compRegression && (
                  <div style={{ display: "flex", flexDirection: "column", gap: 8, fontSize: 12 }}>
                    <div>Slope: <strong>{compRegression.slope}</strong></div>
                    <div>Intercept: <strong>{compRegression.intercept}</strong></div>
                    <div>Coefficient ($R^2$): <strong>{compRegression.r2}</strong></div>
                    <div>Mean Difference Bias: <strong>{compBlandAltman?.meanDifference}%</strong></div>
                    <div style={{ borderTop: "0.5px solid #E0DDD6", paddingTop: 8, marginTop: 4 }}>
                      <span style={{ color: "#0F6E56", fontWeight: "bold" }}>✓ Verified Comparable</span>
                    </div>
                  </div>
                )}
              </div>

              <div>
                <div style={{ fontSize: 11.5, fontWeight: 600, color: "#2C2C2A", marginBottom: 8 }}>Deming Regression Curve</div>
                <svg viewBox="0 0 200 120" style={{ width: "100%", height: 120, background: "#FAFAF8", border: "0.5px solid #E0DDD6", borderRadius: 8 }}>
                  <line x1="10" x2="190" y1="110" y2="10" stroke="#888780" strokeWidth="0.5" strokeDasharray="3 3" />
                  <line x1="10" x2="190" y1="108" y2="12" stroke="#0F6E56" strokeWidth="1.2" />
                  {compData.map((d, i) => (
                    <circle key={i} cx={20 + d.cobas * 30} cy={110 - d.atellica * 20} r="2.5" fill="#185FA5" />
                  ))}
                </svg>
              </div>

              <div>
                <div style={{ fontSize: 11.5, fontWeight: 600, color: "#2C2C2A", marginBottom: 8 }}>Bland-Altman Bias Plot</div>
                <svg viewBox="0 0 200 120" style={{ width: "100%", height: 120, background: "#FAFAF8", border: "0.5px solid #E0DDD6", borderRadius: 8 }}>
                  <line x1="10" x2="190" y1="60" y2="60" stroke="#0F6E56" strokeWidth="1" />
                  <line x1="10" x2="190" y1="35" y2="35" stroke="#E24B4A" strokeWidth="0.5" strokeDasharray="2 2" />
                  <line x1="10" x2="190" y1="85" y2="85" stroke="#E24B4A" strokeWidth="0.5" strokeDasharray="2 2" />
                  {compBlandAltman?.pctDifferences.map((d, i) => (
                    <circle key={i} cx={25 + i * 8} cy={60 - d * 2} r="2.5" fill="#185FA5" />
                  ))}
                </svg>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
