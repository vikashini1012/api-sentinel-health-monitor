import { useCallback, useEffect, useMemo, useState, type FormEvent } from "react";
import { Activity, AlertTriangle, ArrowUpRight, CheckCircle2, CirclePlus, Clock3, Pencil, Play, RefreshCw, ShieldCheck, Trash2, Pause, XCircle } from "lucide-react";

const API = import.meta.env.VITE_API_BASE_URL || "http://localhost:5000";
type Check = { id: string; checkedAt: string; success: boolean; statusCode: number | null; latencyMs: number | null; error: string | null };
type Endpoint = { id: string; name: string; url: string; expectedStatus: number; timeoutMs: number; intervalSeconds: number; enabled: boolean; checks?: Check[] };
type FormData = { name: string; url: string; expectedStatus: number; timeoutMs: number; intervalSeconds: number; enabled: boolean };
const emptyForm: FormData = { name: "", url: "", expectedStatus: 200, timeoutMs: 5000, intervalSeconds: 300, enabled: true };

export default function App() {
  const [endpoints, setEndpoints] = useState<Endpoint[]>([]);
  const [selected, setSelected] = useState<string | null>(null);
  const [checks, setChecks] = useState<Check[]>([]);
  const [form, setForm] = useState<FormData>(emptyForm);
  const [editing, setEditing] = useState<string | null>(null);
  const [showForm, setShowForm] = useState(false);
  const [busy, setBusy] = useState(false);
  const [checkingId, setCheckingId] = useState<string | null>(null);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const refresh = useCallback(async () => {
    try {
      const response = await fetch(`${API}/api/endpoints`);
      if (!response.ok) throw new Error("Could not load endpoints. Is the API running?");
      setEndpoints(await response.json());
      setError("");
    } catch (e) { setError(e instanceof Error ? e.message : "Unable to connect to API."); }
  }, []);
  useEffect(() => { void refresh(); const timer = window.setInterval(() => void refresh(), 15000); return () => window.clearInterval(timer); }, [refresh]);
  const selectedEndpoint = endpoints.find(e => e.id === selected) ?? null;
  const healthy = endpoints.filter(e => e.enabled && e.checks?.[0]?.success).length;
  const failed = endpoints.filter(e => e.enabled && e.checks?.[0] && !e.checks[0].success).length;
  const avgLatency = useMemo(() => {
    const values = endpoints.map(e => e.checks?.[0]?.latencyMs).filter((v): v is number => typeof v === "number");
    return values.length ? Math.round(values.reduce((a, b) => a + b, 0) / values.length) : null;
  }, [endpoints]);
  async function loadHistory(id: string) {
    setSelected(id);
    try { const r = await fetch(`${API}/api/endpoints/${id}/checks`); const data = await r.json(); setChecks(r.ok ? data : []); }
    catch { setChecks([]); }
  }
  function startCreate() { setEditing(null); setForm(emptyForm); setShowForm(true); setNotice(""); }
  function startEdit(e: Endpoint) { setEditing(e.id); setForm({ name: e.name, url: e.url, expectedStatus: e.expectedStatus, timeoutMs: e.timeoutMs, intervalSeconds: e.intervalSeconds, enabled: e.enabled }); setShowForm(true); }
  async function toggleEndpoint(endpoint: Endpoint) {
    setError(""); setNotice("");
    try {
      const response = await fetch(`${API}/api/endpoints/${endpoint.id}`, {
        method: "PUT", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ enabled: !endpoint.enabled })
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(data.error || "Could not update monitoring state.");
      setNotice(endpoint.enabled ? "Scheduled checks paused." : "Scheduled checks enabled.");
      await refresh();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not update monitoring state.");
    }
  }
  async function submitForm(event: FormEvent) {
    event.preventDefault(); setBusy(true); setError(""); setNotice("");
    try {
      const response = await fetch(`${API}/api/endpoints${editing ? `/${editing}` : ""}`, {
        method: editing ? "PUT" : "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(form)
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(data.error || "Could not save endpoint.");
      setShowForm(false); setNotice(editing ? "Endpoint updated." : "Endpoint registered."); await refresh();
    } catch (e) { setError(e instanceof Error ? e.message : "Could not save endpoint."); }
    finally { setBusy(false); }
  }
  async function runCheck(id: string) {
    setCheckingId(id); setError(""); setNotice("");
    try {
      const response = await fetch(`${API}/api/endpoints/${id}/check`, { method: "POST" });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Check request failed.");
      await refresh(); await loadHistory(id); setNotice(data.success ? "Health check passed." : `Health check failed: ${data.error || "unexpected response"}`);
    } catch (e) { setError(e instanceof Error ? e.message : "Check failed."); }
    finally { setCheckingId(null); }
  }
  async function deleteEndpoint(e: Endpoint) {
    if (!window.confirm(`Delete "${e.name}" and its check history?`)) return;
    try {
      const r = await fetch(`${API}/api/endpoints/${e.id}`, { method: "DELETE" });
      if (!r.ok) throw new Error("Could not delete endpoint.");
      if (selected === e.id) { setSelected(null); setChecks([]); }
      setNotice("Endpoint deleted."); await refresh();
    } catch (err) { setError(err instanceof Error ? err.message : "Delete failed."); }
  }
  return <div className="app-shell">
    <aside className="sidebar">
      <div className="brand"><div className="brand-mark"><ShieldCheck size={22}/></div><div><strong>API Sentinel</strong><span>HEALTH MONITOR</span></div></div>
      <div className="side-label">WORKSPACE</div><div className="nav-item active"><Activity size={17}/> Overview</div>
      <div className="sidebar-bottom"><div className="secure-icon"><ShieldCheck size={18}/></div><strong>Monitoring, made visible.</strong><p>Know when your APIs are healthy, slow, or failing.</p><span className="local-pill"><span/> LOCAL INSTANCE</span></div>
    </aside>
    <main className="main">
      <header className="topbar"><div><div className="eyebrow">WORKSPACE / OVERVIEW</div><h1>API Overview</h1><p className="subtitle">Monitor availability and response performance in one place.</p></div><button className="button secondary" onClick={() => void refresh()}><RefreshCw size={16}/> Refresh</button></header>
      {error && <div className="alert error"><AlertTriangle size={17}/><span>{error}</span><button onClick={() => setError("")}>Dismiss</button></div>}
      {notice && <div className="alert notice"><CheckCircle2 size={17}/><span>{notice}</span><button onClick={() => setNotice("")}>Dismiss</button></div>}
      <section className="stats">
        <Stat label="REGISTERED ENDPOINTS" value={endpoints.length} icon={<Activity/>} detail="Tracked services"/>
        <Stat label="LATEST CHECKS PASSING" value={healthy} icon={<CheckCircle2/>} detail="Healthy on latest check" tone="green"/>
        <Stat label="LATEST CHECKS FAILING" value={failed} icon={<XCircle/>} detail="Needs investigation" tone="red"/>
        <Stat label="AVG. LATEST LATENCY" value={avgLatency === null ? "—" : `${avgLatency} ms`} icon={<Clock3/>} detail="Across checked endpoints"/>
      </section>
      <section className="panel">
        <div className="panel-heading"><div><h2>Monitored endpoints</h2><p>Manage targets and run checks on demand.</p></div><button className="button primary" onClick={startCreate}><CirclePlus size={17}/> Add endpoint</button></div>
        {endpoints.length === 0 ? <div className="empty"><div className="empty-icon"><Activity size={26}/></div><h3>No endpoints registered</h3><p>Add a public API hostname to start monitoring. Local and private targets are blocked.</p><button className="button primary" onClick={startCreate}><CirclePlus size={17}/> Register first endpoint</button></div> :
        <div className="table-wrap"><table><thead><tr><th>ENDPOINT</th><th>STATUS</th><th>LATENCY</th><th>EXPECTED</th><th>LAST CHECK</th><th>ACTIONS</th></tr></thead><tbody>
          {endpoints.map(e => { const c = e.checks?.[0]; return <tr key={e.id} className={selected === e.id ? "selected-row" : ""}>
            <td><button className="endpoint-name" onClick={() => void loadHistory(e.id)}>{e.name}</button><div className="url">{e.url}</div></td>
            <td>{!e.enabled ? <span className="status unknown"><span/> Paused</span> : !c ? <span className="status unknown"><span/> Not checked</span> : c.success ? <span className="status healthy"><span/> Healthy</span> : <span className="status down"><span/> Failing</span>}</td>
            <td className="mono">{c?.latencyMs != null ? `${c.latencyMs} ms` : "—"}</td><td><span className="code-pill">HTTP {e.expectedStatus}</span></td>
            <td className="last-check">{c ? new Date(c.checkedAt).toLocaleString() : "Never"}</td>
            <td><div className="actions"><button title={e.enabled ? "Pause scheduled checks" : "Enable scheduled checks"} onClick={() => void toggleEndpoint(e)} className="icon-button">{e.enabled ? <Pause size={16}/> : <Play size={16}/>}</button><button title="Run check" disabled={checkingId === e.id} onClick={() => void runCheck(e.id)} className="icon-button run">{checkingId === e.id ? <RefreshCw size={16} className="spin"/> : <Play size={16}/>}</button><button title="Edit endpoint" onClick={() => startEdit(e)} className="icon-button"><Pencil size={16}/></button><button title="Delete endpoint" onClick={() => void deleteEndpoint(e)} className="icon-button danger"><Trash2 size={16}/></button></div></td>
          </tr>; })}
        </tbody></table></div>}
      </section>
      {selectedEndpoint && <section className="panel history-panel"><div className="panel-heading"><div><h2>Check history · {selectedEndpoint.name}</h2><p>Most recent 100 checks for this endpoint.</p></div><button className="button secondary" onClick={() => { setSelected(null); setChecks([]); }}>Close</button></div>
        {checks.length === 0 ? <div className="history-empty">No checks recorded yet. Run a manual check to create the first history entry.</div> : <div className="table-wrap"><table><thead><tr><th>RESULT</th><th>HTTP STATUS</th><th>LATENCY</th><th>CHECKED AT</th><th>DETAIL</th></tr></thead><tbody>{checks.map(c => <tr key={c.id}><td>{c.success ? <span className="status healthy"><span/> Passed</span> : <span className="status down"><span/> Failed</span>}</td><td>{c.statusCode ?? "—"}</td><td>{c.latencyMs == null ? "—" : `${c.latencyMs} ms`}</td><td>{new Date(c.checkedAt).toLocaleString()}</td><td className="error-detail">{c.error || "Expected response received."}</td></tr>)}</tbody></table></div>}
      </section>}
      <footer><span><span className="live-dot"/> API Sentinel local monitor</span><span>Checks are evaluated against the configured expected HTTP status.</span></footer>
    </main>
    {showForm && <div className="modal-backdrop" onMouseDown={e => { if (e.target === e.currentTarget) setShowForm(false); }}><section className="modal"><div className="modal-head"><div><div className="eyebrow">ENDPOINT CONFIGURATION</div><h2>{editing ? "Edit endpoint" : "Register endpoint"}</h2><p>Only public HTTP/HTTPS hostnames resolving to public IPv4 are accepted.</p></div><button className="close-button" onClick={() => setShowForm(false)}>×</button></div>
      <form onSubmit={submitForm} className="endpoint-form">
        <label>Display name<input required maxLength={80} value={form.name} onChange={e => setForm({...form, name:e.target.value})} placeholder="Payments API"/></label>
        <label>Endpoint URL<input required type="url" value={form.url} onChange={e => setForm({...form, url:e.target.value})} placeholder="https://api.example.com/health"/></label>
        <div className="form-grid"><label>Expected HTTP status<input required type="number" min={100} max={599} value={form.expectedStatus} onChange={e => setForm({...form, expectedStatus:Number(e.target.value)})}/></label><label>Timeout (ms)<input required type="number" min={500} max={30000} value={form.timeoutMs} onChange={e => setForm({...form, timeoutMs:Number(e.target.value)})}/></label></div>
        <label>Monitoring interval (seconds)<input required type="number" min={30} max={86400} value={form.intervalSeconds} onChange={e => setForm({...form, intervalSeconds:Number(e.target.value)})}/><small>Minimum 30 seconds. Scheduled checks start automatically when the API is running.</small></label>
        <label className="toggle-field"><input type="checkbox" checked={form.enabled} onChange={e => setForm({...form, enabled:e.target.checked})}/> Enable scheduled checks for this endpoint</label>
        <div className="security-note"><ShieldCheck size={18}/><span>Safety checks reject private/local targets and redirects are not followed.</span></div>
        <div className="modal-actions"><button type="button" className="button secondary" onClick={() => setShowForm(false)}>Cancel</button><button disabled={busy} className="button primary">{busy ? "Saving…" : editing ? "Save changes" : "Register endpoint"} <ArrowUpRight size={16}/></button></div>
      </form></section></div>}
  </div>;
}
function Stat({label,value,icon,detail,tone=""}:{label:string;value:string|number;icon:React.ReactNode;detail:string;tone?:string}) {
  return <div className="stat-card"><div className={`stat-icon ${tone}`}>{icon}</div><div className="stat-label">{label}</div><div className="stat-value">{value}</div><div className="stat-detail">{detail}</div></div>;
}
