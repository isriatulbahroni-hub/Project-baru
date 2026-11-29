import { test } from 'node:test'
import assert from 'node:assert/strict'
import {
  SLA_JAM,
  apakahTerlambat,
  biayaPerKamar,
  hitungBatasWaktu,
  kerusakanBerulang,
  labelSisaWaktu,
  ringkasSla,
  sisaJam,
  statusBerikutnya,
  statusJadwal,
  tambahHari,
  TRANSISI,
  type TiketAnalisis,
} from '../../src/features/perawatan/hitung.ts'

const SEKARANG = new Date('2026-12-01T10:00:00Z')

test('SLA per urgensi dan tenggat dari waktu dibuat', () => {
  assert.deepEqual(SLA_JAM, { darurat: 4, tinggi: 24, sedang: 72, rendah: 168 })
  assert.equal(hitungBatasWaktu('2026-12-01T00:00:00Z', 'darurat').toISOString(), '2026-12-01T04:00:00.000Z')
  assert.equal(hitungBatasWaktu('2026-12-01T00:00:00Z', 'rendah').toISOString(), '2026-12-08T00:00:00.000Z')
})

test('sisa waktu dan label: jam, hari, terlambat', () => {
  assert.equal(sisaJam('2026-12-01T15:30:00Z', SEKARANG), 5)
  assert.equal(sisaJam('2026-12-01T07:30:00Z', SEKARANG), -2)
  assert.equal(labelSisaWaktu('2026-12-01T15:00:00Z', SEKARANG), 'Sisa 5 jam')
  assert.equal(labelSisaWaktu('2026-12-04T10:00:00Z', SEKARANG), 'Sisa 3 hari')
  assert.equal(labelSisaWaktu('2026-12-01T07:00:00Z', SEKARANG), 'Terlambat 3 jam')
  assert.equal(labelSisaWaktu('2026-11-28T10:00:00Z', SEKARANG), 'Terlambat 3 hari')
})

test('penanda terlambat: terbuka lewat tenggat, selesai setelah tenggat, ditolak tidak pernah', () => {
  const dasar = { batas_waktu: '2026-12-01T09:00:00Z', selesai_pada: null, updated_at: '2026-12-01T09:30:00Z' }
  assert.equal(apakahTerlambat({ ...dasar, status: 'dikerjakan' }, SEKARANG), true)
  assert.equal(apakahTerlambat({ ...dasar, status: 'dikerjakan', batas_waktu: '2026-12-01T11:00:00Z' }, SEKARANG), false)
  assert.equal(apakahTerlambat({ ...dasar, status: 'selesai', selesai_pada: '2026-12-01T08:59:00Z' }, SEKARANG), false)
  assert.equal(apakahTerlambat({ ...dasar, status: 'diverifikasi', selesai_pada: '2026-12-01T09:01:00Z' }, SEKARANG), true)
  assert.equal(apakahTerlambat({ ...dasar, status: 'ditolak' }, SEKARANG), false)
})

test('mesin status: alur utama dan batas peran', () => {
  assert.deepEqual(TRANSISI.dilaporkan, ['disetujui', 'ditolak'])
  assert.deepEqual(statusBerikutnya('dikerjakan', 'pemilik'), ['menunggu_material', 'selesai'])
  assert.deepEqual(statusBerikutnya('disetujui', 'teknisi'), ['dikerjakan'])
  assert.deepEqual(statusBerikutnya('selesai', 'teknisi'), ['dikerjakan'])
  assert.deepEqual(statusBerikutnya('selesai', 'pemilik'), ['diverifikasi', 'dikerjakan'])
  assert.deepEqual(statusBerikutnya('dilaporkan', 'penghuni'), [])
  assert.deepEqual(statusBerikutnya('diverifikasi', 'pemilik'), [])
})

const t = (room: string | null, kode: string, kategori: TiketAnalisis['kategori'], hariLalu: number, status: TiketAnalisis['status'] = 'selesai', biaya: number | null = null): TiketAnalisis => ({
  room_id: room,
  kode_kamar: room ? kode : null,
  kategori,
  status,
  created_at: new Date(SEKARANG.getTime() - hariLalu * 86_400_000).toISOString(),
  biaya_aktual: biaya,
})

test('kerusakan berulang: kamar + kategori sama >= 3 kali dalam 180 hari', () => {
  const data = [
    t('a', 'A1', 'ac', 10), t('a', 'A1', 'ac', 60), t('a', 'A1', 'ac', 170),
    t('a', 'A1', 'ac', 200), // di luar 180 hari
    t('a', 'A1', 'listrik', 5), t('a', 'A1', 'listrik', 6), // hanya 2
    t('b', 'B2', 'air_sanitasi', 1), t('b', 'B2', 'air_sanitasi', 2), t('b', 'B2', 'air_sanitasi', 3), t('b', 'B2', 'air_sanitasi', 4, 'ditolak'),
    t(null, '', 'keamanan', 1), t(null, '', 'keamanan', 2), t(null, '', 'keamanan', 3), // fasilitas umum dilewati
  ]
  const hasil = kerusakanBerulang(data, { sekarang: SEKARANG })
  assert.equal(hasil.length, 2)
  assert.deepEqual(hasil.map((h) => [h.kodeKamar, h.kategori, h.jumlah]), [['B2', 'air_sanitasi', 3], ['A1', 'ac', 3]]) // jumlah sama: yang terbaru dulu
  assert.equal(kerusakanBerulang(data, { sekarang: SEKARANG, minimal: 2 }).length, 3)
  assert.equal(kerusakanBerulang(data, { sekarang: SEKARANG, hari: 30 }).length, 1)
})

test('biaya per kamar: hanya tiket selesai/diverifikasi; ditolak diabaikan; fasilitas umum terpisah', () => {
  const data = [
    t('a', 'A1', 'ac', 5, 'selesai', 300_000),
    t('a', 'A1', 'listrik', 4, 'diverifikasi', 150_000),
    t('a', 'A1', 'furnitur', 3, 'dikerjakan', 999_999), // belum selesai: tidak masuk biaya
    t('a', 'A1', 'furnitur', 2, 'ditolak', 50_000),
    t('b', 'B2', 'ac', 2, 'selesai', 1_000_000),
    t(null, '', 'keamanan', 1, 'selesai', 0),
  ]
  const hasil = biayaPerKamar(data)
  assert.deepEqual(hasil.map((h) => [h.kodeKamar, h.jumlahTiket, h.totalBiaya, h.rataRata]), [
    ['B2', 1, 1_000_000, 1_000_000],
    ['A1', 3, 450_000, 225_000],
    ['Fasilitas umum', 1, 0, 0],
  ])
})

test('ringkasan SLA: terbuka, terlambat, persen tepat waktu', () => {
  const x = (status: 'dikerjakan' | 'selesai' | 'ditolak', batas: string, selesai: string | null) => ({
    status, batas_waktu: batas, selesai_pada: selesai, updated_at: '2026-12-01T00:00:00Z',
  })
  const r = ringkasSla(
    [
      x('dikerjakan', '2026-12-01T09:00:00Z', null), // terbuka + terlambat
      x('dikerjakan', '2026-12-02T09:00:00Z', null), // terbuka
      x('selesai', '2026-11-30T12:00:00Z', '2026-11-30T10:00:00Z'), // tepat
      x('selesai', '2026-11-30T12:00:00Z', '2026-11-30T13:00:00Z'), // telat
      x('selesai', '2026-11-30T12:00:00Z', '2026-11-30T11:00:00Z'), // tepat
      x('ditolak', '2026-11-01T00:00:00Z', null),
    ],
    SEKARANG,
  )
  assert.deepEqual(r, { terbuka: 2, terlambat: 1, selesai: 3, selesaiTepatWaktu: 2, persenTepatWaktu: 67 })
  assert.equal(ringkasSla([], SEKARANG).persenTepatWaktu, null)
})

test('jadwal preventif: tambah hari melintasi bulan/tahun kabisat dan status jadwal', () => {
  assert.equal(tambahHari('2026-12-01', 90), '2027-03-01')
  assert.equal(tambahHari('2028-02-28', 1), '2028-02-29')
  assert.equal(tambahHari('2026-12-31', 1), '2027-01-01')
  assert.deepEqual(statusJadwal('2026-11-30', '2026-12-01'), { status: 'terlambat', selisihHari: -1 })
  assert.deepEqual(statusJadwal('2026-12-01', '2026-12-01'), { status: 'segera', selisihHari: 0 })
  assert.deepEqual(statusJadwal('2026-12-08', '2026-12-01'), { status: 'segera', selisihHari: 7 })
  assert.deepEqual(statusJadwal('2026-12-09', '2026-12-01'), { status: 'mendatang', selisihHari: 8 })
})
