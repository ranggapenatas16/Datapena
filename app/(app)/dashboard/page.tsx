import RealtimeRefresh from "@/components/RealtimeRefresh";
import StatCard from "@/components/StatCard";
import { createClient } from "@/lib/supabase/server";
import { formatDateTime, formatNumber, formatPercent, formatRupiah } from "@/lib/format";
import {
  LOW_STOCK_THRESHOLD,
  TXN_LABEL,
  type DashboardRow,
  type FinanceSummaryRow,
  type InventoryTxnRow,
  type StockRow,
} from "@/lib/types";

export const dynamic = "force-dynamic";

export default async function DashboardPage() {
  const supabase = await createClient();

  const [dash, fin, low, recent] = await Promise.all([
    supabase.from("v_dashboard").select("*").single<DashboardRow>(),
    supabase.from("v_finance_summary").select("*").single<FinanceSummaryRow>(),
    supabase
      .from("v_stock")
      .select("product_id, sku, item_name, variation, qty, uom, active")
      .eq("active", true)
      .lte("qty", LOW_STOCK_THRESHOLD)
      .order("qty", { ascending: true })
      .order("sku", { ascending: true })
      .limit(10)
      .returns<Pick<StockRow, "product_id" | "sku" | "item_name" | "variation" | "qty" | "uom" | "active">[]>(),
    supabase
      .from("inventory_transactions")
      .select("id, txn_type, qty_change, qty_before, qty_after, uom, note, txn_date, products(sku, item_name)")
      .order("txn_date", { ascending: false })
      .order("id", { ascending: false })
      .limit(8)
      .returns<InventoryTxnRow[]>(),
  ]);

  const err = dash.error ?? fin.error ?? low.error ?? recent.error;
  const d = dash.data;
  const f = fin.data;

  return (
    <>
      <RealtimeRefresh
        tables={["orders", "shipments", "problem_orders", "inventory", "inventory_transactions", "finance_transactions"]}
      />
      <div className="page-head">
        <div>
          <h1>Dashboard</h1>
          <div className="muted">Ringkasan seluruh data. Waktu dalam WIB.</div>
        </div>
      </div>

      {err && (
        <div className="msg bad" role="alert">
          Gagal memuat data: {err.message}
        </div>
      )}

      {d && (
        <div className="grid">
          <StatCard label="Total Order" value={formatNumber(d.total_order)} />
          <StatCard label="Pesanan Dikirim" value={formatNumber(d.total_pesanan_dikirim)} />
          <StatCard label="Pesanan Bermasalah (aktif)" value={formatNumber(d.total_pesanan_bermasalah)} />
          <StatCard label="Total Stock (unit)" value={formatNumber(d.total_stock)} />
          <StatCard label="Total Pendapatan" value={formatRupiah(d.total_pendapatan)} />
          <StatCard label="Total COGS" value={formatRupiah(d.total_cogs)} />
          <StatCard
            label="Total Profit"
            value={formatRupiah(d.total_profit)}
            tone={d.total_profit > 0 ? "pos" : d.total_profit < 0 ? "neg" : undefined}
          />
          <StatCard
            label="Persen Profit (terhadap COGS)"
            value={formatPercent(f?.persen_profit_keseluruhan)}
            tone={
              f?.persen_profit_keseluruhan != null
                ? f.persen_profit_keseluruhan > 0
                  ? "pos"
                  : f.persen_profit_keseluruhan < 0
                  ? "neg"
                  : undefined
                : undefined
            }
          />
        </div>
      )}

      <div className="two-col">
        <section>
          <h2>Stok menipis (≤ {LOW_STOCK_THRESHOLD})</h2>
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>SKU</th>
                  <th>Item</th>
                  <th className="num">Stok</th>
                </tr>
              </thead>
              <tbody>
                {(low.data ?? []).map((r) => (
                  <tr key={r.product_id}>
                    <td>
                      <strong>{r.sku}</strong>
                    </td>
                    <td>
                      {r.item_name}
                      {r.variation ? <span className="muted"> · {r.variation}</span> : null}
                    </td>
                    <td className="num">
                      <span className={`pill ${r.qty === 0 ? "bad" : "warn"}`}>
                        {formatNumber(r.qty)} {r.uom}
                      </span>
                    </td>
                  </tr>
                ))}
                {(low.data ?? []).length === 0 && (
                  <tr>
                    <td colSpan={3} className="empty">
                      Tidak ada stok yang menipis.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </section>

        <section>
          <h2>Pergerakan stok terbaru</h2>
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Waktu</th>
                  <th>SKU</th>
                  <th>Jenis</th>
                  <th className="num">Perubahan</th>
                </tr>
              </thead>
              <tbody>
                {(recent.data ?? []).map((t) => (
                  <tr key={t.id}>
                    <td className="muted">{formatDateTime(t.txn_date)}</td>
                    <td>{t.products?.sku ?? "-"}</td>
                    <td>{TXN_LABEL[t.txn_type] ?? t.txn_type}</td>
                    <td className="num">
                      <span className={`pill ${t.qty_change > 0 ? "ok" : "neutral"}`}>
                        {t.qty_change > 0 ? "+" : ""}
                        {formatNumber(t.qty_change)}
                      </span>
                    </td>
                  </tr>
                ))}
                {(recent.data ?? []).length === 0 && (
                  <tr>
                    <td colSpan={4} className="empty">
                      Belum ada pergerakan stok.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </section>
      </div>
    </>
  );
}
