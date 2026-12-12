// Runs on the audio rendering thread. The connected output stays silent.
class VoiceCapture extends AudioWorkletProcessor {
  constructor(options) {
    super()
    this.frame = new Float32Array(options.processorOptions.samples)
    this.offset = 0
  }
  process([input]) {
    if (!input[0]) return true
    for (const sample of input[0]) {
      this.frame[this.offset++] = sample
      if (this.offset === this.frame.length) {
        this.port.postMessage(this.frame)
        this.offset = 0
      }
    }
    return true
  }
}
registerProcessor('boardforge-capture', VoiceCapture)
