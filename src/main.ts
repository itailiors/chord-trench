import '../design/tokens.css';
import '../design/preview.css';
import './styles/runtime.css';
import './styles/game-ui.css';
import { App } from './ui/App';

const app = new App();
app.start();

// Dev-only handle for debugging/automated checks (stripped from production builds).
if (import.meta.env.DEV) (window as unknown as { __ct: App }).__ct = app;
