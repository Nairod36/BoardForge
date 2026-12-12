export function sampleModel() {
  const points = Buffer.from(new Float32Array([-1, 0, 0, 1, 0, 0, 0, 2, 0]).buffer)
  const base = {
    asset: { version: '2.0' },
    meshes: [{ primitives: [{ attributes: { POSITION: 0 } }] }],
    buffers: [{ byteLength: points.length }],
    bufferViews: [{ buffer: 0, byteLength: points.length }],
    accessors: [{ componentType: 5126, type: 'VEC3', bufferView: 0, count: 3 }],
  }
  const gltf = {
    ...base,
    buffers: [
      {
        ...base.buffers[0],
        uri: 'data:application/octet-stream;base64,' + points.toString('base64'),
      },
    ],
  }
  const text = JSON.stringify(base)
  const json = Buffer.from(text.padEnd(Math.ceil(text.length / 4) * 4, ' '))
  const u = (n: number) => {
    const a = Buffer.alloc(4)
    a.writeUInt32LE(n)
    return a
  }
  const glb = Buffer.concat([
    u(0x46546c67),
    u(2),
    u(28 + json.length + points.length),
    u(json.length),
    u(0x4e4f534a),
    json,
    u(points.length),
    u(0x004e4942),
    points,
  ])
  return { gltf, glb }
}
