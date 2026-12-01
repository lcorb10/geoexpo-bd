// Insignia de átomo de los botones principales (gira al pasar el mouse)
export default function Atomo() {
  return (
    <span className="atomo" aria-hidden="true">
      <svg viewBox="0 0 24 24" fill="none" stroke="#C8102E" strokeWidth="1.8">
        <ellipse cx="12" cy="12" rx="10" ry="4" />
        <ellipse cx="12" cy="12" rx="10" ry="4" transform="rotate(60 12 12)" />
        <ellipse cx="12" cy="12" rx="10" ry="4" transform="rotate(120 12 12)" />
        <circle cx="12" cy="12" r="2" fill="#C8102E" />
      </svg>
    </span>
  )
}
