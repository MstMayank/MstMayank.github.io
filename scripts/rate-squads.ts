// Publish the reviewed post-auction projection. Refresh the snapshot before changing squads.
// Run from the repository root with node --import tsx scripts/rate-squads.ts.
import {readFileSync, writeFileSync} from 'node:fs';
import squads from '../data/ipl-2027-squads.json';
import ratings from '../data/ipl-2027-phase-ratings.json';

import benchmarks from '../data/ipl-phase-benchmarks.json';

// Retrospective projections from the verified IPL archive, using players who
// appeared in each season, with current role classifications where available.
// Anchor the historical median at mid-table and the best at 95. Only the
// headline is rescaled. Keep original values for the weighted score check.
const sample = Object.values(benchmarks).flatMap(year => Object.values(year)).sort((a,b) => a-b);
if (sample.length !== 30 || sample.some(x => !Number.isFinite(x))) throw Error('Invalid historical sample');
const median = (sample[14]+sample[15])/2;
const best = sample[29];
if (best <= median) throw Error('Invalid benchmark range');
const headline = (raw:number) => Math.max(0,Math.min(100,82.5+(raw-median)*12.5/(best-median)));

const path = 'ipl-squads.html';
const page = readFileSync(path, 'utf8');
const pattern = /<details name="teams" id="([^"]+)"[^>]*>[\s\S]*?<\/details>/g;
const blocks = [...page.matchAll(pattern)];
type Team = keyof typeof squads;
const teams = Object.keys(squads) as Team[];
if (blocks.length !== teams.length || new Set(blocks.map(b => b[1])).size !== teams.length ||
    Object.keys(ratings).length !== teams.length) throw Error('Team count mismatch');

const ranked = teams.sort((a,b) => ratings[b].Rating - ratings[a].Rating || a.localeCompare(b));
const rendered = ranked.map((id,index) => {
  const html = blocks.find(b => b[1] === id)?.[0];
  if (!html || squads[id].length !== html.split('<li>').length-1 ||
      squads[id].some(p => !html.includes('>'+p.name+'<small>'))) throw Error('Roster mismatch '+id);
  const r = ratings[id];
  const bat = [r['Bat PP'],r['Bat middle'],r['Bat death']];
  const bowl = [r['Bowl PP'],r['Bowl middle'],r['Bowl death']];
  const values = [...bat,...bowl,r.Balance,r.Specialists,r.Impact,r.Fielding,r.Bench];
  const weights = [12,14,14,15,10,15,8,5,3,2,2];
  const total = values.reduce((sum,v,i) => sum+v*weights[i]/100,0);
  if ([...values,r.Rating].some(v => !Number.isFinite(v) || v<0 || v>100) ||
      Math.abs(total-r.Rating) > .01001) throw Error('Invalid rating '+id);
  const row = (label:string, scores:number[]) =>
    '<tr><th scope="row">'+label+'</th>'+scores.map(v=>'<td>'+v.toFixed(2)+'</td>').join('')+'</tr>';
  const table = '<table class="phase-grid" aria-label="Phase ratings out of 100"><thead><tr><th scope="col">Phase</th><th scope="col">Powerplay</th><th scope="col">Middle</th><th scope="col">Death</th></tr></thead><tbody>'+
    row('Batting',bat)+row('Bowling',bowl)+'</tbody></table>';
  return html.replace(/<span class="rank">\d+<\/span>/,'<span class="rank">'+String(index+1).padStart(2,'0')+'</span>')
    .replace(/<strong>[\d.]+<\/strong>/,'<strong>'+headline(r.Rating).toFixed(2)+'</strong>')
    .replace(/<\/summary>[\s\S]*?<h2>/,'</summary>\n '+table+'<h2>');
});
let i=0;
writeFileSync(path,page.replace(pattern,()=>rendered[i++]));
