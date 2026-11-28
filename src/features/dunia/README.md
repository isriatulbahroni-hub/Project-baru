# Fitur Dunia

Dunia 3D Kampung Master. **Satu dunia yang menyatu**: kampung (kiri) dan kota (kanan) berada di peta yang sama,
dihubungkan satu jalan raya, tanpa layar pemuatan atau batas zona. Bangunan berubah berangsur dari rumah kampung,
ke ruko, lalu gedung bertingkat.

## Tahap

1. **Dunia 3D yang bisa dijelajahi** (tahap ini): kamera bebas, bangunan kos dari data Supabase.
2. Karakter manusia yang bisa berjalan dan berlari.
3. Rumah, kos, dan interior yang bisa dimasuki.
4. Multiplayer dan interaksi antarpemain.
5. Chat suara dan pertemanan.
6. Ekonomi, pekerjaan, dan bisnis.
7. Kendaraan dan event.

## Berkas

| Berkas | Isi |
|---|---|
| `DuniaPage.tsx` | Halaman `/dunia`: memuat data lalu menampilkan kanvas (lazy) |
| `DuniaCanvas.tsx` | Kanvas React Three Fiber, kamera, legenda status kamar |
| `Dunia.tsx` | Isi dunia: tanah, jalan, bangunan, masjid, warung, pohon, sawah |
| `KosBangunan.tsx` | Bangunan kos pengguna; tiap kamar nyata = satu jendela berwarna |
| `peta.ts` | Tata letak dunia yang deterministik (benih tetap) |
| `muat.ts` | Mengambil `kampung` dan `rooms` dari Supabase (dibatasi RLS) |

## Warna jendela kamar

- Oranye = terisi, hijau = kosong, merah = perawatan.

Catatan performa: kanvas memakai `frameloop="demand"` (hanya menggambar saat kamera bergerak) dan `dpr` maksimum 1,5
agar hemat baterai di HP kelas menengah.
