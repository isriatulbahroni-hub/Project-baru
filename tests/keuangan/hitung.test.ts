import { test } from 'node:test'
import assert from 'node:assert/strict'
import {
  bukuKas,
  hariDalamBulan,
  hitungArusKas,
  hitungBiayaMeter,
  hitungLabaRugi,
  jatuhTempo,
  jumlahItem,
  keCsv,
  ringkasTagihan,
  selCsv,
  sewaProrata,
  statusDariPembayaran,
  totalItem,
  type DataKeuangan,
} from '../../src/features/keuangan/hitung.ts'

test('rincian tagihan: sewa + wifi + parkir + listrik', () => {
  const items = [
    { kuantitas: 1, hargaSatuan: 1_000_000 },
    { kuantitas: 1, hargaSatuan: 50_000 },
    { kuantitas: 1, hargaSatuan: 25_000 },
    { kuantitas: 120, hargaSatuan: 1_500 },
  ]
  assert.equal(totalItem(items), 1_255_000)
  assert.equal(jumlahItem({ kuantitas: 3, hargaSatuan: 333 }), 999)
})

test('rincian menolak nilai tidak valid', () => {
  assert.throws(() => jumlahItem({ kuantitas: 0, hargaSatuan: 100 }), RangeError)
  assert.throws(() => jumlahItem({ kuantitas: 1, hargaSatuan: 100.5 }), RangeError)
  assert.throws(() => jumlahItem({ kuantitas: 1, hargaSatuan: -1 }), RangeError)
})

test('meter listrik: selisih x tarif, biaya tetap, meter mundur ditolak', () => {
  assert.deepEqual(hitungBiayaMeter(1200, 1320, 1_500), { pemakaian: 120, jumlah: 180_000 })
  assert.equal(hitungBiayaMeter(1200, 1320, 1_500, 10_000).jumlah, 190_000)
  assert.equal(hitungBiayaMeter(500, 500, 1_500).jumlah, 0)
  assert.throws(() => hitungBiayaMeter(1320, 1200, 1_500), RangeError)
})

test('meter air desimal: pembulatan rupiah dan galat floating point', () => {
  // 12.3 - 10.1 = 2.1999999999999993 di floating point; harus 2.2
  assert.equal(hitungBiayaMeter(10.1, 12.3, 7_000).pemakaian, 2.2)
  assert.equal(hitungBiayaMeter(10.1, 12.3, 7_000).jumlah, 15_400)
  // 0.5 rupiah dibulatkan ke atas: 0.001 * 500 = 0.5 -> 1
  assert.equal(hitungBiayaMeter(0, 0.001, 500).jumlah, 1)
})

test('hari dalam bulan: 28, 29 (kabisat), 30, 31', () => {
  assert.equal(hariDalamBulan('2026-02'), 28)
  assert.equal(hariDalamBulan('2028-02'), 29)
  assert.equal(hariDalamBulan('2026-04'), 30)
  assert.equal(hariDalamBulan('2026-01'), 31)
  assert.equal(hariDalamBulan('2100-02'), 28) // 2100 bukan tahun kabisat
})

test('jatuh tempo kontrak tanggal 31 dipotong ke akhir bulan (sama dengan SQL)', () => {
  assert.equal(jatuhTempo('2026-01-31', '2026-02'), '2026-02-28')
  assert.equal(jatuhTempo('2026-01-31', '2028-02'), '2028-02-29')
  assert.equal(jatuhTempo('2026-01-31', '2026-04'), '2026-04-30')
  assert.equal(jatuhTempo('2026-01-31', '2026-05'), '2026-05-31')
  assert.equal(jatuhTempo('2026-01-05', '2026-02'), '2026-02-05')
})

test('sewa prorata bulan pertama dan pembulatan', () => {
  assert.equal(sewaProrata(1_000_000, '2026-02-01'), 1_000_000) // sebulan penuh
  assert.equal(sewaProrata(1_000_000, '2026-02-15'), 500_000) // 14/28
  assert.equal(sewaProrata(1_000_000, '2026-04-30'), 33_333) // 1/30 = 33333.33
  assert.equal(sewaProrata(1_000_000, '2026-01-31'), 32_258) // 1/31 = 32258.06
  assert.equal(sewaProrata(1_500_000, '2026-04-11'), 1_000_000) // 20/30
})

test('status hanya dari pembayaran: sebagian, lunas, lebih bayar', () => {
  assert.equal(statusDariPembayaran(1_075_000, 0), 'belum_bayar')
  assert.equal(statusDariPembayaran(1_075_000, 500_000), 'sebagian')
  assert.equal(statusDariPembayaran(1_075_000, 1_075_000), 'lunas')
  assert.equal(statusDariPembayaran(1_075_000, 1_175_000), 'lunas')
  assert.equal(statusDariPembayaran(0, 0), 'belum_bayar') // tagihan nol tidak otomatis lunas
})

test('sisa dan kredit: data nyata dari uji database (bayar 1.175.000 atas 1.075.000)', () => {
  assert.deepEqual(ringkasTagihan(1_075_000, 1_175_000), { sisa: 0, kredit: 100_000 })
  assert.deepEqual(ringkasTagihan(1_075_000, 1_175_000, 100_000), { sisa: 0, kredit: 0 })
  assert.deepEqual(ringkasTagihan(1_075_000, 500_000), { sisa: 575_000, kredit: 0 })
})

const data: DataKeuangan = {
  pembayaran: [
    { tanggal: '2026-02-05', jumlah: 1_000_000 },
    { tanggal: '2026-02-28', jumlah: 500_000 },
    { tanggal: '2026-03-01', jumlah: 700_000 },
  ],
  pemasukanLain: [{ tanggal: '2026-02-10', jumlah: 50_000 }],
  refund: [{ tanggal: '2026-02-20', jumlah: 100_000 }],
  pengeluaran: [
    { tanggal: '2026-02-10', jumlah: 300_000, kategori: 'air' },
    { tanggal: '2026-02-12', jumlah: 200_000, kategori: 'listrik' },
    { tanggal: '2026-02-15', jumlah: 100_000, kategori: 'air' },
    { tanggal: '2026-03-02', jumlah: 999_999, kategori: 'gaji' },
  ],
  bayarPengeluaran: [
    { tanggal: '2026-02-11', jumlah: 100_000 },
    { tanggal: '2026-03-05', jumlah: 200_000 },
  ],
}

test('laba rugi Februari 2026 (batas bulan inklusif 28 hari)', () => {
  const lr = hitungLabaRugi(data, '2026-02-01', '2026-02-28')
  assert.equal(lr.pendapatanSewa, 1_500_000)
  assert.equal(lr.totalPendapatan, 1_450_000) // 1.500.000 + 50.000 - 100.000
  assert.deepEqual(lr.bebanPerKategori, { air: 400_000, listrik: 200_000 })
  assert.equal(lr.totalBeban, 600_000)
  assert.equal(lr.laba, 850_000)
})

test('arus kas: hutang vendor baru keluar saat dibayar', () => {
  const feb = hitungArusKas(data, '2026-02-01', '2026-02-28')
  assert.deepEqual(feb, { masuk: 1_550_000, keluar: 200_000, bersih: 1_350_000 }) // keluar = 100rb bayar vendor + 100rb refund
  const mar = hitungArusKas(data, '2026-03-01', '2026-03-31')
  assert.deepEqual(mar, { masuk: 700_000, keluar: 200_000, bersih: 500_000 })
})

test('laporan tahunan = jumlah dua bulan (tidak ada yang terhitung dua kali)', () => {
  const tahun = hitungLabaRugi(data, '2026-01-01', '2026-12-31')
  const feb = hitungLabaRugi(data, '2026-02-01', '2026-02-28')
  const mar = hitungLabaRugi(data, '2026-03-01', '2026-03-31')
  assert.equal(tahun.laba, feb.laba + mar.laba)
})

test('buku kas: saldo berjalan, urut tanggal, stabil untuk tanggal sama', () => {
  const baris = bukuKas(
    [
      { tanggal: '2026-02-10', keterangan: 'Bayar air', arah: 'keluar', jumlah: 100_000 },
      { tanggal: '2026-02-05', keterangan: 'Sewa A1', arah: 'masuk', jumlah: 1_000_000 },
      { tanggal: '2026-02-10', keterangan: 'Denda', arah: 'masuk', jumlah: 50_000 },
    ],
    200_000,
  )
  assert.deepEqual(
    baris.map((b) => [b.keterangan, b.saldo]),
    [['Sewa A1', 1_200_000], ['Bayar air', 1_100_000], ['Denda', 1_150_000]],
  )
})

test('CSV: escape, BOM, dan netralisasi rumus', () => {
  assert.equal(selCsv('a,b'), '"a,b"')
  assert.equal(selCsv('kata "kutip"'), '"kata ""kutip"""')
  assert.equal(selCsv('=HYPERLINK("x")'), `"'=HYPERLINK(""x"")"`)
  assert.equal(selCsv(-5000), '-5000') // angka negatif sah, bukan rumus
  assert.equal(selCsv(null), '')
  const csv = keCsv(['Tanggal', 'Jumlah'], [['2026-02-05', 1_000_000]])
  assert.equal(csv, '\uFEFFTanggal,Jumlah\r\n2026-02-05,1000000\r\n')
})
