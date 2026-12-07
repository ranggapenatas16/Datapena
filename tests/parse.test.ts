import { test } from "node:test";
import assert from "node:assert/strict";
import { parseMoney, parseCogs, parseQty, validateProduct, validateStockMove } from "../lib/parse.ts";
import { formatRupiah, formatRupiahExact, formatNumber, formatPercent, formatDateTime } from "../lib/format.ts";

test("parseMoney: format Indonesia & internasional", () => {
  assert.equal(parseMoney("125000"), 125000);
  assert.equal(parseMoney("125.000"), 125000); // ribuan titik
  assert.equal(parseMoney("1.250.000"), 1250000);
  assert.equal(parseMoney("1,250,000"), 1250000);
  assert.equal(parseMoney("Rp 125.000"), 125000);
  assert.equal(parseMoney("rp. 99.500"), 99500);
  assert.equal(parseMoney("12,5"), 12.5); // koma desimal
  assert.equal(parseMoney("12.5"), 12.5);
  assert.equal(parseMoney("1.234,56"), 1234.56);
  assert.equal(parseMoney("1,234.56"), 1234.56);
  assert.equal(parseMoney("0"), 0);
  assert.equal(parseMoney(".5"), 0.5);
});

test("parseMoney: input tidak valid ditolak", () => {
  for (const bad of ["", "   ", "abc", "-5", "1.2.3", "12a", "1,2,3", "1.234,56,7", null, undefined, "Rp"]) {
    assert.equal(parseMoney(bad as string | null | undefined), null, `harus null: ${String(bad)}`);
  }
});

test("parseCogs: maksimal 2 desimal", () => {
  assert.equal(parseCogs("100.50"), 100.5);
  assert.equal(parseCogs("100,55"), 100.55);
  assert.equal(parseCogs("100,555"), null); // koma = desimal (konvensi ID) -> 3 desimal ditolak, bukan dibaca 100555
  assert.equal(parseMoney("100,555"), 100.555);
  assert.equal(parseMoney("1,250"), 1.25);
  assert.equal(parseCogs("100.5555"), null);
  assert.equal(parseCogs("0"), 0);
});

test("parseQty: bilangan bulat positif saja", () => {
  assert.equal(parseQty("1"), 1);
  assert.equal(parseQty(" 25 "), 25);
  assert.equal(parseQty("2147483647"), 2147483647);
  for (const bad of ["0", "-1", "1.5", "1,5", "abc", "", "2147483648", "1e3", null]) {
    assert.equal(parseQty(bad as string | null), null, `harus null: ${String(bad)}`);
  }
});

test("validateProduct", () => {
  const ok = validateProduct({ sku: " BT-01 ", item_name: "Boots Hitam", variation: " 42 ", uom: "", cogs: "125.000" });
  assert.ok(ok.ok);
  if (ok.ok) {
    assert.deepEqual(ok.value, { sku: "BT-01", itemName: "Boots Hitam", variation: "42", uom: "PCS", cogs: 125000 });
  }
  const bad = validateProduct({ sku: "", item_name: " ", cogs: "x" });
  assert.ok(!bad.ok);
  if (!bad.ok) assert.deepEqual(Object.keys(bad.errors).sort(), ["cogs", "item_name", "sku"]);
});

test("validateStockMove", () => {
  const ok = validateStockMove({ sku: "BT-01", qty: "5", uom: "PCS", note: " restock " });
  assert.ok(ok.ok);
  if (ok.ok) assert.deepEqual(ok.value, { sku: "BT-01", qty: 5, uom: "PCS", note: "restock" });
  const bad = validateStockMove({ sku: "", qty: "0" });
  assert.ok(!bad.ok);
  if (!bad.ok) assert.deepEqual(Object.keys(bad.errors).sort(), ["qty", "sku"]);
});

test("format: rupiah, angka, persen", () => {
  assert.match(formatRupiah(125000), /^Rp\s?125\.000$/);
  assert.match(formatRupiah(-20000), /-\s?Rp\s?20\.000|Rp\s?-20\.000/);
  assert.match(formatRupiahExact(100.5), /^Rp\s?100,5$/);
  assert.equal(formatNumber(1234567), "1.234.567");
  assert.equal(formatPercent(50), "50,00%");
  assert.equal(formatPercent(null), "-");
  assert.equal(formatRupiah(undefined), "-");
});

test("format: tanggal selalu WIB (UTC+7) dari ISO UTC", () => {
  // 2026-12-06T17:30:00Z = 07 Des 2026 00:30 WIB (lewat tengah malam)
  const s = formatDateTime("2026-12-06T17:30:00Z");
  assert.match(s, /07/);
  assert.match(s, /00[.:]30/);
  assert.match(s, /WIB$/);
  assert.equal(formatDateTime(null), "-");
  assert.equal(formatDateTime("bukan tanggal"), "-");
});
