const level = document.querySelector('meta[name="hollow-level"]').content;
const edition = document.querySelector('.edition');
edition.textContent = `LEVEL 0${level} / ${edition.textContent}`;
document.title = `HOLLOW SIGNAL - Level ${level}`;

for (const [id, container] of [
  ['menu', '#menu .menu-actions'],
  ['pause', '#pause .modal-panel'],
  ['ending', '#ending .ending-content'],
]) {
  const button = document.createElement('button');
  button.id = `${id}-choose-level`;
  button.className = 'text-button';
  button.textContent = 'CHOOSE LEVEL';
  button.addEventListener('click', () => location.assign(import.meta.env.BASE_URL));
  document.querySelector(container).appendChild(button);
}
