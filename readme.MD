# Hollow Signal

A first-person stealth horror game built with Three.js, Vite, and Web Audio.
Two forest expeditions lead into a third, objective-driven night in a lakeside
town. Evade the geisha, use cover, and follow each level's signal.

## Three independent levels

The opening screen lets you select any level immediately; there is no
unlock requirement. Mouse, Tab / Enter, and standard controllers all work.

| Level | Preserved version | World |
| --- | --- | --- |
| **Level 1** | Commit `62d407f79ee1e35c7e9dd0d00ecd64c061e87cb9` (`Game - First Draft`) | Original river, three timber bridges, original landmark positions, flare at the lighthouse, and original gameplay and effects |
| **Level 2** | Pre-split working version, followed by explicitly requested revisions | Expanded zigzag river, seven crossings, old flare hut, gliding shadows, supplied sounds, aerial fireworks, grounded slope props, and five rooftop map-targeted flares |
| **Level 3** | New, independent mission: **The Dark Shore** | Stillwater's 1200 x 1200m valley, broad moonlit lake, hillside streets, watchtower reconnaissance, flare rescue, workshop clues and a moonlit shrine puzzle |

Each level has its own complete source and original interface under
`levels\1` or `levels\2`. Level 1 remains byte-preserved. Level 2's requested
revisions add sounds, fireworks, terrain-fitted supports, and a rooftop reward.
Existing landmark positions, forest generation, routes, forest cover, stealth
rules and the original hut popper remain intact. The identical original textures
remain shared under `public\assets`; Level 2's supplied recordings are bundled
separately under `public\audio`.

Level 3 lives in `levels\3`. It shares the existing controller/navigation
utilities and forest materials without modifying either earlier level.
New town PBR materials are bundled separately in `public\town`.

Use **CHOOSE LEVEL** on a level's title, pause or ending screen to switch.
Switching from pause saves that level first; it never resets the other run.
Progress and settings are independent. Existing saves/settings from before
this split belong to **Level 2**, so they are not lost or applied to Level 1's
different map.

## Requirements

- Node.js 22.12 or newer, with npm.
- A desktop browser with WebGL 2 and hardware acceleration enabled.
- Keyboard and mouse, or a controller exposed by the browser with the standard
  gamepad mapping. Touch controls are not included.
- Internet access for the initial dependency installation. Game assets are
  bundled locally; normal play does not fetch assets from external services.

The commands below use Windows PowerShell. Keep the complete project folder,
especially `public\assets`, `public\audio` and `public\town`, when copying the game to another computer.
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

Open `http://127.0.0.1:4173`, choose a level, then **ENTER THE WOODS**
or **ENTER STILLWATER**.
Keep the terminal running while playing. Click the game view to capture the
mouse; Escape pauses and releases it. Headphones are recommended.

Do not open any `index.html` directly from File Explorer: the game needs its
HTTP server. Always run commands from the project root, not a level folder.
Direct entry points are `/levels/1/`, `/levels/2/` and `/levels/3/` on the same server.

## Build and run the production version

Stop the development server with **Ctrl+C** first; development and preview
both use port 4173.

```powershell
npm run build
npm run preview
```

Open `http://127.0.0.1:4173`. The selector and all three levels are built together
into `dist`; preview serves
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
| Fire flare popper (Levels 1-2) | G | RT / R2 |
| Target rooftop flare (Level 2) | G; click map, or WASD / arrows + Enter / E | RT / R2; left stick + A / Cross |
| Binoculars (Level 3) | B or right mouse | RT / R2 |
| Binocular magnification (Level 3) | Wheel or + / - | D-pad up / down |
| Deploy carried flare (Level 3) | G, aimed down at clear ground | LT / L2 |
| Reread recovered documents (Level 3) | J or pause menu | Pause menu |
| Enter / leave bed or wardrobe (Level 3) | E | A / Cross; B / Circle also leaves |
| Enter / leave car (Level 3) | E | A / Cross |
| Drive / steer (Level 3) | W / S, A / D | Left stick |
| Vehicle brake / driving camera (Level 3) | Space / V | LB / right-stick click |
| Enlarge map | M | Y / Triangle or View / Share |
| Pause / release mouse | Escape | Menu / Options |
| Navigate menus | Mouse | D-pad / left stick; A / Cross selects |

Climb or descend the lighthouse with W / S or the left stick. At the top,
approach and face the light, then press E or A / Cross to finish **Levels 1-2**.
Level 3 uses ordinary free movement throughout its square watchtower:
follow its front approach from the street, then walk up or down its exterior
stairs, steering around each landing. The tower stands clear of both roads.
No interaction key is needed. The lake-facing gallery opens through a door
into a separate candlelit keeper's room, with books, a desk, bed and wardrobe.

## Level 3: The Dark Shore

Begin on **Marine Drive**, overlooking Stillwater's illuminated lake.
The power suddenly fails and forest smoke becomes visible without optics.
The map labels the current objective, which also appears at the upper left.
There are no relic-collection objectives.

1. Follow the watchtower objective and climb its exterior stairs. Collect the
   keeper's binoculars from the desk inside the upstairs room, then return
   to the gallery and inspect the figure beside the smoke.
2. Observe her at **20x for five uninterrupted seconds**. The lighthouse beacon
   flashes across the city for **one second**, exposing you. Hide beneath the upstairs bed
   or in its wardrobe. The pursuer travels around the lake, physically
   climbs the stairs, searches the room for 30 seconds, then walks down.
   Remaining exposed upstairs is not safe.
3. Climb through town to the northern forest trail.
   Open houses provide beds and wardrobes. The geisha patrols all three
   road elevations, using the hairpin connections;
   breaking sight triggers the same 30-second, 10m search used in Level 2.
   Her normal patrol/search pace is now 6m/s, 2.5 times Level 2's normal speed;
   pursuit never slows below that. The initial beacon-triggered rush scales
   to the actual land-and-stair route and arrives in **about 12 seconds**.
   A prominent **HIDE QUICKLY!** alert appears immediately, including through
   binoculars, without pausing the escape window.
   The feeder ambush and firework distractions use this same rush speed,
   including when continuing from an older checkpoint.
4. Recover the utility key from the maintenance crate beside the fire.
   Follow the ridge trail east to a separate forest substation roughly **260m**
   away at the same elevation. Unlock its gate and reset the main feeder.
   This also opens the initially locked service hut; its workshop key can
   be collected immediately without waiting for the fuse failure.
   Street lights, house and keeper-room lamps, and the lighthouse
   illuminate for **ten seconds** before a fuse burns out.
5. The scripted ambush places the ghost near the feeder once; she rushes
   physically toward it, but flares launched from the road in front of the
   lighthouse interrupt the near-catch and draw her to the road, not upstairs.
   Inspect the waving figure through binoculars to get the return objective.
   A service hut inside the facility holds a separate workshop key; its side
   task initially has **no map location**. The feeder's magic seal only forms
   after you collect that key and leave the compound.
6. Return to the keeper's room for the friend's unusually long letter and
   **two individually collectible flares**. Examining the existing wall survey
   reveals Kasai Electrical. Its road-connected workshop door accepts the key.
7. Climb the long torii-lined staircase to the western shrine. The guardian
   scroll explains the entities' fear of light and introduces **Locate the
   moonstone.** A separate rolled scroll beside the rock-bordered pond
   describes the water ritual. Lay the carried letter over the reflection
   to expose a concealed address and mark the priest's house.
8. The mid-valley workshop contains a replacement fuse and **three additional
   flares**. The priest's holy water can clear the feeder's lethal dark seal;
   a cryptic note begins the three-gargoyle moonstone puzzle.
9. Collect the revealed stone and prepare the cage at the original fire
   clearing. Lure the ghost with a flare, then manually cut the rope.
   Permanent power requires capture, cleansing and the replacement fuse.
10. The locked lantern room above the keeper gallery becomes accessible.
    Its straight stair starts at the front gallery and rises away from it.
    Install the stone and use **A/D** for bearing, **W/S** for elevation,
    **Shift / LB** for fine control, and **E / A** to leave the wheel.
    Five uninterrupted seconds of lunar contact banish the captive.
11. Return to the keeper room, then investigate the final blackout from
    the balcony. Paired fireworks launch across **all three Marine Drives**,
    repeating indefinitely; **E / A at the bed** deliberately ends the level.

**G / LT** throws a flare at clear ground within 35 horizontal metres,
including from the gallery. The **15-second fuse starts on landing**, followed
by the same 12-second aerial firework effect used in Level 2. Invalid throws
consume nothing. The ghost rushes to the decoy even from far away, then
searches its location. One workshop signal is reserved for the cage to
prevent exhausting all bait before the mandatory trap.
**RT remains binoculars.** Reading pauses the simulation; recovered documents
remain available through the pause menu or **J**.

After collecting them, **B / right mouse / RT** toggles the binoculars. Magnification ranges from
2x to 20x. Watching a visible roaming ghost records a timestamped map fix;
walls and hills block it, and looking away leaves a stale position.
Optics stay available during encounters, on stairs and while concealed.
Use **E / A** at any unobstructed side of a bed or wardrobe,
to hide and again to emerge through the same side. Hiding
turns off the torch, not the optics. Buildings are cover, not protected wards:
the ghost can enter through open doors. Every accessible house has a road-facing
door and a straight walkway or railed stairway. Public hillside stair turns have
flat landings and clear handrail openings. Seeded interior variations include
desks, dining and coffee tables, couches, kitchens, fridges, working mirrors,
lamps and original painted portraits, with clear routes to the hiding places.
Oil lamps provide light during the blackout; electric lamps react to restored power.
Dwelling windows stay non-emissive. The keeper's wall survey contains neutral
landmark labels, including Electrical Workshop, rather than puzzle solutions.
Version-three saves preserve the complete finale and all five flare devices;
earlier story checkpoints remain compatible.

Cars marked blue on the map provide road transport at up to **50km/h (13.89m/s)**.
Reverse remains capped at 4m/s. **E / A** enters or leaves, **WASD / left stick**
drives and steers, and **Space / LB** brakes. Stop before exiting.
**V / right-stick click** toggles first-person and collision-aware third-person
driving; mouse/right stick looks around and F/X controls the headlights.
Binoculars brake the car and temporarily use the driver's eye position.
Cars are not safehouses and cannot drive through water, buildings or stairs.

The glazed timber launch **Mere Star** starts at the west end of **Lantern Quay
Market**. Walk down the gangway and press **E / A** to take the helm. Car
controls also operate its throttle, rudder, brake, bow lamp and chase camera.
Teal survey marks show the launch and both piers. Approach the open side of
either pontoon, stop, and press **E / A** to tie up; exits in open water are
blocked. **Stream Landing**, beside the northwest castle stream, has a dry
gangway back to Marine Drive. Like cars, the launch resets to its home berth
when resuming a story checkpoint; existing saves need no migration.

Progress saves after the first search, after taking the key, and after
opening the substation, then after the rescue and clue discoveries.
Documents, workshop access, discovered locations, the finite flare reserve
and deployed-device timers persist. Existing version-one checkpoints remain
compatible. **RESUME THE NIGHT** and retry restore those story
checkpoints, not an arbitrary position in a chase. Earlier forest saves and
settings are never overwritten. Cars reset to their marked parking spots
when a checkpoint is reloaded.

The 1200m-square valley has a roughly 690m-wide lake, colorful multi-storey
shops and homes on natural hillsides, hairpin roads and stone stairways.
Brick waterfront promenades have white railings, benches and planted pots.
A dense upper forest surrounds the fire clearing. The town uses locally
bundled 2K asphalt, masonry, paving, stone, plaster and roof textures, an original
crater-textured moon reflected in the lake, furnished interiors, a modeled substation,
black smoky flames around the geisha, fire embers, spatial growls, the supplied alert hiss, electrical sounds
and its own procedural night ambience. See `levels\3\PLAY.txt` for the field guide.

In **Level 1**, the flare popper remains beside the lighthouse.
In **Level 2**, the single-use flare popper is inside the old store hut in the western woods.
The inner wall reads **"The Geisha likes Fireworks"**. Enter the open south
doorway to collect it, leave the hut, aim down at a valid ground marker, then
fire. Its 15-second fuse starts **after landing**; the burst draws the ghost
to that ground location. Six shells launch into the sky and burst into red/gold
stars with trails, flashes and smoke, accompanied by whistles, booms and crackles.
The show fits within the original 12-second burn and pauses with the game.
It does not move the ghost's lure into the sky or reveal your live position.
The old hut is solid cover, not a protected shrine.

In **Level 2**, the river zigzags farther into the eastern and western woods. The gold bridge
trail crosses twice
on the way to the lighthouse; a third bridge serves the western woods and
hut. Four smaller stone arch bridges span narrow channels, bringing the total
to seven crossings. The longer green ridge trail stays on dry land throughout.
Both are
marked on the map, and all six relics are still required to escape.

Level 1 keeps its original river and three timber crossings. See each level's
in-game field guide or `levels\1\PLAY.txt` / `levels\2\PLAY.txt` for that
version's exact stealth, patrol, flare and route rules.

## Level 2 rooftop reward

After reaching the lantern room, approach and face the keeper's crate beside
the railing. It holds **five bonus flares** per run, separate from the hut
popper. Each press of **E / A / Cross picks up one flare**; the others stay
visibly on the crate. Pick one, fire it, and return for another, or repeat
pickup to carry several before firing.

While upstairs, press **G / RT / R2** to open the targeting map. Click a spot,
or aim with WASD / arrows / left stick and confirm with Enter / E / A / Cross.
Targets can be anywhere on the map, not just within the original 35m range.
Use clear ground or bridge decks; water, walls, shrine wards and unreachable
positions are rejected without consuming a flare. Small obstructions can snap
the target to clear ground within 3m.

Each placement starts its own **15-second fuse** and **12-second firework show**.
All five can be armed at once. The ghost rushes to the most recently detonated
flare, taking bridges when needed; distant bonus lures allow time for the detour.
It never teleports or enters the lantern room.

The map shows the ghost live **only while viewing from the lantern room after
picking up a bonus flare**; the normal forest map still uses stale sweep fixes.
Return with Esc / B / Circle or **RETURN TO THE LOOKOUT** to watch the fireworks.
Map targeting does not pause the forest, but Menu / Options, loss of focus and
the normal pause menu do. Carried flares, those left on the crate, and each
armed fuse are saved; reloading does not refill the crate. Burning flares save as spent, and continuation still
starts at the existing shelter checkpoint rather than upstairs.

Using the reward is optional. Face the central lantern and interact when ready
to finish; neither reaching the top nor using the flares ends the run.

## Level 2 atmospheric horror

The forest includes ritual sites with stone witnesses and hanging masks,
footprints that climb tree trunks, low river mist, weathered buildings,
reflective puddles, and the lighthouse keeper's abandoned belongings.
Recovering relics changes offerings, candles, and unobserved statues without
moving routes or cover. Those changes follow the saved relic count.

The ghost has subtle facial animation. Brief river-only apparitions, distant
lighthouse-sweep silhouettes, and occasional upright shadows darting between trees
at least 25 metres away add uncertainty without adding pursuing enemies. Shadows
glide with no running animation and play the supplied cathedral-reverb clip
once per appearance, panning across the woods. The supplied vampire hiss plays
when the ghost spots you or receives an actual flare/lighthouse alert, not
when a protected shrine prevents a broadcast. Shrine
lanterns, wards, and bells react to the ghost's proximity, but sanctuary
protection never changes.

New atmospheric animations pause with the game. The apparition-effects setting
disables false faces, silhouettes, shadow clips and the new alert hiss; Low
graphics quality reduces ground mist. Master volume controls all audio,
including the environmental firework show.

Tree trunks extend into the actual rendered slopes without changing their
canopy heights or positions. Artifact plinths have level tops and buried
foundations; each surrounding offering stone follows its own ground height.

## Saves and settings

Progress is stored in the browser's local storage. **CONTINUE LAST SIGNAL**
restores collected relics, the last shelter checkpoint, and flare state,
including Level 2's remaining rooftop reserve and armed bonus flares.
A new game replaces only that level's previous save; completing a level
clears only that run.

Level 2 retains the original `hollow-signal-save-v1` and
`hollow-signal-settings-v1` keys. Level 1 uses
`hollow-signal-level-1-save-v1` and `hollow-signal-level-1-settings-v1`.
Level 3 uses `hollow-signal-level-3-save-v1` and
`hollow-signal-level-3-settings-v1` for its checkpoint and settings.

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
npm run test:production
```

`npm test` runs the forest gameplay/controller suites, town mission/stealth
regressions, effect regressions, and
snapshot/revision integrity checks. Browser tests
require an installed Microsoft Edge: the Playwright configuration uses the
`msedge` channel. They use a separate development server on port 4174; keep
that port available. They cover all three levels plus level selection and
cross-level save isolation. `npm run test:production` builds all three levels
and exercises the actual production pages on temporary port 4175.
The project has no configured lint command.

| Path | Purpose |
| --- | --- |
| `levels\1\src`, `levels\1\index.html` | Unmodified committed game snapshot |
| `levels\2\src`, `levels\2\index.html` | Pre-split game plus the explicitly requested Level 2 revisions |
| `levels\3\src`, `levels\3\index.html`, `levels\3\tests` | Lakeside town mission, renderer, audio, interface and focused regressions |
| `levels\1\tests`, `levels\2\tests` | Per-level gameplay and rendering regressions, including the new Level 2 effects |
| `levels\snapshots.json` | Original SHA-256 fingerprints, baseline commit, and named Level 2 revision hashes |
| `index.html`, `launcher` | Level selector and menu-only return controls |
| `vite.config.js` | Separate HTML entries and Level 1 storage-key integration |
| `public\assets` | Bundled images, textures, and asset credits |
| `public\audio` | Supplied Level 2 MP3s and separate provenance notes |
| `public\town`, `scripts\download-town-assets.mjs` | Town material maps, credits and checksum-verified restoration |
| `tests` | Snapshot, level-selection, save-isolation and production checks |
| `dist` | Generated production build |

Snapshot fingerprints cover the complete original runtime sources, HTML,
field guides, bundled assets and dependency lockfile. The preserved files
retain their original line endings in Git. Original fingerprints are not
overwritten: Level 2's named revisions overlay only deliberately changed/new
files, and new recording hashes are recorded separately. Do not silently
refresh fingerprints to hide unintended changes. Packaging rewrites only the game
entry URLs and Level 1's storage names in memory, and adds menu navigation;
it does not patch either level's gameplay or renderer. The readmes inside
the level folders are historical copies; use this root readme for setup.

## Troubleshooting

- **Port 4173 is already in use:** stop the other game server. Alternatively,
  run `npm run dev -- --port 4175` and open `http://127.0.0.1:4175`.
- **Missing dependencies:** run `npm ci` from the directory containing
  `package.json` and `package-lock.json`. Check the Node.js version above.
- **Missing textures or reference images:** restore the complete
  `public\assets` folder, or run `npm run assets` with internet access. This
  helper downloads missing source images without replacing existing files.
  Rebuild if using preview.
- **Missing town materials:** restore `public\town`, or run
  `npm run assets:town` with internet access, then rebuild. This separate
  helper verifies missing downloads against the source API checksums.
- **Black screen or poor frame rate:** enable browser hardware acceleration,
  check WebGL 2 support, and lower graphics quality in Settings.
- **No sound:** click the game or its sound prompt to permit audio, then
  check the in-game volume and browser tab mute setting.
- **Missing Level 2 recordings:** restore `public\audio\ghost-alert.mp3` and
  `public\audio\shadow-pass.mp3` from the supplied files, then rebuild if using
  preview. The image-download helper does not restore these recordings.
  Missing clips produce a warning; synthesized fallback audio remains available.
- **Controller not detected:** connect it to the browser device, press and
  release a button, and check the title-screen status. Unsupported mappings
  fall back to keyboard/mouse. A disconnection pauses the game; reconnect,
  release all controls, then press Menu / Options.
- **Old version after editing:** rebuild before running preview and reload
  the page. Development mode updates directly from source.

## Asset credits and redistribution

See `public\assets\CREDITS.txt` for the original image sources and licensing
notes. The textures include Poly Haven assets. Original ambience, music and
effects remain synthesized; Level 2 also uses two locally supplied recordings
listed in `public\audio\CREDITS.txt`. Their redistribution licenses have not
been verified; obtain the applicable permissions before publishing them.
Level 3 reuses the alert recording and original face. Its additional town
textures have separate source and license notes in `public\town\CREDITS.txt`.

**The active ghost face is a user-specified CharlieIntel / Roblox screenshot,
not a CC0 asset. No redistribution license was supplied for it.** Obtain
appropriate permission or replace that image before distributing the game.
Do not assume the texture licenses cover the face.
