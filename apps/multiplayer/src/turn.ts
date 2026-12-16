import type { GameAction, GameState } from '@tableverse/game-schema'

// Never persist or broadcast past boards. act() returns independent immutable snapshots.
// Keep the start of even a very long turn. Bound individual steps for large imported boards.
export class TurnMemory {
  private steps: GameState[] = []
  private last?: GameState
  private limit = 16
  private owner = -1
  record(before: GameState, after: GameState, seat: number, action: GameAction) {
    if (before !== this.last) this.clear()
    if (
      before.active !== seat ||
      after.active !== seat ||
      after.winner !== null ||
      before.winner !== null ||
      action.type === 'end' ||
      action.type === 'gale' ||
      action.type === 'duel' ||
      before.match?.round !== after.match?.round ||
      !!before.astra?.deployment !== !!after.astra?.deployment ||
      !!before.astra?.allocation !== !!after.astra?.allocation ||
      (!before.match && before.turn !== after.turn)
    ) {
      this.clear()
      return
    }
    if (!this.steps.length)
      this.limit = Math.max(2, Math.min(96, Math.floor(4_000_000 / JSON.stringify(before).length)))
    this.owner = seat
    this.last = after
    if (this.steps.length === this.limit) this.steps.splice(1, 1)
    this.steps.push(before)
  }
  count(state: GameState, seat: number) {
    return seat === this.owner && state === this.last && state.active === seat
      ? this.steps.length
      : 0
  }
  restore(state: GameState, seat: number, all: boolean, save: (s: GameState) => void) {
    if (!this.count(state, seat)) return false
    const index = all ? 0 : this.steps.length - 1
    const next = { ...this.steps[index], revision: state.revision + 1 }
    save(next)
    this.steps.length = index
    this.last = next
    if (!index) this.clear()
    return true
  }
  clear() {
    this.steps = []
    this.last = undefined
    this.owner = -1
  }
}
