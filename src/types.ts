export type MapRow = {
  id: string; name: string; country: string; status: 'live' | 'soon' | 'hidden'
  lat0: number; lng0: number; kx: number; ky: number; angle_deg: number
  cell_u: number; cell_v: number; origin_u: number; origin_v: number; cols: number; rows: number
  view_lat: number; view_lng: number; view_zoom: number; sort: number
}

export type Team = {
  id: string; map_id: string; name: string; initials: string
  color_primary: string; color_secondary: string; crest_url: string | null
  base_lat: number; base_lng: number; sort: number
}

export type Cell = {
  map_id: string; x: number; y: number; owner: string | null; is_base: boolean
  threat_team: string | null; threat_until: string | null
}

export type Capture = {
  id: number; map_id: string; team_id: string; nickname: string
  x: number; y: number; enclosed: number; stolen: number; kind: 'conquer' | 'island'; created_at: string
}

export type ConquerResult =
  | { ok: true; enclosed: number; stolen: number; threatened: number }
  | { ok: false; error: string }

export type PressPhase = 'start' | 'cancel'

export type EnclosedEvent = { count: number; at: number } | null
