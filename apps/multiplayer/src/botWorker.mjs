// Worker threads do not inherit the TypeScript loader: enable it here, then load the bot.
import { register } from 'tsx/esm/api'
register()
await import('./botWorker.ts')
