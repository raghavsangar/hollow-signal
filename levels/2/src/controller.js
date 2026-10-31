function stick(x = 0, y = 0) {
  const length = Math.hypot(x, y), deadZone = 0.18;
  if (!Number.isFinite(length) || length <= deadZone) return { x: 0, y: 0 };
  const scale = Math.min(1, (length - deadZone) / (1 - deadZone)) / length;
  return { x: x * scale, y: y * scale };
}
function neutral() {
  return { move: { x: 0, y: 0 }, look: { x: 0, y: 0 }, sprint: false,
    confirm: false, back: false, light: false, map: false, pause: false, flare: false,
    menuX: 0, menuY: 0, active: false };
}

export class Controller {
  constructor(read = () => navigator.getGamepads()) {
    this.read = read;
    this.index = null;
    this.id = null;
    this.buttons = [];
    this.status = 'waiting';
    this.suppress();
  }
  suppress() {
    this.waitForNeutral = true;
    this.menuDirection = '';
    this.repeatAt = 0;
  }
  poll(time, enabled = true) {
    let pads = [];
    try { pads = Array.from(this.read() || []); }
    catch { this.status = 'unavailable'; }
    const supported = pads.filter((p) => p?.connected && p.mapping === 'standard' && p.axes.length >= 4);
    const pad = supported.find((p) => p.index === this.index && p.id === this.id) || supported[0];
    const changed = (pad?.index ?? null) !== this.index || (pad?.id ?? null) !== this.id;
    const disconnected = this.index !== null && changed;
    if (changed) this.suppress();
    this.index = pad?.index ?? null;
    this.id = pad?.id ?? null;
    if (pad) this.status = 'connected';
    else if (pads.some((p) => p?.connected)) this.status = 'unmapped';
    else if (this.status !== 'unavailable') this.status = 'waiting';
    const state = { ...neutral(), connected: !!pad, disconnected, status: this.status };
    if (!pad) { this.buttons = []; return state; }
    const buttons = Array.from(pad.buttons, (b) => !!b?.pressed || b?.value > 0.5);
    const move = stick(pad.axes[0], pad.axes[1]), look = stick(pad.axes[2], pad.axes[3]);
    const active = buttons.some(Boolean) || !!(move.x || move.y || look.x || look.y);
    const pressed = buttons.map((down, i) => down && !this.buttons[i]);
    this.buttons = buttons;
    if (!enabled) this.suppress();
    if (this.waitForNeutral) {
      if (!active && enabled) this.waitForNeutral = false;
      return state;
    }
    let menuX = Number(!!buttons[15]) - Number(!!buttons[14]);
    let menuY = Number(!!buttons[13]) - Number(!!buttons[12]);
    if (!menuX && !menuY) {
      if (Math.abs(move.y) > 0.55) menuY = Math.sign(move.y);
      else if (Math.abs(move.x) > 0.55) menuX = Math.sign(move.x);
    }
    if (menuY) menuX = 0;
    const direction = menuX || menuY ? `${menuX},${menuY}` : '';
    const repeat = direction && (direction !== this.menuDirection || time >= this.repeatAt);
    if (repeat) this.repeatAt = time + (direction !== this.menuDirection ? 0.4 : 0.15);
    this.menuDirection = direction;
    return { ...state, move, look, active, sprint: !!(buttons[4] || buttons[10]),
      confirm: !!pressed[0], back: !!pressed[1], light: !!pressed[2],
      map: !!(pressed[3] || pressed[8]), pause: !!pressed[9], flare: !!pressed[7],
      menuX: repeat ? menuX : 0, menuY: repeat ? menuY : 0 };
  }
}

export function lookWithController(player, look, dt, sensitivity = 50, inverted = false) {
  const scale = Math.max(0, Math.min(dt, 0.05)) * sensitivity / 50;
  player.yaw -= look.x * Math.abs(look.x) * scale * 2.6;
  player.pitch = Math.max(-1.42, Math.min(1.42,
    player.pitch - look.y * Math.abs(look.y) * scale * 2 * (inverted ? -1 : 1)));
}
