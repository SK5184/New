// App.js
// Eden Melodies — AI Medical Dictation Assistant
// Main application shell with sidebar navigation and routing

import { useState } from "react";
import { BrowserRouter, Routes, Route, useNavigate, useLocation } from "react-router-dom";
import MedicalDictation from "./pages/MedicalDictation";
import DictationHistory from "./pages/DictationHistory";
import DictationTemplateManager from "./pages/DictationTemplateManager";
import CustomDictionaryManager from "./pages/CustomDictionaryManager";

/* ═══════════════════════════════════════════════════════════════════
   Design tokens (inline)
   ═══════════════════════════════════════════════════════════════════ */
const C = {
  bg:      "#060d09",
  surface: "#0c1a11",
  card:    "#0f2318",
  border:  "#1a3d28",
  borderL: "#245a38",
  accent:  "#4ade80",
  accentD: "#22c55e",
  green600:"#16a34a",
  green700:"#15803d",
  green800:"#166534",
  green900:"#14532d",
  green950:"#052e16",
  text:    "#e8f5e9",
  textDim: "#8bae96",
  textMut: "#4a6e56",
};

/* ═══════════════════════════════════════════════════════════════════
   Sidebar navigation
   ═══════════════════════════════════════════════════════════════════ */
const NAV_ITEMS = [
  { key: "dictation",   icon: "🎙️", label: "New Dictation",     path: "/" },
  { key: "history",     icon: "📋", label: "History",            path: "/history" },
  { key: "templates",   icon: "📝", label: "Templates",          path: "/templates" },
  { key: "dictionary",  icon: "📖", label: "Medical Dictionary", path: "/dictionary" },
];

function Sidebar({ collapsed, onToggle }) {
  const navigate = useNavigate();
  const location = useLocation();

  const isActive = (path) => {
    if (path === "/") return location.pathname === "/";
    return location.pathname.startsWith(path);
  };

  return (
    <div style={{
      width: collapsed ? 64 : 240,
      minHeight: "100vh",
      background: C.surface,
      borderRight: `1px solid ${C.border}`,
      display: "flex",
      flexDirection: "column",
      transition: "width 0.25s cubic-bezier(0.4, 0, 0.2, 1)",
      overflow: "hidden",
      flexShrink: 0,
    }}>

      {/* Logo */}
      <div
        onClick={onToggle}
        style={{
          padding: collapsed ? "20px 12px" : "20px 20px",
          display: "flex",
          alignItems: "center",
          gap: 12,
          cursor: "pointer",
          borderBottom: `1px solid ${C.border}`,
          minHeight: 72,
        }}
      >
        <div style={{
          width: 38,
          height: 38,
          borderRadius: 10,
          background: `linear-gradient(135deg, ${C.green600} 0%, ${C.accent} 100%)`,
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          fontSize: 18,
          flexShrink: 0,
          boxShadow: `0 0 20px rgba(74, 222, 128, 0.25)`,
        }}>
          🎙️
        </div>
        {!collapsed && (
          <div style={{ overflow: "hidden", whiteSpace: "nowrap" }}>
            <div style={{
              fontSize: 15,
              fontWeight: 700,
              letterSpacing: "-0.02em",
              color: C.text,
            }}>
              Eden Melodies
            </div>
            <div style={{
              fontSize: 10,
              color: C.accent,
              fontWeight: 500,
              letterSpacing: "0.04em",
            }}>
              MEDICAL DICTATION
            </div>
          </div>
        )}
      </div>

      {/* Section label */}
      {!collapsed && (
        <div style={{
          padding: "16px 20px 8px",
          fontSize: 10,
          fontWeight: 600,
          letterSpacing: "0.08em",
          color: C.textMut,
          textTransform: "uppercase",
        }}>
          Workspace
        </div>
      )}

      {/* Nav items */}
      <div style={{ flex: 1, padding: collapsed ? "8px 6px" : "4px 10px" }}>
        {NAV_ITEMS.map(item => {
          const active = isActive(item.path);
          return (
            <div
              key={item.key}
              onClick={() => navigate(item.path)}
              style={{
                display: "flex",
                alignItems: "center",
                gap: 12,
                padding: collapsed ? "12px 14px" : "10px 14px",
                margin: "2px 0",
                borderRadius: 10,
                cursor: "pointer",
                background: active ? `rgba(74, 222, 128, 0.10)` : "transparent",
                border: active ? `1px solid rgba(74, 222, 128, 0.15)` : "1px solid transparent",
                color: active ? C.accent : C.textDim,
                transition: "all 0.15s ease",
                justifyContent: collapsed ? "center" : "flex-start",
              }}
              onMouseEnter={e => {
                if (!active) {
                  e.currentTarget.style.background = `rgba(74, 222, 128, 0.05)`;
                  e.currentTarget.style.color = C.text;
                }
              }}
              onMouseLeave={e => {
                if (!active) {
                  e.currentTarget.style.background = "transparent";
                  e.currentTarget.style.color = C.textDim;
                }
              }}
            >
              <span style={{ fontSize: 18, flexShrink: 0 }}>{item.icon}</span>
              {!collapsed && (
                <span style={{
                  fontSize: 13,
                  fontWeight: active ? 600 : 400,
                  whiteSpace: "nowrap",
                }}>
                  {item.label}
                </span>
              )}
              {!collapsed && active && (
                <div style={{
                  marginLeft: "auto",
                  width: 6,
                  height: 6,
                  borderRadius: "50%",
                  background: C.accent,
                  boxShadow: `0 0 8px ${C.accent}`,
                }} />
              )}
            </div>
          );
        })}
      </div>

      {/* Bottom branding */}
      {!collapsed && (
        <div style={{
          padding: "16px 20px",
          borderTop: `1px solid ${C.border}`,
        }}>
          <div style={{
            padding: "12px 14px",
            borderRadius: 10,
            background: `rgba(74, 222, 128, 0.05)`,
            border: `1px solid ${C.border}`,
          }}>
            <div style={{ fontSize: 11, fontWeight: 600, color: C.textDim, marginBottom: 4 }}>
              🏥 Lab Dictation AI
            </div>
            <div style={{ fontSize: 10, color: C.textMut, lineHeight: 1.5 }}>
              150+ medical terms · 6 specialties · Voice commands
            </div>
          </div>
          <div style={{
            marginTop: 12,
            fontSize: 10,
            color: C.textMut,
            textAlign: "center",
            letterSpacing: "0.04em",
          }}>
            ISO 15189:2022 · v1.0
          </div>
        </div>
      )}
    </div>
  );
}

/* ═══════════════════════════════════════════════════════════════════
   Main App Layout
   ═══════════════════════════════════════════════════════════════════ */
function AppLayout() {
  const [collapsed, setCollapsed] = useState(false);

  return (
    <div style={{ display: "flex", height: "100vh", overflow: "hidden", background: C.bg }}>
      <Sidebar collapsed={collapsed} onToggle={() => setCollapsed(c => !c)} />
      <div style={{
        flex: 1,
        overflow: "hidden",
        display: "flex",
        flexDirection: "column",
      }}>
        <Routes>
          <Route path="/" element={<MedicalDictation />} />
          <Route path="/history" element={<DictationHistory />} />
          <Route path="/templates" element={<DictationTemplateManager />} />
          <Route path="/dictionary" element={<CustomDictionaryManager />} />
          <Route path="*" element={
            <div style={{
              display: "flex", alignItems: "center", justifyContent: "center",
              height: "100%", flexDirection: "column", gap: 12,
            }}>
              <div style={{ fontSize: 48, opacity: 0.3 }}>🎙️</div>
              <div style={{ fontSize: 18, fontWeight: 600, color: C.textDim }}>Page not found</div>
              <div style={{ fontSize: 13, color: C.textMut }}>Navigate using the sidebar</div>
            </div>
          } />
        </Routes>
      </div>
    </div>
  );
}

export default function App() {
  return (
    <BrowserRouter>
      <AppLayout />
    </BrowserRouter>
  );
}
