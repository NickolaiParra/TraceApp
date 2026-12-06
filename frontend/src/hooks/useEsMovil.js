import { useEffect, useState } from 'react'

const CONSULTA = '(max-width: 768px)'

export default function useEsMovil() {
  const [movil, setMovil] = useState(() => window.matchMedia(CONSULTA).matches)
  useEffect(() => {
    const mq = window.matchMedia(CONSULTA)
    const cambio = (e) => setMovil(e.matches)
    mq.addEventListener('change', cambio)
    return () => mq.removeEventListener('change', cambio)
  }, [])
  return movil
}
