import { test } from 'node:test'
import assert from 'node:assert/strict'
import {
  bacaChecklist,
  bucketKontrakHabis,
  checklistBaru,
  ekstensiAman,
  escapeHtml,
  hitungDeposit,
  isiTemplat,
  kerusakanBaru,
  kunciTakDikenal,
  nikValid,
  ringkasChecklist,
  ringkasKontrakHabis,
  selisihHariMurni,
  sisaBolehDipotong,
  tambahBulan,
  validasiPerpanjangan,
  type ItemChecklist,
} from '../../src/features/kontrak/hitung.ts'

test('deposit kembali = diterima - potongan', () => {
  assert.deepEqual(hitungDeposit(1_000_000, []), { totalPotongan: 0, kembali: 1_000_000 })
  assert.deepEqual(
    hitungDeposit(1_000_000, [
      { alasan: 'Cat dinding', jumlah: 200_000 },
      { alasan: 'Kunci hilang', jumlah: 50_000 },
    ]),
    { totalPotongan: 250_000, kembali: 750_000 },
  )
  // dipotong habis tetap sah
  assert.deepEqual(hitungDeposit(300_000, [{ alasan: 'Kerusakan', jumlah: 300_000 }]), { totalPotongan: 300_000, kembali: 0 })
})

test('deposit menolak potongan tanpa alasan, nol/negatif/pecahan, dan melebihi deposit', () => {
  assert.throws(() => hitungDeposit(1_000_000, [{ alasan: '   ', jumlah: 1_000 }]), RangeError)
  assert.throws(() => hitungDeposit(1_000_000, [{ alasan: 'x', jumlah: 0 }]), RangeError)
  assert.throws(() => hitungDeposit(1_000_000, [{ alasan: 'x', jumlah: -5 }]), RangeError)
  assert.throws(() => hitungDeposit(1_000_000, [{ alasan: 'x', jumlah: 10.5 }]), RangeError)
  assert.throws(() => hitungDeposit(1_000_000, [{ alasan: 'x', jumlah: 700_000 }, { alasan: 'y', jumlah: 300_001 }]), RangeError)
  assert.throws(() => hitungDeposit(-1, []), RangeError)
})

test('sisa yang boleh dipotong tidak pernah negatif', () => {
  assert.equal(sisaBolehDipotong(1_000_000, [{ alasan: 'a', jumlah: 250_000 }]), 750_000)
  assert.equal(sisaBolehDipotong(100, [{ alasan: 'a', jumlah: 150 }]), 0)
})

test('selisih hari dan batas bulan', () => {
  assert.equal(selisihHariMurni('2026-11-29', '2026-12-04'), 5)
  assert.equal(selisihHariMurni('2026-12-04', '2026-11-29'), -5)
  assert.equal(selisihHariMurni('2028-02-28', '2028-03-01'), 2) // kabisat
})

test('tambah bulan memotong ke akhir bulan tujuan', () => {
  assert.equal(tambahBulan('2026-01-31', 1), '2026-02-28')
  assert.equal(tambahBulan('2028-01-31', 1), '2028-02-29')
  assert.equal(tambahBulan('2026-11-30', 3), '2027-02-28')
  assert.equal(tambahBulan('2026-12-15', 1), '2027-01-15')
  assert.equal(tambahBulan('2026-03-31', -1), '2026-02-28')
  assert.throws(() => tambahBulan('2026-01-01', 1.5), RangeError)
})

test('bucket kontrak habis cocok dengan view database (0/7/14/30)', () => {
  const hari = '2026-11-29'
  assert.equal(bucketKontrakHabis('2026-11-28', hari), 0) // sudah lewat
  assert.equal(bucketKontrakHabis('2026-11-29', hari), 7) // hari ini
  assert.equal(bucketKontrakHabis('2026-12-06', hari), 7) // 7 hari
  assert.equal(bucketKontrakHabis('2026-12-07', hari), 14) // 8 hari
  assert.equal(bucketKontrakHabis('2026-12-13', hari), 14) // 14 hari
  assert.equal(bucketKontrakHabis('2026-12-14', hari), 30) // 15 hari
  assert.equal(bucketKontrakHabis('2026-12-29', hari), 30) // 30 hari
  assert.equal(bucketKontrakHabis('2026-12-30', hari), null) // 31 hari
  assert.equal(bucketKontrakHabis(null, hari), null) // tanpa tanggal selesai
})

test('ringkas kontrak habis hanya menghitung kontrak aktif', () => {
  const hasil = ringkasKontrakHabis(
    [
      { tanggalSelesai: '2026-12-01', status: 'aktif' },
      { tanggalSelesai: '2026-12-02', status: 'aktif' },
      { tanggalSelesai: '2026-12-10', status: 'aktif' },
      { tanggalSelesai: '2026-11-01', status: 'aktif' },
      { tanggalSelesai: '2026-12-01', status: 'selesai' },
      { tanggalSelesai: null, status: 'aktif' },
    ],
    '2026-11-29',
  )
  assert.deepEqual(hasil, { 0: 1, 7: 2, 14: 1, 30: 0 })
})

test('validasi perpanjangan', () => {
  assert.equal(validasiPerpanjangan('2026-12-04', '2026-06-01', '2027-01-04', null), null)
  assert.equal(validasiPerpanjangan('2026-12-04', '2026-06-01', '2027-01-04', 1_100_000), null)
  assert.match(validasiPerpanjangan('2026-12-04', '2026-06-01', '2026-12-04', null) ?? '', /setelah/)
  assert.match(validasiPerpanjangan('2026-12-04', '2026-06-01', '', null) ?? '', /wajib/)
  assert.match(validasiPerpanjangan('2026-12-04', '2026-06-01', '2027-01-04', 0) ?? '', /tidak valid/)
  // kontrak tanpa tanggal selesai: dibandingkan dengan tanggal mulai
  assert.match(validasiPerpanjangan(null, '2026-06-01', '2026-05-01', null) ?? '', /setelah/)
})

const masuk: ItemChecklist[] = [
  { kode: 'dinding', label: 'Dinding', kondisi: 'baik' },
  { kode: 'ac', label: 'AC', kondisi: 'rusak_ringan' },
  { kode: 'kasur', label: 'Kasur', kondisi: 'baik' },
  { kode: 'lemari', label: 'Lemari', kondisi: 'tidak_ada' },
]

test('kerusakan baru: hanya yang lebih buruk daripada saat masuk', () => {
  const keluar: ItemChecklist[] = [
    { kode: 'dinding', label: 'Dinding', kondisi: 'rusak_ringan' }, // memburuk
    { kode: 'ac', label: 'AC', kondisi: 'rusak_ringan' }, // sama seperti saat masuk
    { kode: 'kasur', label: 'Kasur', kondisi: 'baik' }, // tetap baik
    { kode: 'lemari', label: 'Lemari', kondisi: 'rusak_berat' }, // dulu tidak ada, kini rusak
    { kode: 'cermin', label: 'Cermin', kondisi: 'hilang' }, // item baru yang hilang
  ]
  assert.deepEqual(
    kerusakanBaru(masuk, keluar).map((i) => i.kode),
    ['dinding', 'lemari', 'cermin'],
  )
  assert.deepEqual(kerusakanBaru(masuk, masuk), [])
})

test('ringkas checklist dan checklist awal semua baik', () => {
  assert.deepEqual(ringkasChecklist(masuk), { total: 4, baik: 2, bermasalah: 1 })
  const awal = checklistBaru()
  assert.ok(awal.length >= 10)
  assert.ok(awal.every((i) => i.kondisi === 'baik'))
})

test('bacaChecklist membuang data rusak dan tahan nilai aneh', () => {
  assert.deepEqual(bacaChecklist(null), [])
  assert.deepEqual(bacaChecklist('bukan array'), [])
  const hasil = bacaChecklist([
    { kode: 'a', label: 'A', kondisi: 'baik', catatan: 'oke' },
    { kode: 'b', label: 'B', kondisi: 'ngawur' },
    { kode: 'c', kondisi: 'baik' },
    null,
    7,
    { kode: 'd', label: 'D', kondisi: 'hilang', catatan: '   ' },
    { kode: 'toString', label: 'T', kondisi: 'toString' },
  ])
  assert.deepEqual(hasil, [
    { kode: 'a', label: 'A', kondisi: 'baik', catatan: 'oke' },
    { kode: 'd', label: 'D', kondisi: 'hilang' },
  ])
})

test('NIK harus 16 digit angka', () => {
  assert.equal(nikValid('3201234567890001'), true)
  assert.equal(nikValid('320123456789000'), false)
  assert.equal(nikValid('32012345678900011'), false)
  assert.equal(nikValid('32012345678900AB'), false)
  assert.equal(nikValid(''), false)
})

test('ekstensi berkas: hanya gambar dan PDF', () => {
  assert.equal(ekstensiAman('KTP.JPG'), 'jpg')
  assert.equal(ekstensiAman('scan.pdf'), 'pdf')
  assert.equal(ekstensiAman('foto.final.webp'), 'webp')
  assert.equal(ekstensiAman('virus.exe'), null)
  assert.equal(ekstensiAman('tanpa-ekstensi'), null)
  assert.equal(ekstensiAman('x.svg'), null)
})

test('templat: isi kunci, kosong jadi tanda strip, kunci asing dibiarkan', () => {
  const t = 'Penyewa: {{nama_penghuni}} ({{ nik }}), kamar {{kode_kamar}}. {{typo_kunci}}'
  assert.equal(
    isiTemplat(t, { nama_penghuni: 'Budi', kode_kamar: 'A1' }),
    'Penyewa: Budi (-), kamar A1. {{typo_kunci}}',
  )
  assert.deepEqual(kunciTakDikenal(t), ['typo_kunci'])
  assert.deepEqual(kunciTakDikenal('{{nama_kos}} {{harga_bulanan}}'), [])
  // nilai tidak diisi ulang secara rekursif
  assert.equal(isiTemplat('{{nama_penghuni}}', { nama_penghuni: '{{nik}}' }), '{{nik}}')
})

test('escapeHtml menetralkan tag dan tanda kutip', () => {
  assert.equal(escapeHtml('<script>alert("x")</script> & \'y\''), '&lt;script&gt;alert(&quot;x&quot;)&lt;/script&gt; &amp; &#39;y&#39;')
})
