import RealtimeRefresh from "@/components/RealtimeRefresh";
import { createClient } from "@/lib/supabase/server";
import type { InventoryTxnRow, StockRow } from "@/lib/types";
import StockManager from "./StockManager";

export const dynamic = "force-dynamic";

export default async function StockPage() {
  const supabase = await createClient();

  const [stock, txns] = await Promise.all([
    supabase.from("v_stock").select("*").order("sku", { ascending: true }).returns<StockRow[]>(),
    supabase
      .from("inventory_transactions")
      .select("id, txn_type, qty_change, qty_before, qty_after, uom, note, txn_date, products(sku, item_name)")
      .order("txn_date", { ascending: false })
      .order("id", { ascending: false })
      .limit(100)
      .returns<InventoryTxnRow[]>(),
  ]);

  const err = stock.error ?? txns.error;

  return (
    <>
      <RealtimeRefresh tables={["products", "inventory", "inventory_transactions"]} />
      {err && (
        <div className="msg bad" role="alert">
          Gagal memuat data: {err.message}
        </div>
      )}
      <StockManager rows={stock.data ?? []} txns={txns.data ?? []} />
    </>
  );
}
