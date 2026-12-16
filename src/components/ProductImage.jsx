import { memo, useState } from 'react'
import DeptIcon from './DeptIcon.jsx'
import { DEPARTMENT } from '../lib/catalog.js'

// Echtes Produktfoto (public/img/p/<Barcode>.jpg), sonst das Zeichen der Warengruppe auf hellem Grund.
// Die Fotos sind klein (200 px) und haben verschiedene Hintergründe: auf hellem Grund mit runden Ecken wirken sie
// einheitlich, weiße Hintergründe verschwinden durch "multiply" ganz. Im Detailfenster (large) etwas vergrößert.
export default memo(function ProductImage({ product, eager = false, large = false }) {
  const [failed, setFailed] = useState(false)
  const photo = product.b && !failed
  return (
    <span className="zoom-in relative flex h-full w-full items-center justify-center bg-sand" title={photo ? undefined : DEPARTMENT[product.dept]?.label}>
      {photo ? (
        <img
          src={`/img/p/${product.b}.jpg`}
          alt=""
          loading={eager ? 'eager' : 'lazy'}
          decoding="async"
          onError={() => setFailed(true)}
          className={`rounded-[0.6rem] mix-blend-multiply ${large ? 'max-h-[60%] max-w-[60%] scale-[1.45]' : 'max-h-[84%] max-w-[84%]'}`}
        />
      ) : (
        <span className="flex flex-col items-center gap-2 px-3 text-center">
          <DeptIcon dept={product.dept} className="h-10 w-10 text-[#8f8d84] sm:h-12 sm:w-12" />
          <span className="text-[11.5px] font-medium leading-tight text-mute">{DEPARTMENT[product.dept]?.badge}</span>
        </span>
      )}
    </span>
  )
})
