import React, { useState, useEffect } from "react";
import { useAuth } from "../../context/AuthContext";
import { useSearchParams } from "react-router-dom";
import IQCPlanSetup from "./IQCPlanSetup";
import IQCValueEntry from "./IQCValueEntry";
import IQCAnalytics from "./IQCAnalytics";
import IQCCorrectiveAction from "./IQCCorrectiveAction";
import MicrobiologySuiteDashboard from "./MicrobiologySuite/MicrobiologySuiteDashboard";

const S = {
  wrap: { fontFamily: "'Inter',system-ui,sans-serif", background: "#F8FAFC", minHeight: "100vh", display: "flex", flexDirection: "column" },
  header: { background: "#fff", padding: "16px 24px", borderBottom: "1px solid #E2E8F0", display: "flex", justifyContent: "space-between", alignItems: "center" },
  title: { fontSize: 20, fontWeight: 700, color: "#0F172A", margin: 0 },
  subtitle: { fontSize: 13, color: "#64748B", marginTop: 4 },
  tabs: { display: "flex", gap: 8, padding: "0 24px", background: "#fff", borderBottom: "1px solid #E2E8F0" },
  tab: (active) => ({
    padding: "12px 16px",
    background: "transparent",
    border: "none",
    borderBottom: active ? "3px solid #0F6E56" : "3px solid transparent",
    color: active ? "#0F6E56" : "#64748B",
    fontSize: 14,
    fontWeight: 600,
    cursor: "pointer",
    transition: "all 0.15s",
    outline: "none"
  }),
  content: { padding: 24, flex: 1, overflowY: "auto" }
};

export default function CentralIQCDashboard({ departmentOverride, initialTab }) {
  const { name, role, dept } = useAuth();
  const [searchParams, setSearchParams] = useSearchParams();
  
  // Use overriding department if accessed from a department dashboard, otherwise use auth dept.
  const activeDepartment = departmentOverride || dept || "Biochemistry";
  
  const [activeTab, setActiveTab] = useState(initialTab || (activeDepartment === "Microbiology" ? "microbiology_suite" : "value_entry")); // plan_setup, value_entry, analytics, capa, microbiology_suite


  return (
    <div style={S.wrap}>
      <div style={S.header}>
        <div>
          <h1 style={S.title}>Central IQC Management System</h1>
          <p style={S.subtitle}>ISO 15189:2022 / NABL 112 Compliant • Filtered to {activeDepartment}</p>
        </div>
        <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
          <span style={{ fontSize: 13, color: "#475569", fontWeight: 500 }}>User: {name} ({role})</span>
        </div>
      </div>

      <div style={S.tabs}>
        <button style={S.tab(activeTab === "value_entry")} onClick={() => setActiveTab("value_entry")}>
          Value Entry
        </button>
        <button style={S.tab(activeTab === "analytics")} onClick={() => setActiveTab("analytics")}>
          Analytics & L-J Charts
        </button>
        <button style={S.tab(activeTab === "capa")} onClick={() => setActiveTab("capa")}>
          Corrective Actions (CAPA)
        </button>
        {(role === "HOD" || role === "Supervisor" || role === "Admin") && (
          <button style={S.tab(activeTab === "plan_setup")} onClick={() => setActiveTab("plan_setup")}>
            IQC Plan Setup
          </button>
        )}
        {(activeDepartment === "Microbiology" || dept === "Quality" || role === "Admin") && (
          <button style={S.tab(activeTab === "microbiology_suite")} onClick={() => setActiveTab("microbiology_suite")}>
            🦠 Microbiology Suite
          </button>
        )}
      </div>

      <div style={S.content}>
        {activeTab === "plan_setup" && <IQCPlanSetup department={activeDepartment} />}
        {activeTab === "value_entry" && <IQCValueEntry department={activeDepartment} />}
        {activeTab === "analytics" && <IQCAnalytics department={activeDepartment} />}
        {activeTab === "capa" && <IQCCorrectiveAction department={activeDepartment} />}
        {activeTab === "microbiology_suite" && <MicrobiologySuiteDashboard department={activeDepartment} />}
      </div>
    </div>
  );
}
