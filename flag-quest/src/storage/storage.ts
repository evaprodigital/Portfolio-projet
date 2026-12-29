// Adaptateurs de sauvegarde. Pour passer à Supabase, il suffit d'implémenter Remote.
import { initialState, merge } from '../domain/progress'
import type { State } from '../domain/types'

const KEY = 'flag-quest:v1'
let memory: string | null = null
const safe = <T,>(f: () => T, or: T) => { try { return f() } catch { return or } }
export function loadLocal(): State {
  const txt = safe(() => localStorage.getItem(KEY), null) ?? memory
  return parse(txt) ?? initialState()
}
export function saveLocal(s: State) { const t = JSON.stringify(s); memory = t; safe(() => localStorage.setItem(KEY, t), undefined) }
export function parse(txt: string | null): State | null {
  if (!txt) return null
  const d = safe(() => JSON.parse(txt), null)
  if (d?.v !== 1 || typeof d.countries !== 'object') return null
  const base = initialState()
  return { ...base, ...d, settings: { ...base.settings, ...d.settings } }
}

export interface Remote { load(): Promise<State | null>; save(s: State): Promise<void> }

/** Compte Claude : document privé par utilisateur, partagé entre ses appareils. */
async function claudeRemote(): Promise<Remote | null> {
  const claude = (window as any).claude
  if (!claude?.use) return null
  const [db, user] = await Promise.all([claude.use('db'), claude.use('user')])
  const id = user && await user.id()
  if (!db || !id) return null
  const ref = db.doc(`data/users/${id}/progress`)
  return {
    async load() {
      const snap = await ref.get()
      if (snap.metadata?.fromCache) throw new Error('cache')
      return snap.exists ? parse(snap.data().json) : null
    },
    async save(s) { await ref.set({ json: JSON.stringify(s), updatedAt: s.updatedAt }) },
  }
}

export type SyncStatus = 'local' | 'connexion' | 'synchro'
/** Local d'abord, puis synchronisation en arrière-plan. Aucune écriture distante avant une première lecture réussie. */
export function startSync(get: () => State, replace: (s: State) => void, status: (x: SyncStatus) => void) {
  let remote: Remote | null = null, timer: ReturnType<typeof setTimeout> | undefined, busy = false, sent = 0
  const push = async () => {
    if (!remote || busy || get().updatedAt === sent) return
    busy = true
    const s = get()
    try { await remote.save(s); sent = s.updatedAt; status('synchro') } catch { status('local') }
    busy = false
    if (get().updatedAt !== sent) schedule()
  }
  const schedule = () => { clearTimeout(timer); timer = setTimeout(push, 2500) }
  void (async () => {
    try {
      status('connexion')
      const r = await claudeRemote()
      if (!r) return status('local')
      const far = await r.load()
      remote = r
      if (far) { const mine = get(); const m = merge(mine, far); sent = far.updatedAt; replace({ ...m, session: mine.session ?? m.session }) }
      status('synchro')
      void push()
    } catch { status('local') }
  })()
  return schedule
}
