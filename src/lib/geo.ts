import type { MapRow } from '../types'

// Fórmulas de la grilla girada: SPEC.md sección 8.

const rad = (deg: number) => (deg * Math.PI) / 180

export function cellKey(x: number, y: number): string {
  return `${x},${y}`
}

export function cellOf(map: MapRow, lng: number, lat: number): { x: number; y: number } {
  const t = rad(map.angle_deg)
  const X = (lng - map.lng0) * map.kx
  const Y = (lat - map.lat0) * map.ky
  const u = X * Math.cos(t) + Y * Math.sin(t)
  const v = -X * Math.sin(t) + Y * Math.cos(t)
  return {
    x: Math.floor((u - map.origin_u) / map.cell_u),
    y: Math.floor((v - map.origin_v) / map.cell_v),
  }
}

function uvToLngLat(map: MapRow, u: number, v: number): [number, number] {
  const t = rad(map.angle_deg)
  const X = u * Math.cos(t) - v * Math.sin(t)
  const Y = u * Math.sin(t) + v * Math.cos(t)
  return [map.lng0 + X / map.kx, map.lat0 + Y / map.ky]
}

export function cellPolygon(map: MapRow, x: number, y: number): [number, number][] {
  const u0 = map.origin_u + x * map.cell_u
  const v0 = map.origin_v + y * map.cell_v
  const u1 = u0 + map.cell_u
  const v1 = v0 + map.cell_v
  const a = uvToLngLat(map, u0, v0)
  return [a, uvToLngLat(map, u1, v0), uvToLngLat(map, u1, v1), uvToLngLat(map, u0, v1), a]
}

export function cellCenter(map: MapRow, x: number, y: number): [number, number] {
  return uvToLngLat(
    map,
    map.origin_u + (x + 0.5) * map.cell_u,
    map.origin_v + (y + 0.5) * map.cell_v,
  )
}

export function neighbors(x: number, y: number): Array<{ x: number; y: number }> {
  return [
    { x: x + 1, y },
    { x: x - 1, y },
    { x, y: y + 1 },
    { x, y: y - 1 },
  ]
}
