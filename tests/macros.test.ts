import { it, expect } from 'vitest'
import { compile } from '../apps/api/src/macros'
it('isolates a bounded repeat and revalidates child output', async () => {
  const commands = [
    {
      op: 'createEntity',
      id: 'tree_${i}',
      name: 'Sapin ${i}',
      kind: 'tree',
      position: [{ $axis: [-1, 1] }, 0, 0],
    },
  ]
  const result = await compile([{ op: 'repeat', count: 3, commands }])
  expect(result[2]).toMatchObject({ id: 'tree_2', name: 'Sapin 2', position: [1, 0, 0] })
  await expect(compile([{ op: 'repeat', count: 65, commands }])).rejects.toThrow()
  await expect(
    compile([{ op: 'repeat', count: 1, commands: [{ op: 'unknown' }] }]),
  ).rejects.toThrow()
  await expect(compile([{ op: 'validateGame', extra: 'a'.repeat(65000) }])).rejects.toThrow()
})
