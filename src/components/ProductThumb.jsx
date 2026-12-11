import { useState } from 'react'
import { BagIcon, BottleIcon } from './Icons.jsx'

// Real product photo (public/img/p/<barcode>.jpg) if we have one, otherwise a quiet category icon.
export default function ProductThumb({ product, size = 56 }) {
  const [failed, setFailed] = useState(false)
  const px = { width: size, height: size }
  if (product.b && !failed) {
    return (
      <span style={px} className="grid shrink-0 place-items-center overflow-hidden rounded-2xl bg-white p-1.5">
        <img
          src={`/img/p/${product.b}.jpg`}
          alt={product.n}
          loading="lazy"
          decoding="async"
          onError={() => setFailed(true)}
          className="h-full w-full object-contain"
        />
      </span>
    )
  }
  const Icon = product.c === 'Getränke' ? BottleIcon : BagIcon
  return (
    <span aria-hidden="true" style={px} className="grid shrink-0 place-items-center rounded-2xl bg-white/[0.06] text-white/35">
      <Icon className="h-[42%] w-[42%]" />
    </span>
  )
}
