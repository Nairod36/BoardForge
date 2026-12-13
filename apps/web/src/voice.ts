import { proximity, type Positions } from '@tableverse/game-schema'
import type { Room } from 'colyseus.js'
import { create } from 'zustand'
import { audioRate, frameSamples, type Voice, type RoomView } from '@tableverse/networking'
import captureUrl from './capture.js?url&no-inline'
import { translate as t } from './i18n'

type Status = {
  mode: Voice
  pending: boolean
  talking: number[]
  muted: number[]
  error?: string
}
const initial: Status = { mode: 'off', pending: false, talking: [], muted: [], error: undefined }
export const useVoice = create<Status>(() => initial)

// μ-law companding keeps quiet syllables audible at one byte per sample.
const log = Math.log(256)
const decode = Float32Array.from({ length: 256 }, (_, n) => {
  const value = (n - 128) / 127
  return (Math.sign(value) * Math.expm1(Math.abs(value) * log)) / 255
})

export class VoiceChannel {
  private positions?: Positions
  position(positions?: Positions) {
    this.positions = positions
    if (!this.context) return
    for (const [speaker, output] of this.output) {
      output.gain.gain.setTargetAtTime(
        0.85 * proximity(positions, this.seat, speaker),
        this.context.currentTime,
        0.075,
      )
    }
  }
  private context?: AudioContext
  private mic?: MediaStream
  private processor?: AudioWorkletNode
  private input?: MediaStreamAudioSourceNode
  private pending = 0
  private loaded = false
  private output = new Map<number, { gain: GainNode; next: number }>()
  private timers = new Map<number, number>()
  constructor(
    private room: Room,
    private seat: number,
  ) {}

  // A participant keeps the same temporary ID while switching seats or games.
  syncSeats(before: RoomView, after: RoomView) {
    this.seat = after.seat
    const now = new Map(Object.entries(after.presence).map(([seat, p]) => [p.peer, +seat]))
    const moved = (seat: number) => now.get(before.presence[seat]?.peer)
    if (Object.keys(before.presence).every((id) => moved(+id) === +id)) return
    for (const [seat, output] of this.output) {
      if (moved(seat) === seat) continue
      output.gain.disconnect()
      this.output.delete(seat)
    }
    this.timers.forEach((timer, seat) => {
      if (moved(seat) === seat) return
      window.clearTimeout(timer)
      this.timers.delete(seat)
    })
    useVoice.setState(({ muted, talking }) => ({
      muted: muted.map(moved).filter((i): i is number => i !== undefined),
      talking: talking.filter((i) => moved(i) === i),
    }))
  }
  async listen() {
    if (this.context || !this.room.connection.isOpen) return
    try {
      const context = new AudioContext({ sampleRate: audioRate, latencyHint: 'interactive' })
      this.context = context
      useVoice.setState({ pending: true, error: undefined })
      await context.resume()
      if (this.context !== context) return
      this.room.send('voice', 'listen')
      useVoice.setState({ mode: 'listen', pending: false })
    } catch {
      if (this.context) this.close()
      useVoice.setState({ error: t('Lecture audio indisponible sur ce navigateur.') })
    }
  }

  linked(live: boolean) {
    if (!this.context || this.mic || useVoice.getState().mode === 'off') return
    useVoice.setState({ mode: live ? 'speak' : 'listen', pending: false, error: undefined })
  }

  async speak() {
    const context = this.context
    if (!context || this.mic || !this.room.connection.isOpen) return
    if (!navigator.mediaDevices?.getUserMedia || !context.audioWorklet) {
      useVoice.setState({ error: t('Le micro nécessite HTTPS et un navigateur compatible.') })
      return
    }
    const token = ++this.pending
    useVoice.setState({ pending: true, error: undefined })
    try {
      await context.resume()
      if (!this.loaded) {
        await context.audioWorklet.addModule(captureUrl)
        if (token !== this.pending) return
        this.loaded = true
      }
      if (token !== this.pending) return
      const mic = await navigator.mediaDevices.getUserMedia({
        audio: {
          channelCount: 1,
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true,
        },
      })
      if (token !== this.pending || !this.room.connection.isOpen) {
        mic.getTracks().forEach((track) => track.stop())
        return
      }
      this.mic = mic
      const processor = new AudioWorkletNode(context, 'boardforge-capture', {
        processorOptions: { samples: frameSamples },
      })
      this.processor = processor
      let tail = 0
      processor.port.onmessage = ({ data }: MessageEvent<Float32Array>) => {
        if (this.mic !== mic || !this.room.connection.isOpen) return
        let energy = 0
        for (const sample of data) energy += sample * sample
        if (energy > 0.004 ** 2 * data.length) tail = 8
        else if (tail-- <= 0) return
        const socket = (this.room.connection.transport as { ws?: WebSocket }).ws
        if ((socket?.bufferedAmount ?? 0) > frameSamples * 5) return
        const bytes = Uint8Array.from(
          data,
          (x) =>
            128 +
            Math.round((127 * Math.sign(x) * Math.log1p(255 * Math.min(Math.abs(x), 1))) / log),
        )
        this.room.sendBytes('audio', bytes)
        this.mark(this.seat)
      }
      mic.getAudioTracks()[0].onended = () => {
        if (this.mic === mic) this.silence()
      }
      this.input = context.createMediaStreamSource(mic)
      this.input.connect(processor).connect(context.destination)
      processor.onprocessorerror = () => {
        if (this.mic === mic) {
          this.silence()
          useVoice.setState({
            error: t('Micro inaccessible. Vérifiez les autorisations. Vous restez en écoute.'),
          })
        }
      }
      this.room.send('voice', 'speak')
      useVoice.setState({ mode: 'speak', pending: false })
    } catch {
      if (token !== this.pending) return
      this.silence()
      useVoice.setState({
        error: t('Micro inaccessible. Vérifiez les autorisations. Vous restez en écoute.'),
      })
    }
  }

  private mark(seat: number) {
    if (!this.timers.has(seat)) useVoice.setState((s) => ({ talking: [...s.talking, seat] }))
    window.clearTimeout(this.timers.get(seat))
    this.timers.set(
      seat,
      window.setTimeout(() => {
        this.timers.delete(seat)
        useVoice.setState((s) => ({ talking: s.talking.filter((i) => i !== seat) }))
      }, 220),
    )
  }

  receive(bytes: Uint8Array) {
    const ctx = this.context,
      seat = bytes[0]
    if (
      ctx?.state !== 'running' ||
      bytes.length !== frameSamples + 1 ||
      useVoice.getState().muted.includes(seat)
    )
      return
    let output = this.output.get(seat)
    if (!output) {
      const gain = ctx.createGain()
      gain.gain.value = 0.85 * proximity(this.positions, this.seat, seat)
      gain.connect(ctx.destination)
      this.output.set(seat, (output = { gain, next: 0 }))
    }
    // A short, separate playout buffer per speaker absorbs network jitter.
    if (output.next > ctx.currentTime + 0.24) return
    const buffer = ctx.createBuffer(1, frameSamples, audioRate)
    const samples = buffer.getChannelData(0)
    for (let i = 0; i < samples.length; i++) samples[i] = decode[bytes[i + 1]]
    const source = ctx.createBufferSource()
    source.buffer = buffer
    source.connect(output.gain)
    if (output.next < ctx.currentTime) output.next = ctx.currentTime + 0.065
    source.start(output.next)
    output.next += buffer.duration
    this.mark(seat)
  }

  toggleMute(seat: number) {
    this.output.get(seat)?.gain.disconnect()
    this.output.delete(seat)
    useVoice.setState(({ muted }) => ({
      muted: muted.includes(seat) ? muted.filter((i) => i !== seat) : [...muted, seat],
    }))
  }

  silence(leaving = false) {
    this.pending++
    this.mic?.getTracks().forEach((track) => track.stop())
    this.mic = undefined
    this.input?.disconnect()
    this.input = undefined
    this.processor?.disconnect()
    this.processor?.port.close()
    this.processor = undefined
    if (leaving) return
    if (this.room.connection.isOpen) this.room.send('voice', 'listen')
    useVoice.setState({ mode: 'listen', pending: false })
  }

  close() {
    if (this.context) {
      if (this.mic) this.silence(true)
      this.pending++
      if (this.room.connection.isOpen) this.room.send('voice', 'off')
      void this.context.close()
      this.context = undefined
      this.loaded = false
    }
    this.output.clear()
    this.timers.forEach((timer) => clearTimeout(timer))
    this.timers.clear()
    useVoice.setState(initial)
  }
}
