import { Link } from 'react-router-dom'

export default function NotFound() {
  return (
    <div className="page">
      <h1>The sand ran out here</h1>
      <p>This page doesn't exist. It may have been moved or the link may be off.</p>
      <Link to="/" className="button primary">
        Back to Tempo
      </Link>
    </div>
  )
}
