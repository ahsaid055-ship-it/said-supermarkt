import { useState } from 'react'

// Real product photo (from public/img/p/<barcode>.jpg) if we have one, otherwise a plain category icon.
export default function ProductThumb({ product, size = 56 }) {
  const [failed, setFailed] = useState(false)
  const px = { width: size, height: size }
  if (product.b && !failed) {
    return (
      <img
        src={`/img/p/${product.b}.jpg`}
        alt={product.n}
        width={size}
        height={size}
        loading="lazy"
        decoding="async"
        onError={() => setFailed(true)}
        style={px}
        className="shrink-0 rounded-lg bg-white object-contain p-1"
      />
    )
  }
  return (
    <span aria-hidden="true" style={px} className="grid shrink-0 place-items-center rounded-lg border border-white/10 bg-white/5 text-2xl">
      {product.c === 'Getränke' ? '🥤' : '🛒'}
    </span>
  )
}
