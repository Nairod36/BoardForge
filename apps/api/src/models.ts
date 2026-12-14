import { createHash, randomUUID } from 'node:crypto'
import {
  S3Client,
  ListObjectsV2Command,
  PutObjectCommand,
  GetObjectCommand,
  DeleteObjectCommand,
} from '@aws-sdk/client-s3'
import type { FastifyInstance, FastifyRequest } from 'fastify'
import { database } from '@tableverse/database'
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
  const client = new S3Client({
    endpoint: url.origin,
    region: region || 'us-east-1',
    forcePathStyle: true,
    credentials: { accessKeyId: accessKey, secretAccessKey: secretKey },
    requestChecksumCalculation: 'WHEN_REQUIRED',
    maxAttempts: 2,
  })
  async function list(folder: string) {
    const r = await client.send(
      new ListObjectsV2Command({ Bucket: bucket, Prefix: folder, MaxKeys: 100 }),
    )
    return r.Contents ?? []
  }
  return { client, bucket, list }
}
const prefix = (user: string) => 'v1/' + createHash('sha256').update(user).digest('hex') + '/'
export async function deleteAccountModels(user: { id: string }) {
  if (process.env.MODEL_STORAGE === 'database') return
  const store = storage()
  if (!store) return
  try {
    const folder = prefix(user.id)
    for (const item of await store.list(folder)) {
      if (item.Key?.startsWith(folder))
        await store.client.send(new DeleteObjectCommand({ Bucket: store.bucket, Key: item.Key }))
    }
  } finally {
    store.client.destroy()
  }
}

export function models(
  app: FastifyInstance,
  owner: (req: FastifyRequest) => Promise<string | undefined>,
  origin: string,
) {
  const inDatabase = process.env.MODEL_STORAGE === 'database'
  const store = inDatabase ? undefined : storage()
  app.register(
    async (api) => {
      api.addHook('onRequest', async (req, rep) => {
        rep.header('Cache-Control', 'no-store')
        if (req.method === 'POST' && req.headers.origin !== origin) return rep.code(403).send()
      })

      function entry(id: string) {
        return { id, name: Buffer.from(id.split('.')[1], 'base64url').toString('utf8') }
      }
      api.get('/models', async (req, rep) => {
        const ownerId = await owner(req)
        if (!ownerId) return rep.code(401).send()
        const folder = prefix(ownerId)
        if (inDatabase) {
          const list = await database.savedModel.findMany({
            where: { ownerId },
            select: { id: true },
            take: 100,
          })
          return { configured: true, items: list.map(({ id }) => entry(id)) }
        }
        if (!store) return { configured: false, items: [] }
        const items: { id: string; name: string }[] = []
        for (const file of await store.list(folder)) {
          const key = file.Key
          if (!key?.startsWith(folder)) continue
          const id = key.slice(folder.length)
          if (modelId.test(id)) items.push(entry(id))
          if (items.length >= 100) break
        }
        return { configured: true, items }
      })
      if (!store && !inDatabase) return
      api.addHook('onClose', async () => store?.client.destroy())
      api.post('/models', { bodyLimit: limit }, async (req, rep) => {
        const ownerId = await owner(req)
        if (!ownerId) return rep.code(401).send()
        const folder = prefix(ownerId)
        const parsed = Entity.safeParse(req.body)
        if (!parsed.success) return rep.code(400).send()
        const id = randomUUID() + '.' + Buffer.from(parsed.data.name).toString('base64url')
        const bytes = Buffer.from(JSON.stringify(parsed.data))
        if (bytes.length > limit) return rep.code(413).send()
        if (!store) {
          const saved = await database.$transaction(async (tx) => {
            await tx.$queryRaw`SELECT id FROM "User" WHERE id = ${ownerId} FOR UPDATE`
            if ((await tx.savedModel.count({ where: { ownerId } })) >= 100) return false
            await tx.savedModel.create({ data: { ownerId, id, entity: parsed.data } })
            return true
          })
          if (!saved) return rep.code(409).send()
          return rep.code(201).send({ id })
        }
        const { client, bucket } = store
        if ((await store.list(folder)).length >= 100) return rep.code(409).send()
        await client.send(
          new PutObjectCommand({
            Bucket: bucket,
            Key: folder + id,
            Body: bytes,
            ContentType: 'application/json',
          }),
        )
        return rep.code(201).send({ id })
      })
      api.get<{ Params: { id: string } }>('/models/:id', async (req, rep) => {
        const ownerId = await owner(req)
        if (!ownerId) return rep.code(401).send()
        const folder = prefix(ownerId)
        const id = req.params.id
        if (!modelId.test(id)) return rep.code(404).send()
        if (!store) {
          const saved = await database.savedModel.findUnique({
            where: { ownerId_id: { ownerId, id } },
          })
          if (!saved) return rep.code(404).send()
          return Entity.parse(saved.entity)
        }
        const { client, bucket } = store
        try {
          const { Body: stream } = await client.send(
            new GetObjectCommand({ Bucket: bucket, Key: folder + id }),
          )
          if (!stream || !(Symbol.asyncIterator in stream)) return rep.code(502).send()
          let length = 0
          const chunks: Buffer[] = []
          for await (const chunk of stream) {
            length += chunk.length
            if (length > limit) return rep.code(413).send()
            chunks.push(chunk)
          }
          return Entity.parse(JSON.parse(Buffer.concat(chunks).toString('utf8')))
        } catch (e) {
          if (['NoSuchKey', 'NotFound'].includes((e as Error).name)) return rep.code(404).send()
          throw e
        }
      })
      api.post<{ Params: { id: string } }>('/models/:id/delete', async (req, rep) => {
        const ownerId = await owner(req)
        if (!ownerId) return rep.code(401).send()
        const folder = prefix(ownerId)
        if (!modelId.test(req.params.id)) return rep.code(404).send()
        if (!store) await database.savedModel.deleteMany({ where: { ownerId, id: req.params.id } })
        else
          await store.client.send(
            new DeleteObjectCommand({ Bucket: store.bucket, Key: folder + req.params.id }),
          )
        return { ok: true }
      })
    },
    { prefix: '/api' },
  )
}
