import '@fontsource-variable/dm-sans';
import '@fontsource-variable/jetbrains-mono';
import { createRoot } from 'react-dom/client';
import { App } from './App';
import { boot } from './store';
import './styles.css';

// Fontes locais: carregar antes evita a troca de letra na primeira vez que cada uma aparece.
const fonts = ['DM Sans Variable', 'JetBrains Mono Variable'].map((f) => document.fonts.load(`16px "${f}"`));

void Promise.all([boot(), Promise.allSettled(fonts)]).then(() => createRoot(document.getElementById('root')!).render(<App />));
