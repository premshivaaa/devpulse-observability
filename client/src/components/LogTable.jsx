import { useMemo, useState } from "react";
import { ChevronDown, ChevronRight, Search } from "lucide-react";

const levels = ["ALL", "INFO", "WARN", "ERROR", "FATAL"];
const levelStyles = {
  INFO: "bg-sky-400/10 text-sky-300 ring-sky-400/20",
  WARN: "bg-amber-400/10 text-amber-300 ring-amber-400/20",
  ERROR: "bg-rose-400/10 text-rose-300 ring-rose-400/20",
  FATAL: "bg-fuchsia-400/10 text-fuchsia-300 ring-fuchsia-400/20",
};

function serviceName(log) {
  return typeof log.serviceId === "object" ? log.serviceId?.name || "Unknown service" : "—";
}

export default function LogTable({ logs = [] }) {
  const [logLevel, setLogLevel] = useState("ALL");
  const [search, setSearch] = useState("");
  const [expanded, setExpanded] = useState(null);

  const filteredLogs = useMemo(() => {
    const query = search.trim().toLowerCase();
    return logs.filter((log) => {
      const matchesLevel = logLevel === "ALL" || log.logLevel === logLevel;
      const searchable = [log.message, serviceName(log), log.logLevel].join(" ").toLowerCase();
      return matchesLevel && (!query || searchable.includes(query));
    });
  }, [logs, logLevel, search]);

  return (
    <section className="overflow-hidden rounded-xl border border-slate-800 bg-slate-900/70">
      <div className="flex flex-col gap-4 border-b border-slate-800 p-5 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="font-semibold text-white">Recent logs</h2>
          <p className="mt-1 text-xs text-slate-500">{filteredLogs.length} matching entries</p>
        </div>
        <div className="flex flex-col gap-3 sm:flex-row">
          <div className="flex flex-wrap gap-1 rounded-lg bg-slate-950 p-1">
            {levels.map((level) => (
              <button
                key={level}
                type="button"
                onClick={() => setLogLevel(level)}
                className={`rounded-md px-2.5 py-1.5 text-xs font-semibold transition ${
                  logLevel === level ? "bg-slate-800 text-white" : "text-slate-500 hover:text-slate-200"
                }`}
              >
                {level}
              </button>
            ))}
          </div>
          <label className="relative block">
            <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-500" />
            <input
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Search logs"
              className="w-full rounded-lg border border-slate-800 bg-slate-950 py-2 pl-9 pr-3 text-sm text-slate-200 outline-none placeholder:text-slate-600 focus:border-cyan-400/50 sm:w-48"
            />
          </label>
        </div>
      </div>
      <div className="overflow-x-auto">
        <table className="w-full min-w-[760px] text-left text-sm">
          <thead className="bg-slate-950/60 text-xs uppercase tracking-wider text-slate-500">
            <tr>
              <th className="w-10 px-4 py-3" />
              <th className="px-4 py-3 font-medium">Timestamp</th>
              <th className="px-4 py-3 font-medium">Service</th>
              <th className="px-4 py-3 font-medium">Level</th>
              <th className="px-4 py-3 font-medium">Response</th>
              <th className="px-4 py-3 font-medium">Message</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-800/80">
            {filteredLogs.map((log) => {
              const isExpanded = expanded === log._id;
              return (
                <LogRow
                  key={log._id}
                  log={log}
                  isExpanded={isExpanded}
                  onToggle={() => setExpanded(isExpanded ? null : log._id)}
                />
              );
            })}
            {filteredLogs.length === 0 && (
              <tr>
                <td colSpan={6} className="px-4 py-12 text-center text-sm text-slate-500">
                  {logs.length === 0 ? "No logs available yet." : "No matching log entries."}
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </section>
  );
}

function LogRow({ log, isExpanded, onToggle }) {
  const metadata = log.metadata && typeof log.metadata.toJSON === "function"
    ? log.metadata.toJSON()
    : log.metadata;

  return (
    <>
      <tr className="text-slate-300 transition hover:bg-slate-800/30">
        <td className="px-4 py-3">
          <button type="button" onClick={onToggle} aria-label={isExpanded ? "Collapse log details" : "Expand log details"}>
            {isExpanded ? <ChevronDown size={16} className="text-slate-500" /> : <ChevronRight size={16} className="text-slate-500" />}
          </button>
        </td>
        <td className="whitespace-nowrap px-4 py-3 text-xs text-slate-500">
          {log.timestamp ? new Date(log.timestamp).toLocaleString() : "—"}
        </td>
        <td className="px-4 py-3 font-medium text-slate-300">{serviceName(log)}</td>
        <td className="px-4 py-3">
          <span className={`rounded-md px-2 py-1 text-[10px] font-bold tracking-wide ring-1 ${levelStyles[log.logLevel] || "bg-slate-800 text-slate-300 ring-slate-700"}`}>
            {log.logLevel}
          </span>
        </td>
        <td className="whitespace-nowrap px-4 py-3 text-xs text-slate-400">
          {Number(log.responseTimeMs || 0).toFixed(0)} ms
        </td>
        <td className="max-w-sm truncate px-4 py-3 text-slate-300">{log.message}</td>
      </tr>
      {isExpanded && (
        <tr className="bg-slate-950/50">
          <td colSpan={6} className="px-8 py-4">
            <div className="grid gap-4 md:grid-cols-2">
              <div>
                <p className="mb-2 text-xs font-semibold uppercase tracking-wider text-slate-500">Stack trace</p>
                <pre className="max-h-48 overflow-auto whitespace-pre-wrap break-words rounded-lg border border-slate-800 bg-slate-950 p-3 text-xs text-rose-200/80">
                  {log.stackTrace || "No stack trace attached."}
                </pre>
              </div>
              <div>
                <p className="mb-2 text-xs font-semibold uppercase tracking-wider text-slate-500">Metadata</p>
                <pre className="max-h-48 overflow-auto whitespace-pre-wrap break-words rounded-lg border border-slate-800 bg-slate-950 p-3 text-xs text-cyan-100/80">
                  {metadata && Object.keys(metadata).length ? JSON.stringify(metadata, null, 2) : "No metadata attached."}
                </pre>
              </div>
            </div>
          </td>
        </tr>
      )}
    </>
  );
}
