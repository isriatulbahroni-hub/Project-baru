export default function Placeholder({ judul, catatan }: { judul: string; catatan?: string }) {
  return (
    <section className="placeholder">
      <h1>{judul}</h1>
      <p>{catatan ?? 'Halaman ini masih placeholder. Segera hadir.'}</p>
    </section>
  )
}
