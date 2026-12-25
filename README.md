# Inside Job

A party heist for 3 to 8 phones. One player is secretly the insider.

- `npm install`, then `npm run dev` and open http://localhost:8888
- `node test/sim.mjs 5 3` plays 3 full heists with 5 scripted players (`GAME_SPEED=6` runs it faster)

## Adding content
- **Job:** add `game/jobs/<id>.mjs`, list it in `game/content.mjs`, add its screen in `public/jobs.js`, and add the id to a heist.
- **Heist or secret bonus:** add a line in `game/content.mjs`.

Rooms live in the game server's memory, so a new deploy ends any game in progress.
