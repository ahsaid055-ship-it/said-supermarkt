import { motion } from 'framer-motion'

export const ease = [0.22, 1, 0.36, 1]

// Fade + rise + un-blur when scrolled into view (once).
export function Reveal({ children, delay = 0, y = 32, className = '', as = 'div' }) {
  const Tag = motion[as]
  return (
    <Tag
      className={className}
      initial={{ opacity: 0, y, filter: 'blur(8px)' }}
      // filter is cleared afterwards: a leftover filter would switch off the glass blur of children
      whileInView={{ opacity: 1, y: 0, filter: 'blur(0px)', transitionEnd: { filter: 'none' } }}
      viewport={{ once: true, margin: '0px 0px -80px 0px' }}
      transition={{ duration: 0.9, ease, delay }}
    >
      {children}
    </Tag>
  )
}

const container = { hidden: {}, show: { transition: { staggerChildren: 0.08 } } }
const item = {
  hidden: { opacity: 0, y: 32, filter: 'blur(6px)' },
  show: { opacity: 1, y: 0, filter: 'blur(0px)', transition: { duration: 0.8, ease }, transitionEnd: { filter: 'none' } },
}

export function Stagger({ children, className = '', as = 'div' }) {
  const Tag = motion[as]
  return (
    <Tag className={className} variants={container} initial="hidden" whileInView="show" viewport={{ once: true, margin: '0px 0px -60px 0px' }}>
      {children}
    </Tag>
  )
}

export function StaggerItem({ children, className = '', as = 'div' }) {
  const Tag = motion[as]
  return (
    <Tag className={className} variants={item}>
      {children}
    </Tag>
  )
}

export function SectionHead({ eyebrow, title, text, align = 'center' }) {
  const center = align === 'center'
  return (
    <Reveal className={`mb-12 max-w-3xl md:mb-16 ${center ? 'mx-auto text-center' : ''}`}>
      {eyebrow && <p className="text-sm font-semibold text-mute md:text-base">{eyebrow}</p>}
      <h2 className="mt-2 text-4xl font-semibold leading-[1.05] tracking-[-0.035em] text-paper sm:text-5xl md:text-6xl">{title}</h2>
      {text && <p className={`mt-5 text-lg leading-relaxed text-mute md:text-xl ${center ? 'mx-auto max-w-2xl' : 'max-w-2xl'}`}>{text}</p>}
    </Reveal>
  )
}
