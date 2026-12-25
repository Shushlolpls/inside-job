# Inside Job

Party games for phones, joined with a room code. The host picks the game in the lobby.

- **Inside Job** (3 to 8): a heist where one player is secretly the insider.
- **Trap Makers** (2 to 8): build a trap section, clear it to lock it in, race through everyone's. The loser adds a rule that stacks.

- `npm install`, then `npm run dev` and open http://localhost:8888
- `node test/sim.mjs 5 3` plays 3 full heists with 5 scripted players (`GAME_SPEED=6` runs it faster)

## Adding content
- **Trap Makers rule:** add it to `RULES` in `public/trapsim.js`. If it changes movement (`phys`), run `node tools/make-sections.mjs` to re-prove the ready-made sections.
- **Job:** add `game/jobs/<id>.mjs`, list it in `game/content.mjs`, add its screen in `public/jobs.js`, and add the id to a heist.
- **Heist or secret bonus:** add a line in `game/content.mjs`.

Rooms live in the game server's memory, so a new deploy ends any game in progress.
