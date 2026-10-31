import './style.css';
import { Controller } from '../levels/2/src/controller.js';

const choices = [...document.querySelectorAll('.level-card')];
const status = document.getElementById('controller-status');
const controller = new Controller();
let frames = 0;

function frame(ms) {
  requestAnimationFrame(frame);
  frames++;
  const input = controller.poll(ms / 1000, document.hasFocus() && !document.hidden);
  status.textContent = input.connected
    ? 'CONTROLLER CONNECTED / D-PAD TO CHOOSE / A OR CROSS TO ENTER'
    : 'MOUSE OR TAB + ENTER / CONTROLLER: PRESS AND RELEASE A BUTTON';
  if (!input.active) return;
  const current = choices.indexOf(document.activeElement);
  let index = current < 0 ? 0 : current;
  const direction = input.menuY || input.menuX;
  if (direction) index = (index + direction + choices.length) % choices.length;
  choices[index].focus({ preventScroll: true });
  if (input.confirm) choices[index].click();
}

addEventListener('blur', () => controller.suppress());
document.addEventListener('visibilitychange', () => {
  if (document.hidden) controller.suppress();
});
if (import.meta.env.DEV && new URLSearchParams(location.search).has('test')) {
  window.__levelSelector = { get frames() { return frames; } };
}
requestAnimationFrame(frame);
