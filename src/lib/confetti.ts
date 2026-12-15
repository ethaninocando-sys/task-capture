/** A short burst of confetti from a point on screen. Skipped when the device asks for reduced motion. */
export function confetti(x: number, y: number): void {
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return

  const canvas = document.createElement('canvas')
  canvas.setAttribute('aria-hidden', 'true')
  canvas.style.cssText = 'position:fixed;inset:0;width:100%;height:100%;pointer-events:none;z-index:60'
  const scale = Math.min(window.devicePixelRatio || 1, 2)
  canvas.width = window.innerWidth * scale
  canvas.height = window.innerHeight * scale
  const ctx = canvas.getContext('2d')
  if (!ctx) return
  ctx.scale(scale, scale)
  document.body.appendChild(canvas)

  const colors = ['#ef4444', '#f59e0b', '#8b5cf6', '#0ea5e9', '#22c55e', '#a8a29e']
  const pieces = Array.from({ length: 42 }, () => {
    const angle = Math.random() * Math.PI * 2
    const speed = 3 + Math.random() * 6
    return {
      x,
      y,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed - 4,
      size: 3 + Math.random() * 3,
      color: colors[Math.floor(Math.random() * colors.length)],
      spin: Math.random() * 6,
      spinSpeed: (Math.random() - 0.5) * 0.4,
    }
  })

  const duration = 1000
  const start = performance.now()
  function frame(now: number) {
    const t = now - start
    if (!ctx) return
    ctx.clearRect(0, 0, window.innerWidth, window.innerHeight)
    for (const p of pieces) {
      p.vy += 0.25
      p.vx *= 0.99
      p.x += p.vx
      p.y += p.vy
      p.spin += p.spinSpeed
      ctx.save()
      ctx.translate(p.x, p.y)
      ctx.rotate(p.spin)
      ctx.globalAlpha = Math.max(0, 1 - t / duration)
      ctx.fillStyle = p.color
      ctx.fillRect(-p.size, -p.size / 2, p.size * 2, p.size)
      ctx.restore()
    }
    if (t < duration) requestAnimationFrame(frame)
    else canvas.remove()
  }
  requestAnimationFrame(frame)
}
