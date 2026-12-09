import { strings } from './data/strings';
import { defaultSkirmish, GameSession, type SessionStats } from './game/session';
import './ui/styles.css';

declare global {
  interface Window {
    sancak?: () => SessionStats;
  }
}

document.title = strings.gameTitle;

const canvas = document.querySelector<HTMLCanvasElement>('#game');
if (!canvas) throw new Error(strings.canvasMissing);

canvas.setAttribute('aria-label', strings.gameCanvas);
const params = new URLSearchParams(location.search);
const session = new GameSession(canvas, defaultSkirmish);
const armies = Number(params.get('ordu') ?? 0);
if (Number.isInteger(armies) && armies > 0) {
  session.spawnArmies(Math.min(armies, 400));
  session.renderer.center({ x: session.state.map.width * 500, y: session.state.map.width * 500 });
}
window.sancak = () => session.stats();
session.start();
