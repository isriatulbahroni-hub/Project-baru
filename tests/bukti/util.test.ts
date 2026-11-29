import { test } from 'node:test'
import assert from 'node:assert/strict'
import { angkaDariTeks, pesanBukti } from '../../src/features/bukti/util.ts'

test('angkaDariTeks mengambil digit dari teks berformat', () => {
  assert.equal(angkaDariTeks('750.000'), 750000)
  assert.equal(angkaDariTeks('Rp 1.500.000'), 1500000)
})

test('angkaDariTeks null untuk kosong atau bukan angka', () => {
  assert.equal(angkaDariTeks(''), null)
  assert.equal(angkaDariTeks('abc'), null)
})

test('pesanBukti meneruskan pesan dari fungsi database kita', () => {
  assert.equal(pesanBukti({ message: 'Nominal melebihi sisa tagihan.' }), 'Nominal melebihi sisa tagihan.')
  assert.match(pesanBukti({ message: 'Sudah ada 3 bukti yang menunggu ditinjau untuk tagihan ini.' }), /3 bukti/)
})

test('pesanBukti mengganti galat RLS dan ukuran dengan pesan ramah', () => {
  assert.match(pesanBukti({ message: 'new row violates row-level security policy for table "payment_proofs"' }), /tidak bisa dikirim/)
  assert.match(pesanBukti({ message: 'The object exceeded the maximum allowed size' }), /terlalu besar/)
})

test('pesanBukti tidak membocorkan galat teknis', () => {
  assert.equal(pesanBukti({ message: 'PGRST301 something internal', code: 'PGRST301' }, 'Cadangan'), 'Cadangan')
})
