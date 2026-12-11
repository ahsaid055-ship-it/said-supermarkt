// Pure black with soft grey light, drawn as ONE static gradient layer (no animated blurred layers: those made the cart drawer lag).
export default function Background() {
  return (
    <div
      aria-hidden
      className="pointer-events-none fixed inset-0 z-0 bg-black"
      style={{
        backgroundImage:
          'radial-gradient(60vmax 45vmax at 8% -5%, rgba(255,255,255,0.10), transparent 70%), radial-gradient(55vmax 45vmax at 105% 40%, rgba(255,255,255,0.07), transparent 70%), radial-gradient(50vmax 40vmax at 35% 110%, rgba(255,255,255,0.06), transparent 70%)',
      }}
    />
  )
}