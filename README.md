# Conquista — Rosario

A real-time multiplayer territory game where Rosario Central and Newell's Old Boys fans fight for every city block.

- **Play:** https://conquista-ten.vercel.app
- **TV mode (for the room projector):** https://conquista-ten.vercel.app/?map=rosario&tv=1

<img src="docs/screenshot.webp" alt="Conquista on a phone: Rosario map with Central (blue) and Newell's (red) blocks" width="320" />

The city is a grid with **one cell per real city block**, rotated 12° to follow Rosario's streets. Rivers and empty areas have no cells.

## How to play

1. Open the link on your phone, pick a nickname, pick a map, and pick your team. Your team is forever on that map.
2. **Press and hold** a block next to your territory: 0.6 s for an empty block, 1 s for a rival block.
3. **Surround an area to take it.** Empty blocks inside your ring flip to your color at once.
4. Rival blocks still connected to their base are safe. **Rival islands** cut off from their base get **10 s to be rescued**, then they are yours.
5. Each team starts with a 3 × 3 base on its stadium. Bases can never be taken.

## How it uses Supabase

- **Auth:** anonymous sign-ins. No email, so the whole room can join from a QR code in seconds.
- **Postgres:** tables with RLS (`maps`, `teams`, `profiles`, `memberships`, `cells`, `captures`). The `conquer` RPC is the only referee. It validates every move (adjacency, rate limit, "the cell changed while you held it") and computes enclosures with a recursive CTE. A per-map advisory lock orders concurrent moves.
- **Realtime:** Broadcast **from the database** (`realtime.send` inside `conquer`): one message per move with every changed cell. Presence shows who is playing now, per team.
- **Multi-map:** a new city is just rows in `maps` and `teams` plus its cells. No code changes.

## Stack

Vite + React + TypeScript, MapLibre GL JS, `@supabase/supabase-js`, Vercel.

## Data and credits

- City blocks: open map service of the Municipalidad de Rosario.
- Base map tiles © Esri — Esri, HERE, Garmin, © OpenStreetMap contributors.
- Club crests are trademarks of their clubs, used only for this event demo.

## Add a city

See section 13 of [`SPEC.md`](SPEC.md).

## Run locally

```bash
npm ci
cp .env.example .env.local   # fill VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY
npm run dev
```

Built in 90 minutes at Supabase Builder Day Rosario (Dec 10, 2026).
