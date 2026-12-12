import { createServer } from './server'
const port = Number(process.env.PORT || 2567)
await createServer().listen(port, process.env.HOST || '127.0.0.1')
console.log('Tableverse · Colyseus · ' + port)
