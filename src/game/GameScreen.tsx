// Stub de F03. La feature F05 lo implementa sin cambiar las props (SPEC 12).

export type GameScreenProps = { mapId: string; teamId: string; onBack: () => void }

export default function GameScreen(_props: GameScreenProps) {
  return <div>GameScreen</div>
}
