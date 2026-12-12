import { Card, maxCards } from '@tableverse/game-schema'

export function deckFile(text: string) {
  if (new TextEncoder().encode(text).length > 100000) throw Error('Paquet trop volumineux')
  const trimmed = text.trim()
  if (trimmed.startsWith('[')) return Card.array().min(1).max(maxCards).parse(JSON.parse(trimmed))
  const [header, ...lines] = trimmed.split(/\r?\n/)
  const separator = header.includes(';') ? ';' : ','
  if (header.split(separator).join(',') !== 'name,cost,power,effect')
    throw Error('En-tête attendu · name,cost,power,effect')
  const data = lines
    .filter((line) => line.trim())
    .map((line, i) => {
      const fields: string[] = []
      let quoted = false,
        value = ''
      for (let j = 0; j < line.length; j++) {
        const c = line[j]
        if (c === '"') {
          if (quoted && line[j + 1] === '"') {
            value += '"'
            j++
          } else quoted = !quoted
        } else if (c === separator && !quoted) {
          fields.push(value.trim())
          value = ''
        } else value += c
      }
      fields.push(value.trim())
      const [name, cost, power, effect] = fields
      if (quoted || fields.length !== 4 || !/^\d+$/.test(cost) || !/^\d+$/.test(power))
        throw Error('Ligne CSV invalide · ' + (i + 2))
      return { name, cost: Number(cost), power: Number(power), effect }
    })
  return Card.array().min(1).max(maxCards).parse(data)
}
