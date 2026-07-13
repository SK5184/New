import React, { useState } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";

const NAV_SECTIONS = [
  {
    label: "Overview",
    items: [
      { key:"dashboard", icon:"🏠", label:"Dashboard" },
    ],
  },
  {
    label: "Operations",
    items: [
      { key:"workhandover", icon:"🔄", label:"Work Handover" },
      { key:"ncr",          icon:"⚠",  label:"Non-Conformance (NCR)" },
      { key:"capa",         icon:"✅", label:"Corrective Action (CAPA)" },
    ],
  },
  {
    label: "Quality management",
    items: [
      { key:"kpi",       icon:"📊", label:"KPI dashboard" },
      { key:"documents", icon:"📄", label:"Document control" },
      { key:"audit",     icon:"📋", label:"Internal audit" },
      { key:"mrm",       icon:"🗂",  label:"Management review" },
      { key:"risk",      icon:"⚡", label:"Risk management" },
      { key:"planning",  icon:"🗓", label:"Planning" },
    ],
  },
  {
    label: "Laboratory",
    items: [
      { key:"samples",   icon:"🧪", label:"Sample management" },
      { key:"iqc",       icon:"📈", label:"Internal QC (IQC)" },
      { key:"eqa",       icon:"📉", label:"External QA (EQAS)" },
      { key:"reagentcalibration", icon:"⚖️", label:"Reagent Calibration" },
      { key:"reports",   icon:"📝", label:"Report errors" },
    ],
  },
  {
    label: "People",
    items: [
      { key:"training",   icon:"🎓", label:"Training & competency" },
      { key:"feedback",   icon:"👥", label:"Customer feedback" },
      { key:"complaints", icon:"💬", label:"Complaints" },
    ],
  },
  {
    label: "Administration",
    items: [
      { key:"users",        icon:"🔐", label:"User management" },
      { key:"amendment",    icon:"✏",  label:"Record amendments" },
      { key:"biosafety",    icon:"🦠", label:"Biosafety log" },
      { key:"purchase",     icon:"🛒", label:"Purchase & Store" },
    ],
  },
  {
    label: "ERP Admin",
    items: [
      { key:"erpadmin",      icon:"⚙️",  label:"ERP Admin Dashboard" },
      { key:"testmaster",    icon:"🔬",  label:"Test Master" },
      { key:"masterdata",    icon:"🗄",  label:"Master data" },
      { key:"accesscontrol", icon:"🛡",  label:"Access control" },
      { key:"aiassistant",   icon:"🤖",  label:"AI Gowri"}
    ],
  },
];


const ROLE_COLORS = {
  "Quality Manager":    { bg:"#E1F5EE", color:"#085041" },
  "HOD":                { bg:"#E6F1FB", color:"#0C447C" },
  "Admin":              { bg:"#EEEDFE", color:"#3C3489" },
  "Assistant Admin":    { bg:"#EEEDFE", color:"#534AB7" },
  "Managing Director":  { bg:"#FCEBEB", color:"#791F1F" },
  "BME":                { bg:"#FAEEDA", color:"#633806" },
  "IT Manager":         { bg:"#F1EFE8", color:"#444441" },
};

export default function Sidebar({ activePage, setActivePage }) {
  const { canAccess, name, dept, role, logout, isSuperAdmin } = useAuth();
  const navigate = useNavigate();
  const [eqaOpen, setEqaOpen] = useState(false);

  const rc = ROLE_COLORS[role] || { bg:"#F1EFE8", color:"#5F5E5A" };

  return (
    <div style={{
      width:220, flexShrink:0,
      background:"#fff",
      borderRight:"0.5px solid #E0DDD6",
      display:"flex", flexDirection:"column",
      height:"100vh", position:"sticky", top:0,
      overflow:"hidden",
    }}>

      {/* Logo */}
      <div style={{
        padding:"14px 16px 12px",
        borderBottom:"0.5px solid #E0DDD6",
        display:"flex", alignItems:"center", gap:10,
      }}>
        <div style={{
          width:30, height:30, borderRadius:8,
          background:"#0A0F0D",
          display:"flex", alignItems:"center", justifyContent:"center",
          fontSize:15, fontWeight:700, color:"#1D9E75", flexShrink:0,
        }}>M</div>
        <div>
          <div style={{ fontSize:13, fontWeight:600, color:"#2C2C2A", letterSpacing:"-0.01em" }}>
            MBL QMS
          </div>
          <div style={{ fontSize:10, color:"#5DCAA5" }}>ISO 15189 : 2022</div>
        </div>
      </div>

      {/* User chip */}
      <div style={{
        padding:"10px 14px",
        borderBottom:"0.5px solid #E0DDD6",
        background:"#FAFAF8",
      }}>
        <div style={{ fontSize:12, fontWeight:500, color:"#2C2C2A", marginBottom:2 }}>
          {name}
        </div>
        <div style={{ fontSize:11, color:"#888780", marginBottom:6 }}>
          {dept}
        </div>
        <div style={{ display:"flex", alignItems:"center", gap:6, flexWrap:"wrap" }}>
          <span style={{
            fontSize:10, padding:"2px 8px", borderRadius:10,
            background:rc.bg, color:rc.color, fontWeight:500,
          }}>
            {role}
          </span>
          {isSuperAdmin && (
            <span style={{
              fontSize:10, padding:"2px 8px", borderRadius:10,
              background:"#EEEDFE", color:"#3C3489", fontWeight:500,
            }}>
              Super admin
            </span>
          )}
        </div>
      </div>

      {/* Nav */}
      <div style={{ flex:1, overflowY:"auto", padding:"8px 0" }}>
        {NAV_SECTIONS.map(section => {
          const allowed = section.items.filter(i => canAccess(i.key));
          if (allowed.length === 0) return null;
          return (
            <div key={section.label} style={{ marginBottom:4 }}>
              <div style={{
                padding:"6px 16px 3px",
                fontSize:10, fontWeight:500,
                textTransform:"uppercase", letterSpacing:"0.08em",
                color:"#B4B2A9",
              }}>
                {section.label}
              </div>
              {allowed.map(item => {
                const active = activePage === item.key;
                const isEQA = item.key === "eqa";
                return (
                  <div key={item.key}>
                    <div
                      onClick={() => {
                        setActivePage(item.key);
                        if (isEQA) setEqaOpen(!eqaOpen);
                      }}
                      style={{
                        display:"flex", alignItems:"center", gap:8,
                        padding:"7px 16px",
                        cursor:"pointer", fontSize:13,
                        color: active ? "#0F6E56" : "#5F5E5A",
                        background: active ? "#E1F5EE" : "transparent",
                        borderLeft: active ? "2px solid #0F6E56" : "2px solid transparent",
                        fontWeight: active ? 500 : 400,
                        transition:"all 0.1s",
                      }}
                      onMouseOver={e => { if (!active) e.currentTarget.style.background="#F7F6F2"; }}
                      onMouseOut={e => { if (!active) e.currentTarget.style.background="transparent"; }}
                    >
                      <span style={{ fontSize:15, width:20, textAlign:"center" }}>{item.icon}</span>
                      <span style={{ flex:1 }}>{item.label}</span>
                      {isEQA && (
                        <span style={{ fontSize: 10, color: "#888780", marginLeft: "auto" }}>
                          {eqaOpen ? "▼" : "▶"}
                        </span>
                      )}
                    </div>
                    {isEQA && eqaOpen && (
                      <div style={{
                        paddingLeft: 12,
                        borderLeft: "2px solid #534AB7",
                        marginLeft: 26,
                        display: "flex",
                        flexDirection: "column",
                        gap: 2,
                        marginTop: 4,
                        marginBottom: 4
                      }}>
                        {[
                          { key: "biochemistry", label: "Biochemistry", tab: "biochem_eqa_program" },
                          { key: "haematology", label: "Haematology", tab: "haem_eqa_program" },
                          { key: "microbiology", label: "Microbiology", tab: "micro_eqa_program" },
                          { key: "clinicalpathology", label: "Clinical Pathology", tab: "clinpath_eqa_program" },
                          { key: "serology", label: "Serology", tab: "serology_eqa_program" },
                          { key: "flowcytometry", label: "Flow Cytometry", tab: "flow_eqa_program" },
                          { key: "cytogenetics", label: "Cytogenetics", tab: "cyto_eqa_program" },
                          { key: "histopathology", label: "Histopathology", tab: "histo_eqa_program" },
                          { key: "molecularbiology", label: "Molecular Biology", tab: "molbio_eqa_program" },
                          { key: "moleculargenetics", label: "Molecular Genetics", tab: "molgen_eqa_program" },
                          { key: "eqa", label: "Quality (Central)", tab: null }
                        ].map(sub => {
                          const subActive = activePage === sub.key && (!sub.tab || window.location.search.includes(sub.tab));
                          return (
                            <div
                              key={sub.key + (sub.tab || "")}
                              onClick={(e) => {
                                e.stopPropagation();
                                if (sub.key === "eqa") {
                                  setActivePage("eqa");
                                } else {
                                  navigate(`/dept/${sub.key}` + (sub.tab ? `?tab=${sub.tab}` : ""));
                                }
                              }}
                              style={{
                                padding: "5px 10px",
                                cursor: "pointer",
                                fontSize: 12,
                                color: subActive ? "#534AB7" : "#64748B",
                                fontWeight: subActive ? 600 : 400,
                                borderRadius: 4,
                                transition: "all 0.1s"
                              }}
                              onMouseOver={e => e.currentTarget.style.background = "#F1F5F9"}
                              onMouseOut={e => e.currentTarget.style.background = "transparent"}
                            >
                              {sub.label}
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          );
        })}
      </div>

      {/* Bottom */}
      <div style={{ borderTop:"0.5px solid #E0DDD6", padding:"8px 0" }}>
        <div
          onClick={() => setActivePage("help")}
          style={{
            display:"flex", alignItems:"center", gap:8,
            padding:"7px 16px", cursor:"pointer", fontSize:13, color:"#888780",
          }}
          onMouseOver={e => e.currentTarget.style.background="#F7F6F2"}
          onMouseOut={e => e.currentTarget.style.background="transparent"}
        >
          <span style={{ fontSize:15, width:20, textAlign:"center" }}>❓</span>Help
        </div>
        <div
          onClick={logout}
          style={{
            display:"flex", alignItems:"center", gap:8,
            padding:"7px 16px", cursor:"pointer", fontSize:13, color:"#A32D2D",
          }}
          onMouseOver={e => e.currentTarget.style.background="#FFF5F5"}
          onMouseOut={e => e.currentTarget.style.background="transparent"}
        >
          <span style={{ fontSize:15, width:20, textAlign:"center" }}>🚪</span>Sign out
        </div>
      </div>

    </div>
  );
}
