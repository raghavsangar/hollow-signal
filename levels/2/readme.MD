# Hollow Signal

A first-person forest stealth horror game built with Three.js, Vite, and
procedural Web Audio. Collect six relics in a 500 x 500 metre forest, evade the
ghost, then climb the lighthouse and interact with its lantern to escape.

## Requirements

- Node.js 22.12 or newer, with npm.
- A desktop browser with WebGL 2 and hardware acceleration enabled.
- Keyboard and mouse, or a controller exposed by the browser with the standard
  gamepad mapping. Touch controls are not included.
- Internet access for the initial dependency installation. Game assets are
  bundled locally; normal play does not fetch assets from external services.

The commands below use Windows PowerShell. Keep the complete project folder,
especially `public\assets`, when copying the game to another computer.
`node_modules`, `dist`, and `test-results` can be regenerated.

## First-time setup and local play

Open PowerShell in the project folder. If it is under your home directory:

```powershell
Set-Location "$HOME\hollow-signal"
node --version
npm --version
npm ci
npm run dev
```

Replace the folder path if you saved the project elsewhere. `npm ci` installs
the dependency versions recorded in `package-lock.json`; it is not needed
every time you launch the game.

Open `http://127.0.0.1:4173` in your browser and choose **ENTER THE WOODS**.
Keep the terminal running while playing. Click the game view to capture the
mouse; Escape pauses and releases it. Headphones are recommended.

Do not open `index.html` directly from File Explorer: the game needs its
HTTP server.

## Build and run the production version

Stop the development server with **Ctrl+C** first; development and preview
both use port 4173.

```powershell
npm run build
npm run preview
```

Open `http://127.0.0.1:4173`. The build is written to `dist`; preview serves
that build, not the current source files. Run `npm run build` again after
changing the game.

The dev and preview commands bind to the host computer only by default.
They are intended here for local or trusted-LAN play, not public hosting.

## Play from another device on the same Wi-Fi

The host computer runs the server; the other device only needs a compatible
browser and keyboard/mouse or controller. This is not multiplayer: each
browser plays its own independent run.

Stop any existing dev or preview server, then run on the host:

```powershell
npm run build
npm run preview -- --host 0.0.0.0
```

In another PowerShell window, find the host's current Wi-Fi IPv4 address:

```powershell
Get-NetIPConfiguration |
    Where-Object { $_.IPv4DefaultGateway } |
    Select-Object InterfaceAlias, @{Name='IPv4'; Expression={$_.IPv4Address.IPAddress}}
```

On the other device, open `http://HOST_IPV4:4173`, replacing `HOST_IPV4` with
that address. Use the actual IP, not `localhost` or `0.0.0.0`. The address can
change when the host reconnects to the network.

If Windows Firewall prompts for Node.js access, allow it only on your trusted
private network. Both devices must be on the same reachable network; guest
Wi-Fi or client isolation can prevent access. Do not disable the firewall or
set up router port forwarding for this.

Connect the controller to the device running the browser, not necessarily
the host. Press and release a controller button to let the browser detect it.
Controller access on LAN HTTP addresses depends on browser permissions and
support; check the title-screen controller status if it is unavailable.

## Stop serving / undeploy

Press **Ctrl+C** in every terminal running `npm run dev` or `npm run preview`.
If separate local and LAN servers are running, stop both. Closing the browser
alone does not stop the server.

Stopping the servers does not delete the source, production build, or saved
games. Already-loaded browser tabs may continue playing until closed, but
new page loads will no longer work. Run one of the launch commands above to
serve the game again.

## Controls

| Action | Keyboard / mouse | Controller |
| --- | --- | --- |
| Move | W / A / S / D | Left stick |
| Look | Mouse | Right stick |
| Sprint | Hold Shift | Hold LB / L1 or left-stick click |
| Crouch | Hold Ctrl or C | B / Circle toggles |
| Interact / collect | E | A / Cross |
| Flashlight | F | X / Square |
| Fire flare popper | G | RT / R2 |
| Enlarge map | M | Y / Triangle or View / Share |
| Pause / release mouse | Escape | Menu / Options |
| Navigate menus | Mouse | D-pad / left stick; A / Cross selects |

Climb or descend the lighthouse with W / S or the left stick. At the top,
approach and face the light, then press E or A / Cross to finish.

The single-use flare popper is inside the old store hut in the western woods.
The inner wall reads **"The Geisha likes Fireworks"**. Enter the open south
doorway to collect it, leave the hut, aim down at a valid ground marker, then
fire. Its 15-second fuse starts **after landing**; the burst draws the ghost
to that location. The old hut is solid cover, not a protected shrine.

The river zigzags farther into the eastern and western woods. The gold bridge
trail crosses twice
on the way to the lighthouse; a third bridge serves the western woods and
hut. Four smaller stone arch bridges span narrow channels, bringing the total
to seven crossings. The longer green ridge trail stays on dry land throughout.
Both are
marked on the map, and all six relics are still required to escape.

See `PLAY.txt` or the in-game field guide for stealth, shrines, beacon sweeps,
patrols, flare behavior, and the full controller reference.

## Atmospheric horror

The forest includes ritual sites with stone witnesses and hanging masks,
footprints that climb tree trunks, low river mist, weathered buildings,
reflective puddles, and the lighthouse keeper's abandoned belongings.
Recovering relics changes offerings, candles, and unobserved statues without
moving routes or cover. Those changes follow the saved relic count.

The ghost has subtle facial animation. Brief river-only apparitions, distant
lighthouse-sweep silhouettes, and occasional upright shadows darting between trees
at least 25 metres away add uncertainty without adding pursuing enemies. Shadows
glide with no running animation and play a quiet spatial whisper once per
appearance. Shrine
lanterns, wards, and bells react to the ghost's proximity, but sanctuary
protection never changes.

New atmospheric animations pause with the game. The apparition-effects setting
disables false faces, silhouettes and shadow sounds; Low graphics quality reduces ground mist.

## Saves and settings

Progress is stored in the browser's local storage. **CONTINUE LAST SIGNAL**
restores collected relics, the last shelter checkpoint, and flare state.
A new game replaces the previous save; completing the game clears the run.

Saves are not shared across browsers or devices. Localhost and LAN addresses
also have separate storage, as do different ports. Clearing site data removes
the save.

Settings include volume, mouse/controller sensitivity, inverted controller
look, visibility, graphics quality, camera motion, film grain, and apparition/
capture effects. Use Low quality if performance is poor.

## Development and checks

Run these commands from the project folder:

```powershell
npm test
npm run test:browser
npm run build
```

`npm test` runs deterministic gameplay and controller tests. Browser tests
require an installed Microsoft Edge: the Playwright configuration uses the
`msedge` channel. They use a separate development server on port 4174; keep
that port available. The project has no configured lint command.

| Path | Purpose |
| --- | --- |
| `src\core.js` | Gameplay, stealth, navigation, enemy AI, and save data |
| `src\world.js` | Three.js environment, lighting, and effects |
| `src\atmosphere.js` | Environmental storytelling, shrine reactions, and visual apparitions |
| `src\audio.js` | Procedural music and sound effects |
| `src\controller.js` | Gamepad input |
| `src\main.js` | Input integration, menus, HUD, and game loop |
| `index.html`, `src\style.css` | Interface and styling |
| `public\assets` | Bundled images, textures, and asset credits |
| `tests` | Unit and browser tests |
| `dist` | Generated production build |

## Troubleshooting

- **Port 4173 is already in use:** stop the other game server. Alternatively,
  run `npm run dev -- --port 4175` and open `http://127.0.0.1:4175`.
- **Missing dependencies:** run `npm ci` from the directory containing
  `package.json` and `package-lock.json`. Check the Node.js version above.
- **Missing textures or reference images:** restore the complete
  `public\assets` folder, or run `npm run assets` with internet access. This
  helper downloads missing source images without replacing existing files.
  Rebuild if using preview.
- **Black screen or poor frame rate:** enable browser hardware acceleration,
  check WebGL 2 support, and lower graphics quality in Settings.
- **No sound:** click the game or its sound prompt to permit audio, then
  check the in-game volume and browser tab mute setting.
- **Controller not detected:** connect it to the browser device, press and
  release a button, and check the title-screen status. Unsupported mappings
  fall back to keyboard/mouse. A disconnection pauses the game; reconnect,
  release all controls, then press Menu / Options.
- **Old version after editing:** rebuild before running preview and reload
  the page. Development mode updates directly from source.

## Asset credits and redistribution

See `public\assets\CREDITS.txt` for sources and licensing notes. The textures
include Poly Haven assets, and sound effects and music are procedural.

**The active ghost face is a user-specified CharlieIntel / Roblox screenshot,
not a CC0 asset. No redistribution license was supplied for it.** Obtain
appropriate permission or replace that image before distributing the game.
Do not assume the texture licenses cover the face.
