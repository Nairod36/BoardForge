import {defineConfig} from '@playwright/test'
export default defineConfig({
 testDir:'tests',testMatch:'**/*.spec.ts',workers:1,timeout:60000,
 use:{baseURL:'http://127.0.0.1:4173',viewport:{width:1440,height:900},acceptDownloads:true,launchOptions:{downloadsPath:process.cwd()+'/test-results/downloads',executablePath:process.env.CHROMIUM,args:['--enable-unsafe-swiftshader','--use-angle=swiftshader','--disable-dev-shm-usage']}},
 webServer:{command:'pnpm --filter @tableverse/web exec vite preview --host 127.0.0.1 --port 4173',url:'http://127.0.0.1:4173',reuseExistingServer:false}
})
