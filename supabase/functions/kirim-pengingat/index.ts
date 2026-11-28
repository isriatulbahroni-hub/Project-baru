// Edge Function: kirim-pengingat
// Dipanggil terjadwal (pg_cron) setiap pagi. Untuk tiap kos yang mengaktifkan pengingat otomatis,
// mengirim push (dan email bila dikonfigurasi) ke penghuni yang tagihannya jatuh pada hari yang dipilih.
// Pengiriman dicatat di reminder_logs (kanal 'push' / 'email') dan tidak diulang pada hari yang sama.
// Tambahkan ?uji=1 pada URL untuk uji coba tanpa mengirim apa pun.
import { createClient } from 'npm:@supabase/supabase-js@2'
import webpush from 'npm:web-push@3.6.7'

type Db = ReturnType<typeof createClient>

interface Pengaturan {
  kampung_id: string
  hari_offset: number[]
  kirim_push: boolean
  kirim_email: boolean
}
interface Tagihan {
  id: string
  tenant_id: string
  periode: string
  sisa: number
  jatuh_tempo: string
}
interface Penghuni {
  id: string
  nama: string
  profile_id: string | null
}
interface Langganan {
  profile_id: string
  endpoint: string
  p256dh_key: string
  auth_key: string
}

const ZONA = 'Asia/Jakarta'
const MS_HARI = 86_400_000
const BULAN = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember']

function tanggalWIB(d: Date = new Date()): string {
  return new Intl.DateTimeFormat('en-CA', { timeZone: ZONA, year: 'numeric', month: '2-digit', day: '2-digit' }).format(d)
}
function tambahHari(tanggal: string, n: number): string {
  const d = new Date(`${tanggal}T00:00:00Z`)
  d.setUTCDate(d.getUTCDate() + n)
  return d.toISOString().slice(0, 10)
}
/** Positif bila `ke` setelah `dari`. */
function selisihHari(dari: string, ke: string): number {
  return Math.round((new Date(`${ke}T00:00:00Z`).getTime() - new Date(`${dari}T00:00:00Z`).getTime()) / MS_HARI)
}
function awalHariIso(tanggal: string): string {
  return new Date(`${tanggal}T00:00:00+07:00`).toISOString()
}
function rupiah(n: number): string {
  return 'Rp ' + Math.round(n).toString().replace(/\B(?=(\d{3})+(?!\d))/g, '.')
}
function bulanTahun(periode: string): string {
  const [tahun, bulan] = periode.slice(0, 7).split('-')
  return `${BULAN[Number(bulan) - 1] ?? bulan} ${tahun}`
}
function tanggalId(tanggal: string): string {
  const [tahun, bulan, hari] = tanggal.split('-')
  return `${Number(hari)} ${BULAN[Number(bulan) - 1] ?? bulan} ${tahun}`
}
function potong<T>(daftar: T[], ukuran: number): T[][] {
  const hasil: T[][] = []
  for (let i = 0; i < daftar.length; i += ukuran) hasil.push(daftar.slice(i, i + ukuran))
  return hasil
}
async function paralel<T>(daftar: T[], batas: number, kerja: (x: T) => Promise<void>): Promise<void> {
  for (const kelompok of potong(daftar, batas)) await Promise.all(kelompok.map(kerja))
}
function jawab(isi: Record<string, unknown>, status = 200): Response {
  return new Response(JSON.stringify(isi), { status, headers: { 'Content-Type': 'application/json' } })
}

function susunPesan(namaKos: string, nama: string, t: Tagihan, selisih: number): { judul: string; teks: string } {
  let keterangan: string
  if (selisih < 0) keterangan = `akan jatuh tempo ${-selisih} hari lagi (${tanggalId(t.jatuh_tempo)})`
  else if (selisih === 0) keterangan = 'jatuh tempo hari ini'
  else keterangan = `sudah lewat jatuh tempo ${selisih} hari (${tanggalId(t.jatuh_tempo)})`
  return {
    judul: namaKos,
    teks: `Halo ${nama}, tagihan kos ${bulanTahun(t.periode)} sebesar ${rupiah(t.sisa)} ${keterangan}. Mohon segera diselesaikan. Abaikan pesan ini bila sudah membayar.`,
  }
}

async function kirimPush(db: Db, langganan: Langganan[], muatan: string): Promise<number> {
  let berhasil = 0
  for (const s of langganan) {
    try {
      await webpush.sendNotification(
        { endpoint: s.endpoint, keys: { p256dh: s.p256dh_key, auth: s.auth_key } },
        muatan,
        { TTL: 86_400 },
      )
      berhasil += 1
    } catch (err) {
      const status = (err as { statusCode?: number }).statusCode
      // Perangkat sudah tidak berlangganan: bersihkan.
      if (status === 404 || status === 410) await db.from('push_subscriptions').delete().eq('endpoint', s.endpoint)
    }
  }
  return berhasil
}

async function kirimEmail(kunci: string, dari: string, ke: string, judul: string, teks: string): Promise<boolean> {
  const res = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: { Authorization: `Bearer ${kunci}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ from: dari, to: [ke], subject: `Pengingat tagihan - ${judul}`, text: teks }),
  })
  return res.ok
}

Deno.serve(async (req) => {
  const rahasia = Deno.env.get('CRON_SECRET')
  if (!rahasia || req.headers.get('x-cron-secret') !== rahasia) return jawab({ error: 'Tidak diizinkan.' }, 401)

  const urlSb = Deno.env.get('SUPABASE_URL')
  const kunciSb = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')
  if (!urlSb || !kunciSb) return jawab({ error: 'Konfigurasi Supabase tidak lengkap.' }, 500)
  const db = createClient(urlSb, kunciSb, { auth: { persistSession: false } })

  const vapidPublik = Deno.env.get('VAPID_PUBLIC_KEY')
  const vapidPrivat = Deno.env.get('VAPID_PRIVATE_KEY')
  const pushSiap = Boolean(vapidPublik && vapidPrivat)
  if (vapidPublik && vapidPrivat) {
    webpush.setVapidDetails(Deno.env.get('VAPID_SUBJECT') ?? 'mailto:admin@example.com', vapidPublik, vapidPrivat)
  }
  const kunciEmail = Deno.env.get('RESEND_API_KEY')
  const emailDari = Deno.env.get('EMAIL_DARI')
  const emailSiap = Boolean(kunciEmail && emailDari)
  const uji = new URL(req.url).searchParams.get('uji') === '1'

  const hariIni = tanggalWIB()
  const ringkasan = { kos: 0, tagihanCocok: 0, push: 0, email: 0, gagal: 0 }

  const { data: daftarPengaturan, error: errPengaturan } = await db
    .from('reminder_settings')
    .select('kampung_id, hari_offset, kirim_push, kirim_email')
    .eq('aktif', true)
  if (errPengaturan) return jawab({ error: errPengaturan.message }, 500)

  async function proses(p: Pengaturan): Promise<void> {
    const tanggalTarget = p.hari_offset.map((o) => tambahHari(hariIni, -o))

    const [kosRes, tagihanRes] = await Promise.all([
      db.from('kampung').select('nama').eq('id', p.kampung_id).maybeSingle(),
      db
        .from('v_tagihan')
        .select('id, tenant_id, periode, sisa, jatuh_tempo')
        .eq('kampung_id', p.kampung_id)
        .in('status', ['belum_bayar', 'sebagian'])
        .gt('sisa', 0)
        .in('jatuh_tempo', tanggalTarget)
        .limit(1000),
    ])
    if (tagihanRes.error) throw tagihanRes.error
    const tagihan = (tagihanRes.data ?? []) as Tagihan[]
    if (tagihan.length === 0) return
    const namaKos = ((kosRes.data as { nama?: string } | null)?.nama ?? 'Kos').trim() || 'Kos'

    const penghuni = new Map<string, Penghuni>()
    for (const kel of potong([...new Set(tagihan.map((t) => t.tenant_id))], 100)) {
      const { data, error } = await db
        .from('tenants')
        .select('id, nama, profile_id')
        .in('id', kel)
        .eq('status', 'aktif')
        .not('profile_id', 'is', null)
      if (error) throw error
      for (const r of (data ?? []) as Penghuni[]) penghuni.set(r.id, r)
    }

    const langganan = new Map<string, Langganan[]>()
    if (p.kirim_push && pushSiap) {
      const idProfil = [...new Set([...penghuni.values()].map((x) => x.profile_id).filter((x): x is string => Boolean(x)))]
      for (const kel of potong(idProfil, 100)) {
        const { data, error } = await db
          .from('push_subscriptions')
          .select('profile_id, endpoint, p256dh_key, auth_key')
          .in('profile_id', kel)
        if (error) throw error
        for (const s of (data ?? []) as Langganan[]) {
          const daftar = langganan.get(s.profile_id) ?? []
          daftar.push(s)
          langganan.set(s.profile_id, daftar)
        }
      }
    }

    const { data: logData, error: errLog } = await db
      .from('reminder_logs')
      .select('invoice_id, kanal')
      .eq('kampung_id', p.kampung_id)
      .in('kanal', ['push', 'email'])
      .gte('created_at', awalHariIso(hariIni))
    if (errLog) throw errLog
    const sudah = new Set(((logData ?? []) as { invoice_id: string | null; kanal: string }[]).map((l) => `${l.invoice_id}:${l.kanal}`))

    async function catat(t: Tagihan, kanal: string, teks: string): Promise<void> {
      await db.from('reminder_logs').insert({
        kampung_id: p.kampung_id,
        tenant_id: t.tenant_id,
        invoice_id: t.id,
        kanal,
        pesan: teks,
        dikirim_oleh: null,
      })
    }

    await paralel(tagihan, 10, async (t) => {
      const orang = penghuni.get(t.tenant_id)
      if (!orang?.profile_id) return
      ringkasan.tagihanCocok += 1
      const { judul, teks } = susunPesan(namaKos, orang.nama, t, selisihHari(t.jatuh_tempo, hariIni))

      if (p.kirim_push && pushSiap && !sudah.has(`${t.id}:push`)) {
        const perangkat = langganan.get(orang.profile_id) ?? []
        if (perangkat.length > 0) {
          if (uji) {
            ringkasan.push += 1
          } else {
            const muatan = JSON.stringify({ title: judul, body: teks, url: '/', tag: `tagihan-${t.id}` })
            const berhasil = await kirimPush(db, perangkat, muatan)
            if (berhasil > 0) {
              await catat(t, 'push', teks)
              ringkasan.push += 1
            } else {
              ringkasan.gagal += 1
            }
          }
        }
      }

      if (p.kirim_email && emailSiap && kunciEmail && emailDari && !sudah.has(`${t.id}:email`)) {
        const { data: akun } = await db.auth.admin.getUserById(orang.profile_id)
        const alamat = akun.user?.email
        if (alamat) {
          if (uji) {
            ringkasan.email += 1
          } else if (await kirimEmail(kunciEmail, emailDari, alamat, judul, teks)) {
            await catat(t, 'email', teks)
            ringkasan.email += 1
          } else {
            ringkasan.gagal += 1
          }
        }
      }
    })
  }

  for (const p of (daftarPengaturan ?? []) as Pengaturan[]) {
    ringkasan.kos += 1
    try {
      await proses(p)
    } catch (err) {
      ringkasan.gagal += 1
      console.error('Gagal memproses kos', p.kampung_id, err)
    }
  }

  return jawab({ ok: true, hariIni, uji, pushSiap, emailSiap, ...ringkasan })
})
