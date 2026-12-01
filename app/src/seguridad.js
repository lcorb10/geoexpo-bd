// Medidas de seguridad de la API que no dependen de la base de datos.

// ── Cabeceras HTTP ────────────────────────────────────────────────────────
// nosniff: el navegador no «adivina» tipos (una foto nunca se ejecuta como HTML/JS).
// DENY / frame-ancestors: nadie puede meter las apps en un iframe (clickjacking).
export function cabeceras(_req, res, next) {
  res.set({
    'X-Content-Type-Options': 'nosniff',
    'X-Frame-Options': 'DENY',
    'Content-Security-Policy': "frame-ancestors 'none'",
    'Referrer-Policy': 'strict-origin-when-cross-origin',
    'Cross-Origin-Opener-Policy': 'same-origin',
    'Permissions-Policy': 'camera=(), microphone=(), geolocation=()',
  })
  next()
}

// ── Límite de intentos fallidos por IP ───────────────────────────────────
// Se cuentan solo los intentos FALLIDOS (respuesta 401) en una ventana de tiempo. Al llegar al máximo,
// esa IP recibe 429 hasta que pase la ventana. Un ingreso correcto borra el contador.
// Complementa el bloqueo por evaluador que hace la base (5 PIN incorrectos → 10 minutos).
// En memoria: suficiente para un solo contenedor; con varias réplicas habría que usar Redis.
export function limiteDeIntentos({ maximo, ventanaMin, nombre }) {
  const fallos = new Map()   // ip → { n, desde }
  const ventana = ventanaMin * 60_000
  setInterval(() => {        // limpieza periódica para no crecer sin fin
    const ahora = Date.now()
    for (const [ip, f] of fallos) if (ahora - f.desde > ventana) fallos.delete(ip)
  }, ventana).unref()

  return (req, res, next) => {
    const ip = req.ip
    const f = fallos.get(ip)
    if (f && Date.now() - f.desde <= ventana && f.n >= maximo) {
      const min = Math.ceil((f.desde + ventana - Date.now()) / 60_000)
      res.set('Retry-After', String(min * 60))
      return res.status(429).json({ error: `Demasiados intentos fallidos (${nombre}). Espere ${min} min.` })
    }
    res.on('finish', () => {
      if (res.statusCode === 401) {
        const actual = fallos.get(ip)
        if (!actual || Date.now() - actual.desde > ventana) fallos.set(ip, { n: 1, desde: Date.now() })
        else actual.n++
      } else if (res.statusCode < 300) {
        fallos.delete(ip)
      }
    })
    next()
  }
}
