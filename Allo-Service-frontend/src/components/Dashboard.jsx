import React, { useEffect, useState, useCallback, useRef } from "react";
import { useNavigate } from "react-router-dom";
import api from "../api";
import Messages from "./Messages";
import AdminPanel from "./admin/AdminPanel";
import ReportButton from "./ReportButton";

/* ─── helpers ─────────────────────────────────────────────────── */
const user = () => JSON.parse(localStorage.getItem("user") || "null");
const fmt = (n) =>
  new Intl.NumberFormat("fr-MA", {
    style: "currency",
    currency: "MAD",
    maximumFractionDigits: 0,
  }).format(n);
const fmtBudget = (b) => (b ? fmt(b) : "À négocier");
const fmtDate = (d) => new Date(d).toLocaleDateString("fr-FR");
const isNewMember = (createdAt) => {
  if (!createdAt) return false;
  return (Date.now() - new Date(createdAt).getTime()) / 86400000 <= 7;
};

const STATUT_LABEL = {
  ouverte: { text: "Ouverte", color: "#22c55e" },
  en_cours: { text: "En cours", color: "#f59e0b" },
  terminee: { text: "Terminée", color: "#6366f1" },
  annulee: { text: "Annulée", color: "#ef4444" },
  en_attente: { text: "En attente", color: "#94a3b8" },
  acceptee: { text: "Acceptée", color: "#22c55e" },
  refusee: { text: "Refusée", color: "#ef4444" },
  negociation: { text: "Négociation", color: "#f97316" },
};

function Badge({ statut }) {
  const s = STATUT_LABEL[statut] || { text: statut, color: "#94a3b8" };
  return (
    <span
      style={{
        background: s.color + "18",
        color: s.color,
        border: `1px solid ${s.color}30`,
        borderRadius: 6,
        padding: "3px 9px",
        fontSize: 11.5,
        fontWeight: 600,
        letterSpacing: "0.02em",
        whiteSpace: "nowrap",
        lineHeight: 1.4,
        // keep the pill its natural size inside flex rows (no vertical stretch)
        alignSelf: "center",
        flexShrink: 0,
        display: "inline-block",
      }}
    >
      {s.text}
    </span>
  );
}

/* ─── styles ──────────────────────────────────────────────────── */
const S = {
  layout: {
    display: "flex",
    minHeight: "100vh",
    fontFamily: "var(--font)",
    background: "var(--bg)",
    color: "var(--text)",
  },
  sidebar: {
    width: 258,
    background: "linear-gradient(180deg, #111c30 0%, #0b1220 100%)",
    color: "#fff",
    display: "flex",
    flexDirection: "column",
    position: "sticky",
    top: 0,
    height: "100vh",
    flexShrink: 0,
    borderRight: "1px solid rgba(255,255,255,0.05)",
  },
  logoWrap: {
    padding: "26px 22px 20px",
    borderBottom: "1px solid rgba(255,255,255,0.07)",
  },
  logoText: {
    fontSize: 20,
    fontWeight: 800,
    letterSpacing: "-0.5px",
    color: "#fff",
  },
  logoAccent: { color: "var(--accent)" },
  logoSub: {
    fontSize: 10.5,
    color: "rgba(255,255,255,0.42)",
    marginTop: 4,
    letterSpacing: "0.1em",
    textTransform: "uppercase",
    fontWeight: 600,
  },
  userChip: {
    margin: "16px 14px 4px",
    background: "rgba(255,255,255,0.06)",
    border: "1px solid rgba(255,255,255,0.07)",
    borderRadius: 12,
    padding: "11px 13px",
    display: "flex",
    alignItems: "center",
    gap: 10,
  },
  avatar: (color) => ({
    width: 36,
    height: 36,
    borderRadius: 11,
    background: color,
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    fontSize: 14,
    fontWeight: 700,
    color: "#fff",
    flexShrink: 0,
    boxShadow: `0 5px 14px -4px ${color}99`,
  }),
  navSection: {
    padding: "20px 14px 8px 18px",
    fontSize: 10,
    fontWeight: 700,
    color: "rgba(255,255,255,0.3)",
    letterSpacing: "0.12em",
    textTransform: "uppercase",
  },
  navItem: (active) => ({
    display: "flex",
    alignItems: "center",
    gap: 11,
    padding: "10px 13px",
    margin: "2px 10px",
    cursor: "pointer",
    borderRadius: 10,
    background: active
      ? "color-mix(in srgb, var(--accent) 20%, transparent)"
      : "transparent",
    color: active ? "#fff" : "rgba(255,255,255,0.62)",
    fontSize: 13.5,
    fontWeight: active ? 600 : 500,
    transition: "all 0.16s var(--ease)",
    letterSpacing: "-0.1px",
    boxShadow: active ? "inset 3px 0 0 var(--accent)" : "none",
  }),
  navIcon: { fontSize: 15, width: 20, textAlign: "center", flexShrink: 0 },
  main: {
    flex: 1,
    overflowY: "auto",
    display: "flex",
    flexDirection: "column",
    minWidth: 0,
  },
  topbar: {
    padding: "15px 30px",
    background: "rgba(255,255,255,0.82)",
    backdropFilter: "saturate(180%) blur(10px)",
    WebkitBackdropFilter: "saturate(180%) blur(10px)",
    borderBottom: "1px solid var(--border)",
    display: "flex",
    alignItems: "center",
    justifyContent: "space-between",
    position: "sticky",
    top: 0,
    zIndex: 10,
  },
  pageTitle: {
    fontSize: 18,
    fontWeight: 700,
    color: "var(--text)",
    letterSpacing: "-0.4px",
  },
  content: { padding: "26px 30px", flex: 1 },
  title: {
    fontSize: 20,
    fontWeight: 700,
    color: "var(--text)",
    letterSpacing: "-0.4px",
  },
  card: {
    background: "var(--surface)",
    borderRadius: 16,
    padding: "20px 22px",
    border: "1px solid var(--border)",
    boxShadow: "var(--sh-sm)",
  },
  statGrid: {
    display: "grid",
    gridTemplateColumns: "repeat(auto-fit,minmax(170px,1fr))",
    gap: 14,
    marginBottom: 24,
  },
  statCard: (color) => ({
    background: "var(--surface)",
    borderRadius: 16,
    padding: "18px 20px",
    border: "1px solid var(--border)",
    boxShadow: "var(--sh-sm)",
    position: "relative",
    overflow: "hidden",
  }),
  statAccent: (color) => ({
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    height: 3,
    background: color,
    borderRadius: "16px 16px 0 0",
  }),
  statVal: {
    fontSize: 27,
    fontWeight: 800,
    color: "var(--text)",
    lineHeight: 1,
    letterSpacing: "-0.6px",
  },
  statLbl: {
    fontSize: 12,
    color: "var(--muted)",
    marginTop: 6,
    fontWeight: 500,
  },
  statIcon: (color) => ({
    width: 38,
    height: 38,
    borderRadius: 11,
    background: color + "18",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    fontSize: 17,
    marginBottom: 12,
  }),
  btn: (variant = "primary") => {
    const sm = variant === "sm";
    return {
      padding: sm ? "7px 14px" : "10px 18px",
      borderRadius: sm ? 9 : 11,
      border: "none",
      cursor: "pointer",
      fontWeight: 600,
      fontSize: sm ? 12 : 13.5,
      letterSpacing: "-0.1px",
      fontFamily: "var(--font)",
      background:
        variant === "primary"
          ? "var(--accent)"
          : variant === "danger"
            ? "var(--error-bg)"
            : variant === "success"
              ? "var(--success-bg)"
              : "#eef2f7",
      backgroundImage:
        variant === "primary"
          ? "linear-gradient(180deg, color-mix(in srgb, var(--accent) 88%, white), var(--accent))"
          : "none",
      color:
        variant === "primary"
          ? "#fff"
          : variant === "danger"
            ? "var(--error)"
            : variant === "success"
              ? "var(--success)"
              : "var(--text-2)",
      boxShadow: variant === "primary" ? "var(--sh-accent)" : "none",
      transition: "all 0.15s var(--ease)",
    };
  },
  input: {
    width: "100%",
    padding: "10px 13px",
    borderRadius: 10,
    border: "1.5px solid var(--border)",
    fontSize: 13.5,
    outline: "none",
    background: "var(--surface)",
    marginBottom: 12,
    boxSizing: "border-box",
    color: "var(--text)",
    transition: "all 0.15s var(--ease)",
    fontFamily: "var(--font)",
  },
  label: {
    fontSize: 12,
    fontWeight: 600,
    color: "var(--text-2)",
    display: "block",
    marginBottom: 6,
    letterSpacing: "0.01em",
  },
  table: { width: "100%", borderCollapse: "collapse", fontSize: 13.5 },
  th: {
    textAlign: "left",
    padding: "11px 16px",
    fontSize: 11,
    fontWeight: 700,
    color: "var(--muted)",
    borderBottom: "1px solid var(--border-2)",
    textTransform: "uppercase",
    letterSpacing: "0.07em",
    background: "var(--surface-2)",
  },
  td: {
    padding: "13px 16px",
    borderBottom: "1px solid var(--border-2)",
    color: "var(--text)",
    verticalAlign: "middle",
  },
  modal: {
    position: "fixed",
    inset: 0,
    background: "rgba(15,23,42,0.55)",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    zIndex: 1000,
    backdropFilter: "blur(5px)",
    padding: 20,
  },
  modalBox: {
    background: "var(--surface)",
    borderRadius: 20,
    padding: "26px 28px",
    width: "100%",
    maxWidth: 490,
    maxHeight: "90vh",
    overflowY: "auto",
    boxShadow: "var(--sh-lg)",
    border: "1px solid var(--border)",
  },
  alert: (type) => ({
    padding: "11px 14px",
    borderRadius: 10,
    marginBottom: 14,
    fontSize: 13,
    fontWeight: 500,
    display: "flex",
    alignItems: "center",
    gap: 8,
    background: type === "error" ? "var(--error-bg)" : "var(--success-bg)",
    color: type === "error" ? "var(--error)" : "var(--success)",
    border: `1px solid ${type === "error" ? "#fecaca" : "#bbf7d0"}`,
  }),
  sectionHeader: {
    display: "flex",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 18,
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: 700,
    color: "var(--text)",
    letterSpacing: "-0.3px",
  },
  emptyState: {
    textAlign: "center",
    padding: "48px 24px",
    color: "var(--muted)",
    fontSize: 13.5,
  },
};

/* ════════════════════════════════════════════════════════════════
   SHARED COMPONENTS
═════════════════════════════════════════════════════════════════*/

function StarRating({ value, onChange }) {
  return (
    <div style={{ display: "flex", gap: 4, marginBottom: 10 }}>
      {[1, 2, 3, 4, 5].map((n) => (
        <span
          key={n}
          onClick={() => onChange && onChange(n)}
          style={{
            fontSize: 24,
            cursor: onChange ? "pointer" : "default",
            color: n <= value ? "#f59e0b" : "#e2e8f0",
          }}
        >
          ★
        </span>
      ))}
    </div>
  );
}

/* ── SVG Line / Area Chart ─────────────────────────────────── */
function SparkLine({ data, color = "#2563eb", height = 60, fill = true }) {
  if (!data || data.length < 2) return null;
  const w = 280,
    h = height;
  const max = Math.max(...data, 1);
  const pts = data.map((v, i) => [
    (i / (data.length - 1)) * w,
    h - (v / max) * (h - 8) - 4,
  ]);
  const pathD = pts
    .map(
      (p, i) => `${i === 0 ? "M" : "L"}${p[0].toFixed(1)},${p[1].toFixed(1)}`,
    )
    .join(" ");
  const areaD = `${pathD} L${w},${h} L0,${h} Z`;
  return (
    <svg
      viewBox={`0 0 ${w} ${h}`}
      style={{ width: "100%", height, display: "block" }}
      preserveAspectRatio="none"
    >
      <defs>
        <linearGradient
          id={`sg-${color.replace("#", "")}`}
          x1="0"
          y1="0"
          x2="0"
          y2="1"
        >
          <stop offset="0%" stopColor={color} stopOpacity="0.18" />
          <stop offset="100%" stopColor={color} stopOpacity="0" />
        </linearGradient>
      </defs>
      {fill && <path d={areaD} fill={`url(#sg-${color.replace("#", "")})`} />}
      <path
        d={pathD}
        fill="none"
        stroke={color}
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      {pts.map((p, i) => (
        <circle
          key={i}
          cx={p[0]}
          cy={p[1]}
          r="3"
          fill={color}
          opacity={i === pts.length - 1 ? 1 : 0}
        />
      ))}
    </svg>
  );
}

/* ── Donut Chart ───────────────────────────────────────────── */
function DonutChart({ segments, size = 120 }) {
  const r = 44,
    cx = 60,
    cy = 60,
    stroke = 12;
  const circ = 2 * Math.PI * r;
  const total = segments.reduce((s, seg) => s + seg.value, 0) || 1;
  let offset = 0;
  return (
    <svg width={size} height={size} viewBox="0 0 120 120">
      <circle
        cx={cx}
        cy={cy}
        r={r}
        fill="none"
        stroke="#f1f5f9"
        strokeWidth={stroke}
      />
      {segments.map((seg, i) => {
        const dash = (seg.value / total) * circ;
        const gap = circ - dash;
        const el = (
          <circle
            key={i}
            cx={cx}
            cy={cy}
            r={r}
            fill="none"
            stroke={seg.color}
            strokeWidth={stroke}
            strokeDasharray={`${dash} ${gap}`}
            strokeDashoffset={-offset}
            strokeLinecap="round"
            style={{
              transform: "rotate(-90deg)",
              transformOrigin: "center",
              transition: "stroke-dasharray 0.6s ease",
            }}
          />
        );
        offset += dash + 2;
        return el;
      })}
      <text
        x={cx}
        y={cy - 4}
        textAnchor="middle"
        fontSize="18"
        fontWeight="800"
        fill="#0f172a"
      >
        {total}
      </text>
      <text x={cx} y={cy + 12} textAnchor="middle" fontSize="9" fill="#94a3b8">
        total
      </text>
    </svg>
  );
}

/* ── Horizontal Bar Chart ──────────────────────────────────── */
function BarChart({ bars, color = "#2563eb" }) {
  const max = Math.max(...bars.map((b) => b.value), 1);
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
      {bars.map((b, i) => (
        <div key={i}>
          <div
            style={{
              display: "flex",
              justifyContent: "space-between",
              marginBottom: 4,
            }}
          >
            <span style={{ fontSize: 11.5, color: "#64748b", fontWeight: 500 }}>
              {b.label}
            </span>
            <span style={{ fontSize: 11.5, fontWeight: 700, color: "#0f172a" }}>
              {b.value}
            </span>
          </div>
          <div
            style={{
              height: 6,
              background: "#f1f5f9",
              borderRadius: 99,
              overflow: "hidden",
            }}
          >
            <div
              style={{
                height: "100%",
                borderRadius: 99,
                width: `${(b.value / max) * 100}%`,
                background: b.color || color,
                transition: "width 0.7s cubic-bezier(.4,0,.2,1)",
              }}
            />
          </div>
        </div>
      ))}
    </div>
  );
}

/* ── Radial Progress ───────────────────────────────────────── */
function RadialProgress({ value, max, color, label, size = 90 }) {
  const r = 36,
    cx = 45,
    cy = 45;
  const circ = 2 * Math.PI * r;
  const pct = Math.min(value / (max || 1), 1);
  const dash = pct * circ;
  return (
    <div
      style={{
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        gap: 4,
      }}
    >
      <svg width={size} height={size} viewBox="0 0 90 90">
        <circle
          cx={cx}
          cy={cy}
          r={r}
          fill="none"
          stroke="#f1f5f9"
          strokeWidth="8"
        />
        <circle
          cx={cx}
          cy={cy}
          r={r}
          fill="none"
          stroke={color}
          strokeWidth="8"
          strokeDasharray={`${dash} ${circ - dash}`}
          strokeLinecap="round"
          style={{
            transform: "rotate(-90deg)",
            transformOrigin: "center",
            transition: "stroke-dasharray 0.8s ease",
          }}
        />
        <text
          x={cx}
          y={cy + 1}
          textAnchor="middle"
          fontSize="15"
          fontWeight="800"
          fill="#0f172a"
          dominantBaseline="middle"
        >
          {value}
        </text>
      </svg>
      <span
        style={{
          fontSize: 11,
          color: "#94a3b8",
          fontWeight: 500,
          textAlign: "center",
        }}
      >
        {label}
      </span>
    </div>
  );
}

/* ════════════════════════════════════════════════════════════════
   CLIENT FEED  (home — discovery)
═════════════════════════════════════════════════════════════════*/

function ClientFeed({ categories, onNewDemande, onMessage }) {
  const [prestataires, setPrestataires] = useState([]);
  const [loading, setLoading] = useState(true);
  const [catFilter, setCatFilter] = useState("");
  const [search, setSearch] = useState("");
  const [selected, setSelected] = useState(null);
  const [avis, setAvis] = useState({});
  const [stats, setStats] = useState({});

  const load = useCallback(async (cat = "") => {
    setLoading(true);
    try {
      const params = cat ? `?category_id=${cat}` : "";
      const res = await api.get(`/api/prestataires${params}`);
      // backend already ranks by rating then accepted missions
      setPrestataires(res.data?.data || res.data || []);
    } catch {
      setPrestataires([]);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load(catFilter);
  }, [load, catFilter]);

  const openProfile = async (p) => {
    setSelected(p);
    if (!avis[p.user_id]) {
      api
        .get(`/api/prestataires/${p.user_id}/avis`)
        .then((r) =>
          setAvis((prev) => ({
            ...prev,
            [p.user_id]: r.data?.data || r.data || [],
          })),
        )
        .catch(() => setAvis((prev) => ({ ...prev, [p.user_id]: [] })));
    }
    if (!stats[p.user_id]) {
      api
        .get(`/api/prestataires/${p.user_id}/stats`)
        .then((r) =>
          setStats((prev) => ({ ...prev, [p.user_id]: r.data || {} })),
        )
        .catch(() => setStats((prev) => ({ ...prev, [p.user_id]: {} })));
    }
  };

  const displayed = prestataires.filter(
    (p) =>
      !search ||
      p.name?.toLowerCase().includes(search.toLowerCase()) ||
      p.category?.nom?.toLowerCase().includes(search.toLowerCase()),
  );
  const availableCount = displayed.filter((p) => Boolean(p.availability)).length;

  // rating comes straight from the backend (rating_avg), kept in sync on each new avis
  const ratingOf = (p) => {
    const r = Number(p?.rating_avg);
    return r > 0 ? r.toFixed(1) : null;
  };

  const COLORS = [
    "#2563eb",
    "#0d9488",
    "#7c3aed",
    "#db2777",
    "#ea580c",
    "#16a34a",
  ];
  const getColor = (name) => COLORS[(name?.charCodeAt(0) || 0) % COLORS.length];

  return (
    <>
      {/* Header bar */}
      <div style={{ marginBottom: 22 }}>
        <div
          style={{
            fontSize: 22,
            fontWeight: 800,
            color: "#0f172a",
            letterSpacing: "-0.5px",
            marginBottom: 4,
          }}
        >
          Trouvez votre prestataire
        </div>
        <div style={{ fontSize: 14, color: "#64748b" }}>
          {availableCount} professionnel{availableCount !== 1 ? "s" : ""}{" "}
          disponible{availableCount !== 1 ? "s" : ""}
        </div>
      </div>

      {/* Search + filter row */}
      <div
        style={{ display: "flex", gap: 10, marginBottom: 20, flexWrap: "wrap" }}
      >
        <div style={{ position: "relative", flex: 1, minWidth: 200 }}>
          <span
            style={{
              position: "absolute",
              left: 11,
              top: "50%",
              transform: "translateY(-50%)",
              color: "#94a3b8",
              fontSize: 14,
              pointerEvents: "none",
            }}
          >
            ⌕
          </span>
          <input
            style={{ ...S.input, paddingLeft: 30, marginBottom: 0 }}
            placeholder="Rechercher un nom, une catégorie..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
        <select
          style={{ ...S.input, width: 190, marginBottom: 0 }}
          value={catFilter}
          onChange={(e) => setCatFilter(e.target.value)}
        >
          <option value="">Toutes les catégories</option>
          {categories.map((c) => (
            <option key={c.id} value={c.id}>
              {c.nom}
            </option>
          ))}
        </select>
        <button style={S.btn()} onClick={() => onNewDemande(null)}>
          + Publier une demande
        </button>
      </div>

      {/* Category chips */}
      {categories.length > 0 && (
        <div
          style={{
            display: "flex",
            gap: 8,
            flexWrap: "wrap",
            marginBottom: 22,
          }}
        >
          <button
            onClick={() => setCatFilter("")}
            style={{
              padding: "5px 14px",
              borderRadius: 20,
              border: "none",
              cursor: "pointer",
              fontSize: 12.5,
              fontWeight: 500,
              background: !catFilter ? "#0f172a" : "#f1f5f9",
              color: !catFilter ? "#fff" : "#64748b",
              transition: "all 0.15s",
            }}
          >
            Tous
          </button>
          {categories.map((c) => (
            <button
              key={c.id}
              onClick={() =>
                setCatFilter(catFilter === String(c.id) ? "" : String(c.id))
              }
              style={{
                padding: "5px 14px",
                borderRadius: 20,
                border: "none",
                cursor: "pointer",
                fontSize: 12.5,
                fontWeight: 500,
                background: catFilter === String(c.id) ? "#0f172a" : "#f1f5f9",
                color: catFilter === String(c.id) ? "#fff" : "#64748b",
                transition: "all 0.15s",
              }}
            >
              {c.nom}
            </button>
          ))}
        </div>
      )}

      {/* Grid */}
      {loading && (
        <div
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(auto-fill,minmax(260px,1fr))",
            gap: 14,
          }}
        >
          {[1, 2, 3, 4, 5, 6].map((i) => (
            <div
              key={i}
              style={{
                ...S.card,
                height: 180,
                background: "#f8fafc",
                animation: "pulse 1.5s infinite",
              }}
            />
          ))}
        </div>
      )}

      {!loading && displayed.length === 0 && (
        <div style={S.emptyState}>
          <div style={{ fontSize: 40, marginBottom: 12 }}>🔍</div>
          <div style={{ fontWeight: 600, color: "#475569", marginBottom: 4 }}>
            Aucun prestataire trouvé
          </div>
          <div style={{ fontSize: 13 }}>
            Essayez une autre catégorie ou publiez une demande
          </div>
        </div>
      )}

      <div
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(auto-fill,minmax(260px,1fr))",
          gap: 14,
        }}
      >
        {displayed.map((p) => {
          const rating = ratingOf(p);
          const color = getColor(p.name);
          const initials =
            p.name
              ?.split(" ")
              .map((w) => w[0])
              .join("")
              .toUpperCase()
              .slice(0, 2) || "?";
          const fresh = isNewMember(p.user_created_at);
          const missions = Number(p.accepted_count) || 0;
          return (
            <div
              key={p.id}
              onClick={() => openProfile(p)}
              style={{
                ...S.card,
                cursor: "pointer",
                transition: "transform 0.15s, box-shadow 0.15s",
                display: "flex",
                flexDirection: "column",
                gap: 0,
                position: "relative",
              }}
              onMouseEnter={(e) => {
                e.currentTarget.style.transform = "translateY(-3px)";
                e.currentTarget.style.boxShadow =
                  "0 8px 24px rgba(15,23,42,0.1)";
              }}
              onMouseLeave={(e) => {
                e.currentTarget.style.transform = "";
                e.currentTarget.style.boxShadow = "";
              }}
            >
              {/* New badge */}
              {fresh && (
                <span
                  style={{
                    position: "absolute",
                    top: 12,
                    right: 12,
                    zIndex: 2,
                    background: "linear-gradient(135deg,#22c55e,#16a34a)",
                    color: "#fff",
                    fontSize: 10,
                    fontWeight: 700,
                    letterSpacing: "0.04em",
                    padding: "3px 8px",
                    borderRadius: 6,
                    textTransform: "uppercase",
                    boxShadow: "0 2px 6px rgba(34,197,94,0.4)",
                  }}
                >
                  ★ Nouveau
                </span>
              )}

              {/* Card top */}
              <div
                style={{
                  display: "flex",
                  alignItems: "flex-start",
                  gap: 12,
                  marginBottom: 12,
                }}
              >
                {p.avatar ? (
                  <img
                    src={p.avatar}
                    alt={p.name}
                    style={{
                      width: 46,
                      height: 46,
                      borderRadius: 12,
                      objectFit: "cover",
                      flexShrink: 0,
                    }}
                  />
                ) : (
                  <div
                    style={{
                      width: 46,
                      height: 46,
                      borderRadius: 12,
                      background: color,
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "center",
                      fontSize: 17,
                      fontWeight: 700,
                      color: "#fff",
                      flexShrink: 0,
                    }}
                  >
                    {initials}
                  </div>
                )}
                <div
                  style={{ flex: 1, minWidth: 0, paddingRight: fresh ? 64 : 0 }}
                >
                  <div
                    style={{
                      fontWeight: 700,
                      fontSize: 14,
                      color: "#0f172a",
                      whiteSpace: "nowrap",
                      overflow: "hidden",
                      textOverflow: "ellipsis",
                    }}
                  >
                    {p.name}
                    {p.is_verified && (
                      <span
                        title="Prestataire vérifié"
                        style={{ color: "#0ea5e9", marginLeft: 4 }}
                      >
                        ✓
                      </span>
                    )}
                  </div>
                  <div style={{ fontSize: 12, color: "#64748b", marginTop: 2 }}>
                    {p.category?.nom || "—"}
                  </div>
                </div>
              </div>

              {/* Bio */}
              <p
                style={{
                  fontSize: 12.5,
                  color: "#64748b",
                  lineHeight: 1.5,
                  margin: "0 0 12px",
                  display: "-webkit-box",
                  WebkitLineClamp: 2,
                  WebkitBoxOrient: "vertical",
                  overflow: "hidden",
                  minHeight: 38,
                }}
              >
                {p.bio || "Aucune description pour le moment."}
              </p>

              {/* Footer */}
              <div
                style={{
                  display: "flex",
                  justifyContent: "space-between",
                  alignItems: "center",
                  paddingTop: 10,
                  borderTop: "1px solid #f1f5f9",
                  marginTop: "auto",
                }}
              >
                <span
                  style={{
                    fontSize: 11.5,
                    fontWeight: 500,
                    color: p.availability ? "#10b981" : "#94a3b8",
                  }}
                >
                  {p.availability ? "● Disponible" : "○ Indisponible"}
                </span>
                <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                  {missions > 0 && (
                    <span style={{ fontSize: 11.5, color: "#64748b" }}>
                      {missions} mission{missions > 1 ? "s" : ""}
                    </span>
                  )}
                  {rating ? (
                    <span
                      style={{
                        fontSize: 12.5,
                        fontWeight: 700,
                        color: "#f59e0b",
                      }}
                    >
                      ★ {rating}
                    </span>
                  ) : (
                    <span style={{ fontSize: 11.5, color: "#cbd5e1" }}>
                      Nouveau
                    </span>
                  )}
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {/* Profile modal */}
      {selected &&
        (() => {
          const st = stats[selected.user_id] || {};
          const reviews = avis[selected.user_id] || [];
          const rating =
            ratingOf(selected) || (st.note ? Number(st.note).toFixed(1) : null);
          const fresh = isNewMember(selected.user_created_at);
          return (
            <div
              style={S.modal}
              onClick={(e) => e.target === e.currentTarget && setSelected(null)}
            >
              <div style={{ ...S.modalBox, maxWidth: 540 }}>
                <div
                  style={{
                    display: "flex",
                    justifyContent: "space-between",
                    alignItems: "flex-start",
                    marginBottom: 18,
                  }}
                >
                  <div
                    style={{ display: "flex", gap: 14, alignItems: "center" }}
                  >
                    {selected.avatar ? (
                      <img
                        src={selected.avatar}
                        alt={selected.name}
                        style={{
                          width: 60,
                          height: 60,
                          borderRadius: 16,
                          objectFit: "cover",
                        }}
                      />
                    ) : (
                      <div
                        style={{
                          width: 60,
                          height: 60,
                          borderRadius: 16,
                          background: getColor(selected.name),
                          display: "flex",
                          alignItems: "center",
                          justifyContent: "center",
                          fontSize: 22,
                          fontWeight: 700,
                          color: "#fff",
                        }}
                      >
                        {selected.name
                          ?.split(" ")
                          .map((w) => w[0])
                          .join("")
                          .toUpperCase()
                          .slice(0, 2)}
                      </div>
                    )}
                    <div>
                      <div
                        style={{
                          display: "flex",
                          alignItems: "center",
                          gap: 8,
                        }}
                      >
                        <span
                          style={{
                            fontSize: 18,
                            fontWeight: 700,
                            color: "#0f172a",
                          }}
                        >
                          {selected.name}
                        </span>
                        {selected.is_verified && (
                          <span
                            title="Prestataire vérifié"
                            style={{ color: "#0ea5e9", fontSize: 16 }}
                          >
                            ✓
                          </span>
                        )}
                        {fresh && (
                          <span
                            style={{
                              background: "#dcfce7",
                              color: "#16a34a",
                              fontSize: 10,
                              fontWeight: 700,
                              padding: "2px 7px",
                              borderRadius: 6,
                              textTransform: "uppercase",
                            }}
                          >
                            Nouveau
                          </span>
                        )}
                      </div>
                      <div
                        style={{ fontSize: 13, color: "#64748b", marginTop: 3 }}
                      >
                        {selected.category?.nom}
                      </div>
                      {st.member_since && (
                        <div
                          style={{
                            fontSize: 11.5,
                            color: "#94a3b8",
                            marginTop: 2,
                          }}
                        >
                          Membre depuis {fmtDate(st.member_since)}
                        </div>
                      )}
                    </div>
                  </div>
                  <button
                    onClick={() => setSelected(null)}
                    style={{
                      background: "none",
                      border: "none",
                      fontSize: 20,
                      color: "#94a3b8",
                      cursor: "pointer",
                    }}
                  >
                    ×
                  </button>
                </div>

                {/* Overall rating + availability */}
                <div
                  style={{
                    display: "flex",
                    gap: 8,
                    marginBottom: 18,
                    flexWrap: "wrap",
                  }}
                >
                  <span
                    style={{
                      padding: "4px 12px",
                      fontSize: 12,
                      borderRadius: 20,
                      fontWeight: 600,
                      background: selected.availability ? "#d1fae5" : "#f1f5f9",
                      color: selected.availability ? "#059669" : "#94a3b8",
                    }}
                  >
                    {selected.availability ? "● Disponible" : "○ Indisponible"}
                  </span>
                  {rating && (
                    <span
                      style={{
                        padding: "4px 12px",
                        fontSize: 12,
                        borderRadius: 20,
                        fontWeight: 600,
                        background: "#fef9c3",
                        color: "#a16207",
                      }}
                    >
                      ★ {rating} / 5{" "}
                      {st.avis_count ? `(${st.avis_count} avis)` : ""}
                    </span>
                  )}
                </div>

                {/* Stats tiles */}
                <div
                  style={{
                    display: "grid",
                    gridTemplateColumns: "repeat(4,1fr)",
                    gap: 10,
                    marginBottom: 18,
                  }}
                >
                  {[
                    {
                      label: "Missions",
                      val: st.missions_terminees ?? 0,
                      color: "#2563eb",
                    },
                    {
                      label: "Offres",
                      val: st.offres_total ?? 0,
                      color: "#0d9488",
                    },
                    {
                      label: "Réussite",
                      val: (st.taux_acceptation ?? 0) + "%",
                      color: "#10b981",
                    },
                    {
                      label: "Note",
                      val: st.note ? st.note + "★" : "—",
                      color: "#f59e0b",
                    },
                  ].map((t) => (
                    <div
                      key={t.label}
                      style={{
                        background: "#f8fafc",
                        borderRadius: 10,
                        padding: "12px 8px",
                        textAlign: "center",
                      }}
                    >
                      <div
                        style={{
                          fontSize: 18,
                          fontWeight: 800,
                          color: t.color,
                          letterSpacing: "-0.5px",
                        }}
                      >
                        {t.val}
                      </div>
                      <div
                        style={{
                          fontSize: 10.5,
                          color: "#94a3b8",
                          marginTop: 2,
                          fontWeight: 500,
                        }}
                      >
                        {t.label}
                      </div>
                    </div>
                  ))}
                </div>

                {/* About */}
                <div
                  style={{
                    fontSize: 12,
                    fontWeight: 700,
                    color: "#94a3b8",
                    textTransform: "uppercase",
                    letterSpacing: "0.08em",
                    marginBottom: 8,
                  }}
                >
                  À propos
                </div>
                <p
                  style={{
                    fontSize: 13.5,
                    color: "#475569",
                    lineHeight: 1.6,
                    marginBottom: 18,
                  }}
                >
                  {selected.bio || "Aucune description pour le moment."}
                </p>

                {/* Avis */}
                <div
                  style={{
                    fontSize: 12,
                    fontWeight: 700,
                    color: "#94a3b8",
                    textTransform: "uppercase",
                    letterSpacing: "0.08em",
                    marginBottom: 10,
                  }}
                >
                  Avis clients {reviews.length > 0 ? `(${reviews.length})` : ""}
                </div>
                {reviews.length === 0 ? (
                  <p
                    style={{ fontSize: 13, color: "#cbd5e1", marginBottom: 18 }}
                  >
                    Pas encore d'avis.
                  </p>
                ) : (
                  <div
                    style={{
                      display: "flex",
                      flexDirection: "column",
                      gap: 10,
                      marginBottom: 18,
                    }}
                  >
                    {reviews.slice(0, 4).map((a) => (
                      <div
                        key={a.id}
                        style={{
                          background: "#f8fafc",
                          borderRadius: 8,
                          padding: "10px 12px",
                        }}
                      >
                        <div
                          style={{
                            display: "flex",
                            justifyContent: "space-between",
                            alignItems: "center",
                          }}
                        >
                          <div style={{ display: "flex", gap: 2 }}>
                            {[1, 2, 3, 4, 5].map((n) => (
                              <span
                                key={n}
                                style={{
                                  fontSize: 13,
                                  color: n <= a.note ? "#f59e0b" : "#e2e8f0",
                                }}
                              >
                                ★
                              </span>
                            ))}
                          </div>
                          {a.client?.name && (
                            <span style={{ fontSize: 11, color: "#94a3b8" }}>
                              {a.client.name}
                            </span>
                          )}
                        </div>
                        <p
                          style={{
                            margin: "5px 0 0",
                            fontSize: 12.5,
                            color: "#64748b",
                          }}
                        >
                          {a.commentaire || <em>Sans commentaire</em>}
                        </p>
                      </div>
                    ))}
                  </div>
                )}

                <div style={{ display: "flex", gap: 10 }}>
                  <button
                    style={{
                      flex: 1,
                      padding: "11px",
                      fontSize: 14,
                      fontWeight: 600,
                      cursor: "pointer",
                      background: "#f1f5f9",
                      color: "#334155",
                      border: "1px solid #e2e8f0",
                      borderRadius: 10,
                    }}
                    onClick={() => {
                      const p = selected;
                      setSelected(null);
                      onMessage && onMessage(p);
                    }}
                  >
                    💬 Message
                  </button>
                  <button
                    style={{
                      ...S.btn(),
                      flex: 2,
                      padding: "11px",
                      fontSize: 14,
                    }}
                    onClick={() => {
                      const p = selected;
                      setSelected(null);
                      onNewDemande(p);
                    }}
                  >
                    Publier une demande
                  </button>
                </div>
                <div style={{ textAlign: "center", marginTop: 12 }}>
                  <ReportButton
                    type="user"
                    id={selected.user_id}
                    label="Signaler ce prestataire"
                  />
                </div>
              </div>
            </div>
          );
        })()}
    </>
  );
}

/* ════════════════════════════════════════════════════════════════
   CLIENT SECTIONS
═════════════════════════════════════════════════════════════════*/

function StatCard({ label, val, color, icon, trend, sparkData }) {
  return (
    <div style={{ ...S.statCard(color), padding: "18px 20px 14px" }}>
      <div style={S.statAccent(color)} />
      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "flex-start",
          marginBottom: 10,
        }}
      >
        <div style={{ ...S.statIcon(color), marginBottom: 0 }}>{icon}</div>
        {trend !== undefined && (
          <span
            style={{
              fontSize: 11,
              fontWeight: 600,
              color: trend >= 0 ? "#10b981" : "#ef4444",
              background: trend >= 0 ? "#d1fae5" : "#fee2e2",
              padding: "2px 7px",
              borderRadius: 20,
            }}
          >
            {trend >= 0 ? "↑" : "↓"} {Math.abs(trend)}%
          </span>
        )}
      </div>
      <div style={S.statVal}>{val}</div>
      <div style={S.statLbl}>{label}</div>
      {sparkData && sparkData.length > 1 && (
        <div style={{ marginTop: 10, marginLeft: -4, marginRight: -4 }}>
          <SparkLine data={sparkData} color={color} height={40} />
        </div>
      )}
    </div>
  );
}

function ClientOverview({ demandes, offres }) {
  const total = demandes.length;
  const actives = demandes.filter((d) =>
    ["ouverte", "en_cours"].includes(d.statut),
  ).length;
  const terminees = demandes.filter((d) => d.statut === "terminee").length;
  const pending = offres.filter((o) => o.statut === "en_attente").length;
  const accepted = offres.filter((o) => o.statut === "acceptee").length;
  const refused = offres.filter((o) => o.statut === "refusee").length;

  // build monthly demandes count (last 6 months)
  const now = new Date();
  const months = Array.from({ length: 6 }, (_, i) => {
    const d = new Date(now.getFullYear(), now.getMonth() - 5 + i, 1);
    return {
      label: d.toLocaleDateString("fr-FR", { month: "short" }),
      month: d.getMonth(),
      year: d.getFullYear(),
      count: 0,
    };
  });
  demandes.forEach((d) => {
    const dt = new Date(d.created_at || d.date_souhaitee);
    const m = months.find(
      (m) => m.month === dt.getMonth() && m.year === dt.getFullYear(),
    );
    if (m) m.count++;
  });

  const donutSegs = [
    {
      label: "Ouverte",
      value: demandes.filter((d) => d.statut === "ouverte").length,
      color: "#2563eb",
    },
    {
      label: "En cours",
      value: demandes.filter((d) => d.statut === "en_cours").length,
      color: "#f59e0b",
    },
    { label: "Terminée", value: terminees, color: "#10b981" },
    {
      label: "Annulée",
      value: demandes.filter((d) => d.statut === "annulee").length,
      color: "#ef4444",
    },
  ].filter((s) => s.value > 0);

  return (
    <>
      {/* KPI row */}
      <div style={S.statGrid}>
        <StatCard
          label="Total demandes"
          val={total}
          color="#2563eb"
          icon="≡"
          sparkData={months.map((m) => m.count)}
        />
        <StatCard
          label="Actives"
          val={actives}
          color="#f59e0b"
          icon="⚡"
          trend={actives > 0 ? 12 : 0}
        />
        <StatCard
          label="Terminées"
          val={terminees}
          color="#10b981"
          icon="✓"
          trend={terminees > 0 ? 8 : 0}
        />
        <StatCard
          label="Offres reçues"
          val={pending}
          color="#8b5cf6"
          icon="✉"
        />
      </div>

      {/* Charts row */}
      <div
        style={{
          display: "grid",
          gridTemplateColumns: "1fr 1fr",
          gap: 14,
          marginBottom: 14,
        }}
      >
        {/* Activity line chart */}
        <div style={S.card}>
          <div style={S.sectionHeader}>
            <span style={S.sectionTitle}>Activité — 6 mois</span>
            <span
              style={{
                fontSize: 11,
                background: "#eff6ff",
                color: "#2563eb",
                padding: "3px 9px",
                borderRadius: 20,
                fontWeight: 600,
              }}
            >
              Demandes
            </span>
          </div>
          <div
            style={{
              display: "flex",
              gap: 0,
              alignItems: "flex-end",
              marginBottom: 6,
            }}
          >
            {months.map((m, i) => {
              const maxC = Math.max(...months.map((x) => x.count), 1);
              const h = Math.max((m.count / maxC) * 80, 4);
              return (
                <div
                  key={i}
                  style={{
                    flex: 1,
                    display: "flex",
                    flexDirection: "column",
                    alignItems: "center",
                    gap: 4,
                  }}
                >
                  <div
                    style={{
                      width: "60%",
                      height: h,
                      borderRadius: "4px 4px 0 0",
                      background:
                        i === months.length - 1 ? "#2563eb" : "#e0e7ff",
                      transition: "height 0.6s ease",
                      position: "relative",
                    }}
                    title={`${m.count} demande(s)`}
                  />
                  <span style={{ fontSize: 10, color: "#94a3b8" }}>
                    {m.label}
                  </span>
                </div>
              );
            })}
          </div>
          {months.every((m) => m.count === 0) && (
            <div
              style={{
                textAlign: "center",
                fontSize: 12,
                color: "#cbd5e1",
                marginTop: 8,
              }}
            >
              Pas encore de données
            </div>
          )}
        </div>

        {/* Donut + legend */}
        <div style={S.card}>
          <div style={{ ...S.sectionHeader, marginBottom: 16 }}>
            <span style={S.sectionTitle}>Répartition des statuts</span>
          </div>
          {total === 0 ? (
            <div style={S.emptyState}>Aucune demande</div>
          ) : (
            <div style={{ display: "flex", alignItems: "center", gap: 20 }}>
              <DonutChart segments={donutSegs} size={120} />
              <div
                style={{
                  flex: 1,
                  display: "flex",
                  flexDirection: "column",
                  gap: 8,
                }}
              >
                {donutSegs.map((s) => (
                  <div
                    key={s.label}
                    style={{ display: "flex", alignItems: "center", gap: 8 }}
                  >
                    <div
                      style={{
                        width: 10,
                        height: 10,
                        borderRadius: 3,
                        background: s.color,
                        flexShrink: 0,
                      }}
                    />
                    <span style={{ fontSize: 12, color: "#64748b", flex: 1 }}>
                      {s.label}
                    </span>
                    <span
                      style={{
                        fontSize: 12,
                        fontWeight: 700,
                        color: "#0f172a",
                      }}
                    >
                      {s.value}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Offers breakdown + recent */}
      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 14 }}>
        <div style={S.card}>
          <div style={{ ...S.sectionHeader, marginBottom: 16 }}>
            <span style={S.sectionTitle}>Offres reçues</span>
          </div>
          <div
            style={{
              display: "flex",
              justifyContent: "space-around",
              marginBottom: 16,
            }}
          >
            <RadialProgress
              value={pending}
              max={offres.length || 1}
              color="#8b5cf6"
              label="En attente"
            />
            <RadialProgress
              value={accepted}
              max={offres.length || 1}
              color="#10b981"
              label="Acceptées"
            />
            <RadialProgress
              value={refused}
              max={offres.length || 1}
              color="#ef4444"
              label="Refusées"
            />
          </div>
          <BarChart
            bars={[
              { label: "En attente", value: pending, color: "#8b5cf6" },
              { label: "Acceptées", value: accepted, color: "#10b981" },
              { label: "Refusées", value: refused, color: "#ef4444" },
            ]}
          />
        </div>

        <div style={S.card}>
          <div style={{ ...S.sectionHeader, marginBottom: 12 }}>
            <span style={S.sectionTitle}>Demandes récentes</span>
          </div>
          {demandes.length === 0 && (
            <div style={S.emptyState}>Aucune demande.</div>
          )}
          {demandes.slice(0, 5).map((d, i) => (
            <div
              key={d.id}
              style={{
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center",
                padding: "10px 0",
                borderBottom:
                  i < Math.min(demandes.length, 5) - 1
                    ? "1px solid #f8fafc"
                    : "none",
              }}
            >
              <div style={{ display: "flex", gap: 10, alignItems: "center" }}>
                <div
                  style={{
                    width: 7,
                    height: 7,
                    borderRadius: "50%",
                    flexShrink: 0,
                    background: STATUT_LABEL[d.statut]?.color || "#94a3b8",
                  }}
                />
                <div>
                  <div
                    style={{ fontSize: 13, fontWeight: 600, color: "#0f172a" }}
                  >
                    {d.title}
                  </div>
                  <div style={{ fontSize: 11, color: "#94a3b8" }}>
                    {fmtBudget(d.budget)}
                  </div>
                </div>
              </div>
              <Badge statut={d.statut} />
            </div>
          ))}
        </div>
      </div>
    </>
  );
}

function ClientDemandes({
  demandes,
  categories,
  onCreated,
  onDeleted,
  intent,
  onIntentConsumed,
}) {
  const [showModal, setShowModal] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [form, setForm] = useState({
    title: "",
    description: "",
    category_id: "",
    prestataire_id: "",
    date_souhaitee: "",
  });
  // set when arriving from a prestataire profile: category is imposed by their profession
  const [lockedCat, setLockedCat] = useState(null);

  const set = (k, v) => setForm((f) => ({ ...f, [k]: v }));

  useEffect(() => {
    if (!intent) return;
    if (intent.categoryId) {
      setForm((f) => ({
        ...f,
        category_id: String(intent.categoryId),
        prestataire_id: intent.prestataireId || "",
      }));
      setLockedCat({
        name: intent.categoryName,
        prestataire: intent.prestataireName,
      });
    } else {
      setLockedCat(null);
      setForm((f) => ({ ...f, prestataire_id: "" }));
    }
    setShowModal(true);
    onIntentConsumed && onIntentConsumed();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [intent]);

  const closeModal = () => {
    setShowModal(false);
    setLockedCat(null);
    setForm((f) => ({ ...f, prestataire_id: "" }));
  };

  const submit = async () => {
    setLoading(true);
    setError("");
    try {
      await api.post("/api/demandes", form);
      setShowModal(false);
      setLockedCat(null);
      setForm({
        title: "",
        description: "",
        category_id: "",
        prestataire_id: "",
        date_souhaitee: "",
      });
      onCreated();
    } catch (e) {
      setError(e.response?.data?.message || "Erreur lors de la création.");
    } finally {
      setLoading(false);
    }
  };

  const del = async (id) => {
    if (!window.confirm("Supprimer cette demande ?")) return;
    try {
      await api.delete(`/api/demandes/${id}`);
      onDeleted(id);
    } catch {
      alert("Impossible de supprimer.");
    }
  };

  return (
    <>
      <div style={S.sectionHeader}>
        <span style={S.sectionTitle}>
          Mes demandes{" "}
          <span style={{ color: "#94a3b8", fontWeight: 400 }}>
            ({demandes.length})
          </span>
        </span>
        <button
          style={S.btn()}
          onClick={() => {
            setLockedCat(null);
            setForm((f) => ({ ...f, prestataire_id: "" }));
            setShowModal(true);
          }}
        >
          + Nouvelle demande
        </button>
      </div>
      <div style={S.card}>
        <table style={S.table}>
          <thead>
            <tr>
              {[
                "Titre",
                "Catégorie",
                "Offres reçues",
                "Date souhaitée",
                "Statut",
                "",
              ].map((h) => (
                <th key={h} style={S.th}>
                  {h}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {demandes.map((d) => (
              <tr key={d.id}>
                <td style={S.td}>
                  <span style={{ fontWeight: 600 }}>{d.title}</span>
                </td>
                <td style={S.td}>{d.category?.nom || "—"}</td>
                <td style={S.td}>
                  {(d.offres?.length ?? 0) > 0 ? (
                    <span style={{ fontWeight: 600, color: "#2563eb" }}>
                      {d.offres.length} devis
                    </span>
                  ) : (
                    <span style={{ color: "#94a3b8" }}>—</span>
                  )}
                </td>
                <td style={S.td}>{fmtDate(d.date_souhaitee)}</td>
                <td style={S.td}>
                  <Badge statut={d.statut} />
                </td>
                <td style={S.td}>
                  {d.statut === "ouverte" && (
                    <button
                      style={{
                        ...S.btn("danger"),
                        padding: "5px 12px",
                        fontSize: 12,
                      }}
                      onClick={() => del(d.id)}
                    >
                      Supprimer
                    </button>
                  )}
                </td>
              </tr>
            ))}
            {demandes.length === 0 && (
              <tr>
                <td
                  colSpan={6}
                  style={{ ...S.td, textAlign: "center", color: "#94a3b8" }}
                >
                  Aucune demande.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      {showModal && (
        <div
          style={S.modal}
          onClick={(e) => e.target === e.currentTarget && closeModal()}
        >
          <div style={S.modalBox}>
            <div
              style={{
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center",
                marginBottom: 20,
              }}
            >
              <h3
                style={{
                  fontSize: 16,
                  fontWeight: 700,
                  color: "#0f172a",
                  margin: 0,
                }}
              >
                Nouvelle demande
              </h3>
              <button
                onClick={closeModal}
                style={{
                  background: "none",
                  border: "none",
                  fontSize: 20,
                  color: "#94a3b8",
                  cursor: "pointer",
                  lineHeight: 1,
                }}
              >
                ×
              </button>
            </div>
            {error && <div style={S.alert("error")}>{error}</div>}
            {lockedCat && (
              <div
                style={{
                  display: "flex",
                  gap: 10,
                  alignItems: "flex-start",
                  background: "#f0fdf4",
                  border: "1px solid #bbf7d0",
                  borderRadius: 8,
                  padding: "10px 12px",
                  marginBottom: 12,
                }}
              >
                <span style={{ fontSize: 15, lineHeight: 1 }}>👤</span>
                <span
                  style={{ fontSize: 12.5, color: "#166534", lineHeight: 1.45 }}
                >
                  Demande destinée à <strong>{lockedCat.prestataire}</strong> —
                  la catégorie
                  <strong> {lockedCat.name}</strong> correspond à sa profession.
                </span>
              </div>
            )}
            <label style={S.label}>Titre *</label>
            <input
              style={S.input}
              value={form.title}
              onChange={(e) => set("title", e.target.value)}
              placeholder="Ex: Fuite d'eau cuisine"
            />
            <label style={S.label}>Description *</label>
            <textarea
              style={{ ...S.input, minHeight: 80, resize: "vertical" }}
              value={form.description}
              onChange={(e) => set("description", e.target.value)}
              placeholder="Décrivez votre problème..."
            />
            <label style={S.label}>Catégorie *</label>
            <select
              style={{
                ...S.input,
                ...(lockedCat
                  ? {
                      background: "#f8fafc",
                      color: "#64748b",
                      cursor: "not-allowed",
                    }
                  : {}),
              }}
              value={form.category_id}
              disabled={!!lockedCat}
              onChange={(e) => set("category_id", e.target.value)}
            >
              <option value="">-- Choisir --</option>
              {categories.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.nom}
                </option>
              ))}
            </select>
            <div
              style={{
                display: "flex",
                gap: 10,
                alignItems: "flex-start",
                background: "#eff6ff",
                border: "1px solid #bfdbfe",
                borderRadius: 8,
                padding: "10px 12px",
                marginBottom: 12,
              }}
            >
              <span style={{ fontSize: 16, lineHeight: 1 }}>💡</span>
              <span
                style={{ fontSize: 12.5, color: "#1e40af", lineHeight: 1.45 }}
              >
                Pas besoin de fixer un budget. Les prestataires vous enverront
                leurs <strong>devis</strong>, et vous choisirez la meilleure
                offre.
              </span>
            </div>
            <label style={S.label}>Date souhaitée *</label>
            <input
              style={S.input}
              type="date"
              value={form.date_souhaitee}
              onChange={(e) => set("date_souhaitee", e.target.value)}
            />
            <div style={{ display: "flex", gap: 10, marginTop: 8 }}>
              <button style={S.btn()} onClick={submit} disabled={loading}>
                {loading ? "Envoi..." : "Publier"}
              </button>
              <button style={S.btn("ghost")} onClick={closeModal}>
                Annuler
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}

function ClientOffres({ demandes, onAccept, onRefuse, onNegotiated }) {
  const allOffres = demandes.flatMap((d) =>
    (d.offres || []).map((o) => ({ ...o, demande: d })),
  );
  const [negotiating, setNegotiating] = useState(null); // offre being negotiated
  const [counter, setCounter] = useState("");
  const [error, setError] = useState("");
  const [sending, setSending] = useState(false);

  const openNegotiate = (o) => {
    setError("");
    setCounter(o.counter_devis ? String(Math.round(o.counter_devis)) : "");
    setNegotiating(o);
  };

  const sendCounter = async () => {
    setSending(true);
    setError("");
    try {
      await api.put(`/api/offres/${negotiating.id}/negocier`, {
        counter_devis: counter,
      });
      setNegotiating(null);
      onNegotiated && onNegotiated();
    } catch (e) {
      const errors = e.response?.data?.errors;
      setError(
        errors
          ? Object.values(errors).flat().join(" ")
          : e.response?.data?.message || "Erreur.",
      );
    } finally {
      setSending(false);
    }
  };

  return (
    <>
      <div style={{ ...S.sectionHeader, marginBottom: 18 }}>
        <span style={S.sectionTitle}>Offres reçues</span>
      </div>
      <div style={S.card}>
        <table style={S.table}>
          <thead>
            <tr>
              {[
                "Demande",
                "Prestataire",
                "Devis",
                "Message",
                "Statut",
                "Actions",
              ].map((h) => (
                <th key={h} style={S.th}>
                  {h}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {allOffres.map((o) => (
              <tr key={o.id}>
                <td style={S.td}>
                  <span style={{ fontWeight: 600 }}>{o.demande.title}</span>
                </td>
                <td style={S.td}>{o.prestataire?.name || "—"}</td>
                <td style={S.td}>
                  <div style={{ fontWeight: 600 }}>{fmt(o.devis)}</div>
                  {o.statut === "negociation" && o.counter_devis && (
                    <div
                      style={{ fontSize: 11, color: "#f97316", marginTop: 2 }}
                    >
                      Vous proposez {fmt(o.counter_devis)}
                    </div>
                  )}
                </td>
                <td
                  style={{
                    ...S.td,
                    maxWidth: 200,
                    whiteSpace: "nowrap",
                    overflow: "hidden",
                    textOverflow: "ellipsis",
                  }}
                >
                  {o.message}
                </td>
                <td style={S.td}>
                  <Badge statut={o.statut} />
                </td>
                <td style={S.td}>
                  {["en_attente", "negociation"].includes(o.statut) && (
                    <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
                      {o.statut === "en_attente" && (
                        <button
                          style={{
                            ...S.btn("success"),
                            padding: "5px 12px",
                            fontSize: 12,
                          }}
                          onClick={() => onAccept(o.id)}
                        >
                          Accepter
                        </button>
                      )}
                      <button
                        style={{
                          ...S.btn("ghost"),
                          padding: "5px 12px",
                          fontSize: 12,
                          color: "#f97316",
                        }}
                        onClick={() => openNegotiate(o)}
                      >
                        {o.statut === "negociation"
                          ? "Re-négocier"
                          : "Négocier"}
                      </button>
                      {o.statut === "en_attente" && (
                        <button
                          style={{
                            ...S.btn("danger"),
                            padding: "5px 12px",
                            fontSize: 12,
                          }}
                          onClick={() => onRefuse(o.id)}
                        >
                          Refuser
                        </button>
                      )}
                    </div>
                  )}
                </td>
              </tr>
            ))}
            {allOffres.length === 0 && (
              <tr>
                <td
                  colSpan={6}
                  style={{ ...S.td, textAlign: "center", color: "#94a3b8" }}
                >
                  Aucune offre reçue.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      {/* Negotiate modal */}
      {negotiating && (
        <div
          style={S.modal}
          onClick={(e) => e.target === e.currentTarget && setNegotiating(null)}
        >
          <div style={{ ...S.modalBox, maxWidth: 420 }}>
            <div
              style={{
                display: "flex",
                justifyContent: "space-between",
                alignItems: "flex-start",
                marginBottom: 14,
              }}
            >
              <div>
                <h3
                  style={{
                    fontSize: 16,
                    fontWeight: 700,
                    color: "#0f172a",
                    margin: "0 0 4px",
                  }}
                >
                  Négocier le devis
                </h3>
                <p style={{ fontSize: 13, color: "#64748b", margin: 0 }}>
                  {negotiating.prestataire?.name} demande{" "}
                  <strong>{fmt(negotiating.devis)}</strong>
                </p>
              </div>
              <button
                onClick={() => setNegotiating(null)}
                style={{
                  background: "none",
                  border: "none",
                  fontSize: 20,
                  color: "#94a3b8",
                  cursor: "pointer",
                  lineHeight: 1,
                }}
              >
                ×
              </button>
            </div>
            {error && <div style={S.alert("error")}>{error}</div>}
            <label style={S.label}>Votre proposition (MAD) *</label>
            <input
              style={S.input}
              type="number"
              value={counter}
              autoFocus
              onChange={(e) => setCounter(e.target.value)}
              placeholder={`Ex: ${Math.round(negotiating.devis * 0.8)}`}
            />
            <p style={{ fontSize: 12, color: "#94a3b8", margin: "0 0 12px" }}>
              Le prestataire verra votre proposition et pourra ajuster son
              devis.
            </p>
            <div style={{ display: "flex", gap: 10 }}>
              <button
                style={S.btn()}
                onClick={sendCounter}
                disabled={sending || !counter}
              >
                {sending ? "Envoi..." : "Envoyer la proposition"}
              </button>
              <button
                style={S.btn("ghost")}
                onClick={() => setNegotiating(null)}
              >
                Annuler
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}

function ClientAvis({ offres }) {
  const [form, setForm] = useState({ offre_id: "", note: 5, commentaire: "" });
  const [done, setDone] = useState([]);
  const [error, setError] = useState("");
  const eligible = offres.filter(
    (o) => o.statut === "acceptee" && !done.includes(o.id),
  );

  const submit = async () => {
    setError("");
    try {
      await api.post("/api/avis", form);
      setDone((d) => [...d, Number(form.offre_id)]);
      setForm({ offre_id: "", note: 5, commentaire: "" });
    } catch (e) {
      setError(e.response?.data?.message || "Erreur.");
    }
  };

  return (
    <>
      <div style={{ ...S.sectionHeader, marginBottom: 18 }}>
        <span style={S.sectionTitle}>Laisser un avis</span>
      </div>
      <div style={S.card}>
        {error && <div style={S.alert("error")}>{error}</div>}
        {eligible.length === 0 ? (
          <p style={{ color: "#94a3b8", fontSize: 14 }}>
            Aucune mission terminée à évaluer pour l'instant.
          </p>
        ) : (
          <>
            <label style={S.label}>Mission *</label>
            <select
              style={S.input}
              value={form.offre_id}
              onChange={(e) =>
                setForm((f) => ({ ...f, offre_id: e.target.value }))
              }
            >
              <option value="">-- Choisir une mission --</option>
              {eligible.map((o) => (
                <option key={o.id} value={o.id}>
                  {o.demande?.title || `Offre #${o.id}`}
                </option>
              ))}
            </select>
            <label style={S.label}>Note</label>
            <StarRating
              value={form.note}
              onChange={(n) => setForm((f) => ({ ...f, note: n }))}
            />
            <label style={S.label}>Commentaire</label>
            <textarea
              style={{ ...S.input, minHeight: 80, resize: "vertical" }}
              value={form.commentaire}
              onChange={(e) =>
                setForm((f) => ({ ...f, commentaire: e.target.value }))
              }
              placeholder="Votre avis..."
            />
            <button style={S.btn()} onClick={submit}>
              Soumettre l'avis
            </button>
          </>
        )}
      </div>
    </>
  );
}

/* ════════════════════════════════════════════════════════════════
   PRESTATAIRE SECTIONS
═════════════════════════════════════════════════════════════════*/

function PresOverview({ offres, avis, profile }) {
  const pending = offres.filter((o) => o.statut === "en_attente").length;
  const accepted = offres.filter((o) => o.statut === "acceptee").length;
  const refused = offres.filter((o) => o.statut === "refusee").length;
  const avgNote = avis.length
    ? avis.reduce((s, a) => s + a.note, 0) / avis.length
    : null;

  // monthly offers submitted
  const now = new Date();
  const months = Array.from({ length: 6 }, (_, i) => {
    const d = new Date(now.getFullYear(), now.getMonth() - 5 + i, 1);
    return {
      label: d.toLocaleDateString("fr-FR", { month: "short" }),
      month: d.getMonth(),
      year: d.getFullYear(),
      count: 0,
    };
  });
  offres.forEach((o) => {
    const dt = new Date(o.created_at);
    const m = months.find(
      (m) => m.month === dt.getMonth() && m.year === dt.getFullYear(),
    );
    if (m) m.count++;
  });

  // ratings distribution
  const ratingDist = [5, 4, 3, 2, 1].map((n) => ({
    label: "★".repeat(n),
    value: avis.filter((a) => a.note === n).length,
    color: n >= 4 ? "#f59e0b" : n === 3 ? "#94a3b8" : "#ef4444",
  }));

  const acceptRate = offres.length
    ? Math.round((accepted / offres.length) * 100)
    : 0;

  return (
    <>
      {/* KPI row */}
      <div style={S.statGrid}>
        <StatCard
          label="Offres soumises"
          val={offres.length}
          color="#2563eb"
          icon="↑"
          sparkData={months.map((m) => m.count)}
        />
        <StatCard label="En attente" val={pending} color="#f59e0b" icon="◉" />
        <StatCard
          label="Acceptées"
          val={accepted}
          color="#10b981"
          icon="✓"
          trend={acceptRate}
        />
        <StatCard
          label="Note moyenne"
          val={avgNote ? avgNote.toFixed(1) + " ★" : "—"}
          color="#f59e0b"
          icon="★"
        />
      </div>

      {/* Row 2 */}
      <div
        style={{
          display: "grid",
          gridTemplateColumns: "1fr 1fr",
          gap: 14,
          marginBottom: 14,
        }}
      >
        {/* Monthly bar chart */}
        <div style={S.card}>
          <div style={S.sectionHeader}>
            <span style={S.sectionTitle}>Offres — 6 mois</span>
            <span
              style={{
                fontSize: 11,
                background: "#eff6ff",
                color: "#2563eb",
                padding: "3px 9px",
                borderRadius: 20,
                fontWeight: 600,
              }}
            >
              Mensuel
            </span>
          </div>
          <div
            style={{
              display: "flex",
              gap: 0,
              alignItems: "flex-end",
              height: 90,
            }}
          >
            {months.map((m, i) => {
              const maxC = Math.max(...months.map((x) => x.count), 1);
              const h = Math.max((m.count / maxC) * 74, 4);
              return (
                <div
                  key={i}
                  style={{
                    flex: 1,
                    display: "flex",
                    flexDirection: "column",
                    alignItems: "center",
                    gap: 4,
                    height: "100%",
                    justifyContent: "flex-end",
                  }}
                >
                  <div
                    style={{
                      width: "55%",
                      height: h,
                      borderRadius: "4px 4px 0 0",
                      background:
                        i === months.length - 1 ? "#2563eb" : "#dbeafe",
                      transition: "height 0.6s ease",
                    }}
                    title={`${m.count}`}
                  />
                  <span style={{ fontSize: 10, color: "#94a3b8" }}>
                    {m.label}
                  </span>
                </div>
              );
            })}
          </div>
        </div>

        {/* Acceptance rate radial */}
        <div style={S.card}>
          <div style={{ ...S.sectionHeader, marginBottom: 16 }}>
            <span style={S.sectionTitle}>Performance</span>
          </div>
          <div style={{ display: "flex", justifyContent: "space-around" }}>
            <RadialProgress
              value={accepted}
              max={offres.length || 1}
              color="#10b981"
              label="Acceptées"
              size={88}
            />
            <RadialProgress
              value={refused}
              max={offres.length || 1}
              color="#ef4444"
              label="Refusées"
              size={88}
            />
            <RadialProgress
              value={pending}
              max={offres.length || 1}
              color="#f59e0b"
              label="En attente"
              size={88}
            />
          </div>
          <div
            style={{
              textAlign: "center",
              marginTop: 12,
              fontSize: 13,
              color: "#64748b",
            }}
          >
            Taux d'acceptation :
            <span style={{ fontWeight: 800, color: "#10b981", marginLeft: 6 }}>
              {acceptRate}%
            </span>
          </div>
        </div>
      </div>

      {/* Row 3 */}
      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 14 }}>
        {/* Rating distribution */}
        <div style={S.card}>
          <div style={{ ...S.sectionHeader, marginBottom: 14 }}>
            <span style={S.sectionTitle}>Distribution des notes</span>
            {avgNote && (
              <span
                style={{
                  fontSize: 20,
                  fontWeight: 800,
                  color: "#f59e0b",
                  letterSpacing: "-0.5px",
                }}
              >
                {avgNote.toFixed(1)} ★
              </span>
            )}
          </div>
          {avis.length === 0 ? (
            <div style={S.emptyState}>Aucun avis encore.</div>
          ) : (
            <BarChart bars={ratingDist} />
          )}
        </div>

        {/* Recent avis */}
        <div style={S.card}>
          <div style={{ ...S.sectionHeader, marginBottom: 12 }}>
            <span style={S.sectionTitle}>Derniers avis</span>
            <span style={{ fontSize: 12, color: "#94a3b8" }}>
              {avis.length} au total
            </span>
          </div>
          {avis.length === 0 && <div style={S.emptyState}>Aucun avis.</div>}
          {avis.slice(0, 3).map((a, i) => (
            <div
              key={a.id}
              style={{
                padding: "10px 0",
                borderBottom:
                  i < Math.min(avis.length, 3) - 1
                    ? "1px solid #f8fafc"
                    : "none",
              }}
            >
              <div
                style={{
                  display: "flex",
                  justifyContent: "space-between",
                  marginBottom: 4,
                }}
              >
                <div style={{ display: "flex", gap: 2 }}>
                  {[1, 2, 3, 4, 5].map((n) => (
                    <span
                      key={n}
                      style={{
                        fontSize: 13,
                        color: n <= a.note ? "#f59e0b" : "#e2e8f0",
                      }}
                    >
                      ★
                    </span>
                  ))}
                </div>
                <span style={{ fontSize: 11, color: "#94a3b8" }}>
                  {fmtDate(a.created_at)}
                </span>
              </div>
              <p
                style={{
                  margin: 0,
                  fontSize: 12.5,
                  color: "#64748b",
                  lineHeight: 1.45,
                }}
              >
                {a.commentaire || (
                  <em style={{ color: "#cbd5e1" }}>Sans commentaire</em>
                )}
              </p>
            </div>
          ))}
        </div>
      </div>
    </>
  );
}

function DemandesRecues({ onChanged }) {
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [selected, setSelected] = useState(null);
  const [form, setForm] = useState({ devis: "", message: "" });
  const [error, setError] = useState("");
  const [sending, setSending] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await api.get("/api/demandes/recues");
      setItems(res.data || []);
    } catch {
      setItems([]);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const openReply = (d) => {
    setError("");
    // pre-fill with the current devis when revising or answering a negotiation
    const editable = ["en_attente", "negociation"].includes(
      d.mon_offre?.statut,
    );
    setForm({
      devis: editable ? String(Math.round(d.mon_offre.devis)) : "",
      message: editable ? d.mon_offre.message || "" : "",
    });
    setSelected(d);
  };

  const submit = async () => {
    setSending(true);
    setError("");
    try {
      if (
        selected.mon_offre &&
        ["en_attente", "negociation"].includes(selected.mon_offre.statut)
      ) {
        await api.put(`/api/offres/${selected.mon_offre.id}`, form);
      } else {
        await api.post("/api/offres", { demande_id: selected.id, ...form });
      }
      setSelected(null);
      load();
      onChanged && onChanged();
    } catch (e) {
      const errors = e.response?.data?.errors;
      setError(
        errors
          ? Object.values(errors).flat().join(" ")
          : e.response?.data?.message || "Erreur.",
      );
    } finally {
      setSending(false);
    }
  };

  return (
    <>
      <div style={S.sectionHeader}>
        <span style={S.sectionTitle}>
          Demandes reçues{" "}
          <span style={{ color: "#94a3b8", fontWeight: 400 }}>
            ({items.length})
          </span>
        </span>
      </div>

      {loading && (
        <p style={{ color: "#64748b", fontSize: 13 }}>Chargement...</p>
      )}

      {!loading && items.length === 0 && (
        <div style={{ ...S.card, ...S.emptyState }}>
          <div style={{ fontSize: 36, marginBottom: 10 }}>✉</div>
          <div style={{ fontWeight: 600, color: "#475569", marginBottom: 4 }}>
            Aucune demande reçue
          </div>
          <div style={{ fontSize: 13 }}>
            Les demandes publiques de votre catégorie et celles adressées à votre profil apparaissent ici.
          </div>
        </div>
      )}

      <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
        {items.map((d) => {
          const offre = d.mon_offre;
          const canReply =
            d.statut === "ouverte" && (!offre || offre.statut === "refusee");
          const canRevise =
            d.statut === "ouverte" &&
            ["en_attente", "negociation"].includes(offre?.statut);
          return (
            <div
              key={d.id}
              style={{
                ...S.card,
                display: "flex",
                flexDirection: "column",
                gap: 10,
              }}
            >
              <div
                style={{
                  display: "flex",
                  justifyContent: "space-between",
                  alignItems: "flex-start",
                  gap: 10,
                }}
              >
                <div>
                  <div
                    style={{ fontWeight: 700, fontSize: 15, color: "#0f172a" }}
                  >
                    {d.title}
                  </div>
                  <div style={{ fontSize: 12, color: "#64748b", marginTop: 3 }}>
                    De <strong>{d.client?.name || "Client"}</strong> ·{" "}
                    {d.category?.nom} · pour le {fmtDate(d.date_souhaitee)}
                  </div>
                </div>
                <Badge statut={d.statut} />
              </div>

              <p
                style={{
                  fontSize: 13,
                  color: "#475569",
                  lineHeight: 1.55,
                  margin: 0,
                }}
              >
                {d.description}
              </p>

              <div
                style={{
                  display: "flex",
                  justifyContent: "space-between",
                  alignItems: "center",
                  paddingTop: 10,
                  borderTop: "1px solid #f1f5f9",
                  flexWrap: "wrap",
                  gap: 8,
                }}
              >
                <div style={{ fontSize: 13 }}>
                  {!offre && (
                    <span style={{ color: "#94a3b8" }}>
                      Pas encore de devis envoyé
                    </span>
                  )}
                  {offre && (
                    <span
                      style={{
                        display: "inline-flex",
                        alignItems: "center",
                        gap: 8,
                        flexWrap: "wrap",
                      }}
                    >
                      <span style={{ color: "#64748b" }}>Votre devis :</span>
                      <strong style={{ color: "#0f172a" }}>
                        {fmt(offre.devis)}
                      </strong>
                      <Badge statut={offre.statut} />
                      {offre.statut === "negociation" &&
                        offre.counter_devis && (
                          <span
                            style={{
                              color: "#f97316",
                              fontWeight: 600,
                              fontSize: 12.5,
                            }}
                          >
                            💬 Le client propose {fmt(offre.counter_devis)}
                          </span>
                        )}
                    </span>
                  )}
                </div>
                <div style={{ display: "flex", gap: 8 }}>
                  {canRevise && (
                    <button
                      style={
                        offre?.statut === "negociation"
                          ? S.btn()
                          : S.btn("ghost")
                      }
                      onClick={() => openReply(d)}
                    >
                      {offre?.statut === "negociation"
                        ? "Répondre à la proposition"
                        : "Modifier mon devis"}
                    </button>
                  )}
                  {canReply && (
                    <button style={S.btn()} onClick={() => openReply(d)}>
                      {offre?.statut === "refusee"
                        ? "Proposer un nouveau devis"
                        : "Répondre avec un devis"}
                    </button>
                  )}
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {/* Reply / negotiate modal */}
      {selected && (
        <div
          style={S.modal}
          onClick={(e) => e.target === e.currentTarget && setSelected(null)}
        >
          <div style={S.modalBox}>
            <div
              style={{
                display: "flex",
                justifyContent: "space-between",
                alignItems: "flex-start",
                marginBottom: 16,
              }}
            >
              <div>
                <h3
                  style={{
                    fontSize: 16,
                    fontWeight: 700,
                    color: "#0f172a",
                    margin: "0 0 4px",
                  }}
                >
                  {selected.mon_offre?.statut === "negociation"
                    ? "Répondre à la proposition"
                    : selected.mon_offre?.statut === "en_attente"
                      ? "Modifier mon devis"
                      : "Répondre avec un devis"}
                </h3>
                <p style={{ fontSize: 13, color: "#64748b", margin: 0 }}>
                  {selected.title} · demande de {selected.client?.name}
                  {selected.mon_offre?.statut === "negociation" &&
                    selected.mon_offre.counter_devis && (
                      <>
                        {" "}
                        ·{" "}
                        <strong style={{ color: "#f97316" }}>
                          le client propose{" "}
                          {fmt(selected.mon_offre.counter_devis)}
                        </strong>
                      </>
                    )}
                </p>
              </div>
              <button
                onClick={() => setSelected(null)}
                style={{
                  background: "none",
                  border: "none",
                  fontSize: 20,
                  color: "#94a3b8",
                  cursor: "pointer",
                  lineHeight: 1,
                  marginLeft: 12,
                }}
              >
                ×
              </button>
            </div>
            {error && <div style={S.alert("error")}>{error}</div>}
            <label style={S.label}>Votre devis (MAD) *</label>
            <input
              style={S.input}
              type="number"
              value={form.devis}
              onChange={(e) =>
                setForm((f) => ({ ...f, devis: e.target.value }))
              }
              placeholder="Ex: 450"
            />
            <label style={S.label}>Message *</label>
            <textarea
              style={{ ...S.input, minHeight: 90, resize: "vertical" }}
              value={form.message}
              onChange={(e) =>
                setForm((f) => ({ ...f, message: e.target.value }))
              }
              placeholder="Détaillez votre proposition : délai, matériel, garantie..."
            />
            <div style={{ display: "flex", gap: 10, marginTop: 8 }}>
              <button style={S.btn()} onClick={submit} disabled={sending}>
                {sending ? "Envoi..." : "Envoyer le devis"}
              </button>
              <button style={S.btn("ghost")} onClick={() => setSelected(null)}>
                Annuler
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}

function BrowseDemandes({ categories, offres, onChanged }) {
  const [me] = useState(() => user() || {});
  const [demandes, setDemandes] = useState([]);
  const [catFilter, setCatFilter] = useState("");
  const [loading, setLoading] = useState(false);
  const [selected, setSelected] = useState(null);
  const [offreForm, setOffreForm] = useState({ devis: "", message: "" });
  const sent = offres.map((offre) => offre.demande_id);
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await api.get("/api/demandes");
      setDemandes(
        (res.data.data || res.data).filter((d) => d.statut === "ouverte"),
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const isForMe = (d) => d.prestataire_id === me.id;
  const filtered = (
    catFilter
      ? demandes.filter((d) => d.category_id === Number(catFilter))
      : demandes
  )
    // demandes addressed to me come first
    .slice()
    .sort((a, b) => (isForMe(b) ? 1 : 0) - (isForMe(a) ? 1 : 0));

  const submitOffre = async () => {
    setError("");
    try {
      await api.post("/api/offres", { demande_id: selected.id, ...offreForm });
      await onChanged();
      setSelected(null);
      setOffreForm({ devis: "", message: "" });
    } catch (e) {
      setError(e.response?.data?.message || "Erreur lors de l'envoi.");
    }
  };

  return (
    <>
      <div style={S.sectionHeader}>
        <span style={S.sectionTitle}>
          Parcourir les demandes{" "}
          <span style={{ color: "#94a3b8", fontWeight: 400 }}>
            ({filtered.length})
          </span>
        </span>
        <select
          style={{ ...S.input, width: 190, marginBottom: 0 }}
          value={catFilter}
          onChange={(e) => setCatFilter(e.target.value)}
        >
          <option value="">Toutes catégories</option>
          {categories.map((c) => (
            <option key={c.id} value={c.id}>
              {c.nom}
            </option>
          ))}
        </select>
      </div>
      {loading && <p style={{ color: "#64748b" }}>Chargement...</p>}
      <div
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(auto-fill,minmax(280px,1fr))",
          gap: 16,
        }}
      >
        {filtered.map((d) => (
          <div
            key={d.id}
            style={{
              ...S.card,
              display: "flex",
              flexDirection: "column",
              gap: 8,
              ...(isForMe(d)
                ? {
                    border: "1.5px solid #86efac",
                    boxShadow: "0 2px 10px rgba(34,197,94,0.12)",
                  }
                : {}),
            }}
          >
            {isForMe(d) && (
              <span
                style={{
                  alignSelf: "flex-start",
                  background: "linear-gradient(135deg,#22c55e,#16a34a)",
                  color: "#fff",
                  fontSize: 10,
                  fontWeight: 700,
                  letterSpacing: "0.05em",
                  padding: "3px 9px",
                  borderRadius: 6,
                  textTransform: "uppercase",
                }}
              >
                📌 Pour vous
              </span>
            )}
            <div
              style={{
                display: "flex",
                justifyContent: "space-between",
                alignItems: "flex-start",
                gap: 8,
              }}
            >
              <span style={{ fontWeight: 700, fontSize: 15 }}>{d.title}</span>
              <Badge statut={d.statut} />
            </div>
            <span style={{ fontSize: 12, color: "#64748b" }}>
              {d.category?.nom}
            </span>
            <p
              style={{
                fontSize: 13,
                color: "#475569",
                lineHeight: 1.5,
                margin: 0,
                display: "-webkit-box",
                WebkitLineClamp: 3,
                WebkitBoxOrient: "vertical",
                overflow: "hidden",
              }}
            >
              {d.description}
            </p>
            <div
              style={{
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center",
              }}
            >
              <span
                style={{
                  fontWeight: 700,
                  color: d.budget ? "#2e5ee2" : "#94a3b8",
                  fontSize: d.budget ? 14 : 12,
                }}
              >
                {d.budget ? fmt(d.budget) : "Devis libre"}
              </span>
              <span style={{ fontSize: 12, color: "#94a3b8" }}>
                {fmtDate(d.date_souhaitee)}
              </span>
            </div>
            <button
              style={{
                ...S.btn(sent.includes(d.id) ? "ghost" : "primary"),
                marginTop: 4,
              }}
              disabled={sent.includes(d.id)}
              onClick={() => {
                setSelected(d);
                setError("");
              }}
            >
              {sent.includes(d.id) ? "Offre envoyée ✓" : "Soumettre une offre"}
            </button>
          </div>
        ))}
        {!loading && filtered.length === 0 && (
          <p style={{ color: "#94a3b8", fontSize: 14 }}>
            Aucune demande disponible.
          </p>
        )}
      </div>

      {selected && (
        <div
          style={S.modal}
          onClick={(e) => e.target === e.currentTarget && setSelected(null)}
        >
          <div style={S.modalBox}>
            <div
              style={{
                display: "flex",
                justifyContent: "space-between",
                alignItems: "flex-start",
                marginBottom: 16,
              }}
            >
              <div>
                <h3
                  style={{
                    fontSize: 16,
                    fontWeight: 700,
                    color: "#0f172a",
                    margin: "0 0 4px",
                  }}
                >
                  Soumettre une offre
                </h3>
                <p style={{ fontSize: 13, color: "#64748b", margin: 0 }}>
                  {selected.title}
                  {selected.budget
                    ? ` · Budget indicatif : ${fmt(selected.budget)}`
                    : " · Proposez votre devis"}
                </p>
                <p style={{ fontSize: 12, color: "#64748b", margin: "6px 0 0" }}>
                  {selected.category?.nom} · Date souhaitée : {fmtDate(selected.date_souhaitee)}
                </p>
              </div>
              <button
                onClick={() => setSelected(null)}
                style={{
                  background: "none",
                  border: "none",
                  fontSize: 20,
                  color: "#94a3b8",
                  cursor: "pointer",
                  lineHeight: 1,
                  marginLeft: 12,
                }}
              >
                ×
              </button>
            </div>
            <p style={{ fontSize: 13, color: "#475569", lineHeight: 1.5 }}>
              {selected.description}
            </p>
            {error && <div style={S.alert("error")}>{error}</div>}
            <label style={S.label}>Votre devis (MAD) *</label>
            <input
              style={S.input}
              type="number"
              value={offreForm.devis}
              onChange={(e) =>
                setOffreForm((f) => ({ ...f, devis: e.target.value }))
              }
              placeholder="Ex: 4500"
            />
            <label style={S.label}>Message *</label>
            <textarea
              style={{ ...S.input, minHeight: 90, resize: "vertical" }}
              value={offreForm.message}
              onChange={(e) =>
                setOffreForm((f) => ({ ...f, message: e.target.value }))
              }
              placeholder="Présentez votre offre..."
            />
            <div style={{ display: "flex", gap: 10, marginTop: 8 }}>
              <button style={S.btn()} onClick={submitOffre}>
                Envoyer l'offre
              </button>
              <button style={S.btn("ghost")} onClick={() => setSelected(null)}>
                Annuler
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}

function MesOffres({ offres, onDeleted, onChanged }) {
  const [selected, setSelected] = React.useState(null);
  const [form, setForm] = React.useState({ devis: "", message: "" });
  const [sending, setSending] = React.useState(false);
  const [error, setError] = React.useState("");

  const del = async (id) => {
    if (!window.confirm("Retirer cette offre ?")) return;
    try {
      await api.delete(`/api/offres/${id}`);
      onDeleted && onDeleted(id);
    } catch (e) {
      alert(e.response?.data?.message || "Impossible de retirer l'offre.");
    }
  };

  const changeStatus = async (id, statut) => {
    const label = statut === "acceptee" ? "accepter" : "refuser";
    if (!window.confirm(`Voulez-vous ${label} cette proposition ?`)) return;

    try {
      await api.put(`/api/offres/${id}/statut`, { statut });
      onChanged && (await onChanged());
    } catch (e) {
      alert(e.response?.data?.message || "Impossible de modifier cette offre.");
    }
  };

  const terminerPrestation = async (demandeId) => {
    if (!window.confirm("Confirmer que la prestation est terminée ?")) {
      return;
    }

    try {
      await api.put(`/api/demandes/${demandeId}/terminer`);

      alert("Prestation terminée avec succès !");

      if (onChanged) {
        await onChanged();
      }
    } catch (e) {
      alert(
        e.response?.data?.message ||
          "Erreur lors de la clôture de la prestation.",
      );
    }
  };

  const openNegotiation = (o) => {
    setError("");
    setForm({
      devis: String(o.devis || ""),
      message: o.message || "",
    });
    setSelected(o);
  };

  const submitNegotiation = async (e) => {
    e.preventDefault();
    if (!selected || sending) return;

    setSending(true);
    setError("");

    try {
      await api.put(`/api/offres/${selected.id}`, {
        devis: form.devis,
        message: form.message,
      });

      setSelected(null);
      onChanged && (await onChanged());
    } catch (e) {
      setError(
        e.response?.data?.message || "Impossible de proposer ce nouveau prix.",
      );
    } finally {
      setSending(false);
    }
  };
  return (
    <>
      <div style={{ ...S.sectionHeader, marginBottom: 18 }}>
        <span style={S.sectionTitle}>
          Mes offres{" "}
          <span style={{ color: "#94a3b8", fontWeight: 400 }}>
            ({offres.length})
          </span>
        </span>
      </div>

      <div style={S.card}>
        <table style={S.table}>
          <thead>
            <tr>
              {["Demande", "Devis", "Message", "Statut", "Actions"].map((h) => (
                <th key={h} style={S.th}>
                  {h}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {offres.map((o) => (
              <tr key={o.id}>
                <td style={S.td}>
                  <span style={{ fontWeight: 600 }}>
                    {o.demande?.title || `Demande #${o.demande_id}`}
                  </span>
                </td>

                <td style={S.td}>
                  <div style={{ fontWeight: 600 }}>{fmt(o.devis)}</div>
                  {o.statut === "negociation" && o.counter_devis && (
                    <div
                      style={{ fontSize: 11, color: "#f97316", marginTop: 2 }}
                    >
                      💬 Client : {fmt(o.counter_devis)}
                    </div>
                  )}
                </td>

                <td
                  style={{
                    ...S.td,
                    maxWidth: 220,
                    whiteSpace: "nowrap",
                    overflow: "hidden",
                    textOverflow: "ellipsis",
                  }}
                >
                  {o.message}
                </td>

                <td style={S.td}>
                  <Badge statut={o.statut} />
                  {o.demande?.statut === "terminee" && (
                    <div style={{ marginTop: 5 }}>
                      <Badge statut="terminee" />
                    </div>
                  )}
                </td>

                <td style={S.td}>
                  {o.statut === "en_attente" && (
                    <button
                      style={{
                        ...S.btn("danger"),
                        padding: "5px 12px",
                        fontSize: 12,
                      }}
                      onClick={() => del(o.id)}
                    >
                      Retirer
                    </button>
                  )}

                  {o.statut === "negociation" && (
                    <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
                      <button
                        style={{
                          ...S.btn("success"),
                          padding: "5px 10px",
                          fontSize: 12,
                        }}
                        onClick={() => changeStatus(o.id, "acceptee")}
                      >
                        Accepter
                      </button>

                      <button
                        style={{
                          ...S.btn("primary"),
                          padding: "5px 10px",
                          fontSize: 12,
                        }}
                        onClick={() => openNegotiation(o)}
                      >
                        Négocier
                      </button>

                      <button
                        style={{
                          ...S.btn("danger"),
                          padding: "5px 10px",
                          fontSize: 12,
                        }}
                        onClick={() => changeStatus(o.id, "refusee")}
                      >
                        Refuser
                      </button>
                    </div>
                  )}

                  {o.statut === "acceptee" &&
                    o.demande?.statut === "en_cours" && (
                      <button
                        style={{
                          ...S.btn("success"),
                          padding: "5px 10px",
                          fontSize: 12,
                        }}
                        onClick={() => terminerPrestation(o.demande_id)}
                      >
                        ✓ Terminer la prestation
                      </button>
                    )}
                </td>
              </tr>
            ))}

            {offres.length === 0 && (
              <tr>
                <td
                  colSpan={5}
                  style={{ ...S.td, textAlign: "center", color: "#94a3b8" }}
                >
                  Aucune offre soumise.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      {selected && (
        <div style={S.modal} onClick={() => !sending && setSelected(null)}>
          <div style={S.modalBox} onClick={(e) => e.stopPropagation()}>
            <h3 style={{ marginTop: 0, marginBottom: 8 }}>
              Proposer un nouveau prix
            </h3>

            <p
              style={{ color: "var(--text-2)", fontSize: 13, marginBottom: 18 }}
            >
              Prix proposé par le client : {fmt(selected.counter_devis)}
            </p>

            <form onSubmit={submitNegotiation}>
              <label
                style={{
                  display: "block",
                  fontSize: 13,
                  fontWeight: 600,
                  marginBottom: 7,
                }}
              >
                Votre nouveau devis
              </label>
              <input
                type="number"
                min="1"
                step="0.01"
                required
                value={form.devis}
                onChange={(e) =>
                  setForm((f) => ({ ...f, devis: e.target.value }))
                }
                style={S.input}
                placeholder="Montant en DH"
              />

              <label
                style={{
                  display: "block",
                  fontSize: 13,
                  fontWeight: 600,
                  marginBottom: 7,
                }}
              >
                Message
              </label>
              <textarea
                required
                maxLength={1000}
                value={form.message}
                onChange={(e) =>
                  setForm((f) => ({ ...f, message: e.target.value }))
                }
                style={{ ...S.input, minHeight: 90, resize: "vertical" }}
                placeholder="Expliquez votre nouvelle proposition..."
              />

              {error && (
                <p style={{ color: "var(--error)", fontSize: 13 }}>{error}</p>
              )}

              <div
                style={{
                  display: "flex",
                  justifyContent: "flex-end",
                  gap: 8,
                  marginTop: 12,
                }}
              >
                <button
                  type="button"
                  style={S.btn("sm")}
                  disabled={sending}
                  onClick={() => setSelected(null)}
                >
                  Annuler
                </button>

                <button
                  type="submit"
                  style={S.btn("primary")}
                  disabled={sending}
                >
                  {sending ? "Envoi..." : "Envoyer la proposition"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </>
  );
}

function MonProfil({ profile, categories, onSaved }) {
  const navigate = useNavigate();
  const [me] = useState(() => user() || {});
  const [form, setForm] = useState({
    category_id: profile?.category_id || "",
    bio: profile?.bio || "",
    availability: profile?.availability ?? true,
  });
  const [stats, setStats] = useState(null);
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState("");
  const [menuOpen, setMenuOpen] = useState(false);
  const [editing, setEditing] = useState(false);
  const set = (k, v) => setForm((f) => ({ ...f, [k]: v }));

  // profile loads async — sync the form when it arrives
  useEffect(() => {
    if (profile) {
      setForm({
        category_id: profile.category_id || "",
        bio: profile.bio || "",
        availability: profile.availability ?? true,
      });
    }
  }, [profile]);

  useEffect(() => {
    if (!me.id) return;
    api
      .get(`/api/prestataires/${me.id}/stats`)
      .then((r) => setStats(r.data))
      .catch(() => {});
  }, [me.id]);

  const save = async () => {
    setError("");
    setSaved(false);
    try {
      await api.put("/api/prestataires/profile", form);
      setSaved(true);
      onSaved && onSaved();
    } catch (e) {
      setError(e.response?.data?.message || "Erreur.");
    }
  };

  const deleteAccount = async () => {
    setMenuOpen(false);
    if (
      !window.confirm(
        "Supprimer définitivement votre compte ?\nToutes vos données (offres, avis, profil) seront effacées. Cette action est irréversible.",
      )
    )
      return;
    try {
      await api.delete("/api/user");
      localStorage.clear();
      navigate("/login", { replace: true });
    } catch (e) {
      alert(
        e.response?.data?.message || "Erreur lors de la suppression du compte.",
      );
    }
  };

  const initials =
    me.name
      ?.split(" ")
      .map((w) => w[0])
      .join("")
      .toUpperCase()
      .slice(0, 2) || "?";
  const categoryName =
    categories.find((c) => c.id === Number(form.category_id))?.nom ||
    profile?.category?.nom;
  const memberSince = stats?.member_since || me.created_at;
  const rating = stats?.note;

  const contactRow = (label, value) => (
    <div
      style={{
        display: "flex",
        justifyContent: "space-between",
        alignItems: "center",
        padding: "9px 0",
        borderBottom: "1px solid #f8fafc",
        gap: 12,
      }}
    >
      <span
        style={{
          fontSize: 12,
          color: "#94a3b8",
          fontWeight: 500,
          flexShrink: 0,
        }}
      >
        {label}
      </span>
      <span
        style={{
          fontSize: 13,
          color: "#0f172a",
          fontWeight: 500,
          textAlign: "right",
          overflow: "hidden",
          textOverflow: "ellipsis",
          whiteSpace: "nowrap",
        }}
      >
        {value || "—"}
      </span>
    </div>
  );

  const menuItemStyle = {
    display: "flex",
    alignItems: "center",
    gap: 9,
    padding: "11px 16px",
    fontSize: 13,
    fontWeight: 500,
    color: "#1e293b",
    cursor: "pointer",
    transition: "background 0.12s",
  };

  return (
    <>
      {!profile && (
        <div style={{ ...S.card, marginBottom: 16 }}>
          Sélectionnez votre métier pour recevoir les demandes des clients.
          <button style={{ ...S.btn(), marginLeft: 12 }} onClick={() => setEditing(true)}>
            Choisir mon métier
          </button>
        </div>
      )}
      {/* ── Actions (⋮) ── */}
      <div
        style={{
          display: "flex",
          justifyContent: "flex-end",
          marginBottom: 12,
          position: "relative",
        }}
      >
        <button
          onClick={() => setMenuOpen((v) => !v)}
          title="Options du profil"
          style={{
            width: 36,
            height: 36,
            borderRadius: 8,
            cursor: "pointer",
            background: menuOpen ? "#eff6ff" : "#fff",
            border: `1px solid ${menuOpen ? "#bfdbfe" : "#e2e8f0"}`,
            fontSize: 18,
            fontWeight: 700,
            color: "#475569",
            lineHeight: 1,
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
          }}
        >
          ⋮
        </button>

        {menuOpen && (
          <div
            style={{
              position: "absolute",
              top: 42,
              right: 0,
              zIndex: 100,
              background: "#fff",
              borderRadius: 10,
              minWidth: 220,
              overflow: "hidden",
              border: "1px solid #eef0f6",
              boxShadow: "0 10px 34px rgba(15,23,42,0.16)",
            }}
          >
            <div
              style={menuItemStyle}
              onMouseEnter={(e) =>
                (e.currentTarget.style.background = "#f8fafc")
              }
              onMouseLeave={(e) => (e.currentTarget.style.background = "")}
              onClick={() => {
                setEditing(true);
                setMenuOpen(false);
              }}
            >
              ✎ Modifier le profil
            </div>
            <div
              style={{
                ...menuItemStyle,
                color: "#dc2626",
                borderTop: "1px solid #f8fafc",
              }}
              onMouseEnter={(e) =>
                (e.currentTarget.style.background = "#fef2f2")
              }
              onMouseLeave={(e) => (e.currentTarget.style.background = "")}
              onClick={deleteAccount}
            >
              🗑 Supprimer le compte
            </div>
          </div>
        )}
      </div>

      <div
        style={{
          display: "grid",
          gridTemplateColumns: "330px 1fr",
          gap: 14,
          alignItems: "start",
        }}
      >
        {/* ── Identity card ── */}
        <div style={{ ...S.card, padding: 0, overflow: "hidden" }}>
          <div
            style={{
              height: 80,
              background: "linear-gradient(135deg, #0f172a 0%, #1d4ed8 100%)",
            }}
          />
          <div style={{ padding: "0 20px 20px" }}>
            {me.avatar ? (
              <img
                src={me.avatar}
                alt={me.name}
                style={{
                  width: 64,
                  height: 64,
                  borderRadius: 16,
                  objectFit: "cover",
                  border: "3px solid #fff",
                  marginTop: -32,
                  boxShadow: "0 2px 8px rgba(15,23,42,0.15)",
                }}
              />
            ) : (
              <div
                style={{
                  width: 64,
                  height: 64,
                  borderRadius: 16,
                  background: "#0d9488",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  fontSize: 22,
                  fontWeight: 700,
                  color: "#fff",
                  border: "3px solid #fff",
                  marginTop: -32,
                  boxShadow: "0 2px 8px rgba(15,23,42,0.15)",
                }}
              >
                {initials}
              </div>
            )}

            <div
              style={{
                fontSize: 17,
                fontWeight: 800,
                color: "#0f172a",
                marginTop: 10,
                letterSpacing: "-0.3px",
              }}
            >
              {me.name}
            </div>
            <div style={{ fontSize: 12.5, color: "#64748b", marginTop: 2 }}>
              {categoryName || "Catégorie non définie"}
            </div>

            <div
              style={{
                display: "flex",
                gap: 6,
                marginTop: 12,
                flexWrap: "wrap",
              }}
            >
              <span
                style={{
                  padding: "3px 10px",
                  fontSize: 11.5,
                  borderRadius: 20,
                  fontWeight: 600,
                  background: form.availability ? "#d1fae5" : "#f1f5f9",
                  color: form.availability ? "#059669" : "#94a3b8",
                }}
              >
                {form.availability ? "● Disponible" : "○ Indisponible"}
              </span>
              {rating && (
                <span
                  style={{
                    padding: "3px 10px",
                    fontSize: 11.5,
                    borderRadius: 20,
                    fontWeight: 600,
                    background: "#fef9c3",
                    color: "#a16207",
                  }}
                >
                  ★ {rating} / 5
                </span>
              )}
            </div>

            <div style={{ marginTop: 14 }}>
              {contactRow("E-mail", me.email)}
              {contactRow("Téléphone", me.phone)}
              {contactRow(
                "Membre depuis",
                memberSince ? fmtDate(memberSince) : null,
              )}
              {contactRow("Avis reçus", stats ? `${stats.avis_count}` : null)}
            </div>

            {/* mini stats */}
            <div
              style={{
                display: "grid",
                gridTemplateColumns: "1fr 1fr",
                gap: 8,
                marginTop: 14,
              }}
            >
              {[
                {
                  label: "Missions terminées",
                  val: stats?.missions_terminees ?? "—",
                  color: "#2563eb",
                },
                {
                  label: "Offres envoyées",
                  val: stats?.offres_total ?? "—",
                  color: "#0d9488",
                },
                {
                  label: "Offres acceptées",
                  val: stats?.offres_acceptees ?? "—",
                  color: "#10b981",
                },
                {
                  label: "Taux de réussite",
                  val: stats ? `${stats.taux_acceptation}%` : "—",
                  color: "#f59e0b",
                },
              ].map((t) => (
                <div
                  key={t.label}
                  style={{
                    background: "#f8fafc",
                    borderRadius: 10,
                    padding: "10px 12px",
                  }}
                >
                  <div
                    style={{
                      fontSize: 17,
                      fontWeight: 800,
                      color: t.color,
                      letterSpacing: "-0.4px",
                    }}
                  >
                    {t.val}
                  </div>
                  <div
                    style={{
                      fontSize: 10.5,
                      color: "#94a3b8",
                      marginTop: 2,
                      fontWeight: 500,
                    }}
                  >
                    {t.label}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* ── Right column : à propos + edit form ── */}
        <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
          <div style={S.card}>
            <div style={{ ...S.sectionHeader, marginBottom: 10 }}>
              <span style={S.sectionTitle}>À propos</span>
            </div>
            <p
              style={{
                fontSize: 13.5,
                color: form.bio ? "#475569" : "#cbd5e1",
                lineHeight: 1.65,
                margin: 0,
              }}
            >
              {form.bio ||
                "Aucune description pour le moment — utilisez le menu ⋮ en haut à droite pour vous présenter aux clients."}
            </p>
          </div>

          {editing && (
            <div style={S.card}>
              <div style={{ ...S.sectionHeader, marginBottom: 14 }}>
                <span style={S.sectionTitle}>Modifier mon profil</span>
                <button
                  style={S.btn("ghost")}
                  onClick={() => {
                    setEditing(false);
                    setSaved(false);
                    setError("");
                  }}
                >
                  Fermer
                </button>
              </div>
              {error && <div style={S.alert("error")}>{error}</div>}
              {saved && (
                <div style={S.alert("success")}>
                  Profil mis à jour avec succès.
                </div>
              )}

              <label style={S.label}>Catégorie de service *</label>
              <select
                style={S.input}
                value={form.category_id}
                onChange={(e) => set("category_id", e.target.value)}
              >
                <option value="">-- Choisir --</option>
                {categories.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.nom}
                  </option>
                ))}
              </select>

              <label style={S.label}>Présentation (bio)</label>
              <textarea
                style={{ ...S.input, minHeight: 110, resize: "vertical" }}
                value={form.bio}
                onChange={(e) => set("bio", e.target.value)}
                placeholder="Ex : Plombier certifié avec 8 ans d'expérience. Interventions rapides, devis gratuit, travail garanti..."
              />

              <label style={S.label}>Disponibilité</label>
              <div style={{ display: "flex", gap: 10, marginBottom: 16 }}>
                {[true, false].map((v) => (
                  <label
                    key={String(v)}
                    style={{
                      flex: 1,
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "center",
                      gap: 7,
                      padding: "10px 12px",
                      borderRadius: 8,
                      cursor: "pointer",
                      fontSize: 13,
                      fontWeight: 600,
                      border: `1.5px solid ${form.availability === v ? (v ? "#10b981" : "#ef4444") : "#e2e8f0"}`,
                      background:
                        form.availability === v
                          ? v
                            ? "#ecfdf5"
                            : "#fef2f2"
                          : "#fff",
                      color:
                        form.availability === v
                          ? v
                            ? "#059669"
                            : "#dc2626"
                          : "#64748b",
                      transition: "all 0.15s",
                    }}
                  >
                    <input
                      type="radio"
                      style={{ display: "none" }}
                      checked={form.availability === v}
                      onChange={() => set("availability", v)}
                    />
                    {v ? "● Disponible" : "○ Indisponible"}
                  </label>
                ))}
              </div>

              <button
                style={{ ...S.btn(), padding: "10px 22px" }}
                onClick={save}
              >
                Enregistrer les modifications
              </button>
            </div>
          )}
        </div>
      </div>

      {/* ── Note globale ── */}
      <div style={{ ...S.card, marginTop: 14 }}>
        <div style={{ ...S.sectionHeader, marginBottom: 12 }}>
          <span style={S.sectionTitle}>Note globale</span>
          {stats?.avis_count > 0 && (
            <span style={{ fontSize: 12, color: "#94a3b8" }}>
              {stats.avis_count} avis client{stats.avis_count > 1 ? "s" : ""}
            </span>
          )}
        </div>
        {stats?.note ? (
          <div style={{ display: "flex", alignItems: "center", gap: 18 }}>
            <span
              style={{
                fontSize: 44,
                fontWeight: 800,
                color: "#f59e0b",
                letterSpacing: "-1px",
                lineHeight: 1,
              }}
            >
              {Number(stats.note).toFixed(1)}
            </span>
            <div>
              <StarRating value={Math.round(stats.note)} />
              <span style={{ fontSize: 12.5, color: "#64748b" }}>
                Basée sur {stats.avis_count} évaluation
                {stats.avis_count > 1 ? "s" : ""} client
              </span>
            </div>
          </div>
        ) : (
          <p style={{ fontSize: 13, color: "#cbd5e1", margin: 0 }}>
            Pas encore de note — elle apparaîtra ici après vos premières
            missions évaluées.
          </p>
        )}
      </div>
    </>
  );
}

function MesEvaluations({ avis }) {
  const avg = avis.length
    ? (avis.reduce((s, a) => s + a.note, 0) / avis.length).toFixed(1)
    : null;
  return (
    <>
      <div style={{ ...S.sectionHeader, marginBottom: 18 }}>
        <span style={S.sectionTitle}>Mes évaluations</span>
      </div>
      {avg && (
        <div
          style={{
            ...S.card,
            marginBottom: 16,
            display: "inline-flex",
            gap: 12,
            alignItems: "center",
          }}
        >
          <span style={{ fontSize: 36, fontWeight: 800, color: "#f59e0b" }}>
            {avg}
          </span>
          <div>
            <StarRating value={Math.round(avg)} />
            <span style={{ fontSize: 13, color: "#64748b" }}>
              {avis.length} avis
            </span>
          </div>
        </div>
      )}
      <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
        {avis.map((a) => (
          <div key={a.id} style={S.card}>
            <StarRating value={a.note} />
            <p style={{ margin: "6px 0 4px", fontSize: 14, color: "#1e293b" }}>
              {a.commentaire || (
                <em style={{ color: "#94a3b8" }}>Pas de commentaire</em>
              )}
            </p>
            <span style={{ fontSize: 12, color: "#94a3b8" }}>
              {fmtDate(a.created_at)}
            </span>
          </div>
        ))}
        {avis.length === 0 && (
          <p style={{ color: "#94a3b8", fontSize: 14 }}>
            Aucune évaluation pour l'instant.
          </p>
        )}
      </div>
    </>
  );
}

function ClientCompte({ demandes, offres }) {
  const navigate = useNavigate();
  const [me, setMe] = useState(() => user() || {});
  const [menuOpen, setMenuOpen] = useState(false);
  const [editing, setEditing] = useState(false);
  const [profileForm, setProfileForm] = useState({ name: "", phone: "" });
  const [pwForm, setPwForm] = useState({
    current_password: "",
    new_password: "",
    new_password_confirmation: "",
  });
  const [profileMsg, setProfileMsg] = useState(null);
  const [pwMsg, setPwMsg] = useState(null);

  // refresh from the server — localStorage can miss fields like created_at (Google login)
  useEffect(() => {
    api
      .get("/api/me")
      .then((r) => {
        const fresh = r.data?.user || r.data;
        if (fresh?.id) {
          setMe(fresh);
          localStorage.setItem("user", JSON.stringify(fresh));
        }
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    setProfileForm({ name: me.name || "", phone: me.phone || "" });
  }, [me]);

  const saveProfile = async () => {
    setProfileMsg(null);
    try {
      const res = await api.put("/api/user/profile", profileForm);
      const updated = { ...me, ...res.data };
      setMe(updated);
      localStorage.setItem("user", JSON.stringify(updated));
      setProfileMsg({ type: "success", text: "Informations mises à jour." });
    } catch (e) {
      setProfileMsg({
        type: "error",
        text: e.response?.data?.message || "Erreur.",
      });
    }
  };

  const savePassword = async () => {
    setPwMsg(null);
    try {
      await api.put("/api/user/password", pwForm);
      setPwForm({
        current_password: "",
        new_password: "",
        new_password_confirmation: "",
      });
      setPwMsg({ type: "success", text: "Mot de passe mis à jour." });
    } catch (e) {
      const errors = e.response?.data?.errors;
      const msg = errors
        ? Object.values(errors).flat().join(" ")
        : e.response?.data?.message || "Erreur.";
      setPwMsg({ type: "error", text: msg });
    }
  };

  const deleteAccount = async () => {
    setMenuOpen(false);
    if (
      !window.confirm(
        "Supprimer définitivement votre compte ?\nToutes vos données (demandes, avis) seront effacées. Cette action est irréversible.",
      )
    )
      return;
    try {
      await api.delete("/api/user");
      localStorage.clear();
      navigate("/login", { replace: true });
    } catch (e) {
      alert(
        e.response?.data?.message || "Erreur lors de la suppression du compte.",
      );
    }
  };

  const initials =
    me.name
      ?.split(" ")
      .map((w) => w[0])
      .join("")
      .toUpperCase()
      .slice(0, 2) || "?";
  const total = demandes.length;
  const actives = demandes.filter((d) =>
    ["ouverte", "en_cours"].includes(d.statut),
  ).length;
  const terminees = demandes.filter((d) => d.statut === "terminee").length;

  const contactRow = (label, value) => (
    <div
      style={{
        display: "flex",
        justifyContent: "space-between",
        alignItems: "center",
        padding: "9px 0",
        borderBottom: "1px solid #f8fafc",
        gap: 12,
      }}
    >
      <span
        style={{
          fontSize: 12,
          color: "#94a3b8",
          fontWeight: 500,
          flexShrink: 0,
        }}
      >
        {label}
      </span>
      <span
        style={{
          fontSize: 13,
          color: "#0f172a",
          fontWeight: 500,
          textAlign: "right",
          overflow: "hidden",
          textOverflow: "ellipsis",
          whiteSpace: "nowrap",
        }}
      >
        {value || "—"}
      </span>
    </div>
  );

  const menuItemStyle = {
    display: "flex",
    alignItems: "center",
    gap: 9,
    padding: "11px 16px",
    fontSize: 13,
    fontWeight: 500,
    color: "#1e293b",
    cursor: "pointer",
    transition: "background 0.12s",
  };

  return (
    <>
      {/* ── Actions (⋮) ── */}
      <div
        style={{
          display: "flex",
          justifyContent: "flex-end",
          marginBottom: 12,
          position: "relative",
        }}
      >
        <button
          onClick={() => setMenuOpen((v) => !v)}
          title="Options du compte"
          style={{
            width: 36,
            height: 36,
            borderRadius: 8,
            cursor: "pointer",
            background: menuOpen ? "#eff6ff" : "#fff",
            border: `1px solid ${menuOpen ? "#bfdbfe" : "#e2e8f0"}`,
            fontSize: 18,
            fontWeight: 700,
            color: "#475569",
            lineHeight: 1,
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
          }}
        >
          ⋮
        </button>

        {menuOpen && (
          <div
            style={{
              position: "absolute",
              top: 42,
              right: 0,
              zIndex: 100,
              background: "#fff",
              borderRadius: 10,
              minWidth: 220,
              overflow: "hidden",
              border: "1px solid #eef0f6",
              boxShadow: "0 10px 34px rgba(15,23,42,0.16)",
            }}
          >
            <div
              style={menuItemStyle}
              onMouseEnter={(e) =>
                (e.currentTarget.style.background = "#f8fafc")
              }
              onMouseLeave={(e) => (e.currentTarget.style.background = "")}
              onClick={() => {
                setEditing(true);
                setMenuOpen(false);
              }}
            >
              ✎ Modifier mes informations
            </div>
            <div
              style={{
                ...menuItemStyle,
                color: "#dc2626",
                borderTop: "1px solid #f8fafc",
              }}
              onMouseEnter={(e) =>
                (e.currentTarget.style.background = "#fef2f2")
              }
              onMouseLeave={(e) => (e.currentTarget.style.background = "")}
              onClick={deleteAccount}
            >
              🗑 Supprimer le compte
            </div>
          </div>
        )}
      </div>

      <div
        style={{
          display: "grid",
          gridTemplateColumns: "330px 1fr",
          gap: 14,
          alignItems: "start",
        }}
      >
        {/* ── Identity card ── */}
        <div style={{ ...S.card, padding: 0, overflow: "hidden" }}>
          <div
            style={{
              height: 80,
              background: "linear-gradient(135deg, #0f172a 0%, #2563eb 100%)",
            }}
          />
          <div style={{ padding: "0 20px 20px" }}>
            {me.avatar ? (
              <img
                src={me.avatar}
                alt={me.name}
                style={{
                  width: 64,
                  height: 64,
                  borderRadius: 16,
                  objectFit: "cover",
                  border: "3px solid #fff",
                  marginTop: -32,
                  boxShadow: "0 2px 8px rgba(15,23,42,0.15)",
                }}
              />
            ) : (
              <div
                style={{
                  width: 64,
                  height: 64,
                  borderRadius: 16,
                  background: "#2563eb",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  fontSize: 22,
                  fontWeight: 700,
                  color: "#fff",
                  border: "3px solid #fff",
                  marginTop: -32,
                  boxShadow: "0 2px 8px rgba(15,23,42,0.15)",
                }}
              >
                {initials}
              </div>
            )}

            <div
              style={{
                fontSize: 17,
                fontWeight: 800,
                color: "#0f172a",
                marginTop: 10,
                letterSpacing: "-0.3px",
              }}
            >
              {me.name}
            </div>
            <div style={{ fontSize: 12.5, color: "#64748b", marginTop: 2 }}>
              Client
            </div>

            <div style={{ marginTop: 14 }}>
              {contactRow("E-mail", me.email)}
              {contactRow("Téléphone", me.phone)}
              {contactRow(
                "Membre depuis",
                me.created_at ? fmtDate(me.created_at) : null,
              )}
            </div>

            {/* mini stats */}
            <div
              style={{
                display: "grid",
                gridTemplateColumns: "1fr 1fr",
                gap: 8,
                marginTop: 14,
              }}
            >
              {[
                { label: "Demandes publiées", val: total, color: "#2563eb" },
                { label: "En cours", val: actives, color: "#f59e0b" },
                {
                  label: "Missions terminées",
                  val: terminees,
                  color: "#10b981",
                },
                {
                  label: "Offres reçues",
                  val: offres.length,
                  color: "#8b5cf6",
                },
              ].map((t) => (
                <div
                  key={t.label}
                  style={{
                    background: "#f8fafc",
                    borderRadius: 10,
                    padding: "10px 12px",
                  }}
                >
                  <div
                    style={{
                      fontSize: 17,
                      fontWeight: 800,
                      color: t.color,
                      letterSpacing: "-0.4px",
                    }}
                  >
                    {t.val}
                  </div>
                  <div
                    style={{
                      fontSize: 10.5,
                      color: "#94a3b8",
                      marginTop: 2,
                      fontWeight: 500,
                    }}
                  >
                    {t.label}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* ── Right column ── */}
        <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
          {!editing && (
            <div style={S.card}>
              <div style={{ ...S.sectionHeader, marginBottom: 12 }}>
                <span style={S.sectionTitle}>Activité récente</span>
                <span style={{ fontSize: 12, color: "#94a3b8" }}>
                  {total} demande{total !== 1 ? "s" : ""}
                </span>
              </div>
              {demandes.length === 0 && (
                <div style={{ ...S.emptyState, padding: "28px 16px" }}>
                  Aucune demande pour l'instant — publiez-en une depuis
                  l'accueil.
                </div>
              )}
              {demandes.slice(0, 6).map((d, i) => (
                <div
                  key={d.id}
                  style={{
                    display: "flex",
                    justifyContent: "space-between",
                    alignItems: "center",
                    padding: "10px 0",
                    borderBottom:
                      i < Math.min(demandes.length, 6) - 1
                        ? "1px solid #f8fafc"
                        : "none",
                  }}
                >
                  <div
                    style={{ display: "flex", gap: 10, alignItems: "center" }}
                  >
                    <div
                      style={{
                        width: 7,
                        height: 7,
                        borderRadius: "50%",
                        flexShrink: 0,
                        background: STATUT_LABEL[d.statut]?.color || "#94a3b8",
                      }}
                    />
                    <div>
                      <div
                        style={{
                          fontSize: 13,
                          fontWeight: 600,
                          color: "#0f172a",
                        }}
                      >
                        {d.title}
                      </div>
                      <div style={{ fontSize: 11, color: "#94a3b8" }}>
                        {fmtDate(d.date_souhaitee)} · {d.offres?.length ?? 0}{" "}
                        devis reçu{(d.offres?.length ?? 0) !== 1 ? "s" : ""}
                      </div>
                    </div>
                  </div>
                  <Badge statut={d.statut} />
                </div>
              ))}
            </div>
          )}

          {editing && (
            <>
              <div style={S.card}>
                <div style={{ ...S.sectionHeader, marginBottom: 14 }}>
                  <span style={S.sectionTitle}>Informations personnelles</span>
                  <button
                    style={S.btn("ghost")}
                    onClick={() => {
                      setEditing(false);
                      setProfileMsg(null);
                      setPwMsg(null);
                    }}
                  >
                    Fermer
                  </button>
                </div>
                {profileMsg && (
                  <div style={S.alert(profileMsg.type)}>{profileMsg.text}</div>
                )}
                <label style={S.label}>Nom complet</label>
                <input
                  style={S.input}
                  value={profileForm.name}
                  onChange={(e) =>
                    setProfileForm((f) => ({ ...f, name: e.target.value }))
                  }
                  placeholder="Votre nom"
                />
                <label style={S.label}>Téléphone</label>
                <input
                  style={S.input}
                  value={profileForm.phone}
                  onChange={(e) =>
                    setProfileForm((f) => ({ ...f, phone: e.target.value }))
                  }
                  placeholder="06..."
                />
                <button style={S.btn()} onClick={saveProfile}>
                  Enregistrer
                </button>
              </div>

              <div style={S.card}>
                <div style={{ ...S.sectionHeader, marginBottom: 14 }}>
                  <span style={S.sectionTitle}>Changer le mot de passe</span>
                </div>
                {pwMsg && <div style={S.alert(pwMsg.type)}>{pwMsg.text}</div>}
                <label style={S.label}>Mot de passe actuel</label>
                <input
                  style={S.input}
                  type="password"
                  value={pwForm.current_password}
                  onChange={(e) =>
                    setPwForm((f) => ({
                      ...f,
                      current_password: e.target.value,
                    }))
                  }
                  placeholder="••••••••"
                />
                <label style={S.label}>Nouveau mot de passe</label>
                <input
                  style={S.input}
                  type="password"
                  value={pwForm.new_password}
                  onChange={(e) =>
                    setPwForm((f) => ({ ...f, new_password: e.target.value }))
                  }
                  placeholder="Min. 8 caractères"
                />
                <label style={S.label}>Confirmer le nouveau mot de passe</label>
                <input
                  style={S.input}
                  type="password"
                  value={pwForm.new_password_confirmation}
                  onChange={(e) =>
                    setPwForm((f) => ({
                      ...f,
                      new_password_confirmation: e.target.value,
                    }))
                  }
                  placeholder="••••••••"
                />
                <button style={S.btn()} onClick={savePassword}>
                  Mettre à jour
                </button>
              </div>
            </>
          )}
        </div>
      </div>
    </>
  );
}

function MonCompte() {
  const [profileForm, setProfileForm] = useState(() => {
    const u = JSON.parse(localStorage.getItem("user") || "{}");
    return { name: u.name || "", phone: u.phone || "" };
  });
  const [pwForm, setPwForm] = useState({
    current_password: "",
    new_password: "",
    new_password_confirmation: "",
  });
  const [profileMsg, setProfileMsg] = useState(null);
  const [pwMsg, setPwMsg] = useState(null);

  const saveProfile = async () => {
    setProfileMsg(null);
    try {
      const res = await api.put("/api/user/profile", profileForm);
      const updated = {
        ...JSON.parse(localStorage.getItem("user") || "{}"),
        ...res.data,
      };
      localStorage.setItem("user", JSON.stringify(updated));
      setProfileMsg({ type: "success", text: "Profil mis à jour." });
    } catch (e) {
      setProfileMsg({
        type: "error",
        text: e.response?.data?.message || "Erreur.",
      });
    }
  };

  const savePassword = async () => {
    setPwMsg(null);
    try {
      await api.put("/api/user/password", pwForm);
      setPwForm({
        current_password: "",
        new_password: "",
        new_password_confirmation: "",
      });
      setPwMsg({ type: "success", text: "Mot de passe mis à jour." });
    } catch (e) {
      const errors = e.response?.data?.errors;
      const msg = errors
        ? Object.values(errors).flat().join(" ")
        : e.response?.data?.message || "Erreur.";
      setPwMsg({ type: "error", text: msg });
    }
  };

  return (
    <>
      <h2 style={{ ...S.title, marginBottom: 24 }}>Mon compte</h2>
      <div
        style={{
          display: "grid",
          gridTemplateColumns: "1fr 1fr",
          gap: 20,
          maxWidth: 800,
        }}
      >
        <div style={S.card}>
          <h3 style={{ marginBottom: 16, fontSize: 15, color: "#0d1e3a" }}>
            Informations personnelles
          </h3>
          {profileMsg && (
            <div style={S.alert(profileMsg.type)}>{profileMsg.text}</div>
          )}
          <label style={S.label}>Nom complet</label>
          <input
            style={S.input}
            value={profileForm.name}
            onChange={(e) =>
              setProfileForm((f) => ({ ...f, name: e.target.value }))
            }
            placeholder="Votre nom"
          />
          <label style={S.label}>Téléphone</label>
          <input
            style={S.input}
            value={profileForm.phone}
            onChange={(e) =>
              setProfileForm((f) => ({ ...f, phone: e.target.value }))
            }
            placeholder="+213..."
          />
          <button style={S.btn()} onClick={saveProfile}>
            Enregistrer
          </button>
        </div>

        <div style={S.card}>
          <h3 style={{ marginBottom: 16, fontSize: 15, color: "#0d1e3a" }}>
            Changer le mot de passe
          </h3>
          {pwMsg && <div style={S.alert(pwMsg.type)}>{pwMsg.text}</div>}
          <label style={S.label}>Mot de passe actuel</label>
          <input
            style={S.input}
            type="password"
            value={pwForm.current_password}
            onChange={(e) =>
              setPwForm((f) => ({ ...f, current_password: e.target.value }))
            }
            placeholder="••••••••"
          />
          <label style={S.label}>Nouveau mot de passe</label>
          <input
            style={S.input}
            type="password"
            value={pwForm.new_password}
            onChange={(e) =>
              setPwForm((f) => ({ ...f, new_password: e.target.value }))
            }
            placeholder="Min. 8 caractères"
          />
          <label style={S.label}>Confirmer le nouveau mot de passe</label>
          <input
            style={S.input}
            type="password"
            value={pwForm.new_password_confirmation}
            onChange={(e) =>
              setPwForm((f) => ({
                ...f,
                new_password_confirmation: e.target.value,
              }))
            }
            placeholder="••••••••"
          />
          <button style={S.btn()} onClick={savePassword}>
            Mettre à jour
          </button>
        </div>
      </div>
    </>
  );
}

/* ════════════════════════════════════════════════════════════════
   NOTIFICATIONS PANEL
═════════════════════════════════════════════════════════════════*/

function NotificationsPanel({ onClose }) {
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api
      .get("/api/notifications")
      .then((r) => setItems(r.data || []))
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  const TYPE_ICON = {
    new_offre: "📩",
    offre_acceptee: "✅",
    offre_refusee: "❌",
    offre_negociation: "💬",
    new_demande: "📋",
    demande_directe: "📌",
    announcement: "📢",
    new_message: "📨",
    offre_revisee: "🔄",
  };

  return (
    <div
      style={{
        position: "absolute",
        top: 56,
        right: 0,
        width: 360,
        background: "#fff",
        borderRadius: 14,
        boxShadow: "0 8px 30px rgba(0,0,0,0.15)",
        zIndex: 200,
        overflow: "hidden",
      }}
    >
      <div
        style={{
          padding: "16px 20px",
          borderBottom: "1px solid #f1f5f9",
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
        }}
      >
        <span style={{ fontWeight: 700, fontSize: 14, color: "#0d1e3a" }}>
          Notifications
        </span>
        <button
          style={{
            background: "none",
            border: "none",
            cursor: "pointer",
            fontSize: 18,
            color: "#94a3b8",
          }}
          onClick={onClose}
        >
          ×
        </button>
      </div>
      <div style={{ maxHeight: 380, overflowY: "auto" }}>
        {loading && (
          <p style={{ padding: 20, color: "#94a3b8", fontSize: 13 }}>
            Chargement...
          </p>
        )}
        {!loading && items.length === 0 && (
          <p style={{ padding: 20, color: "#94a3b8", fontSize: 13 }}>
            Aucune notification.
          </p>
        )}
        {items.map((n, i) => (
          <div
            key={i}
            style={{
              padding: "14px 20px",
              borderBottom: "1px solid #f8fafc",
              display: "flex",
              gap: 12,
              alignItems: "flex-start",
              background: n.read
                ? "transparent"
                : "color-mix(in srgb, var(--accent) 8%, transparent)",
            }}
          >
            <span style={{ fontSize: 20, flexShrink: 0 }}>
              {TYPE_ICON[n.type] || "🔔"}
            </span>
            <div>
              <p
                style={{
                  margin: 0,
                  fontSize: 13,
                  color: "#1e293b",
                  lineHeight: 1.4,
                }}
              >
                {n.message}
              </p>
              <span style={{ fontSize: 11, color: "#94a3b8" }}>
                {new Date(n.date).toLocaleString("fr-FR")}
              </span>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

/* ════════════════════════════════════════════════════════════════
   MAIN DASHBOARD
═════════════════════════════════════════════════════════════════*/

const CLIENT_MENU = [
  { key: "feed", icon: "⊹", label: "Accueil" },
  { key: "overview", icon: "▦", label: "Tableau de bord" },
  { key: "demandes", icon: "≡", label: "Mes demandes" },
  { key: "offres", icon: "✉", label: "Offres reçues" },
  { key: "avis", icon: "★", label: "Laisser un avis" },
  { key: "messages", icon: "💬", label: "Messages" },
  { key: "compte", icon: "◎", label: "Mon compte" },
];

const PRES_MENU = [
  { key: "overview", icon: "▦", label: "Tableau de bord" },
  { key: "recues", icon: "✉", label: "Demandes reçues" },
  { key: "browse", icon: "⊕", label: "Parcourir les demandes" },
  { key: "mesoffres", icon: "↑", label: "Mes offres" },
  { key: "profil", icon: "◉", label: "Mon profil" },
  { key: "evals", icon: "★", label: "Mes évaluations" },
  { key: "messages", icon: "💬", label: "Messages" },
  { key: "compte", icon: "◎", label: "Mon compte" },
];

const ADMIN_MENU = [
  { key: "overview", icon: "▦", label: "Tableau de bord" },
  { key: "admin_users", icon: "◍", label: "Utilisateurs" },
  { key: "admin_demandes", icon: "≡", label: "Demandes" },
  { key: "admin_offres", icon: "✉", label: "Offres" },
  { key: "admin_avis", icon: "★", label: "Avis" },
  { key: "admin_categories", icon: "⊞", label: "Catégories" },
  { key: "admin_announce", icon: "📢", label: "Annonces" },
  { key: "admin_reports", icon: "⚑", label: "Signalements" },
  { key: "admin_audit", icon: "☰", label: "Journal" },
  { key: "messages", icon: "💬", label: "Mes messages" },
  { key: "compte", icon: "◎", label: "Mon compte" },
];

export default function Dashboard() {
  const navigate = useNavigate();
  const [currentUser] = useState(() => user()); // stable reference — read once on mount
  const [section, setSection] = useState(() => {
    const u = JSON.parse(localStorage.getItem("user") || "null");
    return u?.role === "client" ? "feed" : "overview";
  });
  const [showNotif, setShowNotif] = useState(false);
  const [unread, setUnread] = useState(0);
  const [notifUnread, setNotifUnread] = useState(0);
  const [messageTarget, setMessageTarget] = useState(null);
  // set when the client clicks "publier une demande" from the feed —
  // opens the form directly, optionally locked to a prestataire's category
  const [demandeIntent, setDemandeIntent] = useState(null);

  // shared data
  const [demandes, setDemandes] = useState([]);
  const [offres, setOffres] = useState([]);
  const [avis, setAvis] = useState([]);
  const [profile, setProfile] = useState(null);
  const [categories, setCategories] = useState([]);
  const loadRequestId = useRef(0);

  const loadData = useCallback(async () => {
    const requestId = ++loadRequestId.current;
    const tokenAtStart = localStorage.getItem("token");
    const userIdAtStart = currentUser?.id;
    const roleAtStart = currentUser?.role;

    const isCurrentRequest = () =>
      requestId === loadRequestId.current &&
      tokenAtStart === localStorage.getItem("token");

    try {
      const catRes = await api
        .get("/api/categories")
        .catch(() => ({ data: [] }));

      if (!isCurrentRequest()) return;

      setCategories(catRes.data?.data || catRes.data || []);

      if (roleAtStart === "client") {
        const demandesRes = await api.get("/api/demandes");

        if (!isCurrentRequest()) return;

        const raw = demandesRes.data?.data || demandesRes.data || [];

        const withOffres = await Promise.all(
          raw.map(async (d) => {
            try {
              const oRes = await api.get(`/api/demandes/${d.id}/offres`);
              return {
                ...d,
                offres: oRes.data?.data || oRes.data || [],
              };
            } catch {
              return { ...d, offres: [] };
            }
          }),
        );

        if (!isCurrentRequest()) return;

        setDemandes(withOffres);
        setOffres(withOffres.flatMap((d) => d.offres));
      }

      if (roleAtStart === "prestataire") {
        const [presRes, avisRes, offresRes] = await Promise.all([
          api
            .get(`/api/prestataires/${userIdAtStart}`)
            .catch(() => ({ data: null })),
          api
            .get(`/api/prestataires/${userIdAtStart}/avis`)
            .catch(() => ({ data: [] })),
          api.get("/api/offres/mes-offres").catch(() => ({ data: [] })),
        ]);

        if (!isCurrentRequest()) return;

        setProfile(presRes.data);
        setAvis(avisRes.data?.data || avisRes.data || []);
        setOffres(offresRes.data?.data || offresRes.data || []);
      }
    } catch (e) {
      if (!isCurrentRequest()) return;

      if (e.response?.status === 401) {
        console.error("Session expirée ou token invalide");
      } else {
        console.error("Erreur chargement Dashboard:", e);
      }
    }
  }, [currentUser]);

  useEffect(() => {
    if (!currentUser) {
      navigate("/login");
      return;
    }
    loadData();
  }, [currentUser, navigate, loadData]);

  // poll unread message + notification counts for the topbar badges
  useEffect(() => {
    const poll = () => {
      api
        .get("/api/messages/unread-count")
        .then((r) => setUnread(r.data?.count || 0))
        .catch(() => {});
      api
        .get("/api/notifications/unread-count")
        .then((r) => setNotifUnread(r.data?.count || 0))
        .catch(() => {});
    };
    poll();
    const t = setInterval(poll, 10000);
    return () => clearInterval(t);
  }, []);

  // open the notifications panel and mark everything read
  const toggleNotif = () => {
    const opening = !showNotif;
    setShowNotif(opening);
    if (opening && notifUnread > 0) {
      api.post("/api/notifications/read").catch(() => {});
      setNotifUnread(0);
    }
  };

  // jump to the messaging section, optionally opening a chat with a specific user
  const openMessages = (targetUser = null) => {
    setMessageTarget(targetUser);
    setSection("messages");
  };

  const logout = async () => {
    try {
      await api.post("/api/logout");
    } catch (error) {
      console.log("Logout API:", error.response?.status);
    } finally {
      localStorage.removeItem("token");
      localStorage.removeItem("user");
      navigate("/login", { replace: true });
    }
  };

  const handleAcceptOffre = async (id) => {
    await api.put(`/api/offres/${id}/statut`, { statut: "acceptee" });
    loadData();
  };
  const handleRefuseOffre = async (id) => {
    await api.put(`/api/offres/${id}/statut`, { statut: "refusee" });
    loadData();
  };

  if (!currentUser) return null;

  const isClient = currentUser.role === "client";
  const isAdmin = currentUser.role === "admin";
  const menu = isAdmin ? ADMIN_MENU : isClient ? CLIENT_MENU : PRES_MENU;

  const renderSection = () => {
    if (section === "messages")
      return <Messages accent={avatarColor} startWith={messageTarget} />;
    if (section === "compte")
      return isClient ? (
        <ClientCompte demandes={demandes} offres={offres} />
      ) : (
        <MonCompte />
      );
    if (isAdmin) return <AdminPanel section={section} />;
    if (isClient) {
      if (section === "feed")
        return (
          <ClientFeed
            categories={categories}
            onMessage={(p) =>
              openMessages({
                id: p.user_id,
                name: p.name,
                avatar: p.avatar,
                role: "prestataire",
              })
            }
            onNewDemande={(presta) => {
              console.log("PRESTATAIRE SELECTED:", presta);
              setDemandeIntent({
                categoryId: presta?.category_id || null,
                categoryName: presta?.category?.nom || null,
                prestataireName: presta?.name || null,
                prestataireId: presta?.user_id || null,
              });
              setSection("demandes");
            }}
          />
        );
      if (section === "overview")
        return <ClientOverview demandes={demandes} offres={offres} />;
      if (section === "demandes")
        return (
          <ClientDemandes
            demandes={demandes}
            categories={categories}
            intent={demandeIntent}
            onIntentConsumed={() => setDemandeIntent(null)}
            onCreated={loadData}
            onDeleted={(id) => setDemandes((d) => d.filter((x) => x.id !== id))}
          />
        );
      if (section === "offres")
        return (
          <ClientOffres
            demandes={demandes}
            onAccept={handleAcceptOffre}
            onRefuse={handleRefuseOffre}
            onNegotiated={loadData}
          />
        );
      if (section === "avis")
        return (
          <ClientAvis
            offres={demandes.flatMap((d) =>
              (d.offres || []).map((o) => ({ ...o, demande: d })),
            )}
          />
        );
    } else {
      if (section === "overview")
        return <PresOverview offres={offres} avis={avis} profile={profile} />;
      if (section === "recues") return <DemandesRecues onChanged={loadData} />;
      if (section === "browse")
        return <BrowseDemandes categories={categories} offres={offres} onChanged={loadData} />;
      if (section === "mesoffres")
        return (
          <MesOffres
            offres={offres}
            onChanged={loadData}
            onDeleted={(id) => {
              setOffres((o) => o.filter((x) => x.id !== id));
            }}
          />
        );
      if (section === "profil")
        return (
          <MonProfil
            profile={profile}
            categories={categories}
            onSaved={loadData}
          />
        );
      if (section === "evals") return <MesEvaluations avis={avis} />;
    }
  };

  const initials =
    currentUser.name
      ?.split(" ")
      .map((w) => w[0])
      .join("")
      .toUpperCase()
      .slice(0, 2) || "?";
  const avatarColor = isAdmin ? "#7c3aed" : isClient ? "#2563eb" : "#0d9488";
  const currentLabel =
    menu.find((m) => m.key === section)?.label || "Mon compte";

  return (
    <div style={S.layout} className={`role-${currentUser.role}`}>
      {/* ── Sidebar ── */}
      <aside style={S.sidebar}>
        <div style={S.logoWrap}>
          <div style={S.logoText}>
            Allo<span style={S.logoAccent}>Service</span>
          </div>
          <div style={S.logoSub}>
            {isAdmin
              ? "Espace admin"
              : isClient
                ? "Espace client"
                : "Espace prestataire"}
          </div>
        </div>

        <div style={S.userChip}>
          <div style={S.avatar(avatarColor)}>{initials}</div>
          <div style={{ minWidth: 0 }}>
            <div
              style={{
                fontSize: 13,
                fontWeight: 600,
                color: "#fff",
                whiteSpace: "nowrap",
                overflow: "hidden",
                textOverflow: "ellipsis",
              }}
            >
              {currentUser.name}
            </div>
            <div
              style={{
                fontSize: 11,
                color: "rgba(255,255,255,0.4)",
                marginTop: 1,
              }}
            >
              {isAdmin ? "Admin" : isClient ? "Client" : "Prestataire"}
            </div>
          </div>
        </div>

        <div
          style={{ flex: 1, overflowY: "auto", minHeight: 0, paddingBottom: 6 }}
        >
          <div style={S.navSection}>Navigation</div>
          {menu.map((m) => (
            <div
              key={m.key}
              style={S.navItem(section === m.key)}
              onClick={() => setSection(m.key)}
            >
              <span style={S.navIcon}>{m.icon}</span>
              {m.label}
            </div>
          ))}
        </div>

        <div
          style={{
            borderTop: "1px solid rgba(255,255,255,0.07)",
            padding: "12px 8px",
            flexShrink: 0,
          }}
        >
          <div
            style={{ ...S.navItem(false), color: "rgba(255,255,255,0.55)" }}
            onClick={logout}
          >
            <span style={S.navIcon}>←</span> Déconnexion
          </div>
        </div>
      </aside>

      {/* ── Main area ── */}
      <main style={S.main}>
        {/* Topbar */}
        <div style={S.topbar}>
          <div>
            <div style={S.pageTitle}>{currentLabel}</div>
          </div>
          <div
            style={{
              display: "flex",
              alignItems: "center",
              gap: 10,
              position: "relative",
            }}
          >
            <button
              onClick={() => openMessages(null)}
              title="Messages"
              style={{
                background: section === "messages" ? "#eff6ff" : "#f8fafc",
                border: `1px solid ${section === "messages" ? "#bfdbfe" : "#e2e8f0"}`,
                borderRadius: 8,
                width: 36,
                height: 36,
                cursor: "pointer",
                fontSize: 15,
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                position: "relative",
              }}
            >
              💬
              {unread > 0 && (
                <span
                  style={{
                    position: "absolute",
                    top: -5,
                    right: -5,
                    background: "#ef4444",
                    color: "#fff",
                    fontSize: 10,
                    fontWeight: 700,
                    borderRadius: 9,
                    minWidth: 17,
                    height: 17,
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    padding: "0 4px",
                    lineHeight: 1,
                  }}
                >
                  {unread}
                </span>
              )}
            </button>
            <button
              onClick={toggleNotif}
              title="Notifications"
              style={{
                background: showNotif ? "#eff6ff" : "#f8fafc",
                border: `1px solid ${showNotif ? "#bfdbfe" : "#e2e8f0"}`,
                borderRadius: 8,
                width: 36,
                height: 36,
                cursor: "pointer",
                fontSize: 15,
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                transition: "all 0.15s",
                position: "relative",
              }}
            >
              🔔
              {notifUnread > 0 && (
                <span
                  style={{
                    position: "absolute",
                    top: -5,
                    right: -5,
                    background: "#ef4444",
                    color: "#fff",
                    fontSize: 10,
                    fontWeight: 700,
                    borderRadius: 9,
                    minWidth: 17,
                    height: 17,
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    padding: "0 4px",
                    lineHeight: 1,
                  }}
                >
                  {notifUnread}
                </span>
              )}
            </button>
            {showNotif && (
              <NotificationsPanel onClose={() => setShowNotif(false)} />
            )}
            <div
              style={{
                height: 36,
                display: "flex",
                alignItems: "center",
                gap: 8,
                background: "#f8fafc",
                border: "1px solid #e2e8f0",
                borderRadius: 8,
                padding: "0 12px",
                fontSize: 13,
                color: "#374151",
              }}
            >
              <div
                style={{
                  ...S.avatar(avatarColor),
                  width: 22,
                  height: 22,
                  fontSize: 10,
                  borderRadius: 6,
                }}
              >
                {initials}
              </div>
              <span style={{ fontWeight: 500 }}>
                {currentUser.name?.split(" ")[0]}
              </span>
            </div>
          </div>
        </div>

        {/* Page content */}
        <div style={S.content} className="ds-fade" key={section}>
          {!isClient && !isAdmin && !profile && section !== "profil" && (
            <div style={{ ...S.card, marginBottom: 16 }}>
              Choisissez votre métier dans Mon profil pour recevoir les demandes publiques de votre catégorie.{' '}
              <button style={S.btn()} onClick={() => setSection("profil")}>Compléter mon profil</button>
            </div>
          )}
          {renderSection()}
        </div>
      </main>
    </div>
  );
}
