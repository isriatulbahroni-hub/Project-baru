# Fitur Game (Claude 6)

Lapisan game di atas data nyata kos. Fitur ini **hanya membaca** data tagihan, perawatan, kamar, dan kontrak;
satu-satunya tulisannya adalah baris baru di tabel `xp_events`.

Pintu masuk publik: `index.ts` (`GamePage`, `LevelKos`, `KarakterPenghuni`, `hitungLevel`, `ATURAN_XP`).

| Berkas | Isi |
|---|---|
| `xp-config.ts` | **Satu-satunya tempat mengubah aturan**: poin XP per kejadian, kurva level, gelar kos |
| `level.ts` | `hitungLevel(totalXp)` -> level, gelar, XP di level, persen bar |
| `xp-sinkron.ts` | `hitungXpBaru`: kejadian XP yang belum tercatat, dihitung dari data nyata (fungsi murni) |
| `api.ts` | Semua panggilan Supabase (baca data; `simpanXp` menulis ke `xp_events`) |
| `muat.ts`, `useGame.ts` | Muat data, tulis XP baru (khusus pemilik), turunkan ringkasan |
| `turunan.ts` | Karakter penghuni, quest harian/mingguan, badge (fungsi murni) |
| `badge-config.ts` | Definisi badge |
| `GamePage.tsx` | Halaman: tab Ringkasan / Quest / Badge |
| `LevelKos.tsx` | Kartu level kos tanpa props, untuk dashboard |
| `KarakterPenghuni.tsx` | Wajah SVG: senang / netral / murung |

## Aturan XP (default)

| Kejadian | Poin | Kunci anti-dobel |
|---|---|---|
| Tagihan lunas tepat waktu | 20 | id tagihan |
| Tagihan lunas setelah jatuh tempo | 5 | id tagihan |
| Perbaikan selesai | 15 | id laporan |
| Kontrak baru aktif | 10 | id kontrak |
| Semua kamar (non-perawatan) terisi | 50 / bulan | id kampung + bulan |

XP ditulis saat pemilik membuka halaman Game atau kartu `LevelKos`. Kejadian yang sama tidak ditulis dua kali
(dicek lewat `sumber` + `ref_id` + `keterangan`). Lunas dinilai dari tanggal total pembayaran pertama kali mencapai
jumlah tagihan (WIB).

## Level

XP minimal untuk level *n* = `50 * (n - 1) * n`: Level 2 = 100, Level 3 = 300, Level 4 = 600, Level 5 = 1.000.

## Karakter penghuni

- murung: ada tagihan telat (dari kolom `telat` view `v_tagihan`)
- netral: ada tagihan belum lunas, belum telat
- senang: semua tagihan lunas atau belum ada tagihan

## Pakai di dashboard (untuk Claude 3)

```tsx
import { LevelKos } from '../game'

<LevelKos />
```

Kartu memuat datanya sendiri dan tidak tampil bila pengguna belum punya kos atau bukan pemilik.
Untuk karakter di daftar penghuni: `<KarakterPenghuni suasana="senang" nama="Budi" />`.

## Memasang halaman (untuk Claude 1)

`src/app/routes.tsx` masih memakai `GamePage` placeholder dari `./pages`. Ganti dengan:

```tsx
import { GamePage } from '../features/game'
```

## Usulan untuk Claude 2

`sql/usulan_xp_unik.sql`: indeks unik anti-dobel di `xp_events` dan (opsional) izin baca XP kos untuk penghuni.
