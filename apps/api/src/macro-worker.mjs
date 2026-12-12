// Data-only macro language. This entry point receives no credentials or game state.
const fail = () => {
  throw Error('Invalid macro')
}
let budget = 6000
function expand(value, index, depth) {
  if (--budget < 0 || depth > 16) fail()
  if (typeof value === 'string') {
    if (value === '$i') return index
    return value.replaceAll('${i}', String(index))
  }
  if (Array.isArray(value)) return value.map((x) => expand(x, index, depth + 1))
  if (value && typeof value === 'object') {
    if (Object.hasOwn(value, '$axis')) {
      const pair = value.$axis
      if (
        Object.keys(value).length !== 1 ||
        !Array.isArray(pair) ||
        pair.length !== 2 ||
        !pair.every(Number.isFinite)
      )
        fail()
      return pair[0] + index * pair[1]
    }
    return Object.fromEntries(
      Object.entries(value).map(([k, v]) => [k, expand(v, index, depth + 1)]),
    )
  }
  return value
}
try {
  const chunks = []
  for await (const c of process.stdin) chunks.push(c)
  const body = JSON.parse(Buffer.concat(chunks).toString('utf8'))
  if (!Array.isArray(body) || body.length > 64) fail()
  const commands = []
  let size = 2
  for (const element of body) {
    const loop = element.op === 'repeat'
    const n = loop ? element.count : 1
    if (loop && Object.keys(element).some((k) => !['op', 'count', 'commands'].includes(k))) fail()
    const list = loop ? element.commands : [element]
    if (
      !Number.isInteger(n) ||
      n < 1 ||
      n > 64 ||
      !Array.isArray(list) ||
      list.length === 0 ||
      list.length * n + commands.length > 64
    )
      fail()
    for (let i = 0; i < n; i++)
      for (const template of list) {
        const command = loop ? expand(template, i, 0) : template
        size += Buffer.byteLength(JSON.stringify(command)) + 1
        if (size > 96000) fail()
        commands.push(command)
      }
  }
  process.stdout.write(JSON.stringify(commands))
} catch {
  process.exitCode = 1
}
