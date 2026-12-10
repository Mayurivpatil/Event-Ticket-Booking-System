const VARIANT_STYLES = {
  CONFIRMED: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  CANCELLED: 'bg-rose-50 text-rose-700 border-rose-200',
  AVAILABLE: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  LOW: 'bg-amber-50 text-amber-700 border-amber-200',
  SOLD_OUT: 'bg-rose-50 text-rose-700 border-rose-200',
  CATEGORY: 'bg-indigo-50 text-indigo-700 border-indigo-200',
};

export default function StatusBadge({ label, variant = 'CATEGORY' }) {
  const classes = VARIANT_STYLES[variant] || VARIANT_STYLES.CATEGORY;
  return (
    <span
      className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold border ${classes}`}
    >
      {label}
    </span>
  );
}
