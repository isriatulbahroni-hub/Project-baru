import { test } from 'node:test'
import assert from 'node:assert/strict'
import { MAKS_SISI, hitungUkuran } from '../../src/features/bukti/kompres.ts'

test('gambar yang sudah cukup kecil tidak diubah', () => {
  assert.deepEqual(hitungUkuran(800, 600), { lebar: 800, tinggi: 600 })
  assert.deepEqual(hitungUkuran(MAKS_SISI, 500), { lebar: MAKS_SISI, tinggi: 500 })
})

test('foto HP dikecilkan dengan rasio tetap berdasarkan sisi terpanjang', () => {
  assert.deepEqual(hitungUkuran(4032, 3024), { lebar: 1280, tinggi: 960 })
  assert.deepEqual(hitungUkuran(3024, 4032), { lebar: 960, tinggi: 1280 })
})

test('hasil tidak pernah bersisi 0 walau rasio ekstrem', () => {
  const h = hitungUkuran(100000, 10)
  assert.equal(h.lebar, 1280)
  assert.ok(h.tinggi >= 1)
})
