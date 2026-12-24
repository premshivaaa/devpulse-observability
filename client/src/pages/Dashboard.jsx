import { useState } from "react";
import {
  Activity,
  AlertTriangle,
  ArrowUpRight,
  Clock3,
  FileText,
  Plus,
  Server,
  Zap,
  X,
} from "lucide-react";
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { Link } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import useFetchMetrics from "../hooks/useFetchMetrics";
import api from "../services/api";
import LogTable from "../components/LogTable";
import MetricCard from "../components/MetricCard";
import ServiceStatusBadge from "../components/ServiceStatusBadge";

const chartGrid = "#1e293b";
const axisStyle = { fill: "#64748b", fontSize: 11 };
const tooltipStyle = {
  contentStyle: { background: "#0f172a", border: "1px solid #334155", borderRadius: 8 },
  labelStyle: { color: "#cbd5e1" },
};

function bucketLabel(value) {
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? value : date.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
}

export default function Dashboard() {
  const { user, logout } = useAuth();
  const { metrics, services, logs, loading, error, isPolling, togglePolling, refetch } = useFetchMetrics();
  const [showRegister, setShowRegister] = useState(false);
  const [serviceName, setServiceName] = useState("");
  const [environment, setEnvironment] = useState("production");
  const [errorRateThreshold, setErrorRateThreshold] = useState("10");
  const [actionError, setActionError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const summary = metrics.summary || {};
  const hasLogs = (logs.logs || []).length > 0;
  const volumeData = (metrics.volumeOverTime || []).map((item) => ({
    ...item,
    timeLabel: bucketLabel(item.timeBucket),
  }));
  const alertServices = (metrics.alerts || []);

  const simulateTraffic = async () => {
    setActionError("");
    try {
      await api.post("/logs/simulate");
      await refetch();
    } catch (requestError) {
      setActionError(requestError.response?.data?.message || "Unable to simulate traffic.");
    }
  };

  const registerService = async (event) => {
    event.preventDefault();
    setActionError("");
    setSubmitting(true);
    try {
      await api.post("/services", {
        name: serviceName.trim(),
        environment,
        errorRateThreshold: Number(errorRateThreshold),
      });
      setServiceName("");
      setEnvironment("production");
      setErrorRateThreshold("10");
      setShowRegister(false);
      await refetch();
    } catch (requestError) {
      setActionError(requestError.response?.data?.message || "Unable to register service.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <main className="min-h-screen bg-slate-950 text-slate-100">
      <header className="sticky top-0 z-20 border-b border-slate-800/80 bg-slate-950/90 backdrop-blur">
        <div className="mx-auto flex max-w-[1440px] flex-wrap items-center justify-between gap-4 px-5 py-4 lg:px-8">
          <div className="flex items-center gap-3">
            <span className="grid h-10 w-10 place-items-center rounded-xl border border-cyan-400/20 bg-cyan-400/10 text-cyan-300">
              <Activity size={21} />
            </span>
            <div>
              <p className="text-xs font-semibold uppercase tracking-[0.2em] text-cyan-400">DevPulse</p>
              <p className="text-sm font-medium text-slate-300">Observability</p>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <span className="hidden text-sm text-slate-500 sm:inline">Welcome{user?.name ? `, ${user.name}` : ""}</span>
            <button
              type="button"
              onClick={togglePolling}
              className={`inline-flex items-center gap-2 rounded-lg border px-3 py-2 text-xs font-semibold transition ${
                isPolling ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-300" : "border-slate-700 text-slate-400 hover:text-slate-200"
              }`}
            >
              <span className={`h-1.5 w-1.5 rounded-full ${isPolling ? "animate-pulse bg-emerald-400" : "bg-slate-500"}`} />
              {isPolling ? "Live: 5s" : "Paused"}
            </button>
            <button
              type="button"
              onClick={simulateTraffic}
              disabled={services.length === 0}
              title={services.length === 0 ? "Register a service before simulating traffic" : undefined}
              className="inline-flex items-center gap-2 rounded-lg border border-slate-700 px-3 py-2 text-xs font-semibold text-slate-300 transition hover:border-cyan-400/40 hover:text-cyan-200 disabled:cursor-not-allowed disabled:opacity-50 disabled:hover:border-slate-700 disabled:hover:text-slate-300"
            >
              <Zap size={14} /> Simulate Traffic
            </button>
            <button
              type="button"
              onClick={() => { setActionError(""); setShowRegister(true); }}
              className="inline-flex items-center gap-1.5 rounded-lg bg-cyan-400 px-3 py-2 text-xs font-bold text-slate-950 transition hover:bg-cyan-300"
            >
              <Plus size={15} /> Register Service
            </button>
            <button
              type="button"
              onClick={logout}
              className="rounded-lg border border-slate-700 px-3 py-2 text-xs font-semibold text-slate-400 transition hover:border-rose-400/40 hover:text-rose-300"
            >
              Logout
            </button>
          </div>
        </div>
      </header>

      <div className="mx-auto max-w-[1440px] space-y-7 px-5 py-8 lg:px-8">
        <div className="flex flex-col justify-between gap-2 sm:flex-row sm:items-end">
          <div>
            <p className="text-sm text-slate-500">System overview</p>
            <h1 className="mt-1 text-2xl font-semibold tracking-tight text-white">Dashboard</h1>
          </div>
          <p className="text-xs text-slate-500">{loading ? "Refreshing metrics…" : "Metrics refresh every 5 seconds"}</p>
        </div>

        {(error || actionError) && (
          <div role="alert" className="rounded-xl border border-rose-500/30 bg-rose-500/10 px-4 py-3 text-sm text-rose-200">
            {actionError || error}
          </div>
        )}
        {!loading && !error && !actionError && !hasLogs && (
          <div role="status" className="rounded-xl border border-slate-800 bg-slate-900/50 px-4 py-3 text-sm text-slate-400">
            No logs have been ingested yet. Charts will populate when services start reporting.
          </div>
        )}

        {alertServices.length > 0 && (
          <section className="rounded-xl border border-amber-400/30 bg-amber-400/[0.08] p-5">
            <div className="flex items-start gap-3">
              <AlertTriangle className="mt-0.5 shrink-0 text-amber-300" size={20} />
              <div className="min-w-0">
                <h2 className="font-semibold text-amber-100">Service error-rate alerts</h2>
                <p className="mt-1 text-sm text-amber-100/60">These services have exceeded their configured error-rate threshold.</p>
                <div className="mt-3 flex flex-wrap gap-2">
                  {alertServices.map((alert) => (
                    <span key={alert._id} className="rounded-lg border border-amber-400/20 bg-slate-950/40 px-3 py-2 text-xs text-amber-100">
                      <span className="font-semibold">{alert.name}</span>
                      <span className="ml-2 text-amber-100/70">
                        {Number(alert.errorRate || 0).toFixed(1)}% / {alert.errorRateThreshold}% threshold
                      </span>
                    </span>
                  ))}
                </div>
              </div>
            </div>
          </section>
        )}

        <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <MetricCard icon={Server} label="Total Services" value={summary.totalServices ?? 0} subtext="Services monitored" tone="cyan" />
          <MetricCard icon={FileText} label="Total Logs" value={Number(summary.totalLogs ?? 0).toLocaleString()} subtext="Ingested log entries" tone="emerald" />
          <MetricCard icon={Activity} label="Error Rate" value={`${Number(summary.errorRate ?? 0).toFixed(2)}%`} subtext="ERROR and FATAL events" tone="rose" />
          <MetricCard icon={Clock3} label="Avg Latency" value={`${Number(summary.avgLatencyMs ?? 0).toFixed(0)} ms`} subtext="Average response time" tone="amber" />
        </section>

        <section className="grid gap-4 xl:grid-cols-2">
          <ChartPanel title="Log Volume Over Time" subtitle="Hourly volume by severity">
            <ResponsiveContainer width="100%" height={260}>
              <AreaChart data={volumeData} margin={{ top: 8, right: 12, left: -18, bottom: 0 }}>
                <CartesianGrid stroke={chartGrid} strokeDasharray="3 3" vertical={false} />
                <XAxis dataKey="timeLabel" tick={axisStyle} axisLine={false} tickLine={false} />
                <YAxis tick={axisStyle} axisLine={false} tickLine={false} allowDecimals={false} />
                <Tooltip {...tooltipStyle} />
                <Area type="monotone" dataKey="INFO" stackId="logs" stroke="#38bdf8" fill="#38bdf8" fillOpacity={0.18} />
                <Area type="monotone" dataKey="WARN" stackId="logs" stroke="#fbbf24" fill="#fbbf24" fillOpacity={0.2} />
                <Area type="monotone" dataKey="ERROR" stackId="logs" stroke="#fb7185" fill="#fb7185" fillOpacity={0.2} />
                <Area type="monotone" dataKey="FATAL" stackId="logs" stroke="#e879f9" fill="#e879f9" fillOpacity={0.24} />
              </AreaChart>
            </ResponsiveContainer>
            <ChartLegend items={[["INFO", "#38bdf8"], ["WARN", "#fbbf24"], ["ERROR", "#fb7185"], ["FATAL", "#e879f9"]]} />
          </ChartPanel>
          <ChartPanel title="Error Frequency by Severity" subtitle="Log count grouped by severity">
            <ResponsiveContainer width="100%" height={260}>
              <BarChart data={metrics.errorDistribution || []} margin={{ top: 8, right: 12, left: -18, bottom: 0 }}>
                <CartesianGrid stroke={chartGrid} strokeDasharray="3 3" vertical={false} />
                <XAxis dataKey="level" tick={axisStyle} axisLine={false} tickLine={false} />
                <YAxis tick={axisStyle} axisLine={false} tickLine={false} allowDecimals={false} />
                <Tooltip {...tooltipStyle} />
                <Bar dataKey="count" name="Logs" fill="#818cf8" radius={[5, 5, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </ChartPanel>
          <ChartPanel title="Average Response Latency" subtitle="Hourly average response time in milliseconds">
            <ResponsiveContainer width="100%" height={260}>
              <LineChart data={volumeData} margin={{ top: 8, right: 12, left: -18, bottom: 0 }}>
                <CartesianGrid stroke={chartGrid} strokeDasharray="3 3" vertical={false} />
                <XAxis dataKey="timeLabel" tick={axisStyle} axisLine={false} tickLine={false} />
                <YAxis tick={axisStyle} axisLine={false} tickLine={false} />
                <Tooltip {...tooltipStyle} />
                <Line type="monotone" dataKey="avgLatencyMs" name="Latency (ms)" stroke="#22d3ee" strokeWidth={2} dot={false} activeDot={{ r: 4 }} />
              </LineChart>
            </ResponsiveContainer>
          </ChartPanel>
        </section>

        <section>
          <div className="mb-4 flex items-end justify-between">
            <div>
              <h2 className="text-lg font-semibold text-white">Services</h2>
              <p className="mt-1 text-sm text-slate-500">Health and configuration at a glance</p>
            </div>
            <span className="text-xs text-slate-500">{services.length} services</span>
          </div>
          {services.length ? (
            <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
              {services.map((service) => <ServiceCard key={service._id} service={service} />)}
            </div>
          ) : (
            <div className="rounded-xl border border-dashed border-slate-800 px-6 py-10 text-center">
              <Server className="mx-auto text-slate-600" size={24} />
              <p className="mt-3 text-sm text-slate-400">No services registered yet.</p>
              <button type="button" onClick={() => setShowRegister(true)} className="mt-3 text-sm font-semibold text-cyan-300 hover:text-cyan-200">
                Register your first service
              </button>
            </div>
          )}
        </section>

        <LogTable logs={logs.logs || []} />
      </div>

      {showRegister && (
        <div className="fixed inset-0 z-30 grid place-items-center bg-black/70 p-4 backdrop-blur-sm" onMouseDown={(event) => {
          if (event.target === event.currentTarget) setShowRegister(false);
        }}>
          <section role="dialog" aria-modal="true" aria-labelledby="register-service-title" className="w-full max-w-md rounded-2xl border border-slate-700 bg-slate-900 p-6 shadow-2xl shadow-black/50">
            <div className="mb-5 flex items-start justify-between">
              <div>
                <h2 id="register-service-title" className="text-lg font-semibold text-white">Register service</h2>
                <p className="mt-1 text-sm text-slate-500">Add a service to your observability workspace.</p>
              </div>
              <button type="button" onClick={() => setShowRegister(false)} aria-label="Close dialog" className="text-slate-500 hover:text-white"><X size={19} /></button>
            </div>
            <form onSubmit={registerService} className="space-y-4">
              <label className="block text-sm font-medium text-slate-300">
                Service name
                <input
                  autoFocus
                  required
                  value={serviceName}
                  onChange={(event) => setServiceName(event.target.value)}
                  className="mt-2 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2.5 text-sm text-white outline-none focus:border-cyan-400/60"
                  placeholder="payments-api"
                />
              </label>
              <label className="block text-sm font-medium text-slate-300">
                Environment
                <select value={environment} onChange={(event) => setEnvironment(event.target.value)} className="mt-2 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2.5 text-sm capitalize text-white outline-none focus:border-cyan-400/60">
                  <option value="production">Production</option>
                  <option value="staging">Staging</option>
                  <option value="development">Development</option>
                </select>
              </label>
              <label className="block text-sm font-medium text-slate-300">
                Error Rate Threshold (%)
                <input
                  required
                  type="number"
                  min="1"
                  max="100"
                  step="0.1"
                  value={errorRateThreshold}
                  onChange={(event) => setErrorRateThreshold(event.target.value)}
                  className="mt-2 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2.5 text-sm text-white outline-none focus:border-cyan-400/60"
                />
              </label>
              {actionError && <p role="alert" className="text-sm text-rose-300">{actionError}</p>}
              <button type="submit" disabled={submitting} className="w-full rounded-lg bg-cyan-400 px-4 py-2.5 text-sm font-bold text-slate-950 hover:bg-cyan-300 disabled:opacity-60">
                {submitting ? "Registering…" : "Register service"}
              </button>
            </form>
          </section>
        </div>
      )}
    </main>
  );
}

function ChartPanel({ title, subtitle, children }) {
  return (
    <section className="rounded-xl border border-slate-800 bg-slate-900/70 p-5">
      <div className="mb-4">
        <h2 className="font-semibold text-white">{title}</h2>
        <p className="mt-1 text-xs text-slate-500">{subtitle}</p>
      </div>
      {children}
    </section>
  );
}

function ChartLegend({ items }) {
  return (
    <div className="mt-2 flex flex-wrap gap-4">
      {items.map(([label, color]) => (
        <span key={label} className="inline-flex items-center gap-2 text-xs text-slate-400">
          <span className="h-2 w-2 rounded-full" style={{ backgroundColor: color }} />{label}
        </span>
      ))}
    </div>
  );
}

function ServiceCard({ service }) {
  return (
    <article className="rounded-xl border border-slate-800 bg-slate-900/70 p-5 transition hover:border-slate-700">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h3 className="truncate font-semibold text-white">{service.name}</h3>
          <p className="mt-1 text-xs capitalize text-slate-500">{service.environment}</p>
        </div>
        <ServiceStatusBadge status={service.status} />
      </div>
      <div className="mt-5 grid grid-cols-2 gap-3">
        <div className="rounded-lg bg-slate-950/70 p-3">
          <p className="text-xs text-slate-500">Uptime</p>
          <p className="mt-1 text-sm font-semibold text-slate-200">{Number(service.uptimePercentage ?? 100).toFixed(2)}%</p>
        </div>
        <div className="rounded-lg bg-slate-950/70 p-3">
          <p className="text-xs text-slate-500">Error threshold</p>
          <p className="mt-1 text-sm font-semibold text-slate-200">{service.errorRateThreshold}%</p>
        </div>
      </div>
      <Link to={`/services/${service._id}`} className="mt-4 inline-flex items-center gap-1 text-sm font-semibold text-cyan-300 hover:text-cyan-200">
        View Details <ArrowUpRight size={14} />
      </Link>
    </article>
  );
}
