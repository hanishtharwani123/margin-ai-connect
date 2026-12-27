import { createRoot } from 'react-dom/client';
import '@tensorpass/aiconnect-react/styles.css';
import '../src/style.css';
import './page.css';
import { App } from './app.js';
createRoot(document.getElementById('root')!).render(<App />);
