import {defineConfig} from 'vite'
import react from '@vitejs/plugin-react'
import tailwind from '@tailwindcss/vite'
import {viteSingleFile} from 'vite-plugin-singlefile'
export default defineConfig(({mode})=>({
 plugins:[react(),tailwind(),...(mode==='portable'?[viteSingleFile()]:[])],
 server:{proxy:{'/api':'http://localhost:3001','/matchmake':'http://localhost:2567','/socket':{target:'ws://localhost:2567',ws:true,rewrite:p=>p.replace(/^\/socket/,'')}}},
 build:{outDir:mode==='portable'?'portable':'dist',chunkSizeWarningLimit:2300}
}))
