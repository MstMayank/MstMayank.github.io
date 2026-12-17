// Run with node --import tsx scripts/rate-squads.ts after updating the season squads.
import {readFileSync, writeFileSync} from 'node:fs';
import {squadHistory} from './squad-history';
import {expertBaselines} from '../browser-auction/expert-baselines';
import {baselineSquad} from '../browser-auction/store';
import {overall} from '../lib/ipl-auction/rating/expert';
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
const recent = new Set(data.records.filter(r => r.competition === 'IPL' && r.year >= 2024 && r.year <= 2026 && r.matches > 0).map(r => r.playerId));
const eligible = players.filter(p => !recent.has(p.id));
const history = squadHistory(eligible);
console.log('Career coverage', history.size, 'of', eligible.length, 'eligible players');
const evaluate = createExpertEngine(data, impacts, true, history);
const baseline = createExpertEngine(data, impacts, true);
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
  const priorSquad = baseline(baselineSquad(id));
  for (const key of keys) {
    const difference = report[key] - priorSquad[key];
    report[key] = Math.min(100, Math.max(0, expertBaselines[id][key] + difference));
  }
  report.overallRating = overall(report);
  console.log(id, report.overallRating, members.filter(p => history.has(p.id)).map(p => p.name));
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
