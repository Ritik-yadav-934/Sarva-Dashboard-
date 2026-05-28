import { useState, useEffect, useRef, useCallback } from "react";
import {
  AreaChart, Area, BarChart, Bar, XAxis, YAxis, CartesianGrid,
  Tooltip, ResponsiveContainer, PieChart, Pie, Cell, Legend
} from "recharts";

// ─────────────────────────────────────────────
// Constants & Config
// ─────────────────────────────────────────────

const API_URL = import.meta.env.VITE_API_URL ?? "http://localhost:8000";
const WS_URL = import.meta.env.VITE_WS_URL ?? "ws://localhost:8000/ws";

const SKU_COLORS = {
  red_roll:   "#ef4444",
  blue_roll:  "#3b82f6",
  foam_roll:  "#f59e0b",
  pallet:     "#8b5cf6",
  forklift:   "#06b6d4",
  truck:      "#10b981",
  sku_product:"#6366f1",
};

const PIE_COLORS = Object.values(SKU_COLORS);

// ─────────────────────────────────────────────
// Utility hooks
// ─────────────────────────────────────────────

function useWebSocket(url, onMessage) {
  const wsRef = useRef(null);
  const [connected, setConnected] = useState(false);

  useEffect(() => {
    const connect = () => {
      try {
        const ws = new WebSocket(url);
        wsRef.current = ws;

        ws.onopen = () => {
          setConnected(true);
          const ping = setInterval(() => {
            if (ws.readyState === WebSocket.OPEN) ws.send("ping");
          }, 15000);
          ws._pingInterval = ping;
        };

        ws.onmessage = (e) => {
          if (e.data === "pong") return;
          try { onMessage(JSON.parse(e.data)); } catch {}
        };

        ws.onclose = () => {
          setConnected(false);
          clearInterval(ws._pingInterval);
          setTimeout(connect, 3000); // Auto-reconnect
        };

        ws.onerror = () => ws.close();
      } catch {}
    };
    connect();
    return () => wsRef.current?.close();
  }, [url]);

  return connected;
}

// ─────────────────────────────────────────────
// Mock data fallback
// ─────────────────────────────────────────────

function generateMockSummary() {
  return {
    total_sku_loaded: 1247,
    sku_class_breakdown: {
      red_roll: 342,
      blue_roll: 289,
      foam_roll: 416,
      pallet: 128,
      forklift: 72,
    },
    total_sessions: 14,
    active_sessions: 2,
    completed_sessions: 12,
    avg_loading_efficiency: 89.4,
    anomaly_count: 1,
  };
}

function generateMockTimeline() {
  const now = new Date();
  return Array.from({ length: 24 }, (_, i) => {
    const t = new Date(now - (23 - i) * 30 * 60 * 1000);
    return {
      time: t.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
      red_roll: Math.floor(Math.random() * 20),
      blue_roll: Math.floor(Math.random() * 15),
      foam_roll: Math.floor(Math.random() * 25),
      total: Math.floor(Math.random() * 50 + 10),
    };
  });
}

function generateMockSessions() {
  return Array.from({ length: 8 }, (_, i) => ({
    session_uuid: `sess-${1000 + i}`,
    camera_id: `cam_0${(i % 3) + 1}`,
    start_time: new Date(Date.now() - i * 45 * 60000).toISOString(),
    duration_seconds: Math.floor(Math.random() * 3600 + 600),
    total_sku_count: Math.floor(Math.random() * 150 + 30),
    loading_efficiency: Math.floor(Math.random() * 80 + 40),
    status: i < 2 ? "active" : "completed",
    is_anomaly: i === 5,
  }));
}

// ─────────────────────────────────────────────
// Sub-components
// ─────────────────────────────────────────────

function StatCard({ title, value, sub, color, icon }) {
  return (
    <div style={{
      background: "rgba(255,255,255,0.04)",
      border: "1px solid rgba(255,255,255,0.08)",
      borderRadius: 16,
      padding: "24px 28px",
      display: "flex",
      flexDirection: "column",
      gap: 8,
      position: "relative",
      overflow: "hidden",
    }}>
      <div style={{
        position: "absolute", top: 0, left: 0, right: 0,
        height: 3, background: color,
      }} />
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start" }}>
        <span style={{ color: "#9ca3af", fontSize: 13, fontFamily: "DM Mono, monospace", letterSpacing: "0.05em" }}>
          {title}
        </span>
        <span style={{ fontSize: 22 }}>{icon}</span>
      </div>
      <div style={{ fontSize: 38, fontWeight: 800, color: "#f9fafb", lineHeight: 1, fontFamily: "Space Grotesk, sans-serif" }}>
        {value}
      </div>
      {sub && (
        <div style={{ fontSize: 12, color: "#6b7280" }}>{sub}</div>
      )}
    </div>
  );
}

function AlertBadge({ count }) {
  if (!count) return null;
  return (
    <span style={{
      background: "#dc2626",
      color: "white",
      borderRadius: 99,
      fontSize: 11,
      fontWeight: 700,
      padding: "2px 8px",
      marginLeft: 8,
    }}>{count}</span>
  );
}

function SessionRow({ session }) {
  const dur = session.duration_seconds
    ? `${Math.floor(session.duration_seconds / 60)}m ${Math.floor(session.duration_seconds % 60)}s`
    : "—";

  const statusColor = session.status === "active" ? "#22c55e"
    : session.is_anomaly ? "#ef4444" : "#6b7280";

  return (
    <div style={{
      display: "grid",
      gridTemplateColumns: "1fr 1fr 80px 80px 80px 70px",
      gap: 16,
      padding: "14px 20px",
      borderBottom: "1px solid rgba(255,255,255,0.05)",
      fontSize: 13,
      alignItems: "center",
      fontFamily: "DM Mono, monospace",
    }}>
      <span style={{ color: "#94a3b8" }}>{session.session_uuid?.slice(-8)}</span>
      <span style={{ color: "#e2e8f0" }}>{session.camera_id}</span>
      <span style={{
        color: statusColor,
        background: `${statusColor}18`,
        borderRadius: 6,
        padding: "3px 10px",
        textAlign: "center",
        fontSize: 11,
        fontWeight: 600,
      }}>
        {session.is_anomaly ? "anomaly" : session.status}
      </span>
      <span style={{ color: "#f9fafb", textAlign: "right" }}>{session.total_sku_count}</span>
      <span style={{ color: "#94a3b8", textAlign: "right" }}>{dur}</span>
      <span style={{ color: "#fbbf24", textAlign: "right" }}>
        {session.loading_efficiency ? `${session.loading_efficiency.toFixed(0)}/hr` : "—"}
      </span>
    </div>
  );
}

// ─────────────────────────────────────────────
// Main Dashboard
// ─────────────────────────────────────────────

export default function WarehouseDashboard() {
  const [summary, setSummary] = useState(null);
  const [timeline, setTimeline] = useState([]);
  const [sessions, setSessions] = useState([]);
  const [liveUpdates, setLiveUpdates] = useState([]);
  const [activeTab, setActiveTab] = useState("overview");
  const [wsConnected, setWsConnected] = useState(false);
  const [lastUpdate, setLastUpdate] = useState(null);

  // Live WebSocket updates
  const handleWsMessage = useCallback((msg) => {
    if (msg.type === "detection_update") {
      setLiveUpdates(prev => [{
        ...msg,
        receivedAt: new Date().toLocaleTimeString(),
      }, ...prev.slice(0, 49)]);

      // Update summary SKU counts live
      setSummary(prev => {
        if (!prev) return prev;
        const newBreakdown = { ...prev.sku_class_breakdown };
        for (const [cls, delta] of Object.entries(msg.class_deltas || {})) {
          newBreakdown[cls] = (newBreakdown[cls] || 0) + delta;
        }
        return {
          ...prev,
          sku_class_breakdown: newBreakdown,
          total_sku_loaded: prev.total_sku_loaded + Object.values(msg.class_deltas || {}).reduce((a, b) => a + b, 0),
        };
      });

      setLastUpdate(new Date().toLocaleTimeString());
    }
  }, []);

  const wsAlive = useWebSocket(WS_URL, handleWsMessage);

  useEffect(() => {
    setWsConnected(wsAlive);
  }, [wsAlive]);

  // Fetch data
  const fetchData = useCallback(async () => {
    try {
      const [sumRes, tlRes, sessRes] = await Promise.all([
        fetch(`${API_URL}/api/dashboard/summary?hours=24`),
        fetch(`${API_URL}/api/dashboard/sku-timeline?hours=12&interval_minutes=30`),
        fetch(`${API_URL}/api/sessions?limit=20`),
      ]);

      if (sumRes.ok) setSummary(await sumRes.json());
      if (tlRes.ok) {
        const tlData = await tlRes.json();
        setTimeline(tlData.timeline?.map(t => ({
          time: new Date(t.time).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
          ...t.counts,
          total: t.total,
        })) || []);
      }
      if (sessRes.ok) setSessions(await sessRes.json());
    } catch {
      // Use mock data in demo mode
      setSummary(generateMockSummary());
      setTimeline(generateMockTimeline());
      setSessions(generateMockSessions());
    }
  }, []);

  useEffect(() => {
    fetchData();
    const interval = setInterval(fetchData, 15000);
    return () => clearInterval(interval);
  }, [fetchData]);

  const pieData = summary
    ? Object.entries(summary.sku_class_breakdown || {}).map(([name, value]) => ({ name, value }))
    : [];

  const tabs = ["overview", "sessions", "live feed", "analytics"];

  return (
    <div style={{
      minHeight: "100vh",
      background: "#080c14",
      color: "#f1f5f9",
      fontFamily: "'Inter', system-ui, sans-serif",
    }}>
      {/* Import fonts */}
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=Space+Grotesk:wght@400;600;700;800&family=DM+Mono:wght@400;500&family=Inter:wght@400;500;600&display=swap');
        ::-webkit-scrollbar { width: 6px; }
        ::-webkit-scrollbar-track { background: #0f172a; }
        ::-webkit-scrollbar-thumb { background: #334155; border-radius: 3px; }
        * { box-sizing: border-box; }
      `}</style>

      {/* Header */}
      <header style={{
        borderBottom: "1px solid rgba(255,255,255,0.07)",
        padding: "0 40px",
        height: 64,
        display: "flex",
        alignItems: "center",
        justifyContent: "space-between",
        position: "sticky",
        top: 0,
        background: "rgba(8,12,20,0.95)",
        backdropFilter: "blur(12px)",
        zIndex: 100,
      }}>
        <div style={{ display: "flex", alignItems: "center", gap: 16 }}>
          <div style={{
            width: 36, height: 36, borderRadius: 10,
            background: "linear-gradient(135deg, #3b82f6, #8b5cf6)",
            display: "flex", alignItems: "center", justifyContent: "center",
            fontSize: 18,
          }}>🏭</div>
          <div>
            <div style={{ fontFamily: "Space Grotesk", fontWeight: 700, fontSize: 16, letterSpacing: "-0.01em" }}>
              Warehouse AI
            </div>
            <div style={{ fontSize: 11, color: "#475569", fontFamily: "DM Mono, monospace" }}>
              SURVEILLANCE INTELLIGENCE
            </div>
          </div>
        </div>

        <nav style={{ display: "flex", gap: 4 }}>
          {tabs.map(tab => (
            <button key={tab} onClick={() => setActiveTab(tab)} style={{
              background: activeTab === tab ? "rgba(59,130,246,0.15)" : "transparent",
              border: activeTab === tab ? "1px solid rgba(59,130,246,0.3)" : "1px solid transparent",
              color: activeTab === tab ? "#60a5fa" : "#64748b",
              borderRadius: 8,
              padding: "7px 18px",
              cursor: "pointer",
              fontSize: 13,
              fontWeight: 500,
              textTransform: "capitalize",
              transition: "all 0.15s",
            }}>{tab}</button>
          ))}
        </nav>

        <div style={{ display: "flex", alignItems: "center", gap: 20 }}>
          {lastUpdate && (
            <span style={{ fontSize: 11, color: "#475569", fontFamily: "DM Mono, monospace" }}>
              Updated {lastUpdate}
            </span>
          )}
          <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
            <div style={{
              width: 8, height: 8, borderRadius: "50%",
              background: wsConnected ? "#22c55e" : "#ef4444",
              boxShadow: wsConnected ? "0 0 8px #22c55e" : "none",
            }} />
            <span style={{ fontSize: 12, color: "#64748b" }}>
              {wsConnected ? "Live" : "Offline"}
            </span>
          </div>
        </div>
      </header>

      <main style={{ padding: "32px 40px", maxWidth: 1600, margin: "0 auto" }}>

        {/* ── OVERVIEW TAB ── */}
        {activeTab === "overview" && (
          <>
            {/* Stat cards */}
            <div style={{
              display: "grid",
              gridTemplateColumns: "repeat(4, 1fr)",
              gap: 20,
              marginBottom: 32,
            }}>
              <StatCard
                title="TOTAL SKU LOADED"
                value={summary ? summary.total_sku_loaded.toLocaleString() : "—"}
                sub="Last 24 hours"
                color="#3b82f6"
                icon="📦"
              />
              <StatCard
                title="ACTIVE SESSIONS"
                value={summary ? summary.active_sessions : "—"}
                sub={`${summary?.total_sessions || 0} total sessions`}
                color="#22c55e"
                icon="🔄"
              />
              <StatCard
                title="LOADING EFFICIENCY"
                value={summary ? `${summary.avg_loading_efficiency?.toFixed(1)}` : "—"}
                sub="SKU / hour average"
                color="#f59e0b"
                icon="⚡"
              />
              <StatCard
                title="ANOMALIES"
                value={summary ? summary.anomaly_count : "—"}
                sub="Require attention"
                color={summary?.anomaly_count > 0 ? "#ef4444" : "#6b7280"}
                icon="⚠️"
              />
            </div>

            {/* Charts row */}
            <div style={{ display: "grid", gridTemplateColumns: "2fr 1fr", gap: 24, marginBottom: 24 }}>
              {/* Timeline */}
              <div style={{
                background: "rgba(255,255,255,0.03)",
                border: "1px solid rgba(255,255,255,0.07)",
                borderRadius: 16,
                padding: "24px 28px",
              }}>
                <div style={{ fontFamily: "Space Grotesk", fontWeight: 600, marginBottom: 20, fontSize: 15 }}>
                  SKU Loading Timeline
                </div>
                <ResponsiveContainer width="100%" height={240}>
                  <AreaChart data={timeline}>
                    <defs>
                      {Object.entries(SKU_COLORS).slice(0, 3).map(([cls, color]) => (
                        <linearGradient key={cls} id={`grad_${cls}`} x1="0" y1="0" x2="0" y2="1">
                          <stop offset="5%" stopColor={color} stopOpacity={0.3} />
                          <stop offset="95%" stopColor={color} stopOpacity={0} />
                        </linearGradient>
                      ))}
                    </defs>
                    <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.04)" />
                    <XAxis dataKey="time" tick={{ fill: "#475569", fontSize: 11 }} axisLine={false} tickLine={false} />
                    <YAxis tick={{ fill: "#475569", fontSize: 11 }} axisLine={false} tickLine={false} />
                    <Tooltip
                      contentStyle={{
                        background: "#0f172a", border: "1px solid rgba(255,255,255,0.1)",
                        borderRadius: 10, fontSize: 12,
                      }}
                    />
                    {["red_roll", "blue_roll", "foam_roll"].map(cls => (
                      <Area key={cls} type="monotone" dataKey={cls}
                        stroke={SKU_COLORS[cls]} fill={`url(#grad_${cls})`}
                        strokeWidth={2} dot={false}
                      />
                    ))}
                  </AreaChart>
                </ResponsiveContainer>
              </div>

              {/* Pie */}
              <div style={{
                background: "rgba(255,255,255,0.03)",
                border: "1px solid rgba(255,255,255,0.07)",
                borderRadius: 16,
                padding: "24px 28px",
              }}>
                <div style={{ fontFamily: "Space Grotesk", fontWeight: 600, marginBottom: 20, fontSize: 15 }}>
                  SKU Class Breakdown
                </div>
                <ResponsiveContainer width="100%" height={200}>
                  <PieChart>
                    <Pie data={pieData} cx="50%" cy="50%" innerRadius={55} outerRadius={85}
                      dataKey="value" nameKey="name">
                      {pieData.map((entry, i) => (
                        <Cell key={i} fill={SKU_COLORS[entry.name] || PIE_COLORS[i % PIE_COLORS.length]} />
                      ))}
                    </Pie>
                    <Tooltip
                      contentStyle={{ background: "#0f172a", border: "1px solid rgba(255,255,255,0.1)", borderRadius: 10, fontSize: 12 }}
                    />
                    <Legend iconType="circle" iconSize={8}
                      formatter={(val) => <span style={{ color: "#94a3b8", fontSize: 11 }}>{val}</span>}
                    />
                  </PieChart>
                </ResponsiveContainer>

                {/* Class counts */}
                <div style={{ marginTop: 12, display: "flex", flexDirection: "column", gap: 8 }}>
                  {pieData.map(({ name, value }) => (
                    <div key={name} style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
                      <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                        <div style={{ width: 8, height: 8, borderRadius: "50%", background: SKU_COLORS[name] || "#6b7280" }} />
                        <span style={{ fontSize: 12, color: "#94a3b8", fontFamily: "DM Mono, monospace" }}>{name}</span>
                      </div>
                      <span style={{ fontSize: 13, fontWeight: 600, color: "#f1f5f9" }}>{value}</span>
                    </div>
                  ))}
                </div>
              </div>
            </div>

            {/* Bar chart */}
            <div style={{
              background: "rgba(255,255,255,0.03)",
              border: "1px solid rgba(255,255,255,0.07)",
              borderRadius: 16,
              padding: "24px 28px",
            }}>
              <div style={{ fontFamily: "Space Grotesk", fontWeight: 600, marginBottom: 20, fontSize: 15 }}>
                Hourly Loading Volume
              </div>
              <ResponsiveContainer width="100%" height={180}>
                <BarChart data={timeline.slice(-12)}>
                  <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.04)" />
                  <XAxis dataKey="time" tick={{ fill: "#475569", fontSize: 11 }} axisLine={false} tickLine={false} />
                  <YAxis tick={{ fill: "#475569", fontSize: 11 }} axisLine={false} tickLine={false} />
                  <Tooltip
                    contentStyle={{ background: "#0f172a", border: "1px solid rgba(255,255,255,0.1)", borderRadius: 10, fontSize: 12 }}
                  />
                  <Bar dataKey="total" fill="#3b82f6" radius={[4, 4, 0, 0]} opacity={0.85} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </>
        )}

        {/* ── SESSIONS TAB ── */}
        {activeTab === "sessions" && (
          <div style={{
            background: "rgba(255,255,255,0.03)",
            border: "1px solid rgba(255,255,255,0.07)",
            borderRadius: 16,
            overflow: "hidden",
          }}>
            <div style={{
              padding: "20px 20px 16px",
              borderBottom: "1px solid rgba(255,255,255,0.07)",
              fontFamily: "Space Grotesk",
              fontWeight: 600,
              fontSize: 15,
            }}>
              Loading Sessions
            </div>
            {/* Header */}
            <div style={{
              display: "grid",
              gridTemplateColumns: "1fr 1fr 80px 80px 80px 70px",
              gap: 16,
              padding: "12px 20px",
              fontSize: 11,
              color: "#475569",
              fontFamily: "DM Mono, monospace",
              letterSpacing: "0.08em",
              borderBottom: "1px solid rgba(255,255,255,0.05)",
              textTransform: "uppercase",
            }}>
              <span>Session ID</span>
              <span>Camera</span>
              <span>Status</span>
              <span style={{ textAlign: "right" }}>SKUs</span>
              <span style={{ textAlign: "right" }}>Duration</span>
              <span style={{ textAlign: "right" }}>Efficiency</span>
            </div>
            {sessions.map(s => <SessionRow key={s.session_uuid} session={s} />)}
          </div>
        )}

        {/* ── LIVE FEED TAB ── */}
        {activeTab === "live feed" && (
          <div style={{ display: "grid", gridTemplateColumns: "1fr 400px", gap: 24 }}>
            {/* Camera placeholder */}
            <div style={{
              background: "rgba(255,255,255,0.03)",
              border: "1px solid rgba(255,255,255,0.07)",
              borderRadius: 16,
              aspectRatio: "16/9",
              display: "flex",
              flexDirection: "column",
              alignItems: "center",
              justifyContent: "center",
              gap: 16,
              color: "#334155",
            }}>
              <div style={{ fontSize: 64 }}>📹</div>
              <div style={{ fontFamily: "Space Grotesk", fontSize: 16 }}>CCTV Feed</div>
              <div style={{ fontSize: 12, fontFamily: "DM Mono, monospace" }}>
                Connect RTSP stream via inference engine
              </div>
              <div style={{
                marginTop: 8,
                padding: "8px 20px",
                borderRadius: 8,
                background: "rgba(59,130,246,0.15)",
                border: "1px solid rgba(59,130,246,0.3)",
                color: "#60a5fa",
                fontSize: 12,
                fontFamily: "DM Mono, monospace",
              }}>
                python phase5_analytics/inference_engine.py --source rtsp://...
              </div>
            </div>

            {/* Live event log */}
            <div style={{
              background: "rgba(255,255,255,0.03)",
              border: "1px solid rgba(255,255,255,0.07)",
              borderRadius: 16,
              overflow: "hidden",
              display: "flex",
              flexDirection: "column",
            }}>
              <div style={{
                padding: "16px 20px",
                borderBottom: "1px solid rgba(255,255,255,0.07)",
                fontFamily: "Space Grotesk",
                fontWeight: 600,
                fontSize: 14,
                display: "flex",
                alignItems: "center",
                gap: 10,
              }}>
                Live Events
                <div style={{
                  width: 8, height: 8, borderRadius: "50%",
                  background: wsConnected ? "#22c55e" : "#ef4444",
                  boxShadow: wsConnected ? "0 0 8px #22c55e" : "none",
                }} />
              </div>
              <div style={{ flex: 1, overflowY: "auto", padding: "12px 0" }}>
                {liveUpdates.length === 0 ? (
                  <div style={{ padding: "24px 20px", color: "#334155", fontSize: 12, fontFamily: "DM Mono, monospace", textAlign: "center" }}>
                    Waiting for live detections...
                  </div>
                ) : liveUpdates.map((u, i) => (
                  <div key={i} style={{
                    padding: "10px 20px",
                    borderBottom: "1px solid rgba(255,255,255,0.03)",
                    fontSize: 12,
                    fontFamily: "DM Mono, monospace",
                    opacity: 1 - i * 0.04,
                  }}>
                    <div style={{ color: "#64748b", marginBottom: 4 }}>
                      {u.receivedAt} · {u.camera_id}
                    </div>
                    <div style={{ color: "#94a3b8" }}>
                      Total SKU: <span style={{ color: "#3b82f6", fontWeight: 600 }}>{u.total_sku}</span>
                      · Workers: <span style={{ color: "#22c55e" }}>{u.workers_active}</span>
                    </div>
                    {u.class_deltas && Object.entries(u.class_deltas).map(([cls, delta]) => (
                      <div key={cls} style={{ color: SKU_COLORS[cls] || "#94a3b8", marginTop: 2 }}>
                        +{delta} {cls}
                      </div>
                    ))}
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* ── ANALYTICS TAB ── */}
        {activeTab === "analytics" && (
          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 24 }}>
            {Object.entries(summary?.sku_class_breakdown || {}).map(([cls, count]) => (
              <div key={cls} style={{
                background: "rgba(255,255,255,0.03)",
                border: `1px solid ${SKU_COLORS[cls] || "#334155"}33`,
                borderRadius: 16,
                padding: "24px 28px",
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center",
              }}>
                <div>
                  <div style={{ fontFamily: "DM Mono, monospace", fontSize: 11, color: "#475569", marginBottom: 8, textTransform: "uppercase", letterSpacing: "0.08em" }}>
                    {cls}
                  </div>
                  <div style={{ fontFamily: "Space Grotesk", fontSize: 48, fontWeight: 800, color: SKU_COLORS[cls] || "#f1f5f9", lineHeight: 1 }}>
                    {count}
                  </div>
                  <div style={{ fontSize: 12, color: "#475569", marginTop: 8 }}>
                    units loaded (24h)
                  </div>
                </div>
                <div style={{
                  width: 80, height: 80, borderRadius: "50%",
                  background: `${SKU_COLORS[cls] || "#334155"}1a`,
                  border: `2px solid ${SKU_COLORS[cls] || "#334155"}44`,
                  display: "flex", alignItems: "center", justifyContent: "center",
                  fontSize: 36,
                }}>
                  📦
                </div>
              </div>
            ))}
          </div>
        )}

      </main>
    </div>
  );
}
