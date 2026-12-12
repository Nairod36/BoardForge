import { createHash, randomUUID } from 'node:crypto'
import { Client } from 'minio'
import type { FastifyInstance, FastifyRequest } from 'fastify'
import { Entity } from '@tableverse/game-schema'

const modelId = /^[0-9a-f-]{36}\.[a-zA-Z0-9_-]{1,380}$/
const limit = 256000
function storage() {
  const {
    S3_ENDPOINT,
    S3_BUCKET: bucket,
    S3_REGION: region,
    S3_ACCESS_KEY: accessKey,
    S3_SECRET_KEY: secretKey,
  } = process.env
  if (!S3_ENDPOINT) return
  if (!bucket || !accessKey || !secretKey) throw Error('Configuration S3 incomplète')
  const url = new URL(S3_ENDPOINT)
  if (!['http:', 'https:'].includes(url.protocol) || url.pathname !== '/')
    throw Error('Origine S3 invalide')
  const client = new Client({
    endPoint: url.hostname,
    useSSL: url.protocol === 'https:',
    port: Number(url.port) || (url.protocol === 'https:' ? 443 : 80),
    region: region || 'us-east-1',
    pathStyle: true,
    accessKey,
    secretKey,
  })
  return { client, bucket }
}
export function models(
  app: FastifyInstance,
  owner: (req: FastifyRequest) => Promise<string | undefined>,
  origin: string,
) {
  const store = storage()
  app.register(
    async (api) => {
      api.addHook('onRequest', async (req, rep) => {
        rep.header('Cache-Control', 'no-store')
        if (req.method === 'POST' && req.headers.origin !== origin) return rep.code(403).send()
      })
      const prefix = async (req: FastifyRequest) => {
        const id = await owner(req)
        return id ? 'v1/' + createHash('sha256').update(id).digest('hex') + '/' : undefined
      }
      api.get('/models', async (req, rep) => {
        const folder = await prefix(req)
        if (!folder) return rep.code(401).send()
        if (!store) return { configured: false, items: [] }
        const items: { id: string; name: string }[] = []
        for await (const file of store.client.listObjectsV2(store.bucket, folder, true)) {
          const key = file.name as string
          if (!key?.startsWith(folder)) continue
          const id = key.slice(folder.length)
          if (modelId.test(id))
            items.push({ id, name: Buffer.from(id.split('.')[1], 'base64url').toString('utf8') })
          if (items.length >= 100) break
        }
        return { configured: true, items }
      })
      if (!store) return
      const { client, bucket } = store
      api.post('/models', { bodyLimit: limit }, async (req, rep) => {
        const folder = await prefix(req)
        if (!folder) return rep.code(401).send()
        const parsed = Entity.safeParse(req.body)
        if (!parsed.success) return rep.code(400).send()
        const id = randomUUID() + '.' + Buffer.from(parsed.data.name).toString('base64url')
        const bytes = Buffer.from(JSON.stringify(parsed.data))
        if (bytes.length > limit) return rep.code(413).send()
        let count = 0
        for await (const _file of client.listObjectsV2(bucket, folder, true))
          if (++count >= 100) return rep.code(409).send()
        await client.putObject(bucket, folder + id, bytes, bytes.length, {
          'Content-Type': 'application/json',
        })
        return rep.code(201).send({ id })
      })
      api.get<{ Params: { id: string } }>('/models/:id', async (req, rep) => {
        const folder = await prefix(req)
        if (!folder) return rep.code(401).send()
        const id = req.params.id
        if (!modelId.test(id)) return rep.code(404).send()
        try {
          const stream = await client.getObject(bucket, folder + id)
          let length = 0
          const chunks: Buffer[] = []
          for await (const chunk of stream) {
            length += chunk.length
            if (length > limit) return rep.code(413).send()
            chunks.push(chunk)
          }
          return Entity.parse(JSON.parse(Buffer.concat(chunks).toString('utf8')))
        } catch (e) {
          if (['NoSuchKey', 'NotFound'].includes((e as { code: string }).code))
            return rep.code(404).send()
          throw e
        }
      })
      api.post<{ Params: { id: string } }>('/models/:id/delete', async (req, rep) => {
        const folder = await prefix(req)
        if (!folder) return rep.code(401).send()
        if (!modelId.test(req.params.id)) return rep.code(404).send()
        await client.removeObject(bucket, folder + req.params.id)
        return { ok: true }
      })
    },
    { prefix: '/api' },
  )
}
