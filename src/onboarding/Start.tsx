// Stub de F03. La feature F04 lo implementa sin cambiar las props (SPEC 12).

export type StartProps = { onPlay: () => void }

export default function Start({ onPlay }: StartProps) {
  return (
    <div className="center">
      <button className="btn btn-primary" onClick={onPlay}>
        Jugar
      </button>
    </div>
  )
}
