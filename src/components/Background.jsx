// Pure black with a few very slow, soft grey lights, so the glass has something to blur.
export default function Background() {
  return (
    <div aria-hidden className="pointer-events-none fixed inset-0 z-0 overflow-hidden bg-black">
      <div className="orb orb-a left-[-10vw] top-[-12vh] h-[55vh] w-[55vh] bg-white/[0.10]" />
      <div className="orb orb-b right-[-14vw] top-[30vh] h-[60vh] w-[60vh] bg-white/[0.07]" />
      <div className="orb orb-c bottom-[-20vh] left-[25vw] h-[50vh] w-[50vh] bg-white/[0.06]" />
    </div>
  )
}
