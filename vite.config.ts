import { defineConfig, loadEnv } from 'vite';
import { oyunKapisi, pwa } from './tools/pwa';

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, '.', 'VITE_');
  return {
    base: env.VITE_BASE || '/',
    plugins: [pwa(), oyunKapisi(env.VITE_OYUN_KAPI === '1')],
  };
});
