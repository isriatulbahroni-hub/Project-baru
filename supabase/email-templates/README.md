# Template email Kampung Master

Tampilan email (emas di atas biru malam) tanpa menyebut nama penyedia layanan.

Tempel isi file ke dashboard, menu **Authentication → Emails**:

| File | Template di dashboard | Subject yang disarankan |
| --- | --- | --- |
| `confirm-signup.html` | Confirm signup | Selamat datang di Kampung Master, aktifkan akunmu |
| `reset-password.html` | Reset password | Atur ulang kata sandi Kampung Master |

Pengaturan lain yang perlu diubah di dashboard (tidak bisa lewat kode):

1. **Authentication → URL Configuration**: Site URL `https://kampung-master.vercel.app`, Redirect URLs `https://kampung-master.vercel.app/**`.
2. **Project Settings → Authentication → SMTP Settings**: pakai SMTP sendiri dengan Sender name `Kampung Master` supaya pengirim tidak tampil sebagai nama bawaan.
