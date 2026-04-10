// src/AcademyDashboard.jsx
// ─── Full academy dashboard: stats, demo sessions, counselor view, calendar ───
import { useState, useEffect, useCallback } from "react";
import {
  supabase,
  COUNSELORS,
  COURSE_TYPES,
  getSessions,
  getDashboardStats,
  getFullDaysForMonth,
  updateSessionStatus,
  cancelSession,
} from "./lib/academy";

// ─── Design tokens ────────────────────────────────────────────────────────────
const C = {
  primary:  "#4f46e5",
  primary2: "#6366f1",
  lavender: "#eef2ff",
  navy:     "#1e1b4b",
  sub:      "#6366f1",
  border:   "#c7d2fe",
  bg:       "#f5f3ff",
  card:     "#ffffff",
  red:      "#dc2626",
  green:    "#22c55e",
  amber:    "#f59e0b",
  teal:     "#0f766e",
};

const STATUS_COLOR = {
  scheduled: { bg: "#e0e7ff", text: "#4338ca", dot: "#6366f1" },
  attended:  { bg: "#dcfce7", text: "#16a34a", dot: "#22c55e" },
  enrolled:  { bg: "#dbeafe", text: "#1d4ed8", dot: "#3b82f6" },
  cancelled: { bg: "#fee2e2", text: "#dc2626", dot: "#ef4444" },
  no_show:   { bg: "#fef9c3", text: "#a16207", dot: "#ca8a04" },
};

const COURSE_EMOJI = {
  "JEE Main & Advanced":          "⚗️",
  "NEET UG Preparation":          "🩺",
  "Foundation (Class 6–10)":      "📐",
  "Board Exam Prep (Class 11–12)":"📝",
  "Language Courses":             "🌐",
  "Coding & Digital Skills":      "💻",
};

// ─── Tiny reusable components ─────────────────────────────────────────────────
const Badge = ({ status }) => {
  const s = STATUS_COLOR[status] || STATUS_COLOR.scheduled;
  return (
    <span style={{
      background: s.bg, color: s.text, fontSize: 11, fontWeight: 600,
      padding: "3px 10px", borderRadius: 20,
      display: "inline-flex", alignItems: "center", gap: 5, whiteSpace: "nowrap",
    }}>
      <span style={{ width: 6, height: 6, borderRadius: "50%", background: s.dot, display: "inline-block" }} />
      {status.charAt(0).toUpperCase() + status.slice(1).replace("_", " ")}
    </span>
  );
};

const StatCard = ({ icon, label, value, sub, color, delay }) => (
  <div style={{
    background: C.card, borderRadius: 20, padding: "20px 22px",
    boxShadow: "0 2px 20px rgba(79,70,229,.07)",
    border: `1px solid ${C.border}`,
    animation: `dashSlideUp .5s ${delay}s cubic-bezier(.22,1,.36,1) both`,
    display: "flex", flexDirection: "column", gap: 3,
  }}>
    <div style={{ fontSize: 26 }}>{icon}</div>
    <div style={{ fontSize: 32, fontWeight: 700, color: color || C.primary, fontFamily: "'DM Serif Display',serif", marginTop: 6, lineHeight: 1 }}>
      {value}
    </div>
    <div style={{ fontSize: 13, fontWeight: 600, color: C.navy }}>{label}</div>
    {sub && <div style={{ fontSize: 11.5, color: "#64748b" }}>{sub}</div>}
  </div>
);

// ─── Mini calendar ────────────────────────────────────────────────────────────
function MiniCalendar({ year, month, fullDays, selectedDate, onSelect }) {
  const firstDay    = new Date(year, month - 1, 1).getDay();
  const daysInMonth = new Date(year, month, 0).getDate();
  const today       = new Date().toISOString().split("T")[0];
  const cells       = [];
  for (let i = 0; i < firstDay; i++) cells.push(null);
  for (let d = 1; d <= daysInMonth; d++) cells.push(d);
  const pad = (n) => String(n).padStart(2, "0");

  return (
    <div>
      <div style={{ display: "grid", gridTemplateColumns: "repeat(7,1fr)", gap: 2, marginBottom: 6 }}>
        {["S","M","T","W","T","F","S"].map((d, i) => (
          <div key={i} style={{ textAlign: "center", fontSize: 11, fontWeight: 600, color: "#94a3b8", padding: "4px 0" }}>{d}</div>
        ))}
      </div>
      <div style={{ display: "grid", gridTemplateColumns: "repeat(7,1fr)", gap: 3 }}>
        {cells.map((d, i) => {
          if (!d) return <div key={i} />;
          const dateStr = `${year}-${pad(month)}-${pad(d)}`;
          const isFull  = fullDays.has(dateStr);
          const isToday = dateStr === today;
          const isSel   = dateStr === selectedDate;
          return (
            <button key={i} onClick={() => onSelect(isSel ? null : dateStr)}
              style={{
                aspectRatio: "1", borderRadius: 8, fontSize: 12,
                fontWeight: isToday ? 700 : 500,
                border: isSel ? `2px solid ${C.primary}` : "2px solid transparent",
                background: isFull ? "#fee2e2" : isSel ? C.lavender : isToday ? C.lavender : "transparent",
                color:      isFull ? C.red    : isSel ? C.primary  : isToday ? C.primary  : C.navy,
                cursor: "pointer", transition: "all .15s", position: "relative",
              }}
            >
              {d}
              {isFull && <span style={{ position:"absolute", top:1, right:2, fontSize:8, color:C.red, fontWeight:700 }}>●</span>}
            </button>
          );
        })}
      </div>
      <div style={{ display: "flex", gap: 12, marginTop: 10, fontSize: 11, color: "#94a3b8" }}>
        <span><span style={{ color: C.red }}>●</span> Fully Booked</span>
        <span><span style={{ color: C.primary }}>●</span> Today / Selected</span>
      </div>
    </div>
  );
}

// ─── Session row (desktop table) ──────────────────────────────────────────────
function SessionRow({ session, onStatusChange, onCancel }) {
  const [open, setOpen] = useState(false);
  const counselor  = COUNSELORS.find(c => c.name === session.counselor);
  const courseEmoji = COURSE_EMOJI[session.course_type] || "📚";

  return (
    <>
      <tr
        onClick={() => setOpen(!open)}
        style={{ cursor: "pointer", transition: "background .15s" }}
        onMouseEnter={(e) => (e.currentTarget.style.background = "#f0ecff")}
        onMouseLeave={(e) => (e.currentTarget.style.background = "transparent")}
      >
        <td style={tdStyle}>
          <div style={{ fontWeight: 600, color: C.navy, fontSize: 13.5 }}>{session.student_name}</div>
          <div style={{ fontSize: 11.5, color: "#64748b", marginTop: 1 }}>
            📱 {session.parent_phone}
            {session.current_class && <> · {session.current_class}</>}
          </div>
        </td>
        <td style={tdStyle}>
          <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
            <span style={{ fontSize: 16, flexShrink: 0 }}>{courseEmoji}</span>
            <div>
              <div style={{ fontSize: 13, fontWeight: 600, color: C.navy }}>{session.course_type}</div>
              {session.batch_preference && <div style={{ fontSize: 11, color: "#64748b" }}>⏰ {session.batch_preference}</div>}
            </div>
          </div>
        </td>
        <td style={tdStyle}>
          <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
            <span style={{ width: 8, height: 8, borderRadius: "50%", background: counselor?.color || C.primary, display: "inline-block", flexShrink: 0 }} />
            <div>
              <div style={{ fontSize: 13, fontWeight: 600, color: C.navy }}>{session.counselor}</div>
              <div style={{ fontSize: 11, color: "#64748b" }}>{counselor?.role}</div>
            </div>
          </div>
        </td>
        <td style={tdStyle}>
          <div style={{ fontSize: 13, color: C.navy }}>
            {new Date(session.date + "T00:00:00").toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" })}
          </div>
          <div style={{ fontSize: 12, color: "#64748b" }}>{session.time_slot}</div>
        </td>
        <td style={tdStyle}><Badge status={session.status} /></td>
        <td style={tdStyle}>
          <div style={{ display: "flex", gap: 5 }}>
            {session.whatsapp_sent  && <span title="WhatsApp sent"   style={{ fontSize: 15 }}>📲</span>}
            {session.gcal_event_id  && <span title="Calendar synced" style={{ fontSize: 15 }}>📅</span>}
          </div>
        </td>
      </tr>
      {open && (
        <tr>
          <td colSpan={6} style={{ padding: "0 16px 14px", background: "#f0ecff" }}>
            <div style={{ display: "flex", gap: 8, flexWrap: "wrap", paddingTop: 10 }}>
              {session.status !== "attended" && session.status !== "cancelled" && (
                <ActionBtn label="✅ Mark Attended"  color={C.green}   onClick={() => onStatusChange(session.id, "attended")} />
              )}
              {session.status !== "enrolled" && session.status !== "cancelled" && (
                <ActionBtn label="🎓 Enrolled!"      color={C.primary} onClick={() => onStatusChange(session.id, "enrolled")} />
              )}
              {session.status !== "no_show" && session.status !== "cancelled" && (
                <ActionBtn label="🚫 No Show"        color={C.amber}   onClick={() => onStatusChange(session.id, "no_show")} />
              )}
              {session.status !== "cancelled" && (
                <ActionBtn label="❌ Cancel"         color={C.red}     onClick={() => onCancel(session.id)} />
              )}
              {session.notes && (
                <div style={{ fontSize: 12.5, color: "#64748b", padding: "6px 12px", background: "#fff", borderRadius: 8, border: `1px solid ${C.border}` }}>
                  📝 {session.notes}
                </div>
              )}
            </div>
          </td>
        </tr>
      )}
    </>
  );
}

function ActionBtn({ label, color, onClick }) {
  return (
    <button onClick={(e) => { e.stopPropagation(); onClick(); }}
      style={{
        background: color + "1a", color, border: `1px solid ${color}44`,
        borderRadius: 8, padding: "6px 14px", fontSize: 12.5, fontWeight: 600,
        cursor: "pointer", transition: "all .15s", fontFamily: "'DM Sans',sans-serif",
      }}
    >{label}</button>
  );
}

const tdStyle = { padding: "13px 16px", verticalAlign: "middle", borderBottom: `1px solid ${C.border}` };

// ─── Mobile Session Card ──────────────────────────────────────────────────────
function SessionCard({ session, onStatusChange, onCancel }) {
  const [open, setOpen] = useState(false);
  const counselor   = COUNSELORS.find(c => c.name === session.counselor);
  const courseEmoji = COURSE_EMOJI[session.course_type] || "📚";

  return (
    <div style={{ background: C.card, borderRadius: 14, border: `1px solid ${C.border}`, overflow: "hidden", marginBottom: 10, boxShadow: "0 1px 8px rgba(79,70,229,.05)" }}>
      <div onClick={() => setOpen(!open)} style={{ padding: "14px 16px", cursor: "pointer", display: "flex", alignItems: "flex-start", gap: 12 }}>
        <div style={{ width: 36, height: 36, borderRadius: 10, background: (counselor?.color || C.primary) + "20", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 18, flexShrink: 0 }}>
          {courseEmoji}
        </div>
        <div style={{ flex: 1, minWidth: 0 }}>
          <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 8, flexWrap: "wrap" }}>
            <div style={{ fontWeight: 600, fontSize: 14, color: C.navy }}>{session.student_name}</div>
            <Badge status={session.status} />
          </div>
          <div style={{ fontSize: 12.5, color: "#64748b", marginTop: 3 }}>{session.course_type}</div>
          <div style={{ fontSize: 12, color: "#64748b", marginTop: 2 }}>{session.counselor}</div>
          <div style={{ display: "flex", gap: 12, marginTop: 6, fontSize: 12 }}>
            <span style={{ color: C.navy }}>📅 {new Date(session.date + "T00:00:00").toLocaleDateString("en-IN", { day: "numeric", month: "short" })}</span>
            <span style={{ color: C.navy }}>🕐 {session.time_slot}</span>
            {session.whatsapp_sent && <span>📲</span>}
          </div>
        </div>
        <div style={{ fontSize: 14, color: "#64748b", flexShrink: 0, paddingTop: 2 }}>{open ? "▲" : "▼"}</div>
      </div>
      {open && (
        <div style={{ padding: "0 16px 14px", borderTop: `1px solid ${C.border}`, paddingTop: 12 }}>
          {session.current_class    && <div style={{ fontSize: 12, color: "#64748b", marginBottom: 6 }}>🏫 Class: {session.current_class}</div>}
          {session.batch_preference && <div style={{ fontSize: 12, color: "#64748b", marginBottom: 8 }}>⏰ Preferred: {session.batch_preference}</div>}
          <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
            {session.status !== "attended"  && session.status !== "cancelled" && <ActionBtn label="✅ Attended" color={C.green}   onClick={() => onStatusChange(session.id, "attended")} />}
            {session.status !== "enrolled"  && session.status !== "cancelled" && <ActionBtn label="🎓 Enrolled" color={C.primary} onClick={() => onStatusChange(session.id, "enrolled")} />}
            {session.status !== "no_show"   && session.status !== "cancelled" && <ActionBtn label="🚫 No Show"  color={C.amber}   onClick={() => onStatusChange(session.id, "no_show")} />}
            {session.status !== "cancelled" &&                                   <ActionBtn label="❌ Cancel"   color={C.red}     onClick={() => onCancel(session.id)} />}
          </div>
          {session.parent_phone && <div style={{ marginTop: 8, fontSize: 12, color: "#64748b" }}>📱 {session.parent_phone}</div>}
        </div>
      )}
    </div>
  );
}

// ─── MAIN DASHBOARD ───────────────────────────────────────────────────────────
export default function AcademyDashboard() {
  const now = new Date();
  const [stats,          setStats]       = useState({ total: 0, today: 0, thisMonth: 0, enrolled: 0, topCourse: "—" });
  const [sessions,       setSessions]    = useState([]);
  const [fullDays,       setFullDays]    = useState(new Set());
  const [loading,        setLoading]     = useState(true);
  const [calYear,        setCalYear]     = useState(now.getFullYear());
  const [calMonth,       setCalMonth]    = useState(now.getMonth() + 1);
  const [filterCounselor,setFilterC]     = useState("");
  const [filterDate,     setFilterDate]  = useState("");
  const [filterStatus,   setFilterSt]    = useState("");
  const [filterCourse,   setFilterCourse]= useState("");
  const [activeTab,      setActiveTab]   = useState("all");
  const [sidebarOpen,    setSidebar]     = useState(true);

  const fetchAll = useCallback(async () => {
    setLoading(true);
    try {
      const currentDate = new Date();
      const [s, sess, fd] = await Promise.all([
        getDashboardStats(),
        getSessions({
          counselor:   filterCounselor || undefined,
          date:        (activeTab === "today" ? currentDate.toISOString().split("T")[0] : filterDate) || undefined,
          status:      filterStatus    || undefined,
          course_type: filterCourse    || undefined,
        }),
        getFullDaysForMonth(calYear, calMonth),
      ]);
      setStats(s);
      setSessions(sess);
      setFullDays(fd);
    } finally {
      setLoading(false);
    }
  }, [filterCounselor, filterDate, filterStatus, filterCourse, activeTab, calYear, calMonth]);

  useEffect(() => { fetchAll(); }, [fetchAll]);

  useEffect(() => {
    const channel = supabase
      .channel("sessions-changes")
      .on("postgres_changes", { event: "*", schema: "public", table: "sessions" }, fetchAll)
      .subscribe();
    return () => supabase.removeChannel(channel);
  }, [fetchAll]);

  const handleStatusChange = async (id, status) => { await updateSessionStatus(id, status); fetchAll(); };
  const handleCancel = async (id) => {
    if (window.confirm("Cancel this session?")) { await cancelSession(id); fetchAll(); }
  };

  const calPrev = () => { if (calMonth === 1) { setCalYear(y => y - 1); setCalMonth(12); } else setCalMonth(m => m - 1); };
  const calNext = () => { if (calMonth === 12) { setCalYear(y => y + 1); setCalMonth(1); } else setCalMonth(m => m + 1); };

  const monthName = new Date(calYear, calMonth - 1).toLocaleString("en-IN", { month: "long", year: "numeric" });

  const counselorStats = COUNSELORS.map(c => {
    const all      = sessions.filter(s => s.counselor === c.name);
    const todaySes = all.filter(s => s.date === now.toISOString().split("T")[0]);
    const enrolled = all.filter(s => s.status === "enrolled").length;
    return { ...c, total: all.length, today: todaySes.length, enrolled };
  });

  const navTabClick = (id) => { setActiveTab(id); if (window.innerWidth < 768) setSidebar(false); };
  const filterCClick = (name) => { setFilterC(filterCounselor === name ? "" : name); setActiveTab("all"); if (window.innerWidth < 768) setSidebar(false); };

  const enrollmentRate = sessions.length > 0
    ? Math.round((sessions.filter(s => s.status === "enrolled").length / sessions.filter(s => s.status !== "cancelled").length) * 100) || 0
    : 0;

  const shortTopCourse = {
    "JEE Main & Advanced":           "JEE",
    "NEET UG Preparation":           "NEET",
    "Foundation (Class 6–10)":       "Foundation",
    "Board Exam Prep (Class 11–12)": "Board Prep",
    "Language Courses":              "Languages",
    "Coding & Digital Skills":       "Coding",
  }[stats.topCourse] || stats.topCourse;

  return (
    <>
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=DM+Serif+Display:ital@0;1&family=DM+Sans:opsz,wght@9..40,300;9..40,400;9..40,500;9..40,600&display=swap');
        *, *::before, *::after { box-sizing:border-box; margin:0; padding:0; }
        body { font-family:'DM Sans',sans-serif; }
        @keyframes dashSlideUp { from{opacity:0;transform:translateY(14px)} to{opacity:1;transform:translateY(0)} }
        @keyframes dashFadeIn  { from{opacity:0} to{opacity:1} }
        select { font-family:'DM Sans',sans-serif; }
        table  { border-collapse:collapse; width:100%; }
        th     { text-align:left; font-size:11px; font-weight:700; color:#94a3b8; letter-spacing:.8px; text-transform:uppercase; padding:10px 16px; background:#f5f3ff; border-bottom:2px solid ${C.border}; white-space:nowrap; }
        tr:last-child td { border-bottom:none !important; }

        .dash-layout { display:flex; min-height:calc(100dvh - 56px); background:${C.bg}; }

        .dash-sidebar {
          width:260px; flex-shrink:0; background:#fff; border-right:1px solid ${C.border};
          display:flex; flex-direction:column;
          transition:transform .3s cubic-bezier(.22,1,.36,1), width .3s cubic-bezier(.22,1,.36,1);
          overflow:hidden;
        }
        .dash-sidebar.closed { width:0; }
        @media (max-width:768px) {
          .dash-sidebar { position:fixed; top:56px; left:0; bottom:0; z-index:400; width:270px !important; transform:translateX(0); box-shadow:4px 0 32px rgba(0,0,0,.14); }
          .dash-sidebar.closed { transform:translateX(-100%); width:270px !important; }
        }

        .dash-backdrop { display:none; }
        @media (max-width:768px) {
          .dash-backdrop { display:block; position:fixed; inset:56px 0 0 0; z-index:300; background:rgba(30,27,75,.4); backdrop-filter:blur(2px); animation:dashFadeIn .2s ease; }
        }

        .dash-main { flex:1; overflow-y:auto; padding:24px 28px; min-width:0; }
        @media (max-width:640px) { .dash-main { padding:16px 14px; } }

        .stats-grid { display:grid; grid-template-columns:repeat(auto-fit,minmax(150px,1fr)); gap:14px; margin-bottom:24px; }
        @media (max-width:480px) { .stats-grid { grid-template-columns:repeat(2,1fr); gap:10px; } }

        .filter-bar { background:${C.card}; border-radius:14px; padding:12px 16px; margin-bottom:18px; border:1px solid ${C.border}; display:flex; gap:10px; flex-wrap:wrap; align-items:center; }
        .filter-select { border:1px solid ${C.border}; border-radius:8px; padding:7px 12px; font-size:13px; color:${C.navy}; background:${C.bg}; outline:none; cursor:pointer; font-family:'DM Sans',sans-serif; }
        .filter-select:focus { border-color:${C.primary}; }

        .table-wrap { background:${C.card}; border-radius:18px; overflow:hidden; border:1px solid ${C.border}; box-shadow:0 2px 20px rgba(79,70,229,.06); }
        .table-scroll { overflow-x:auto; }

        .sess-table-view { display:block; }
        .sess-cards-view { display:none; }
        @media (max-width:640px) { .sess-table-view { display:none; } .sess-cards-view { display:block; padding:12px; } }

        .counselor-grid { display:grid; grid-template-columns:repeat(auto-fill,minmax(185px,1fr)); gap:14px; margin-bottom:24px; }
        @media (max-width:480px) { .counselor-grid { grid-template-columns:repeat(2,1fr); gap:10px; } }

        .dash-topbar { display:flex; align-items:center; gap:14px; margin-bottom:22px; flex-wrap:wrap; }
        .sidebar-toggle { border:1px solid ${C.border}; background:${C.card}; border-radius:10px; width:38px; height:38px; display:flex; align-items:center; justify-content:center; cursor:pointer; font-size:17px; transition:all .15s; flex-shrink:0; }
        .sidebar-toggle:hover { background:${C.lavender}; border-color:${C.primary}; }
        .refresh-btn { background:${C.primary}; color:#fff; border:none; border-radius:10px; padding:8px 16px; cursor:pointer; font-family:'DM Sans',sans-serif; font-size:13px; font-weight:600; display:flex; align-items:center; gap:6px; transition:all .18s; flex-shrink:0; margin-left:auto; }
        .refresh-btn:hover { background:#6366f1; transform:translateY(-1px); }
        .sidebar-nav-item { width:100%; text-align:left; padding:10px 14px; border-radius:12px; border:none; cursor:pointer; display:flex; align-items:center; gap:10px; font-family:'DM Sans',sans-serif; font-size:14px; margin-bottom:3px; transition:all .15s; }
        .sidebar-c-item { width:100%; text-align:left; padding:8px 14px; border-radius:10px; border:none; cursor:pointer; display:flex; align-items:center; gap:8px; font-family:'DM Sans',sans-serif; font-size:13px; margin-bottom:2px; transition:all .15s; }
      `}</style>

      <div className="dash-layout">
        {sidebarOpen && <div className="dash-backdrop" onClick={() => setSidebar(false)} />}

        {/* ── SIDEBAR ── */}
        <aside className={`dash-sidebar${sidebarOpen ? "" : " closed"}`}>
          <div style={{ padding: "24px 22px 18px", borderBottom: `1px solid ${C.border}`, flexShrink: 0 }}>
            <div style={{ fontFamily: "'DM Serif Display',serif", fontSize: 21, color: C.primary }}>BrightPath</div>
            <div style={{ fontSize: 12, color: "#64748b", marginTop: 2 }}>Academy Management</div>
          </div>

          <nav style={{ padding: "14px 10px", flex: 1, overflowY: "auto" }}>
            {[
              { id: "all",       icon: "📋", label: "All Sessions" },
              { id: "today",     icon: "📅", label: "Today's Demos" },
              { id: "counselors",icon: "👨‍🏫", label: "By Counselor" },
            ].map(tab => (
              <button key={tab.id} className="sidebar-nav-item"
                onClick={() => navTabClick(tab.id)}
                style={{ background: activeTab === tab.id ? C.lavender : "transparent", color: activeTab === tab.id ? C.primary : C.navy, fontWeight: activeTab === tab.id ? 600 : 400 }}
              >
                <span style={{ fontSize: 16 }}>{tab.icon}</span>{tab.label}
              </button>
            ))}

            <div style={{ height: 1, background: C.border, margin: "12px 4px" }} />
            <div style={{ fontSize: 11, fontWeight: 700, color: "#94a3b8", letterSpacing: .8, padding: "0 6px 8px", textTransform: "uppercase" }}>Counselors</div>
            {COUNSELORS.map(c => (
              <button key={c.name} className="sidebar-c-item"
                onClick={() => filterCClick(c.name)}
                style={{ background: filterCounselor === c.name ? c.color + "1a" : "transparent", color: filterCounselor === c.name ? c.color : "#64748b" }}
              >
                <span style={{ width: 8, height: 8, borderRadius: "50%", background: c.color, display: "inline-block", flexShrink: 0 }} />
                <div>
                  <div style={{ fontWeight: 600, color: filterCounselor === c.name ? c.color : C.navy, fontSize: 12.5 }}>{c.name}</div>
                  <div style={{ fontSize: 11, color: "#94a3b8" }}>{c.role}</div>
                </div>
              </button>
            ))}
          </nav>

          {/* Mini Calendar */}
          <div style={{ padding: "14px 18px 20px", borderTop: `1px solid ${C.border}`, flexShrink: 0 }}>
            <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 12 }}>
              <button onClick={calPrev} style={{ border: "none", background: "none", cursor: "pointer", color: "#94a3b8", fontSize: 18, padding: "2px 6px", borderRadius: 6 }}>‹</button>
              <div style={{ fontSize: 13, fontWeight: 600, color: C.navy }}>{monthName}</div>
              <button onClick={calNext} style={{ border: "none", background: "none", cursor: "pointer", color: "#94a3b8", fontSize: 18, padding: "2px 6px", borderRadius: 6 }}>›</button>
            </div>
            <MiniCalendar year={calYear} month={calMonth} fullDays={fullDays} selectedDate={filterDate} onSelect={d => { setFilterDate(d || ""); setActiveTab("all"); }} />
          </div>
        </aside>

        {/* ── MAIN ── */}
        <main className="dash-main">
          <div className="dash-topbar">
            <button className="sidebar-toggle" onClick={() => setSidebar(!sidebarOpen)}>{sidebarOpen ? "✕" : "☰"}</button>
            <div style={{ flex: 1, minWidth: 0 }}>
              <h1 style={{ fontFamily: "'DM Serif Display',serif", fontSize: 24, color: C.navy, lineHeight: 1.2 }}>
                {activeTab === "today" ? "Today's Demo Sessions" : activeTab === "counselors" ? "By Counselor" : "Demo Sessions"}
              </h1>
              <div style={{ fontSize: 12.5, color: "#64748b", marginTop: 3 }}>
                {now.toLocaleDateString("en-IN", { weekday: "long", day: "numeric", month: "long", year: "numeric" })}
              </div>
            </div>
            {loading && <div style={{ fontSize: 12, color: "#64748b", animation: "dashFadeIn .3s", flexShrink: 0 }}>⟳ Loading…</div>}
            <button className="refresh-btn" onClick={fetchAll}>↺ Refresh</button>
          </div>

          {/* ── STATS ── */}
          <div className="stats-grid">
            <StatCard icon="🎓" label="Total Sessions"   value={stats.total}     color={C.primary}  delay={0}    sub="All time" />
            <StatCard icon="📅" label="Today's Demos"    value={stats.today}     color="#0369a1"    delay={0.05} sub="Scheduled today" />
            <StatCard icon="🌟" label="Enrolled"          value={stats.enrolled}  color={C.teal}     delay={0.1}  sub="Converted this month" />
            <StatCard icon="🏆" label="Top Course"        value={shortTopCourse}  color="#be185d"    delay={0.15} sub="Most demos this month" />
          </div>

          {/* ── COUNSELOR CARDS ── */}
          {activeTab === "counselors" && (
            <div className="counselor-grid">
              {counselorStats.map((c, i) => (
                <div key={c.name}
                  onClick={() => { setFilterC(c.name); setActiveTab("all"); }}
                  style={{
                    background: C.card, borderRadius: 18, padding: "18px",
                    cursor: "pointer",
                    border: `1.5px solid ${filterCounselor === c.name ? c.color : C.border}`,
                    boxShadow: `0 2px 14px ${c.color}18`,
                    animation: `dashSlideUp .4s ${i * 0.06}s cubic-bezier(.22,1,.36,1) both`,
                    transition: "transform .15s, box-shadow .15s",
                  }}
                  onMouseEnter={(e) => { e.currentTarget.style.transform = "translateY(-3px)"; e.currentTarget.style.boxShadow = `0 8px 28px ${c.color}30`; }}
                  onMouseLeave={(e) => { e.currentTarget.style.transform = "translateY(0)";   e.currentTarget.style.boxShadow = `0 2px 14px ${c.color}18`; }}
                >
                  <div style={{ width: 38, height: 38, borderRadius: 11, background: c.color + "20", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 18, marginBottom: 10 }}>👨‍🏫</div>
                  <div style={{ fontWeight: 700, fontSize: 13.5, color: C.navy }}>{c.name}</div>
                  <div style={{ fontSize: 12, color: "#64748b", marginTop: 2 }}>{c.role}</div>
                  <div style={{ display: "flex", gap: 8, marginTop: 12 }}>
                    {[{ label: "Today", val: c.today }, { label: "Total", val: c.total }, { label: "Enrolled", val: c.enrolled }].map((stat, si) => (
                      <div key={si} style={{ textAlign: "center", flex: 1 }}>
                        <div style={{ fontSize: 18, fontWeight: 700, color: c.color }}>{stat.val}</div>
                        <div style={{ fontSize: 10, color: "#94a3b8" }}>{stat.label}</div>
                        {si < 2 && <div style={{ position: "absolute" }} />}
                      </div>
                    ))}
                  </div>
                  <div style={{ marginTop: 10, display: "flex", gap: 4, flexWrap: "wrap" }}>
                    {c.days.map(d => (
                      <span key={d} style={{ fontSize: 10, fontWeight: 600, background: c.color + "18", color: c.color, padding: "2px 7px", borderRadius: 6 }}>{d}</span>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          )}

          {/* ── FILTERS ── */}
          <div className="filter-bar">
            <div style={{ fontSize: 13, fontWeight: 600, color: "#64748b" }}>Filter:</div>
            <select className="filter-select" value={filterCounselor} onChange={e => setFilterC(e.target.value)}>
              <option value="">All Counselors</option>
              {COUNSELORS.map(c => <option key={c.name} value={c.name}>{c.name}</option>)}
            </select>
            <select className="filter-select" value={filterCourse} onChange={e => setFilterCourse(e.target.value)}>
              <option value="">All Courses</option>
              {COURSE_TYPES.map(ct => <option key={ct.id} value={ct.label}>{ct.emoji} {ct.label}</option>)}
            </select>
            <input type="date" value={filterDate} onChange={e => setFilterDate(e.target.value)} className="filter-select" />
            <select className="filter-select" value={filterStatus} onChange={e => setFilterSt(e.target.value)}>
              <option value="">All Status</option>
              <option value="scheduled">Scheduled</option>
              <option value="attended">Attended</option>
              <option value="enrolled">Enrolled</option>
              <option value="no_show">No Show</option>
              <option value="cancelled">Cancelled</option>
            </select>
            {(filterCounselor || filterDate || filterStatus || filterCourse) && (
              <button onClick={() => { setFilterC(""); setFilterDate(""); setFilterSt(""); setFilterCourse(""); }}
                style={{ border: `1px solid ${C.red}44`, background: C.red + "11", color: C.red, borderRadius: 8, padding: "6px 12px", cursor: "pointer", fontFamily: "'DM Sans',sans-serif", fontSize: 12.5 }}>
                ✕ Clear
              </button>
            )}
            <div style={{ marginLeft: "auto", fontSize: 12.5, color: "#64748b", fontWeight: 500 }}>
              {sessions.length} session{sessions.length !== 1 ? "s" : ""}
              {sessions.length > 0 && ` · ${enrollmentRate}% enrolled`}
            </div>
          </div>

          {/* ── SESSIONS TABLE / CARDS ── */}
          {sessions.length === 0 && !loading ? (
            <div style={{ background: C.card, borderRadius: 18, border: `1px solid ${C.border}`, padding: "60px 0", textAlign: "center", color: "#64748b" }}>
              <div style={{ fontSize: 42, marginBottom: 12 }}>🎓</div>
              <div style={{ fontSize: 16, fontWeight: 600, color: C.navy }}>No sessions found</div>
              <div style={{ fontSize: 13, marginTop: 4 }}>Try adjusting your filters</div>
            </div>
          ) : (
            <>
              <div className="sess-table-view table-wrap">
                <div className="table-scroll">
                  <table>
                    <thead>
                      <tr>
                        <th>Student</th>
                        <th>Course</th>
                        <th>Counselor</th>
                        <th>Date & Time</th>
                        <th>Status</th>
                        <th>Links</th>
                      </tr>
                    </thead>
                    <tbody>
                      {sessions.map(s => (
                        <SessionRow key={s.id} session={s} onStatusChange={handleStatusChange} onCancel={handleCancel} />
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
              <div className="sess-cards-view">
                {sessions.map(s => (
                  <SessionCard key={s.id} session={s} onStatusChange={handleStatusChange} onCancel={handleCancel} />
                ))}
              </div>
            </>
          )}

          {/* ── FULLY BOOKED ALERT ── */}
          {fullDays.size > 0 && (
            <div style={{ marginTop: 18, background: "#fee2e2", border: `1px solid #fca5a5`, borderRadius: 14, padding: "14px 20px", display: "flex", alignItems: "flex-start", gap: 12 }}>
              <span style={{ fontSize: 20, flexShrink: 0 }}>🔴</span>
              <div>
                <div style={{ fontWeight: 700, color: "#dc2626", fontSize: 14 }}>
                  {fullDays.size} day{fullDays.size !== 1 ? "s" : ""} all counselors fully booked this month
                </div>
                <div style={{ fontSize: 12.5, color: "#ef4444", marginTop: 3 }}>
                  {Array.from(fullDays).sort().map(d => new Date(d + "T00:00:00").toLocaleDateString("en-IN", { day: "numeric", month: "short" })).join(" · ")}
                </div>
              </div>
            </div>
          )}

          <div style={{ height: 32 }} />
        </main>
      </div>
    </>
  );
}
