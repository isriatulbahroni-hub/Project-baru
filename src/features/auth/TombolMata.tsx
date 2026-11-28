interface Props {
  tampil: boolean
  onToggle: () => void
}

/** Tombol ikon mata untuk menampilkan / menyembunyikan kata sandi. */
export default function TombolMata({ tampil, onToggle }: Props) {
  return (
    <button
      type="button"
      className="mw__mata"
      onClick={onToggle}
      aria-label={tampil ? 'Sembunyikan kata sandi' : 'Tampilkan kata sandi'}
      aria-pressed={tampil}
    >
      <svg
        width="22"
        height="22"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
        style={{ display: 'block' }}
      >
        {tampil ? (
          <>
            <path d="M3 3l18 18" />
            <path d="M10.6 10.6a2 2 0 0 0 2.8 2.8" />
            <path d="M9.9 5.1A9.8 9.8 0 0 1 12 4.9c5 0 8.5 4.1 9.5 7.1a11.6 11.6 0 0 1-2.6 4M6.6 6.6A11.7 11.7 0 0 0 2.5 12c1 3 4.5 7.1 9.5 7.1a9.7 9.7 0 0 0 4.2-.9" />
          </>
        ) : (
          <>
            <path d="M2.5 12C3.5 9 7 4.9 12 4.9S20.5 9 21.5 12c-1 3-4.5 7.1-9.5 7.1S3.5 15 2.5 12z" />
            <circle cx="12" cy="12" r="3" />
          </>
        )}
      </svg>
    </button>
  )
}
