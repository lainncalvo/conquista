// F08 smoke test: encierro en el mapa `test` + tiempos del atajo en Rosario.
// F19: islas en peligro (sin rescate y con rescate) en el mapa `test`.
// Uso: node scripts/smoke.mjs  (lee .env.local)
// Nota: la parte de Rosario conquista unas celdas al lado de una base.
// Después corré: npx supabase db query --remote "select reset_map('rosario')"
import { readFileSync } from 'node:fs'
import { createClient } from '@supabase/supabase-js'

const env = Object.fromEntries(
  readFileSync(new URL('../.env.local', import.meta.url), 'utf8')
    .split('\n')
    .filter((l) => /^\s*[A-Z_]+=/.test(l))
    .map((l) => {
      const i = l.indexOf('=')
      return [l.slice(0, i).trim(), l.slice(i + 1).trim().replace(/^"|"$/g, '')]
    }),
)
const URL_ = env.VITE_SUPABASE_URL
const KEY = env.VITE_SUPABASE_ANON_KEY
if (!URL_ || !KEY) throw new Error('Faltan VITE_SUPABASE_URL o VITE_SUPABASE_ANON_KEY en .env.local')

const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
let failures = 0
function check(cond, msg) {
  console.log(`${cond ? 'OK  ' : 'FAIL'} ${msg}`)
  if (!cond) failures++
}

const times = []
async function rpc(sb, fn, args, label = fn) {
  const t0 = performance.now()
  const { data, error } = await sb.rpc(fn, args)
  const ms = performance.now() - t0
  if (fn === 'conquer') times.push(ms)
  if (error) throw new Error(`${label}: ${error.message}`)
  return { data, ms }
}

async function player(nick, map, team) {
  const sb = createClient(URL_, KEY, { auth: { persistSession: false, autoRefreshToken: false } })
  const { data, error } = await sb.auth.signInAnonymously()
  if (error) throw new Error(`login: ${error.message}`)
  const { error: pe } = await sb.from('profiles').insert({ id: data.user.id, nickname: nick })
  if (pe) throw new Error(`profile: ${pe.message}`)
  const { data: j } = await rpc(sb, 'join_map', { p_map: map, p_team: team })
  if (!j?.ok) throw new Error(`join_map: ${JSON.stringify(j)}`)
  return sb
}

async function conquer(sb, map, x, y, expected = null) {
  await sleep(320) // límite de 300 ms por jugador
  const r = await rpc(sb, 'conquer', { p_map: map, p_x: x, p_y: y, p_expected_owner: expected })
  return { ...r.data, ms: r.ms }
}

async function ownerOf(sb, map, x, y) {
  const { data } = await sb.from('cells').select('owner').eq('map_id', map).eq('x', x).eq('y', y).single()
  return data?.owner ?? null
}

async function threatOf(sb, map, x, y) {
  const { data } = await sb.from('cells').select('owner,threat_team,threat_until').eq('map_id', map).eq('x', x).eq('y', y).single()
  return data ?? {}
}

async function stolenOf(sb, map) {
  const { data: s } = await sb.auth.getSession()
  const { data } = await sb.from('memberships').select('cells_stolen').eq('map_id', map).eq('user_id', s.session.user.id).single()
  return data?.cells_stolen ?? 0
}

const tag = Math.random().toString(36).slice(2, 7)

// ---------- 1. Encierro en el mapa test ----------
console.log('\n# Mapa test')
const anon = createClient(URL_, KEY, { auth: { persistSession: false } })
await rpc(anon, 'reset_test_map', {})
const a = await player(`smokeA_${tag}`, 'test', 'test_a')

const path = [[4, 3], [4, 4], [4, 5], [5, 3], [5, 5], [6, 3], [6, 4]]
let last
for (const [x, y] of path) {
  last = await conquer(a, 'test', x, y)
  check(last.ok === true, `conquer (${x},${y}) -> ${JSON.stringify(last)} ${last.ms.toFixed(0)} ms`)
}
check(last.enclosed >= 1, `la última conquista encierra (enclosed = ${last.enclosed})`)
check((await ownerOf(a, 'test', 5, 4)) === 'test_a', '(5,4) es de test_a')

const again = await conquer(a, 'test', 4, 3, null)
check(again.ok === false && ['already_yours', 'changed'].includes(again.error), `celda propia -> ${again.error}`)

// ---------- 2. Base a salvo ----------
console.log('\n# Base a salvo')
const b = await player(`smokeB_${tag}`, 'test', 'test_b')
const rb = await conquer(b, 'test', 6, 8)
check(rb.ok === true, `test_b conquista (6,8) -> ${JSON.stringify(rb)}`)
for (const [x, y] of [[6, 5], [6, 6], [6, 7], [5, 7], [5, 8], [5, 9], [6, 9]]) {
  const r = await conquer(a, 'test', x, y)
  check(r.ok === true, `test_a conquista (${x},${y}) -> enclosed ${r.enclosed}`)
}
check((await ownerOf(a, 'test', 6, 8)) === 'test_b', '(6,8) sigue de test_b (conectada con su base)')
check((await ownerOf(a, 'test', 7, 8)) === 'test_b', 'la base (7,8) sigue de test_b')

// ---------- 3. Isla del rival sin conexión con su base ----------
console.log('\n# Isla del rival')
// test_b ocupa (5,6); test_a la rodea con (4,6) y (4,7)... (5,6) toca (5,5),(6,6),(5,7) de test_a.
const rb2 = await conquer(b, 'test', 7, 6) // pegada a la base (7,7)
check(rb2.ok === true, `test_b conquista (7,6)`)
const rb3 = await conquer(b, 'test', 7, 5)
check(rb3.ok === true, `test_b conquista (7,5)`)
// test_a roba (7,6): (7,5) queda sin conexión con la base de test_b. ¿Está encerrada?
// (7,5) vecinos: (6,5) A, (7,4) vacía, (8,5) vacía, (7,6) A -> sale por (7,4) -> no está adentro.
const ra = await conquer(a, 'test', 7, 6, 'test_b')
check(ra.ok === true && ra.stolen >= 1, `test_a roba (7,6) -> ${JSON.stringify(ra)}`)
const ra2 = await conquer(a, 'test', 7, 4)
const ra3 = await conquer(a, 'test', 8, 4)
const ra4 = await conquer(a, 'test', 8, 5, null)
check(ra4.ok === true && ra4.threatened >= 1, `test_a cierra el anillo alrededor de (7,5) -> ${JSON.stringify(ra4)}`)
check(ra2.ok && ra3.ok, 'conquistas intermedias ok')

// ---------- 3b. F19: isla en peligro, sin rescate ----------
console.log('\n# F19: isla en peligro, sin rescate')
const t75 = await threatOf(a, 'test', 7, 5)
check(t75.owner === 'test_b' && t75.threat_team === 'test_a' && !!t75.threat_until,
  `(7,5) sigue de test_b y está en peligro -> ${JSON.stringify(t75)}`)
const stolenBefore = await stolenOf(a, 'test')
const early = await rpc(anon, 'resolve_threats', { p_map: 'test' })
check(early.data?.ok === true && early.data.flipped === 0, `resolve_threats antes de tiempo no cambia nada -> ${JSON.stringify(early.data)}`)
console.log('  esperando 10,5 s...')
await sleep(10500)
const res1 = await rpc(anon, 'resolve_threats', { p_map: 'test' })
check(res1.data?.ok === true && res1.data.flipped >= 1, `resolve_threats -> ${JSON.stringify(res1.data)}`)
check((await ownerOf(a, 'test', 7, 5)) === 'test_a', 'isla (7,5) pasa a test_a a los 10 s')
const stolenAfter = await stolenOf(a, 'test')
check(stolenAfter > stolenBefore, `cells_stolen de test_a sube (${stolenBefore} -> ${stolenAfter})`)
const { data: isl } = await anon.from('captures').select('kind,enclosed').eq('map_id', 'test').eq('kind', 'island')
  .order('created_at', { ascending: false }).limit(1)
check(isl?.length === 1 && isl[0].enclosed >= 1, `captures tiene una fila kind = 'island' -> ${JSON.stringify(isl)}`)

// ---------- 3c. F19: isla en peligro, con rescate ----------
console.log('\n# F19: isla en peligro, con rescate')
await rpc(anon, 'reset_test_map', {})
await sleep(320)
for (const [x, y] of [[7, 6], [7, 5]]) {
  const r = await conquer(b, 'test', x, y)
  check(r.ok === true, `test_b conquista (${x},${y})`)
}
for (const [x, y, e] of [[4, 4], [5, 4], [6, 4], [6, 5], [6, 6], [7, 6, 'test_b'], [7, 4], [8, 4]]) {
  const r = await conquer(a, 'test', x, y, e ?? null)
  check(r.ok === true, `test_a conquista (${x},${y}) -> ${JSON.stringify(r)}`)
}
const close = await conquer(a, 'test', 8, 5)
check(close.ok === true && close.threatened >= 1, `test_a rodea (7,5) -> ${JSON.stringify(close)}`)
const rescue = await conquer(b, 'test', 7, 6, 'test_a')
check(rescue.ok === true, `test_b roba (7,6) y reconecta la isla -> ${JSON.stringify(rescue)}`)
const t75b = await threatOf(b, 'test', 7, 5)
check(t75b.owner === 'test_b' && !t75b.threat_until, `la amenaza se borra al instante -> ${JSON.stringify(t75b)}`)
console.log('  esperando 10,5 s...')
await sleep(10500)
const res2 = await rpc(anon, 'resolve_threats', { p_map: 'test' })
check(res2.data?.ok === true && res2.data.flipped === 0, `resolve_threats no gana nada -> ${JSON.stringify(res2.data)}`)
check((await ownerOf(a, 'test', 7, 5)) === 'test_b', 'la isla (7,5) sigue de test_b')

const testAvg = times.reduce((s, t) => s + t, 0) / times.length
console.log(`\nPromedio conquer en test: ${testAvg.toFixed(0)} ms (${times.length} llamadas)`)
if (testAvg > 500) console.log('AVISO: el promedio pasa de 500 ms')

// ---------- 4. Atajo en Rosario ----------
console.log('\n# Atajo en Rosario')
const { data: teams } = await anon.from('teams').select('id').eq('map_id', 'rosario').order('sort')
const team = teams[0].id
const { data: base } = await anon
  .from('cells')
  .select('x,y')
  .eq('map_id', 'rosario')
  .eq('owner', team)
  .eq('is_base', true)
const cx = Math.round(base.reduce((s, c) => s + c.x, 0) / base.length)
const cy = Math.round(base.reduce((s, c) => s + c.y, 0) / base.length)
const r = await player(`smokeR_${tag}`, 'rosario', team)

// Anillo pegado a la base: rodea la celda a 2 pasos del centro. Probamos las 4 direcciones
// y usamos la primera donde las 6 celdas existen y están vacías.
const rot = ([u, v], [dx, dy]) => [cx + u * dx - v * dy, cy + u * dy + v * dx]
const shape = [[2, -1], [3, -1], [3, 0], [3, 1], [2, 1]]
let ring = null
for (const dir of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
  const cand = [...shape, [2, 0]].map((p) => rot(p, dir))
  const { data: rows } = await anon
    .from('cells')
    .select('x,y,owner')
    .eq('map_id', 'rosario')
    .in('x', [...new Set(cand.map((c) => c[0]))])
    .in('y', [...new Set(cand.map((c) => c[1]))])
  const ok = cand.every(([x, y]) => rows.some((c) => c.x === x && c.y === y && c.owner === null))
  if (ok) {
    ring = cand.slice(0, 5)
    break
  }
}
if (!ring) ring = shape.map((p) => rot(p, [1, 0]))
const res = []
for (const [x, y] of ring) {
  const owner = await ownerOf(anon, 'rosario', x, y)
  const out = await conquer(r, 'rosario', x, y, owner)
  res.push(out)
  console.log(`  (${x},${y}) arcs=${out.arcs} enclosed=${out.enclosed ?? '-'} ${out.ok ? '' : out.error} ${out.ms.toFixed(0)} ms`)
}
const edge = res.slice(0, 4).filter((o) => o.ok && o.arcs < 2)
const closing = res[4]
if (edge.length && closing.ok) {
  const edgeAvg = edge.reduce((s, o) => s + o.ms, 0) / edge.length
  console.log(`Borde (sin BFS): ${edgeAvg.toFixed(0)} ms promedio. Cierre (con BFS): ${closing.ms.toFixed(0)} ms.`)
  check(closing.arcs >= 2 && closing.enclosed >= 1, 'el cierre corre el encierro y encierra')
  check(closing.ms > edgeAvg, 'el cierre tarda más que una conquista de borde')
  if (closing.ms > 500) console.log('AVISO: la jugada con BFS pasa de 500 ms')
} else {
  console.log('No se pudo medir el atajo en Rosario (celdas ocupadas o inexistentes).')
}
console.log('Rosario quedó con celdas conquistadas: corré reset_map(\'rosario\') antes de jugar.')

await rpc(anon, 'reset_test_map', {})
console.log(failures ? `\n${failures} FALLAS` : '\nSMOKE OK')
process.exit(failures ? 1 : 0)
