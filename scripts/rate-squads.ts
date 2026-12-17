// Run with node --import tsx scripts/rate-squads.ts after updating the season squads.
import {readFileSync, writeFileSync} from 'node:fs';
import {data} from './squad-dataset';
import {createExpertEngine, type Member} from '../lib/ipl-auction/rating/expert';
import {categories, type Category} from '../lib/ipl-auction/rating/expert-config';
import impacts from '../reference/ipl-2027-season-impact.json';

const squads: Record<string, Member[]> = JSON.parse(readFileSync('data/ipl-2027-squads.json', 'utf8'));
const players = Object.values(squads).flat();
if (new Set(players.map(p => p.id)).size !== players.length) throw Error('Duplicate squad member');
const keepers = new Set(players.filter(p => p.role === 'WICKETKEEPER').map(p => p.id));
for (const player of data.players) {
  if (keepers.has(player.id)) player.playingRole = player.rosterRole = 'WICKETKEEPER';
}

// Apply identical season weights and performance thresholds to every team.
const evaluate = createExpertEngine(data, impacts, true);
const keys = Object.keys(categories) as Category[];
const page = readFileSync('ipl-squads.html', 'utf8');
const blocks = [...page.matchAll(/<details name="teams" id="([^"]+)"[^>]*>[\s\S]*?<\/details>/g)];
if (blocks.length !== Object.keys(squads).length || !blocks.length) throw Error('Missing team');
const ranked = blocks.map(([html, id]) => {
  const members = squads[id];
  if (members.length !== html.split('<li>').length - 1 || members.some(p => !html.includes('>'+p.name+'<small>'))) {
    throw Error('Squad and page disagree for '+id);
  }
  const report = evaluate(members);
  console.log(id, report.overallRating, report.coveredPlayers, '/', members.length);
  return {html, id, report};
}).sort((a,b) => b.report.overallRating - a.report.overallRating || a.id.localeCompare(b.id));

const rendered = ranked.map(({html,report},index) => {
  let category = 0;
  const result = html
    .replace(/<span class="rank">\d+<\/span>/, '<span class="rank">'+String(index+1).padStart(2,'0')+'</span>')
    .replace(/<strong>[\d.]+<\/strong>/, '<strong>'+report.overallRating.toFixed(2)+'</strong>')
    .replace(/<b>[\d.]+<\/b>/g, () => '<b>'+report[keys[category++]].toFixed(1)+'</b>');
  if (category !== keys.length) throw Error('Unexpected category count');
  return result;
});
let next = 0;
writeFileSync('ipl-squads.html', page.replace(/<details name="teams"[^>]*>[\s\S]*?<\/details>/g, () => rendered[next++]));
