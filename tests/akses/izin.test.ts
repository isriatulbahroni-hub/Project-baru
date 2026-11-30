import { test } from 'node:test'
import assert from 'node:assert/strict'
import {
  IZIN,
  PERAN_KAMPUNG,
  adalahPeranKampung,
  boleh,
  bolehBukaRute,
  menuUntuk,
  peranDasborDari,
  tentukanMode,
} from '../../src/features/akses/izin.ts'

test('matriks izin sama dengan private.punya_akses di database', () => {
  assert.deepEqual(IZIN.pemilik, ['anggota', 'tim', 'audit', 'keuangan', 'baca_keuangan', 'operasional', 'baca'])
  assert.ok(boleh('pemilik', 'tim'))
  assert.ok(!boleh('pengelola', 'tim'))
  assert.ok(boleh('pengelola', 'keuangan'))
  assert.ok(boleh('staf', 'operasional'))
  assert.ok(!boleh('staf', 'baca_keuangan'), 'staf tidak melihat keuangan')
  assert.ok(!boleh('staf', 'keuangan'))
  assert.ok(boleh('auditor', 'audit'))
  assert.ok(boleh('auditor', 'baca_keuangan'))
  assert.ok(!boleh('auditor', 'operasional'), 'auditor hanya baca')
  assert.ok(!boleh('auditor', 'keuangan'))
  assert.deepEqual(IZIN.teknisi, ['anggota'])
})

test('tanpa peran tidak boleh apa pun', () => {
  assert.equal(boleh(null, 'anggota'), false)
  assert.equal(boleh(undefined, 'baca'), false)
})

test('hanya peran yang dikenal diterima', () => {
  for (const p of PERAN_KAMPUNG) assert.ok(adalahPeranKampung(p))
  assert.equal(adalahPeranKampung('admin'), false)
  assert.equal(adalahPeranKampung(null), false)
})

test('menu bawah per peran dan mode', () => {
  const labels = (p: Parameters<typeof menuUntuk>[0], m: Parameters<typeof menuUntuk>[1]) =>
    menuUntuk(p, m).map((i) => i.label)
  assert.deepEqual(labels('pemilik', 'kelola'), ['Beranda', 'Kos', 'Tagihan', 'Notifikasi', 'Tim'])
  assert.deepEqual(labels('pengelola', 'kelola'), ['Beranda', 'Kos', 'Tagihan', 'Notifikasi'])
  assert.deepEqual(labels('staf', 'kelola'), ['Beranda', 'Kos', 'Tagihan', 'Notifikasi'])
  assert.deepEqual(labels('auditor', 'kelola'), ['Beranda', 'Kos', 'Tagihan', 'Audit'])
  assert.deepEqual(labels('teknisi', 'kelola'), ['Beranda'])
  assert.deepEqual(labels('pemilik', 'penghuni'), ['Beranda', 'Tagihan', 'Notifikasi'])
  assert.deepEqual(labels(null, 'penghuni'), ['Beranda', 'Tagihan', 'Notifikasi'])
  assert.deepEqual(labels(null, 'kelola'), ['Beranda', 'Kos'], 'akun baru bisa membuat kos')
  for (const p of PERAN_KAMPUNG) assert.ok(menuUntuk(p, 'kelola').length <= 5)
})

test('rute dijaga menurut peran', () => {
  assert.ok(bolehBukaRute('/tim', 'pemilik', 'kelola'))
  assert.ok(!bolehBukaRute('/tim', 'pengelola', 'kelola'))
  assert.ok(!bolehBukaRute('/tim', 'pemilik', 'penghuni'), 'mode penghuni tidak membuka halaman kelola')
  assert.ok(bolehBukaRute('/audit', 'auditor', 'kelola'))
  assert.ok(bolehBukaRute('/audit', 'pemilik', 'kelola'))
  assert.ok(!bolehBukaRute('/audit', 'pengelola', 'kelola'))
  assert.ok(!bolehBukaRute('/audit', 'staf', 'kelola'))
  assert.ok(!bolehBukaRute('/kos', 'teknisi', 'kelola'))
  assert.ok(bolehBukaRute('/kos', 'staf', 'kelola'))
  assert.ok(!bolehBukaRute('/kos', null, 'penghuni'))
  assert.ok(bolehBukaRute('/kos', null, 'kelola'), 'akun baru membuat kos di halaman Kos')
  assert.ok(!bolehBukaRute('/tagihan', null, 'kelola'))
  assert.ok(!bolehBukaRute('/tim', null, 'kelola'))
  assert.ok(bolehBukaRute('/tagihan', null, 'penghuni'))
  assert.ok(!bolehBukaRute('/tagihan', 'teknisi', 'kelola'))
  assert.ok(bolehBukaRute('/', 'teknisi', 'kelola'))
  assert.ok(bolehBukaRute('/tim/anggota', 'pemilik', 'kelola'))
})

test('mode awal mengikuti keanggotaan dan status penghuni', () => {
  assert.equal(tentukanMode(null, true, false), 'kelola')
  assert.equal(tentukanMode('penghuni', true, false), 'kelola', 'bukan penghuni, pilihan lama diabaikan')
  assert.equal(tentukanMode(null, false, true), 'penghuni')
  assert.equal(tentukanMode('kelola', false, true), 'penghuni')
  assert.equal(tentukanMode(null, true, true), 'kelola')
  assert.equal(tentukanMode('penghuni', true, true), 'penghuni')
  assert.equal(tentukanMode(null, false, false), 'kelola', 'akun baru: onboarding membuat kos')
})

test('peran dasbor: yang tidak dikenal jatuh ke yang paling terbatas', () => {
  assert.equal(peranDasborDari('pemilik'), 'pengelola')
  assert.equal(peranDasborDari('pengelola'), 'pengelola')
  assert.equal(peranDasborDari('staf'), 'staf')
  assert.equal(peranDasborDari('auditor'), 'auditor')
  assert.equal(peranDasborDari('teknisi'), 'staf')
  assert.equal(peranDasborDari(null), 'staf')
})
