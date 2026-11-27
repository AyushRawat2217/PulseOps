import { Activity } from 'lucide-react'
import { Link } from 'react-router-dom'

export default function Brand({ to = '/', compact = false }) {
  return (
    <Link to={to} className="brand" aria-label="PulseOps home">
      <span className="brand-icon"><Activity size={20} strokeWidth={2.4} /></span>
      {!compact && <span>Pulse<span className="brand-accent">Ops</span></span>}
    </Link>
  )
}
