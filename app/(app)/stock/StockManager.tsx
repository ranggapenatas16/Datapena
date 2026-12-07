"use client";

import { startTransition, useActionState, useEffect, useMemo, useRef, useState } from "react";
import { addStock, offlineSale, saveProduct } from "./actions";
import { formatDateTime, formatNumber, formatRupiah, formatRupiahExact } from "@/lib/format";
import { LOW_STOCK_THRESHOLD, TXN_LABEL, type ActionResult, type InventoryTxnRow, type StockRow } from "@/lib/types";

type Dialog =
  | { kind: "product"; row?: StockRow }
  | { kind: "in"; row?: StockRow }
  | { kind: "out"; row?: StockRow };

type FormAction = (prev: ActionResult | null, formData: FormData) => Promise<ActionResult>;

export default function StockManager({ rows, txns }: { rows: StockRow[]; txns: InventoryTxnRow[] }) {
  const [tab, setTab] = useState<"stok" | "riwayat">("stok");
  const [q, setQ] = useState("");
  const [dlg, setDlg] = useState<Dialog | null>(null);
  const [flash, setFlash] = useState<string | null>(null);

  // Pesan sukses lama dihapus saat dialog baru dibuka, agar tidak terbaca sebagai hasil aksi berikutnya.
  const open = (d: Dialog) => {
    setFlash(null);
    setDlg(d);
  };

  const filtered = useMemo(() => {
    const s = q.trim().toLowerCase();
    if (!s) return rows;
    return rows.filter((r) => [r.sku, r.item_name, r.variation ?? ""].some((v) => v.toLowerCase().includes(s)));
  }, [rows, q]);

  const totals = useMemo(
    () => ({
      qty: filtered.reduce((a, r) => a + r.qty, 0),
      value: filtered.reduce((a, r) => a + r.total_value, 0),
    }),
    [filtered]
  );

  const activeRows = rows.filter((r) => r.active);

  return (
    <>
      <div className="page-head">
        <div>
          <h1>Stock</h1>
          <div className="muted">Master produk, stok saat ini, dan riwayat pergerakan.</div>
        </div>
        <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
          <button className="btn" onClick={() => open({ kind: "out" })} disabled={activeRows.length === 0}>
            Penjualan Offline
          </button>
          <button className="btn" onClick={() => open({ kind: "in" })} disabled={activeRows.length === 0}>
            Tambah Stock
          </button>
          <button className="btn primary" onClick={() => open({ kind: "product" })}>
            + Produk Baru
          </button>
        </div>
      </div>

      {flash && (
        <div className="msg ok" role="status">
          {flash}
        </div>
      )}

      <div className="tabs" role="tablist">
        <button className="tab" role="tab" aria-selected={tab === "stok"} onClick={() => setTab("stok")}>
          Daftar Stok ({rows.length})
        </button>
        <button className="tab" role="tab" aria-selected={tab === "riwayat"} onClick={() => setTab("riwayat")}>
          Riwayat
        </button>
      </div>

      {tab === "stok" ? (
        <>
          <div className="toolbar">
            <input
              type="search"
              placeholder="Cari SKU, nama, atau variasi…"
              value={q}
              onChange={(e) => setQ(e.target.value)}
              aria-label="Cari produk"
            />
          </div>
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>SKU</th>
                  <th>Item</th>
                  <th>Variasi</th>
                  <th className="num">Stok</th>
                  <th>UOM</th>
                  <th className="num">COGS/unit</th>
                  <th className="num">Nilai stok</th>
                  <th />
                </tr>
              </thead>
              <tbody>
                {filtered.map((r) => (
                  <tr key={r.product_id}>
                    <td>
                      <strong>{r.sku}</strong>
                      {!r.active && (
                        <>
                          {" "}
                          <span className="pill neutral">Nonaktif</span>
                        </>
                      )}
                    </td>
                    <td>{r.item_name}</td>
                    <td className="muted">{r.variation ?? "-"}</td>
                    <td className="num">
                      <span className={`pill ${r.qty === 0 ? "bad" : r.qty <= LOW_STOCK_THRESHOLD ? "warn" : "ok"}`}>
                        {formatNumber(r.qty)}
                      </span>
                    </td>
                    <td>{r.uom}</td>
                    <td className="num">{formatRupiahExact(r.cogs_per_unit)}</td>
                    <td className="num">{formatRupiah(r.total_value)}</td>
                    <td>
                      <div className="row-actions">
                        <button className="btn sm" onClick={() => open({ kind: "in", row: r })} disabled={!r.active}>
                          + Stok
                        </button>
                        <button
                          className="btn sm"
                          onClick={() => open({ kind: "out", row: r })}
                          disabled={!r.active || r.qty === 0}
                        >
                          Jual
                        </button>
                        <button className="btn sm" onClick={() => open({ kind: "product", row: r })}>
                          Edit
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
                {filtered.length === 0 && (
                  <tr>
                    <td colSpan={8} className="empty">
                      {rows.length === 0 ? "Belum ada produk. Mulai dengan “+ Produk Baru”." : "Tidak ada produk yang cocok."}
                    </td>
                  </tr>
                )}
              </tbody>
              {filtered.length > 0 && (
                <tfoot>
                  <tr>
                    <th colSpan={3}>Total ({filtered.length} produk)</th>
                    <th className="num">{formatNumber(totals.qty)}</th>
                    <th />
                    <th />
                    <th className="num">{formatRupiah(totals.value)}</th>
                    <th />
                  </tr>
                </tfoot>
              )}
            </table>
          </div>
        </>
      ) : (
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Waktu</th>
                <th>SKU</th>
                <th>Jenis</th>
                <th className="num">Perubahan</th>
                <th className="num">Sebelum → Sesudah</th>
                <th>Catatan</th>
              </tr>
            </thead>
            <tbody>
              {txns.map((t) => (
                <tr key={t.id}>
                  <td className="muted">{formatDateTime(t.txn_date)}</td>
                  <td>
                    <strong>{t.products?.sku ?? "-"}</strong>
                  </td>
                  <td>{TXN_LABEL[t.txn_type] ?? t.txn_type}</td>
                  <td className="num">
                    <span className={`pill ${t.qty_change > 0 ? "ok" : "neutral"}`}>
                      {t.qty_change > 0 ? "+" : ""}
                      {formatNumber(t.qty_change)} {t.uom ?? ""}
                    </span>
                  </td>
                  <td className="num">
                    {formatNumber(t.qty_before)} → {formatNumber(t.qty_after)}
                  </td>
                  <td className="muted">{t.note ?? ""}</td>
                </tr>
              ))}
              {txns.length === 0 && (
                <tr>
                  <td colSpan={6} className="empty">
                    Belum ada riwayat.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
          {txns.length >= 100 && <div className="hint" style={{ padding: 10 }}>Menampilkan 100 pergerakan terbaru.</div>}
        </div>
      )}

      {dlg && (
        <Modal onClose={() => setDlg(null)}>
          {dlg.kind === "product" ? (
            <ProductForm
              row={dlg.row}
              onDone={(m) => {
                setFlash(m);
                setDlg(null);
              }}
              onCancel={() => setDlg(null)}
            />
          ) : (
            <MoveForm
              mode={dlg.kind}
              rows={activeRows}
              initialSku={dlg.row?.sku}
              onDone={(m) => {
                setFlash(m);
                setDlg(null);
              }}
              onCancel={() => setDlg(null)}
            />
          )}
        </Modal>
      )}
    </>
  );
}

/* ---------------------------------------------------------------- */

function Modal({ onClose, children }: { onClose: () => void; children: React.ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const el = ref.current;
    if (el && !el.open) el.showModal();
  }, []);
  return (
    <dialog ref={ref} onClose={onClose} onCancel={onClose}>
      {children}
    </dialog>
  );
}

function Field({
  label,
  name,
  error,
  hint,
  children,
}: {
  label: string;
  name: string;
  error?: string;
  hint?: string;
  children: React.ReactNode;
}) {
  return (
    <div className="field">
      <label htmlFor={name}>{label}</label>
      {children}
      {hint && !error && <div className="hint">{hint}</div>}
      {error && <div className="err">{error}</div>}
    </div>
  );
}

function useSubmit(action: FormAction, onDone: (message: string) => void) {
  const [state, formAction, pending] = useActionState<ActionResult | null, FormData>(action, null);
  const notified = useRef<ActionResult | null>(null);
  useEffect(() => {
    if (state?.ok && notified.current !== state) {
      notified.current = state;
      onDone(state.message);
    }
  }, [state, onDone]);
  // Submit manual (bukan <form action>): React 19 mengosongkan seluruh isian setelah form action selesai,
  // termasuk saat validasi gagal, sehingga pengguna kehilangan ketikannya. Dengan ini isian tetap.
  const onSubmit = (ev: React.FormEvent<HTMLFormElement>) => {
    ev.preventDefault();
    const data = new FormData(ev.currentTarget);
    startTransition(() => formAction(data));
  };
  return { state, onSubmit, pending };
}

function ProductForm({
  row,
  onDone,
  onCancel,
}: {
  row?: StockRow;
  onDone: (m: string) => void;
  onCancel: () => void;
}) {
  const { state, onSubmit, pending } = useSubmit(saveProduct, onDone);
  const e = state?.errors ?? {};
  return (
    <form onSubmit={onSubmit} noValidate>
      <div className="dlg-body">
        <h2>{row ? `Edit produk ${row.sku}` : "Produk baru"}</h2>
        {state && !state.ok && (
          <div className="msg bad" role="alert">
            {state.message}
          </div>
        )}
        <Field label="SKU" name="sku" error={e.sku}>
          <input id="sku" name="sku" defaultValue={row?.sku ?? ""} readOnly={!!row} required />
        </Field>
        <Field label="Nama item" name="item_name" error={e.item_name}>
          <input id="item_name" name="item_name" defaultValue={row?.item_name ?? ""} required />
        </Field>
        <Field label="Variasi (opsional)" name="variation">
          <input id="variation" name="variation" defaultValue={row?.variation ?? ""} />
        </Field>
        <Field label="UOM" name="uom">
          <input id="uom" name="uom" defaultValue={row?.uom ?? "PCS"} />
        </Field>
        <Field
          label="COGS per unit (Rp)"
          name="cogs"
          error={e.cogs}
          hint="Format Indonesia: titik ribuan, koma desimal (125.000 atau 125000). Mengubah COGS hanya berlaku untuk transaksi berikutnya; transaksi lama memakai snapshot COGS saat itu."
        >
          <input id="cogs" name="cogs" inputMode="decimal" defaultValue={row ? String(row.cogs_per_unit) : ""} required />
        </Field>
        {!row && <div className="hint">Stok awal 0. Tambahkan stok lewat “Tambah Stock”.</div>}
      </div>
      <div className="dlg-foot">
        <button type="button" className="btn" onClick={onCancel}>
          Batal
        </button>
        <button className="btn primary" type="submit" disabled={pending}>
          {pending ? "Menyimpan…" : "Simpan"}
        </button>
      </div>
    </form>
  );
}

function MoveForm({
  mode,
  rows,
  initialSku,
  onDone,
  onCancel,
}: {
  mode: "in" | "out";
  rows: StockRow[];
  initialSku?: string;
  onDone: (m: string) => void;
  onCancel: () => void;
}) {
  const { state, onSubmit, pending } = useSubmit(mode === "in" ? addStock : offlineSale, onDone);
  const [sku, setSku] = useState(initialSku ?? rows[0]?.sku ?? "");
  const current = rows.find((r) => r.sku === sku);
  const e = state?.errors ?? {};
  const isIn = mode === "in";

  return (
    <form onSubmit={onSubmit} noValidate>
      <div className="dlg-body">
        <h2>{isIn ? "Tambah Stock" : "Penjualan Offline"}</h2>
        {state && !state.ok && (
          <div className="msg bad" role="alert">
            {state.message}
          </div>
        )}
        <Field label="Produk" name="sku" error={e.sku}>
          <select id="sku" name="sku" value={sku} onChange={(ev) => setSku(ev.target.value)}>
            {rows.map((r) => (
              <option key={r.product_id} value={r.sku}>
                {r.sku} — {r.item_name}
                {r.variation ? ` (${r.variation})` : ""}
              </option>
            ))}
          </select>
          {current && (
            <div className="hint">
              Stok saat ini: {formatNumber(current.qty)} {current.uom}
            </div>
          )}
        </Field>
        <input type="hidden" name="uom" value={current?.uom ?? ""} />
        <Field label={`Jumlah (${current?.uom ?? "unit"})`} name="qty" error={e.qty}>
          <input id="qty" name="qty" inputMode="numeric" autoComplete="off" required autoFocus />
        </Field>
        <Field label="Catatan (opsional)" name="note">
          <input id="note" name="note" />
        </Field>
      </div>
      <div className="dlg-foot">
        <button type="button" className="btn" onClick={onCancel}>
          Batal
        </button>
        <button className="btn primary" type="submit" disabled={pending}>
          {pending ? "Menyimpan…" : isIn ? "Tambah" : "Catat penjualan"}
        </button>
      </div>
    </form>
  );
}
