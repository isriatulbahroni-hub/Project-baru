import { test } from 'node:test'
import assert from 'node:assert/strict'
import { labelTabel, ringkasPerubahan, teksNilai } from '../../src/features/akses/audit.ts'

test('label tabel dikenal dan yang asing dikembalikan apa adanya', () => {
  assert.equal(labelTabel('rooms'), 'Kamar')
  assert.equal(labelTabel('lease_room_moves'), 'Pindah kamar')
  assert.equal(labelTabel('tabel_baru'), 'tabel_baru')
})

test('nilai kosong, boolean, dan teks panjang', () => {
  assert.equal(teksNilai(null), 'kosong')
  assert.equal(teksNilai(''), 'kosong')
  assert.equal(teksNilai(true), 'ya')
  assert.equal(teksNilai(false), 'tidak')
  assert.equal(teksNilai(1500000), '1500000')
  const panjang = 'x'.repeat(100)
  assert.equal(teksNilai(panjang).length, 40)
  assert.ok(teksNilai(panjang).endsWith('…'))
})

test('UPDATE menampilkan lama ke baru dan menyembunyikan kolom teknis', () => {
  const r = ringkasPerubahan({
    aksi: 'UPDATE',
    dataLama: { harga_bulanan: 800000, status: 'kosong' },
    dataBaru: { harga_bulanan: 900000, status: 'terisi', updated_at: 'x' },
  })
  assert.deepEqual(r, ['harga_bulanan: 800000 → 900000', 'status: kosong → terisi'])
})

test('INSERT dan DELETE menampilkan kolom berisi saja', () => {
  assert.deepEqual(
    ringkasPerubahan({ aksi: 'INSERT', dataLama: null, dataBaru: { id: 'a', kode: 'A1', catatan: null, lantai: 1 } }),
    ['kode: A1', 'lantai: 1'],
  )
  assert.deepEqual(
    ringkasPerubahan({ aksi: 'DELETE', dataLama: { id: 'a', kode: 'A2' }, dataBaru: null }),
    ['kode: A2'],
  )
})

test('ringkasan dipotong dengan keterangan sisa kolom', () => {
  const baru: Record<string, unknown> = {}
  const lama: Record<string, unknown> = {}
  for (const k of ['a', 'b', 'c', 'd', 'e']) {
    lama[k] = 1
    baru[k] = 2
  }
  const r = ringkasPerubahan({ aksi: 'UPDATE', dataLama: lama, dataBaru: baru }, 3)
  assert.equal(r.length, 4)
  assert.equal(r[3], '+2 kolom lain')
})

test('baris tanpa data tidak membuat error', () => {
  assert.deepEqual(ringkasPerubahan({ aksi: 'UPDATE', dataLama: null, dataBaru: null }), [])
  assert.deepEqual(ringkasPerubahan({ aksi: 'DELETE', dataLama: null, dataBaru: null }), [])
})
