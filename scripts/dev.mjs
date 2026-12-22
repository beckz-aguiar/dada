// Sobe o Vite e abre o Electron apontando para ele. Fechar a janela encerra tudo.
import { spawn } from 'node:child_process';
import electron from 'electron';
import { createServer } from 'vite';

const server = await createServer();
await server.listen();
const app = spawn(electron, ['.'], {
  stdio: 'inherit',
  env: { ...process.env, DADA_DEV_URL: 'http://localhost:5199' },
});
app.on('exit', async (code) => {
  await server.close();
  process.exit(code ?? 0);
});
