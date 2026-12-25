// Add a job: create game/jobs/<id>.mjs, list it here, add its screen in public/jobs.js.
import lasers from './jobs/lasers.mjs';
import safe from './jobs/safe.mjs';
import quiet from './jobs/quiet.mjs';
import switches from './jobs/switches.mjs';
import forgery from './jobs/forgery.mjs';
export const JOBS = Object.fromEntries([lasers, safe, quiet, switches, forgery].map(j => [j.id, j]));
// Add a heist: a title, a line of story, and optionally which jobs it draws from.
export const HEISTS = [{ id: 'goose', name: 'The Golden Goose', line: 'Five jobs stand between you and a solid gold goose.', jobs: ['lasers', 'safe', 'quiet', 'switches', 'forgery'] }];
// Secret bonuses. test(g, me, target) is checked when the heist ends.
export const BONUSES = [
  { text: t => `Get ${t} cuffed at least once.`, test: (g, me, t) => !!g.cuffs[t] },
  { text: () => 'Get yourself cuffed at least once.', test: (g, me) => !!g.cuffs[me] },
  { text: () => 'Finish without ever being cuffed.', test: (g, me) => !g.cuffs[me], insiderOnly: true },
];
