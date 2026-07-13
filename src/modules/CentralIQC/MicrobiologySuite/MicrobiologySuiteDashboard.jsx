import React, { useState } from "react";
import StainingQC from "./StainingQC";
import CultureMediaQC from "./CultureMediaQC";
import MaldiTofQC from "./MaldiTofQC";
import AntibioticASTQC from "./AntibioticASTQC";
import ControlCharts from "./ControlCharts";

const S = {
  wrap: { background: "#fff", border: "1px solid #E2E8F0", borderRadius: 8, overflow: "hidden" },
  header: { padding: "16px 20px", background: "#F8FAFC", borderBottom: "1px solid #E2E8F0" },
  title: { margin: 0, fontSize: 16, fontWeight: 700, color: "#0F172A", display: "flex", alignItems: "center", gap: 8 },
  tabs: { display: "flex", overflowX: "auto", borderBottom: "1px solid #E2E8F0" },
  tab: (active) => ({
    padding: "12px 20px",
    background: active ? "#E1F5EE" : "transparent",
    border: "none",
    borderBottom: active ? "3px solid #0F6E56" : "3px solid transparent",
    color: active ? "#0F6E56" : "#64748B",
    fontSize: 13,
    fontWeight: active ? 600 : 500,
    cursor: "pointer",
    whiteSpace: "nowrap",
    outline: "none"
  }),
  content: { padding: 20 }
};

export default function MicrobiologySuiteDashboard({ department }) {
  const [activeSubTab, setActiveSubTab] = useState("staining");

  return (
    <div style={S.wrap}>
      <div style={S.header}>
        <h2 style={S.title}><span>🦠</span> Microbiology Quality Management Suite</h2>
        <p style={{ margin: "4px 0 0", fontSize: 12, color: "#64748B" }}>ISO 15189:2022 Compliant Qualitative & Quantitative QC workflows</p>
      </div>
      <div style={S.tabs}>
        <button style={S.tab(activeSubTab === "staining")} onClick={() => setActiveSubTab("staining")}>Staining QC</button>
        <button style={S.tab(activeSubTab === "media")} onClick={() => setActiveSubTab("media")}>Culture Media QC</button>
        <button style={S.tab(activeSubTab === "maldi")} onClick={() => setActiveSubTab("maldi")}>MALDI-TOF QC</button>
        <button style={S.tab(activeSubTab === "ast")} onClick={() => setActiveSubTab("ast")}>Antibiotic (AST) QC</button>
        <button style={S.tab(activeSubTab === "charts")} onClick={() => setActiveSubTab("charts")}>Control Charts</button>
      </div>
      <div style={S.content}>
        {activeSubTab === "staining" && <StainingQC department={department} />}
        {activeSubTab === "media" && <CultureMediaQC department={department} />}
        {activeSubTab === "maldi" && <MaldiTofQC department={department} />}
        {activeSubTab === "ast" && <AntibioticASTQC department={department} />}
        {activeSubTab === "charts" && <ControlCharts department={department} />}
      </div>
    </div>
  );
}
