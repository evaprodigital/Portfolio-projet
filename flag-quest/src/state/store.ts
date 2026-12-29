import { useSyncExternalStore } from 'react'
import { advance, applyAnswer, awardBadges, closeSession, initialState } from '../domain/progress'
import { aheadList, buildGame, buildLesson, buildReview, buildTest, skipToProof, dueList, MODES, nextLesson } from '../domain/questions'
import { now, setDayOffset, today } from '../domain/clock'
import { loadLocal, parse, saveLocal, startSync, type SyncStatus } from '../storage/storage'
import type { Ex, Id, Level, Outcome, Session, State } from '../domain/types'

let state = loadLocal()
let sync: SyncStatus = 'local'
setDayOffset(state.settings.dayOffset)
const subs = new Set<() => void>()
let schedule: () => void = () => {}
const emit = () => subs.forEach(f => f())
function set(s: State, stamp = true) {
  state = stamp ? { ...s, updatedAt: now() } : s
  saveLocal(state); emit(); schedule()
}
const sub = (f: () => void) => { subs.add(f); return () => { subs.delete(f) } }
export const useGame = () => useSyncExternalStore(sub, () => state)
export const useSync = () => useSyncExternalStore(sub, () => sync)
export const getState = () => state
export function boot() {
  schedule = startSync(() => state, s => { setDayOffset(s.settings.dayOffset); set(s, false) }, x => { sync = x; emit() })
}

const start = (x: Partial<Session> & Pick<Session, 'kind' | 'title' | 'items'>) =>
  set({ ...state, session: { i: 0, right: 0, total: 0, xp: 0, misses: [], pending: {}, ...x } })

export const actions = {
  lesson(ids?: Id[]) {
    const list = ids ?? nextLesson(state)
    if (list.length) start({ kind: 'lesson', title: list.length === 1 ? 'Parcours d’un pays' : `Leçon de ${list.length} pays`, items: buildLesson(state, list) })
  },
  review() {
    const due = dueList(state, today()).slice(0, 14)
    if (due.length) start({ kind: 'review', title: 'Révisions du jour', items: buildReview(due) })
  },
  /** Réviser sans attendre l'échéance. */
  ahead() {
    const all = aheadList(state, today()), need = all.filter(x => x.priority > 0)
    const list = (need.length ? need : all).slice(0, 16)
    if (list.length) start({ kind: 'review', title: need.length ? 'Validation' : 'Révisions en avance', items: buildReview(list) })
  },
  test(group?: string) {
    const items = buildTest(state, group)
    if (items.length) start({ kind: 'test', title: 'Test de niveau', items, adaptive: !group })
  },
  know(id: Id) {
    const ses = state.session; if (!ses) return
    const items = skipToProof(ses.items, ses.i, id)
    set(advance({ ...state, session: { ...ses, items } }))
  },
  stop() { const ses = state.session; if (ses) set({ ...state, session: { ...ses, items: ses.items.slice(0, ses.i), adaptive: false } }) },
  game(id: string, level: Level) {
    const m = MODES.find(x => x.id === id)!
    start({ kind: 'game', mode: id, title: m.title, items: buildGame(state, m, level), ...(m.time ? { timeLeft: m.time, endless: { level, mode: id } } : {}) })
  },
  answer(ex: Ex, o: Outcome, ms: number) { set(applyAnswer(state, ex, o, ms, now(), today())) },
  next() { if (state.session) set(advance(state)) },
  tick(sec: number) { if (state.session?.timeLeft !== undefined) set({ ...state, session: { ...state.session, timeLeft: Math.max(0, state.session.timeLeft - sec) } }) },
  close() { if (state.session) set(awardBadges(closeSession(state, now()), now(), today())) },
  seenUnlock() { set({ ...state, unlocks: state.unlocks.slice(1) }) },
  settings(p: Partial<State['settings']>) { set({ ...state, settings: { ...state.settings, ...p } }); setDayOffset(state.settings.dayOffset); emit() },
  reset() { setDayOffset(0); set(initialState()) },
  import(txt: string) { const s = parse(txt); if (!s) return false; setDayOffset(s.settings.dayOffset); set(s); return true },
}
