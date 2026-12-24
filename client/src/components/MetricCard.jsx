export default function MetricCard({ icon: Icon, label, value, subtext, tone = "cyan" }) {
  const iconTones = {
    cyan: "bg-cyan-400/10 text-cyan-300 ring-cyan-400/20",
    rose: "bg-rose-400/10 text-rose-300 ring-rose-400/20",
    amber: "bg-amber-400/10 text-amber-300 ring-amber-400/20",
    emerald: "bg-emerald-400/10 text-emerald-300 ring-emerald-400/20",
  };

  return (
    <article className="rounded-xl border border-slate-800 bg-slate-900/70 p-5 shadow-lg shadow-black/10">
      <div className="flex items-start justify-between">
        <div>
          <p className="text-sm font-medium text-slate-400">{label}</p>
          <p className="mt-3 text-3xl font-semibold tracking-tight text-white">{value}</p>
        </div>
        {Icon && (
          <span className={`grid h-10 w-10 place-items-center rounded-lg ring-1 ${iconTones[tone] || iconTones.cyan}`}>
            <Icon size={19} />
          </span>
        )}
      </div>
      {subtext && <p className="mt-3 text-xs text-slate-500">{subtext}</p>}
    </article>
  );
}
