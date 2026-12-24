const statusStyles = {
  Healthy: "border-emerald-400/20 bg-emerald-400/10 text-emerald-300",
  Degraded: "border-amber-400/20 bg-amber-400/10 text-amber-300",
  Down: "border-rose-400/20 bg-rose-400/10 text-rose-300",
};

const dotStyles = {
  Healthy: "bg-emerald-400",
  Degraded: "bg-amber-400",
  Down: "bg-rose-400",
};

export default function ServiceStatusBadge({ status = "Healthy" }) {
  const tone = statusStyles[status] ? status : "Down";

  return (
    <span className={`inline-flex items-center gap-2 rounded-full border px-2.5 py-1 text-xs font-semibold ${statusStyles[tone]}`}>
      <span className="relative flex h-2 w-2">
        <span className={`absolute inline-flex h-full w-full animate-ping rounded-full opacity-50 ${dotStyles[tone]}`} />
        <span className={`relative inline-flex h-2 w-2 rounded-full ${dotStyles[tone]}`} />
      </span>
      {status}
    </span>
  );
}
