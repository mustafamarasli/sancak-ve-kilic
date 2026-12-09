import { strings } from './data/strings';
import { startScene } from './render/scene';
import './ui/styles.css';

document.title = strings.gameTitle;

const canvas = document.querySelector<HTMLCanvasElement>('#game');
if (!canvas) throw new Error(strings.canvasMissing);

canvas.setAttribute('aria-label', strings.gameCanvas);
startScene(canvas);
