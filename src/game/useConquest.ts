import { useCallback, useEffect, useRef, useState } from 'react'
import { supabase } from '../lib/supabase'
import { cellKey, neighbors } from '../lib/geo'
import { useLang } from '../i18n'
import type { Cell, ConquerResult, EnclosedEvent, PressPhase } from '../types'

// F07: mantener apretado para conquistar (SPEC 11 y 12). La RPC `conquer` valida todo.

const EMPTY_MS = 600
const RIVAL_MS = 1000
const TOAST_MS = 2000

const TEXT = {
  es: {
    notAdjacent: 'Conquistá al lado de tu territorio',
    isBase: 'La base no se puede robar',
    notMember: 'No sos de un equipo en este mapa',
    tooFast: 'Más despacio',
    generic: 'No se pudo conquistar. Probá de nuevo',
  },
  en: {
    notAdjacent: 'Conquer next to your territory',
    isBase: "Bases can't be stolen",
    notMember: "You're not on a team in this map",
    tooFast: 'Slow down',
    generic: "Couldn't conquer. Try again",
  },
}

type Press = {
  x: number
  y: number
  key: string
  expectedOwner: string | null
  startedAt: number
  duration: number
  sending: boolean
}

export function useConquest(args: {
  mapId: string
  teamId: string
  cells: Map<string, Cell>
  setCellLocal: (c: Cell) => void
  // F12: opcional, avisa a los demás que empezamos a apretar una celda.
  sendTap?: (x: number, y: number, teamId: string) => void
}): {
  onCellPress: (x: number, y: number, phase: PressPhase) => void
  progress: Map<string, number>
  lastEnclosed: EnclosedEvent
  toast: string | null
} {
  const { mapId, teamId, cells, setCellLocal } = args
  const { lang } = useLang()
  const [progress, setProgress] = useState<Map<string, number>>(() => new Map())
  const [lastEnclosed, setLastEnclosed] = useState<EnclosedEvent>(null)
  const [toast, setToast] = useState<string | null>(null)

  const pressRef = useRef<Press | null>(null)
  const rafRef = useRef(0)
  const toastTimer = useRef(0)
  const cellsRef = useRef(cells)
  cellsRef.current = cells
  const textRef = useRef(TEXT[lang])
  textRef.current = TEXT[lang]
  const setCellLocalRef = useRef(setCellLocal)
  setCellLocalRef.current = setCellLocal
  const sendTapRef = useRef(args.sendTap)
  sendTapRef.current = args.sendTap

  const showToast = useCallback((msg: string) => {
    setToast(msg)
    window.clearTimeout(toastTimer.current)
    toastTimer.current = window.setTimeout(() => setToast(null), TOAST_MS)
  }, [])

  const clearProgress = useCallback(() => {
    cancelAnimationFrame(rafRef.current)
    setProgress((prev) => (prev.size === 0 ? prev : new Map()))
  }, [])

  const stop = useCallback(() => {
    pressRef.current = null
    clearProgress()
  }, [clearProgress])

  const send = useCallback(
    async (p: Press) => {
      p.sending = true
      const { data, error } = await supabase.rpc('conquer', {
        p_map: mapId,
        p_x: p.x,
        p_y: p.y,
        p_expected_owner: p.expectedOwner,
      })
      p.sending = false
      const stillPressing = pressRef.current === p
      const res = (data ?? null) as ConquerResult | null
      if (error || !res) {
        if (stillPressing) stop()
        showToast(textRef.current.generic)
        return
      }
      if (res.ok) {
        const old = cellsRef.current.get(p.key)
        setCellLocalRef.current({
          map_id: mapId,
          x: p.x,
          y: p.y,
          owner: teamId,
          is_base: old?.is_base ?? false,
          threat_team: null,
          threat_until: null,
        })
        navigator.vibrate?.(30)
        if (res.enclosed > 0) setLastEnclosed({ count: res.enclosed, at: Date.now() })
        try {
          localStorage.setItem('hintHold', '1')
        } catch {
          /* localStorage bloqueado */
        }
        if (stillPressing) stop()
        return
      }
      if (res.error === 'changed') {
        // Releer la celda y, si el dedo sigue apoyado, reiniciar el anillo.
        const { data: row } = await supabase
          .from('cells')
          .select('map_id,x,y,owner,is_base,threat_team,threat_until')
          .eq('map_id', mapId)
          .eq('x', p.x)
          .eq('y', p.y)
          .maybeSingle()
        if (row) setCellLocalRef.current(row as Cell)
        if (pressRef.current !== p) return
        const owner = (row as Cell | null)?.owner ?? null
        if (owner === teamId) {
          stop()
          return
        }
        p.expectedOwner = owner
        p.duration = owner ? RIVAL_MS : EMPTY_MS
        p.startedAt = performance.now()
        return
      }
      if (stillPressing) stop()
      if (res.error === 'already_yours') return
      const t = textRef.current
      const msg =
        res.error === 'not_adjacent'
          ? t.notAdjacent
          : res.error === 'is_base'
            ? t.isBase
            : res.error === 'not_member'
              ? t.notMember
              : res.error === 'too_fast'
                ? t.tooFast
                : t.generic
      showToast(msg)
    },
    [mapId, teamId, showToast, stop],
  )

  const tick = useCallback(() => {
    const p = pressRef.current
    if (!p) return
    if (!p.sending) {
      const v = Math.min(1, (performance.now() - p.startedAt) / p.duration)
      setProgress(new Map([[p.key, v]]))
      if (v >= 1) {
        void send(p)
      }
    }
    rafRef.current = requestAnimationFrame(tick)
  }, [send])

  const onCellPress = useCallback(
    (x: number, y: number, phase: PressPhase) => {
      const key = cellKey(x, y)
      if (phase === 'cancel') {
        const p = pressRef.current
        if (p && p.key === key) {
          // Si la RPC ya salió, dejamos que termine; solo borramos el anillo.
          stop()
        }
        return
      }
      // 'start': una sola celda a la vez.
      const cur = pressRef.current
      if (cur && cur.sending) return
      stop()
      const cell = cellsRef.current.get(key)
      if (!cell) return
      if (cell.is_base || cell.owner === teamId) return
      const all = cellsRef.current
      const adjacent = neighbors(x, y).some((n) => all.get(cellKey(n.x, n.y))?.owner === teamId)
      if (!adjacent) {
        showToast(textRef.current.notAdjacent)
        return
      }
      pressRef.current = {
        x,
        y,
        key,
        expectedOwner: cell.owner,
        startedAt: performance.now(),
        duration: cell.owner ? RIVAL_MS : EMPTY_MS,
        sending: false,
      }
      navigator.vibrate?.(10)
      sendTapRef.current?.(x, y, teamId)
      cancelAnimationFrame(rafRef.current)
      rafRef.current = requestAnimationFrame(tick)
    },
    [teamId, showToast, stop, tick],
  )

  // Si llega por realtime un cambio de dueño de la celda apretada: reiniciar el anillo.
  useEffect(() => {
    const p = pressRef.current
    if (!p || p.sending) return
    const owner = cells.get(p.key)?.owner ?? null
    if (owner === p.expectedOwner) return
    if (owner === teamId) {
      stop()
      return
    }
    p.expectedOwner = owner
    p.duration = owner ? RIVAL_MS : EMPTY_MS
    p.startedAt = performance.now()
  }, [cells, teamId, stop])

  useEffect(
    () => () => {
      cancelAnimationFrame(rafRef.current)
      window.clearTimeout(toastTimer.current)
    },
    [],
  )

  return { onCellPress, progress, lastEnclosed, toast }
}
