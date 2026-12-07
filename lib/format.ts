// Format tampilan. Semua tanggal ditampilkan di Asia/Jakarta, apa pun zona waktu peramban.

const TZ = "Asia/Jakarta";

const rupiah0 = new Intl.NumberFormat("id-ID", { style: "currency", currency: "IDR", maximumFractionDigits: 0 });
const rupiah2 = new Intl.NumberFormat("id-ID", {
  style: "currency",
  currency: "IDR",
  minimumFractionDigits: 0,
  maximumFractionDigits: 2,
});
const int = new Intl.NumberFormat("id-ID", { maximumFractionDigits: 0 });
const pct = new Intl.NumberFormat("id-ID", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

export function formatRupiah(n: number | null | undefined): string {
  if (n == null || !Number.isFinite(n)) return "-";
  return rupiah0.format(n);
}

/** Untuk COGS per unit (boleh berkoma). */
export function formatRupiahExact(n: number | null | undefined): string {
  if (n == null || !Number.isFinite(n)) return "-";
  return rupiah2.format(n);
}

export function formatNumber(n: number | null | undefined): string {
  if (n == null || !Number.isFinite(n)) return "-";
  return int.format(n);
}

export function formatPercent(n: number | null | undefined): string {
  if (n == null || !Number.isFinite(n)) return "-";
  return pct.format(n) + "%";
}

export function formatDateTime(iso: string | null | undefined): string {
  if (!iso) return "-";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "-";
  return (
    new Intl.DateTimeFormat("id-ID", {
      timeZone: TZ,
      day: "2-digit",
      month: "short",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
      hour12: false,
    }).format(d) + " WIB"
  );
}
