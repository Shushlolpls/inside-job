# Inside Job

3D party games for phones and computers, joined with a room code. The host picks the game in the lobby.

- **Blackout** (2 to 8, bots fill up to 6): rob a museum. One player is a traitor who cuts the lights and frames people in the dark. Meetings have live chat, private clues and a bell. Bots talk too.
- **Trap Makers** (2 to 8): build a trap section, clear it to lock it in, race through everyone's. The loser adds a rule that stacks.

- `npm install`, then `npm run dev` and open http://localhost:8888
- `npm test` runs everything. `node test/blackout.mjs balance` plays hundreds of bot games and prints who wins.

## Where things are
- `game/engine.mjs`: rooms, players and phases. Each game is a module in `game/` with `start`, `act`, `fast`, `tick`, `advance` and `view`.
- `public/museum.js`: Blackout's map, drawn in text. `public/trapsim.js`: Trap Makers' movement and rules. Phones and server share both.
- `public/stage.js`: characters, labels and rendering. `public/blackout.js` and `public/course.js`: the two 3D worlds.
- `public/vendor/three.js`: a trimmed build of three.js 0.188 (MIT).

## Adding content
- **Trap Makers rule:** add it to `RULES` in `public/trapsim.js`. If it changes movement (`phys`), run `node tools/make-sections.mjs` to re-prove the ready-made sections.
- **Museum:** edit `MAP` in `public/museum.js`.

Rooms live in the game server's memory, so a new deploy ends any game in progress.
