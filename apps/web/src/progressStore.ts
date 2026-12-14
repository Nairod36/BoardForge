import { create } from 'zustand'
import { levelOf, type PlayReward, type Progress } from '@tableverse/game-schema'
import { request } from './Projects'
import { translate as t } from './i18n'
import { loadShop } from './shopStore'

export const useProgress = create<{ progress?: Progress }>(() => ({}))

export async function loadProgress() {
  try {
    useProgress.setState({ progress: await request<Progress>('progress') })
  } catch {
    useProgress.setState({ progress: undefined })
  }
}

/** A fresh single-use ticket that links the next room connection to the signed-in account. */
export async function playTicket(authenticated: boolean) {
  if (!authenticated) return undefined
  try {
    return (await request<{ ticket: string }>('play-ticket', {})).ticket
  } catch {
    return undefined
  }
}

/** Short message shown when the game server credits a finished game. */
export function describeReward(reward: PlayReward) {
  if (reward.capped) return t('Limite de parties récompensées atteinte pour aujourd’hui.')
  const parts = ['+' + reward.xp + ' XP']
  if (reward.points) parts.push('+' + reward.points + ' ' + t('pts'))
  const level = levelOf(reward.totalXp).level,
    game = levelOf(reward.gameXp).level
  let text = reward.game + ' · ' + parts.join(' · ')
  if (level > levelOf(reward.beforeXp).level) text += ' · ' + t('Niveau') + ' ' + level + ' !'
  if (game > levelOf(reward.beforeGameXp).level)
    text += ' · ' + reward.game + ' ' + t('niveau') + ' ' + game + ' !'
  return text
}
export function onReward(reward: PlayReward) {
  void loadProgress()
  void loadShop(true)
  return describeReward(reward)
}
