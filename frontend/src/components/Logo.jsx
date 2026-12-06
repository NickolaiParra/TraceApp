export function LogoMarca({ tamano = 32 }) {
  return (
    <svg width={tamano} height={tamano} viewBox="0 0 32 32" aria-hidden="true">
      <rect width="32" height="32" rx="6" fill="#003781" />
      <path d="M9 10h14M16 10v13" stroke="#fff" strokeWidth="2.6" strokeLinecap="round" />
      <circle cx="9" cy="10" r="2.6" fill="#fff" />
      <circle cx="23" cy="10" r="2.6" fill="#fff" />
      <circle cx="16" cy="23" r="2.6" fill="#fff" />
    </svg>
  )
}

export default function Logo({ tamano = 32 }) {
  return (
    <span className="logo">
      <LogoMarca tamano={tamano} />
      <span className="logo__texto">TraceApp</span>
    </span>
  )
}
