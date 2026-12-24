import { useEffect, useRef, useState } from "react";
import { Activity, ArrowLeft, Clock3, Copy, Server, Trash2 } from "lucide-react";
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
import { Link, useNavigate, useParams } from "react-router-dom";
import LogTable from "../components/LogTable";
import MetricCard from "../components/MetricCard";
import ServiceStatusBadge from "../components/ServiceStatusBadge";
import useFetchMetrics from "../hooks/useFetchMetrics";
import api from "../services/api";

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

export default function ServiceDetails() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { metrics, services, logs, loading, error, refetch } = useFetchMetrics(id);
  const service = services.find((item) => item._id === id);
  const initializedForm = useRef(false);
  const [environment, setEnvironment] = useState("production");
  const [errorRateThreshold, setErrorRateThreshold] = useState("10");
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [actionError, setActionError] = useState("");
  const [success, setSuccess] = useState("");
  const [copyError, setCopyError] = useState("");
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (service && !initializedForm.current) {
      setEnvironment(service.environment);
      setErrorRateThreshold(String(service.errorRateThreshold));
      initializedForm.current = true;
    }
  }, [service]);

  const volumeData = (metrics.volumeOverTime || []).map((item) => ({
    ...item,
    timeLabel: bucketLabel(item.timeBucket),
  }));
  const summary = metrics.summary || {};
  const hasLogs = (logs.logs || []).length > 0;
  const apiBaseUrl = (import.meta.env.VITE_API_URL || "http://localhost:5000/api").replace(/\/+$/, "");
  const curlExample = `curl -X POST "${apiBaseUrl}/logs" \\
  -H "Content-Type: application/json" \\
  -H "Authorization: Bearer <your-jwt-token>" \\
  --data-raw '{"serviceId":"${service?._id}","logLevel":"INFO","message":"Example log from my service"}'`;

  const copyCurlExample = async () => {
    setCopyError("");
    setCopied(false);
    try {
      await navigator.clipboard.writeText(curlExample);
      setCopied(true);
    } catch {
      setCopyError("Unable to copy. Please select and copy the command.");
    }
  };

  const updateService = async (event) => {
    event.preventDefault();
    setActionError("");
    setSuccess("");
    setSaving(true);
    try {
      await api.patch(`/services/${id}`, {
        environment,
        errorRateThreshold: Number(errorRateThreshold),
      });
      setSuccess("Service settings updated.");
      await refetch();
    } catch (requestError) {
      setActionError(requestError.response?.data?.message || "Unable to update service.");
    } finally {
      setSaving(false);
    }
  };

  const deleteService = async () => {
    if (!window.confirm(`Delete ${service.name}? This action cannot be undone.`)) return;
    setActionError("");
    setDeleting(true);
    try {
      await api.delete(`/services/${id}`);
      navigate("/", { replace: true });
    } catch (requestError) {
      setActionError(requestError.response?.data?.message || "Unable to delete service.");
      setDeleting(false);
    }
  };

  if (loading && !service) {
    return <PageMessage message="Loading service details…" />;
  }

  if (error && !service) {
    return <PageMessage message={error} isError />;
  }

  if (!service) {
    return (
      <PageMessage message="Service not found.">
        <Link to="/" className="mt-4 inline-flex items-center gap-2 text-sm font-semibold text-cyan-300 hover:text-cyan-200">
          <ArrowLeft size={15} /> Back to Dashboard
        </Link>
      </PageMessage>
    );
  }

  return (
    <main className="min-h-screen bg-slate-950 text-slate-100">
      <div className="mx-auto max-w-[1440px] space-y-7 px-5 py-8 lg:px-8">
        <Link to="/" className="inline-flex items-center gap-2 text-sm font-medium text-slate-400 transition hover:text-cyan-300">
          <ArrowLeft size={16} /> Back to Dashboard
        </Link>

        {(error || actionError) && (
          <div role="alert" className="rounded-xl border border-rose-500/30 bg-rose-500/10 px-4 py-3 text-sm text-rose-200">
            {actionError || error}
          </div>
        )}
        {success && (
          <div role="status" className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-4 py-3 text-sm text-emerald-200">
            {success}
          </div>
        )}
        {!loading && !error && !actionError && !hasLogs && (
          <div role="status" className="rounded-xl border border-slate-800 bg-slate-900/50 px-4 py-3 text-sm text-slate-400">
            No logs have been ingested for this service yet. Charts will populate when it starts reporting.
          </div>
        )}

        <section className="flex flex-col justify-between gap-5 rounded-2xl border border-slate-800 bg-slate-900/70 p-6 sm:flex-row sm:items-center">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.18em] text-cyan-400">Service details</p>
            <div className="mt-2 flex flex-wrap items-center gap-3">
              <h1 className="text-2xl font-semibold tracking-tight text-white">{service.name}</h1>
              <ServiceStatusBadge status={service.status} />
            </div>
            <p className="mt-2 text-sm capitalize text-slate-500">{service.environment} environment</p>
          </div>
          <div className="rounded-xl border border-slate-800 bg-slate-950/70 px-5 py-3">
            <p className="text-xs text-slate-500">Uptime</p>
            <p className="mt-1 text-xl font-semibold text-emerald-300">{Number(service.uptimePercentage ?? 100).toFixed(2)}%</p>
          </div>
        </section>

        <section className="grid gap-4 sm:grid-cols-3">
          <MetricCard icon={Server} label="Total Services" value={summary.totalServices ?? 0} subtext="Services monitored" tone="cyan" />
          <MetricCard icon={Activity} label="Total Logs" value={Number(summary.totalLogs ?? 0).toLocaleString()} subtext="For this service" tone="emerald" />
          <MetricCard icon={Clock3} label="Avg Latency" value={`${Number(summary.avgLatencyMs ?? 0).toFixed(0)} ms`} subtext={`Error rate ${Number(summary.errorRate ?? 0).toFixed(2)}%`} tone="amber" />
        </section>

        <section className="rounded-xl border border-slate-800 bg-slate-900/70 p-5">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <h2 className="font-semibold text-white">Push Logs via API</h2>
              <p className="mt-1 text-sm text-slate-500">Send logs from an external microservice using this service ID.</p>
            </div>
            <button
              type="button"
              onClick={copyCurlExample}
              className="inline-flex items-center gap-2 rounded-lg border border-slate-700 px-3 py-2 text-xs font-semibold text-slate-300 transition hover:border-cyan-400/40 hover:text-cyan-200"
            >
              <Copy size={14} /> {copied ? "Copied" : "Copy curl"}
            </button>
          </div>
          <p className="mt-4 break-all font-mono text-xs text-slate-400">Service ID: {service._id}</p>
          <pre className="mt-3 overflow-x-auto rounded-lg bg-slate-950 p-3 text-xs leading-relaxed text-cyan-100"><code>{curlExample}</code></pre>
          {copyError && <p role="alert" className="mt-2 text-xs text-rose-300">{copyError}</p>}
        </section>

        <section className="grid gap-4 xl:grid-cols-2">
          <ChartPanel title="Log Volume Over Time" subtitle="Hourly log volume for this service">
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
          </ChartPanel>
          <ChartPanel title="Error Frequency by Severity" subtitle="Logs grouped by severity">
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

        <section className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_320px]">
          <LogTable logs={logs.logs || []} />
          <section className="h-fit rounded-xl border border-slate-800 bg-slate-900/70 p-5">
            <h2 className="font-semibold text-white">Service settings</h2>
            <p className="mt-1 text-sm text-slate-500">Update this service configuration.</p>
            <form onSubmit={updateService} className="mt-5 space-y-4">
              <label className="block text-sm font-medium text-slate-300">
                Environment
                <select value={environment} onChange={(event) => setEnvironment(event.target.value)} className="mt-2 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2.5 text-sm capitalize text-white outline-none focus:border-cyan-400/60">
                  <option value="production">Production</option>
                  <option value="staging">Staging</option>
                  <option value="development">Development</option>
                </select>
              </label>
              <label className="block text-sm font-medium text-slate-300">
                Error rate threshold (%)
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
              <button type="submit" disabled={saving} className="w-full rounded-lg bg-cyan-400 px-4 py-2.5 text-sm font-bold text-slate-950 transition hover:bg-cyan-300 disabled:opacity-60">
                {saving ? "Saving…" : "Save changes"}
              </button>
            </form>
            <div className="my-5 border-t border-slate-800" />
            <button
              type="button"
              onClick={deleteService}
              disabled={deleting}
              className="inline-flex w-full items-center justify-center gap-2 rounded-lg border border-rose-500/30 px-4 py-2.5 text-sm font-semibold text-rose-300 transition hover:bg-rose-500/10 disabled:opacity-60"
            >
              <Trash2 size={15} /> {deleting ? "Deleting…" : "Delete Service"}
            </button>
          </section>
        </section>
      </div>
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

function PageMessage({ message, isError = false, children }) {
  return (
    <main className="grid min-h-screen place-items-center bg-slate-950 px-5 text-slate-100">
      <div className="text-center">
        <p className={`text-sm ${isError ? "text-rose-300" : "text-slate-400"}`}>{message}</p>
        {children}
      </div>
    </main>
  );
}
