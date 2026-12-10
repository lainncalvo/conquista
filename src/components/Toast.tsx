// F07: mensaje corto abajo. Quien lo usa decide cuándo se va (2 s en useConquest).

export type ToastProps = { message: string | null }

export default function Toast({ message }: ToastProps) {
  if (!message) return null
  return (
    <div
      role="status"
      aria-live="polite"
      style={{
        position: 'absolute',
        left: '50%',
        bottom: 'calc(env(safe-area-inset-bottom) + 140px)',
        transform: 'translateX(-50%)',
        maxWidth: 'calc(100% - 32px)',
        background: 'rgba(16,19,27,0.94)',
        color: 'var(--fg, #fff)',
        border: '1px solid rgba(255,255,255,0.12)',
        borderRadius: 14,
        padding: '12px 16px',
        fontSize: 16,
        fontWeight: 600,
        textAlign: 'center',
        boxShadow: '0 10px 30px rgba(0,0,0,.5)',
        pointerEvents: 'none',
        zIndex: 30,
      }}
    >
      {message}
    </div>
  )
}
