import { motion } from 'framer-motion'

// Abdunkelung hinter Warenkorb und Modals. Ohne Unschärfe: die rechnet nur die Glasfläche selbst.
export default function Scrim({ onClick }) {
  return (
    <motion.div
      aria-hidden="true"
      className="fixed inset-0 z-50 bg-black/25"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.28 }}
      onClick={onClick}
    />
  )
}
