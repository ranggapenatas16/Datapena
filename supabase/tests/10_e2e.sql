-- Uji end-to-end logika database. Jalankan setelah migrasi + shim.
-- Setiap skenario memakai ASSERT; jika ada yang gagal, psql berhenti dengan error.
\set ON_ERROR_STOP on
\set QUIET on
set client_min_messages = notice;

-- pengguna pertama => owner aktif; pengguna kedua => nonaktif
insert into auth.users (id, email) values
  ('00000000-0000-0000-0000-000000000001', 'owner@test'),
  ('00000000-0000-0000-0000-000000000002', 'inactive@test');
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-000000000001', false);

do $$
declare r jsonb; v_resi bigint; v_ship bigint; v_run bigint; v_pay bigint; v_ret bigint; v_s jsonb;
        a int; b int; v_n int; v_id bigint;
begin
  assert (select active and role='owner' from profiles where id='00000000-0000-0000-0000-000000000001'), 'T0 owner';
  assert (select not active from profiles where id='00000000-0000-0000-0000-000000000002'), 'T0 user kedua nonaktif';
  raise notice 'PASS T0  pengguna pertama owner aktif, berikutnya nonaktif';

  ---------------- STOCK / MASTER ----------------
  perform upsert_product('SKU-A','Boots A','40','PCS',20000);
  perform upsert_product('SKU-B','Boots B','41','PCS',60000);
  perform upsert_product('SKU-C','Item tanpa COGS',null,'PCS',0);
  perform upsert_product('SKU-D','D',null,'PCS',10000);
  perform upsert_product('SKU-E','E',null,'PCS',10000);
  perform upsert_product('SKU-F','F',null,'PCS',10000);
  perform add_stock('SKU-A',100,'PCS','awal'); perform add_stock('SKU-B',100,'PCS','awal');
  perform add_stock('SKU-C',10,'PCS','awal');  perform add_stock('SKU-D',10,'PCS','awal');
  perform add_stock('SKU-E',10,'PCS','awal');  perform add_stock('SKU-F',10,'PCS','awal');

  begin perform offline_sale('SKU-A',101,'PCS','x'); assert false, 'harus gagal';
  exception when others then assert sqlerrm like 'Stok tidak cukup%', 'T1a '||sqlerrm; end;
  begin perform offline_sale('SKU-ZZZ',1,'PCS','x'); assert false, 'harus gagal';
  exception when others then assert sqlerrm like 'SKU tidak valid%', 'T1b '||sqlerrm; end;
  begin perform offline_sale('SKU-A',1,'BOX','x'); assert false, 'harus gagal';
  exception when others then assert sqlerrm like 'UOM tidak sesuai%', 'T1c '||sqlerrm; end;
  begin perform add_stock('SKU-A',0,'PCS','x'); assert false, 'harus gagal';
  exception when others then assert sqlerrm like 'Jumlah harus%', 'T1d '||sqlerrm; end;
  perform offline_sale('SKU-A',5,'PCS','toko');   -- A: 95
  perform add_stock('SKU-A',5,'PCS','restock');   -- A: 100
  assert (select qty from v_stock where sku='SKU-A') = 100, 'T1e stok A';
  assert (select count(*) from inventory_transactions where product_id=(select id from products where sku='SKU-A')) = 3, 'T1f riwayat';
  raise notice 'PASS T1  master produk, tambah stok, penjualan offline + validasi (stok tidak negatif, SKU, UOM)';

  ---------------- UPLOAD & PENCOCOKAN ----------------
  v_resi := stage_upload('RESI','resi.xlsx','h-resi-1', jsonb_build_array(
    jsonb_build_object('order_id','ORD001','resi_no','RESI001'),
    jsonb_build_object('order_id','ORD002','resi_no','RESI002'),            -- batal
    jsonb_build_object('order_id','ORD003','resi_no','RESI003-X'),          -- resi beda
    jsonb_build_object('order_id','000123','resi_no','000987654'),          -- angka nol di depan
    jsonb_build_object('order_id','ORD005','resi_no','RESI005'),
    jsonb_build_object('order_id','ORD006','resi_no','RESI006'),
    jsonb_build_object('order_id','ORD007','resi_no','RESI007'),
    jsonb_build_object('order_id','ORD009','resi_no','RESI009'),
    jsonb_build_object('order_id','ORD001','resi_no','RESI001'),            -- baris duplikat
    jsonb_build_object('order_id','','resi_no','RESI-KOSONG')));            -- baris error
  v_ship := stage_upload('SHIPPED','kirim.xlsx','h-ship-1', jsonb_build_array(
    jsonb_build_object('order_date','2026-12-01','ship_date','2026-12-02','order_id','ORD001','resi_no','RESI001','courier','JNE','sku','SKU-A','variation','40','qty','2','uom','PCS'),
    jsonb_build_object('order_date','2026-12-01','ship_date','2026-12-02','order_id','ORD001','resi_no','RESI001','courier','JNE','sku','SKU-B','variation','41','qty','1','uom','PCS'),
    jsonb_build_object('order_date','2026-12-01','ship_date','2026-12-02','order_id','ORD001','resi_no','RESI001','courier','JNE','sku','SKU-A','variation','40','qty','2','uom','PCS'), -- duplikat
    jsonb_build_object('order_date','2026-12-01','ship_date','2026-12-02','order_id','ORD003','resi_no','RESI003','courier','JNT','sku','SKU-A','qty','1'),
    jsonb_build_object('order_date','2026-12-03','ship_date','2026-12-04','order_id','000123','resi_no','000987654','courier','SiCepat','sku','SKU-A','qty','1'),
    jsonb_build_object('order_date','2026-12-03','ship_date','2026-12-04','order_id','ORD005','resi_no','RESI005','courier','JNE','sku','SKU-C','qty','1'),
    jsonb_build_object('order_date','2026-12-03','ship_date','2026-12-04','order_id','ORD006','resi_no','RESI006','courier','JNE','sku','SKU-A','qty','3'),
    jsonb_build_object('order_date','2026-12-03','ship_date','2026-12-04','order_id','ORD007','resi_no','RESI007','courier','JNE','sku','SKU-B','qty','1'),
    jsonb_build_object('order_date','2026-12-03','ship_date','2026-12-04','order_id','ORD008','resi_no','RESI008','courier','JNE','sku','SKU-A','qty','1'),  -- tidak ada di resi
    jsonb_build_object('order_date','2026-12-05','ship_date','2026-12-05','order_id','ORD009','resi_no','RESI009','courier','JNE','sku','SKU-D','qty','1'),
    jsonb_build_object('order_date','2026-12-05','ship_date','2026-12-05','order_id','ORD009','resi_no','RESI009','courier','JNE','sku','SKU-E','qty','1'),
    jsonb_build_object('order_date','2026-12-05','ship_date','2026-12-05','order_id','ORD009','resi_no','RESI009','courier','JNE','sku','SKU-F','qty','1'),
    jsonb_build_object('order_date','2026-12-05','ship_date','2026-12-05','order_id','ORD010','resi_no','RESI010','courier','JNE','sku','SKU-A','qty','abc')));  -- QTY error
  assert (select error_rows from upload_history where id=v_resi) = 1, 'T2a error resi';
  assert (select error_rows from upload_history where id=v_ship) = 1, 'T2b error qty';

  v_run := match_orders(v_resi, v_ship);
  select summary into v_s from match_runs where id=v_run;
  raise notice 'summary pencocokan: %', v_s;
  assert (v_s->>'matched')::int = 6,             'T2c matched';      -- ORD001,000123,ORD005,ORD006,ORD007,ORD009
  assert (v_s->>'cancelled')::int = 1,           'T2d cancelled';    -- ORD002
  assert (v_s->>'resi_mismatch')::int = 1,       'T2e mismatch';     -- ORD003 (bukan batal!)
  assert (v_s->>'shipped_not_in_resi')::int = 1, 'T2f ORD008';
  assert (v_s->>'dup_resi_rows')::int = 1,       'T2g dup resi';
  assert (v_s->>'dup_shipped_rows')::int = 1,    'T2h dup shipped';
  assert exists (select 1 from review_items where kind='RESI_MISMATCH' and order_id='ORD003'), 'T2i review mismatch';
  assert exists (select 1 from match_results where run_id=v_run and order_id='000123' and category='MATCHED'), 'T2j leading zero';
  raise notice 'PASS T2  pencocokan: matched/batal/resi beda (masuk pengecekan, bukan batal)/duplikat/leading zero';

  ---------------- PROSES PESANAN DIKIRIM ----------------
  r := process_shipped(v_run);
  assert (r->>'created')::int = 6, 'T3a created '||r;
  assert (select count(*) from orders) = 6, 'T3b orders';
  assert (select count(*) from order_items where order_ref=(select id from orders where order_id='ORD001')) = 2, 'T3c duplikat dibuang';
  assert (select cogs_per_unit_snapshot from order_items oi join orders o on o.id=oi.order_ref where o.order_id='ORD001' and oi.sku='SKU-A') = 20000, 'T3d snapshot';
  -- stok A: 100 -2(ORD001) -1(000123) -3(ORD006) = 94 ; B: 100 -1 -1 = 98
  assert (select qty from v_stock where sku='SKU-A') = 94, 'T3e stok A';
  assert (select qty from v_stock where sku='SKU-B') = 98, 'T3f stok B';
  assert (select count(*) from v_summary_olah_data) = 9, 'T3g summary olah data'; -- 2+1+1+1+1+3
  r := process_shipped(v_run);   -- dijalankan ulang
  assert (r->>'created')::int = 0 and (select qty from v_stock where sku='SKU-A') = 94, 'T3h idempotent';
  raise notice 'PASS T3  proses dikirim: snapshot COGS, stok berkurang, idempotent saat dijalankan ulang';

  r := process_cancelled(v_run);
  assert (r->>'created')::int = 1, 'T4a';
  assert (select count(*) from problem_orders where problem_type='CANCELLED_BEFORE_SHIPMENT' and status_label='Dibatalkan Sebelum Dikirim') = 1, 'T4b';
  r := process_cancelled(v_run);
  assert (select count(*) from problem_orders) = 1, 'T4c tidak dobel';
  assert (select qty from v_stock where sku='SKU-A') = 94, 'T4d stok tidak berubah';
  raise notice 'PASS T4  proses dibatalkan: masuk Pesanan Bermasalah, stok tidak berubah, tanpa duplikat';

  ---------------- PEMBAYARAN & ALOKASI MULTI-SKU ----------------
  v_pay := stage_upload('PAYMENT','bayar.xlsx','h-pay-1', jsonb_build_array(
    jsonb_build_object('order_id','ORD001','amount','150000'),
    jsonb_build_object('order_id','ORD009','amount','100'),     -- 3 SKU sama: 34/33/33
    jsonb_build_object('order_id','000123','amount','30000'),
    jsonb_build_object('order_id','ORD005','amount','5000'),    -- COGS 0 -> manual
    jsonb_build_object('order_id','ORD999','amount','1000'),    -- tidak ada
    jsonb_build_object('order_id','ORD006','amount','100.50')));-- bukan rupiah bulat -> error
  assert (select error_rows from upload_history where id=v_pay) = 1, 'T5a nominal desimal ditolak';
  r := process_payment(v_pay);
  raise notice 'hasil pembayaran: %', r;
  assert (r->>'paid')::int = 3 and (r->>'sent_to_review')::int = 2, 'T5b '||r;
  -- ORD001: A 60000, B 90000
  assert (select received from finance_transactions where order_id='ORD001' and sku='SKU-A') = 60000, 'T5c A';
  assert (select received from finance_transactions where order_id='ORD001' and sku='SKU-B') = 90000, 'T5d B';
  assert (select profit from finance_transactions where order_id='ORD001' and sku='SKU-A') = 20000, 'T5e profit A';
  assert (select profit from finance_transactions where order_id='ORD001' and sku='SKU-B') = 30000, 'T5f profit B';
  assert (select sum(received) from finance_transactions where order_id='ORD001') = 150000, 'T5g total sama persis';
  assert (select persen_profit from v_finance where order_id='ORD001' and sku='SKU-A') = 50, 'T5h % A = 20000/40000';
  assert (select round(persen_profit,6) from v_finance where order_id='ORD001' and sku='SKU-B') = 50, 'T5i % B';
  -- pembulatan residual
  assert (select sum(received) from finance_transactions where order_id='ORD009') = 100, 'T5j residual total';
  assert (select array_agg(received order by received desc) from finance_transactions where order_id='ORD009') = array[34,33,33]::numeric[], 'T5k 34/33/33';
  assert (select payment_status from orders where order_id='ORD001') = 'PAID', 'T5l status PAID';
  assert not exists (select 1 from v_summary_olah_data where order_id in ('ORD001','ORD009','000123')), 'T5m keluar dari Olah Data';
  assert exists (select 1 from review_items where kind='PAYMENT_ZERO_COGS' and order_id='ORD005'), 'T5n zero cogs';
  assert exists (select 1 from review_items where kind='PAYMENT_UNMATCHED' and order_id='ORD999'), 'T5o unmatched';
  -- ringkasan finance: % keseluruhan = total profit / total cogs
  select * into strict v_s from (select to_jsonb(s) from v_finance_summary s) x(j);
  assert (v_s->>'total_dana_diterima')::numeric = 150000+100+30000, 'T5p total dana';
  assert (v_s->>'persen_profit_keseluruhan')::numeric =
         round((select sum(profit) from finance_transactions)/(select sum(cogs) from finance_transactions)*100, 6), 'T5q % keseluruhan';
  -- pembayaran ganda dicegah
  v_pay := stage_upload('PAYMENT','bayar2.xlsx','h-pay-2', jsonb_build_array(jsonb_build_object('order_id','ORD001','amount','150000')));
  r := process_payment(v_pay);
  assert (r->>'paid')::int = 0 and exists (select 1 from review_items where kind='PAYMENT_DUPLICATE' and order_id='ORD001'), 'T5r dobel';
  assert (select count(*) from finance_transactions where order_id='ORD001') = 2, 'T5s finance tidak dobel';
  raise notice 'PASS T5  pembayaran: alokasi proporsional COGS, total persis, residual 34/33/33, %% terhadap COGS, ganda dicegah';

  -- pembulatan acak: jumlah alokasi harus selalu persis sama
  for a in 1..50 loop
    insert into orders(order_id, order_status) values ('RND'||a,'SHIPPED') returning id into v_id;
    insert into shipments(order_ref,resi_no) values (v_id,'R'||a);
    insert into order_items(order_ref,product_id,sku,qty,cogs_per_unit_snapshot)
      select v_id, p.id, p.sku, 1+(a%3), (1000 + (a*37 + p.id*101) % 9000) from products p where p.sku in ('SKU-A','SKU-B','SKU-D');
    v_pay := stage_upload('PAYMENT','rnd'||a,'h-rnd-'||a, jsonb_build_array(jsonb_build_object('order_id','RND'||a,'amount',(50000+a*7919)::text)));
    perform process_payment(v_pay);
    assert (select sum(received) from finance_transactions where order_id='RND'||a) = 50000+a*7919, 'T5t rnd '||a;
  end loop;
  raise notice 'PASS T5b 50 order acak: SUM(pendapatan SKU) selalu = pendapatan total';

  ---------------- RETUR ----------------
  v_ret := stage_upload('RETURN','retur.xlsx','h-ret-1', jsonb_build_array(
    jsonb_build_object('order_id','ORD006','info','retur kurir'),
    jsonb_build_object('order_id','ORD007'),
    jsonb_build_object('order_id','ORD001'),     -- sudah dibayar -> manual
    jsonb_build_object('order_id','ORD404')));   -- tidak ada
  r := process_returns(v_ret);
  assert (r->>'moved_to_problem')::int = 3 and (r->>'sent_to_review')::int = 1, 'T6a '||r;
  assert (select count(*) from problem_orders where problem_type='RETURNED' and active) = 4, 'T6b';
  assert (select count(*) from problem_orders where order_id='ORD001' and status_label='Sudah Dikirim, Sudah Dibayar, Retur') = 2, 'T6b2 label sudah dibayar';
  assert (select count(*) from problem_orders where order_id='ORD006' and status_label='Barang Dikembalikan') = 1, 'T6b3 label belum dibayar';
  assert (select count(*) from finance_transactions where order_id='ORD001') = 2 and (select sum(received) from finance_transactions where order_id='ORD001') = 150000, 'T6f finance ORD001 tidak berubah';
  assert not exists (select 1 from v_summary_olah_data where order_id in ('ORD006','ORD007')), 'T6c keluar dari Olah Data';
  assert (select qty from v_stock where sku='SKU-A') = 94, 'T6d stok belum berubah sebelum konfirmasi';
  assert not exists (select 1 from finance_transactions where order_id in ('ORD006','ORD007')), 'T6e bukan pendapatan';
  raise notice 'PASS T6  retur: pindah ke Pesanan Bermasalah, keluar dari Olah Data, stok belum berubah';

  -- Sudah Dikembalikan
  select id into v_id from problem_orders where order_id='ORD006';
  r := resolve_returned(v_id);
  assert (select qty from v_stock where sku='SKU-A') = 97, 'T7a stok +3';
  begin perform resolve_returned(v_id); assert false, 'harus gagal';
  exception when others then assert sqlerrm like 'Pesanan ini sudah diselesaikan%', 'T7b '||sqlerrm; end;
  assert (select qty from v_stock where sku='SKU-A') = 97, 'T7c tepat satu kali';
  assert (select count(*) from inventory_transactions where txn_type='RETURN_IN') = 1, 'T7d';
  assert not exists (select 1 from v_problem_orders_active where order_id='ORD006'), 'T7e hilang dari daftar aktif';
  raise notice 'PASS T7  Sudah Dikembalikan: stok +QTY tepat sekali';

  -- Penggantian Dana
  select id into v_id from problem_orders where order_id='ORD007';
  begin perform resolve_compensation(v_id, null); assert false, 'harus gagal';
  exception when others then assert sqlerrm like 'Nominal penggantian wajib%', 'T8a '||sqlerrm; end;
  r := resolve_compensation(v_id, 80000);
  assert (select notes from finance_transactions where order_id='ORD007') = 'Penggantian Barang Hilang', 'T8b notes';
  assert (select txn_type from finance_transactions where order_id='ORD007') = 'PENGGANTIAN_DANA', 'T8c jenis';
  assert (select profit from finance_transactions where order_id='ORD007') = 80000-60000, 'T8d profit';
  assert (select qty from v_stock where sku='SKU-B') = 98, 'T8e stok tidak kembali';
  begin perform resolve_compensation(v_id, 80000); assert false, 'harus gagal';
  exception when others then assert sqlerrm like 'Pesanan ini sudah diselesaikan%', 'T8f'; end;
  -- batal sebelum kirim tidak bisa menambah stok / penggantian
  -- retur atas order yang sudah dibayar: stok kembali, Finance lama tetap
  for v_id in select id from problem_orders where order_id='ORD001' loop perform resolve_returned(v_id); end loop;
  assert (select qty from v_stock where sku='SKU-A') = 99 and (select qty from v_stock where sku='SKU-B') = 99, 'T8j stok retur sudah-dibayar';
  assert (select sum(received) from finance_transactions where order_id='ORD001') = 150000, 'T8k finance utuh';
  select id into v_id from problem_orders where order_id='ORD002';
  begin perform resolve_returned(v_id); assert false, 'harus gagal';
  exception when others then assert sqlerrm like 'Hanya barang retur%', 'T8g '||sqlerrm; end;
  perform resolve_dismiss(v_id);
  assert (select count(*) from v_problem_orders_active) = 0, 'T8h daftar aktif kosong';
  assert (select return_status from returns r join orders o on o.id=r.order_ref where o.order_id='ORD006') = 'RESOLVED', 'T8i status retur';
  raise notice 'PASS T8  Penggantian Dana: Finance + notes + jenis, tanpa stok, batal-sebelum-kirim tidak bisa tambah stok';

  ---------------- SNAPSHOT COGS ----------------
  perform upsert_product('SKU-A','Boots A','40','PCS',25000);   -- COGS master naik
  assert (select cogs_per_unit_snapshot from order_items oi join orders o on o.id=oi.order_ref where o.order_id='ORD001' and oi.sku='SKU-A') = 20000, 'T9a snapshot lama utuh';
  assert (select cogs from finance_transactions where order_id='ORD001' and sku='SKU-A') = 40000, 'T9b finance lama utuh';
  -- transaksi baru memakai harga baru
  v_resi := stage_upload('RESI','resi2.xlsx','h-resi-2', jsonb_build_array(jsonb_build_object('order_id','ORD100','resi_no','R100')));
  v_ship := stage_upload('SHIPPED','kirim2.xlsx','h-ship-2', jsonb_build_array(jsonb_build_object('order_id','ORD100','resi_no','R100','sku','SKU-A','qty','2')));
  v_run := match_orders(v_resi, v_ship); perform process_shipped(v_run);
  assert (select cogs from v_summary_olah_data where order_id='ORD100') = 50000, 'T9c order baru pakai 25000';
  raise notice 'PASS T9  perubahan COGS master hanya berlaku untuk transaksi baru';

  -- SKU tidak ada / stok kurang -> pengecekan, bukan error
  v_resi := stage_upload('RESI','resi3.xlsx','h-resi-3', jsonb_build_array(
    jsonb_build_object('order_id','ORD200','resi_no','R200'), jsonb_build_object('order_id','ORD201','resi_no','R201')));
  v_ship := stage_upload('SHIPPED','kirim3.xlsx','h-ship-3', jsonb_build_array(
    jsonb_build_object('order_id','ORD200','resi_no','R200','sku','SKU-NOPE','qty','1'),
    jsonb_build_object('order_id','ORD201','resi_no','R201','sku','SKU-B','qty','9999')));
  v_run := match_orders(v_resi, v_ship); r := process_shipped(v_run);
  assert (r->>'created')::int = 0 and (r->>'sent_to_review')::int = 2, 'T10a '||r;
  assert (select qty from v_stock where sku='SKU-B') = 99, 'T10b stok utuh';
  raise notice 'PASS T10 SKU tidak ada / stok kurang -> masuk pengecekan, tidak ada data setengah jadi';

  ---------------- CALENDAR & DASHBOARD ----------------
  select count(*) into v_n from calendar_month(2026,12);
  assert v_n = 31, 'T11a hari';
  assert (select order_masuk from calendar_month(2026,12) where day='2026-12-01') = 1, 'T11b order 1 Des';
  assert (select order_masuk from calendar_month(2026,12) where day='2026-12-03') = 4, 'T11c order 3 Des';
  assert (select pesanan_dikirim from calendar_month(2026,12) where day='2026-12-02') = 1, 'T11d kirim 2 Des';
  assert (select pesanan_dikirim from calendar_month(2026,12) where day='2026-12-04') = 4, 'T11e kirim 4 Des';
  assert (select pesanan_dibatalkan from calendar_month(2026,12) where day=(now() at time zone 'Asia/Jakarta')::date) = 1, 'T11f batal hari ini';
  assert (select barang_dikembalikan from calendar_month(2026,12) where day=(now() at time zone 'Asia/Jakarta')::date) = 3, 'T11g retur dikonfirmasi';
  assert (select penjualan_offline_qty from calendar_month(2026,12) where day=(now() at time zone 'Asia/Jakarta')::date) = 5, 'T11h offline';
  assert (select penggantian_dana from calendar_month(2026,12) where day=(now() at time zone 'Asia/Jakarta')::date) = 80000, 'T11i ganti';
  assert (select sum(total_dana_diterima) from calendar_month(2026,12)) = (select sum(received) from finance_transactions where txn_type='PENJUALAN' and txn_date >= '2026-12-01+07' and txn_date < '2027-01-01+07'), 'T11j dana';
  raise notice 'PASS T11 calendar_month';
end $$;

-- DASHBOARD konsisten dengan sumber
do $$
begin
  assert (select total_pendapatan from v_dashboard) = (select sum(received) from finance_transactions), 'T12a';
  assert (select total_profit from v_dashboard) = (select sum(received - cogs) from finance_transactions), 'T12b';
  assert (select total_stock from v_dashboard) = (select sum(qty) from inventory), 'T12c';
  assert (select total_transaksi from v_dashboard) = (select count(*) from finance_transactions), 'T12d';
  raise notice 'PASS T12 dashboard dari data aktual';
end $$;

-- HISTORI TIDAK BOLEH DIHAPUS / DIUBAH
do $$
begin
  begin delete from orders; assert false; exception when others then assert sqlerrm like 'Transaksi historis%', 'T13a '||sqlerrm; end;
  begin delete from finance_transactions; assert false; exception when others then assert sqlerrm like 'Data finance_transactions bersifat immutable%', 'T13b '||sqlerrm; end;
  begin update inventory_transactions set note='x'; assert false; exception when others then assert sqlerrm like '%immutable%', 'T13c'; end;
  begin update audit_logs set action='x'; assert false; exception when others then assert sqlerrm like '%immutable%', 'T13d'; end;
  assert (select count(*) from audit_logs where table_name='products') > 0, 'T13e audit produk';
  assert (select count(*) from audit_logs where table_name='finance_transactions') > 0, 'T13f audit finance';
  raise notice 'PASS T13 histori tidak bisa dihapus/diubah; audit log terisi';
end $$;

-- RLS & HAK AKSES
set role authenticated;
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-000000000001', false);
do $$
begin
  assert (select count(*) from finance_transactions) > 0, 'T14a staf aktif bisa baca';
  begin insert into finance_transactions(order_item_id,order_ref,txn_type,order_id,sku,qty,cogs,received) values (1,1,'PENJUALAN','X','X',1,1,1);
        assert false; exception when others then assert sqlerrm like 'permission denied%', 'T14b '||sqlerrm; end;
  begin update products set cogs_per_unit = 1; assert false; exception when others then assert sqlerrm like 'permission denied%', 'T14c '||sqlerrm; end;
  raise notice 'PASS T14 staf aktif: baca boleh, tulis langsung ke tabel ditolak';
end $$;
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-000000000002', false);
do $$
begin
  assert (select count(*) from finance_transactions) = 0, 'T15a pengguna nonaktif tidak melihat data';
  assert (select count(*) from v_dashboard where total_order > 0) = 0, 'T15b dashboard kosong';
  begin perform add_stock('SKU-A',1,'PCS','x'); assert false; exception when others then assert sqlerrm like 'Akses ditolak%', 'T15c '||sqlerrm; end;
  raise notice 'PASS T15 pengguna nonaktif: tidak bisa baca maupun memanggil fungsi';
end $$;
select set_config('request.jwt.claim.sub', '', false);
do $$
begin
  begin perform add_stock('SKU-A',1,'PCS','x'); assert false; exception when others then assert sqlerrm like 'Akses ditolak%', 'T16 '||sqlerrm; end;
  raise notice 'PASS T16 tanpa login: ditolak';
end $$;
reset role;
\echo === SEMUA SKENARIO LULUS ===
