import type { Emote, Vec } from '@tableverse/game-schema'

type Pose = {
  paw?: Vec
  other?: Vec
  pitch?: number
  yaw?: number
  tilt?: number
  bounce?: number
}

// Targets in the avatar's local space. Positive X is the leading paw, mirrored by seat.
export function gesture(kind: Emote, progress: number): Pose {
  const cycle = progress * 2 * Math.PI
  const beat = Math.sin(3 * cycle)
  switch (kind) {
    case 'wave':
      return { paw: [1.15 + 0.24 * Math.sin(4 * cycle), 1.93, 0.61], tilt: -0.13 }
    case 'clap': {
      const gap = 0.235 + 0.26 * (1 + Math.cos(5 * cycle))
      return { paw: [gap, 1.07, 1.16], other: [-gap, 1.07, 1.16], pitch: 0.12 + 0.08 * beat }
    }
    case 'laugh': {
      const shake = Math.sin(6 * cycle)
      return {
        paw: [0.32, 0.59 + 0.06 * shake, 0.95],
        other: [-0.32, 0.59 + 0.06 * shake, 0.95],
        pitch: -0.26 + 0.16 * shake,
        bounce: 0.08 * shake,
      }
    }
    case 'cheer': {
      const height = 2 + 0.26 * beat
      return {
        paw: [1.06, height, 0.45],
        other: [-1.06, height, 0.45],
        bounce: 0.15 * beat,
        pitch: -0.17,
      }
    }
    case 'heart': {
      const reach = 1.04 + 0.23 * (1 - Math.cos(2 * cycle))
      return { paw: [0.245, 0.91, reach], other: [-0.245, 0.91, reach], tilt: 0.23 }
    }
    case 'think':
      return { paw: [0.25, 1.02, 0.94], tilt: -0.22, yaw: -0.32 + 0.12 * Math.sin(cycle) }
    case 'no':
      return { yaw: 0.49 * beat, paw: [0.89 + 0.15 * beat, 1.16, 0.91] }
    case 'fuck':
      return { paw: [1.14, 1.55 + 0.08 * beat, 0.85], tilt: 0.14, pitch: -0.09 }
    case 'yes':
      return { pitch: 0.12 + 0.34 * beat, paw: [0.76, 1.01 + 0.14 * beat, 1.07] }
  }
}
