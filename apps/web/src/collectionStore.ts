import { useEffect, useState } from 'react'
import { draftOwner } from '@tableverse/editor'
import { ModelGroups, type ModelGroup } from '@tableverse/game-schema'

// Imported geometry and textures can be larger than the space left next to the draft
// in localStorage. Write the collection and its snapshots in a single transaction.
type Record = { revision: number; groups: ModelGroup[] }
function database() {
  return new Promise<IDBDatabase>((resolve, reject) => {
    const req = indexedDB.open('boardforge.collections', 1)
    req.onupgradeneeded = () => req.result.createObjectStore('accounts')
    req.onsuccess = () => resolve(req.result)
    req.onerror = () => reject(req.error)
  })
}
async function read(key: string): Promise<Record> {
  const db = await database()
  try {
    const value = await new Promise<Record | undefined>((resolve, reject) => {
      const req = db.transaction('accounts').objectStore('accounts').get(key)
      req.onsuccess = () => resolve(req.result)
      req.onerror = () => reject(req.error)
    })
    if (value) return { revision: value.revision, groups: ModelGroups.parse(value.groups) }
    const legacy = JSON.parse(localStorage.getItem(key) ?? '[]')
    return { revision: 0, groups: ModelGroups.parse(legacy) }
  } finally {
    db.close()
  }
}
async function write(key: string, revision: number, groups: ModelGroup[]) {
  const db = await database()
  try {
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction('accounts', 'readwrite')
      tx.oncomplete = () => resolve()
      tx.onabort = () => reject(tx.error)
      const store = tx.objectStore('accounts')
      const current = store.get(key)
      current.onsuccess = () => {
        if ((current.result?.revision ?? 0) !== revision) tx.abort()
        else store.put({ revision: revision + 1, groups }, key)
      }
    })
  } finally {
    db.close()
  }
}

const event = 'boardforge:collections'
export function useModelGroups() {
  const key = 'boardforge.collections.v1.' + (draftOwner() ?? 'local')
  const [snapshot, set] = useState<Record & { key: string }>()
  const [failed, fail] = useState(false)
  const current = snapshot?.key === key ? snapshot : undefined
  useEffect(() => {
    let cycle = 0
    const refresh = () => {
      const seq = ++cycle
      read(key)
        .then((record) => {
          if (seq === cycle) {
            set({ key, ...record })
            fail(false)
          }
        })
        .catch(() => {
          if (seq === cycle) fail(true)
        })
    }
    const channel = typeof BroadcastChannel === 'function' ? new BroadcastChannel(key) : undefined
    if (channel) channel.onmessage = refresh
    window.addEventListener(event, refresh)
    refresh()
    return () => {
      cycle++
      window.removeEventListener(event, refresh)
      channel?.close()
    }
  }, [key])
  const store = async (groups: ModelGroup[]) => {
    if (!current || failed) return false
    try {
      await write(key, current.revision, groups)
    } catch {
      window.dispatchEvent(new Event(event))
      return false
    }
    if (typeof BroadcastChannel === 'function') {
      const channel = new BroadcastChannel(key)
      channel.postMessage(null)
      channel.close()
    } else window.dispatchEvent(new Event(event))
    return true
  }
  return { groups: current?.groups ?? [], store, failed, ready: !!current && !failed }
}
