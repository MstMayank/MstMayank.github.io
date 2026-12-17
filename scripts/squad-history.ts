import {domesticHistory} from "./squad-domestic";
import {readFileSync} from 'node:fs';
import type {Member} from '../lib/ipl-auction/rating/expert';

// Scorecard identities checked against team and playing era. Only senior internationals.
const identities: Record<string, [string, string, History["style"]]> = {
  'Ben Stokes': ['BA Stokes','England','PACE'],
  'Tom Curran': ['TK Curran','England','PACE'],
  'Tom Banton': ['T Banton','England','UNKNOWN'],
  'Dan Lawrence': ['DW Lawrence','England','SPIN'],
  'Sonny Baker': ['S Baker','England','PACE'],
  'Jack Edwards': ['J Edwards','Australia','PACE'],
  'Mahli Beardman': ['M Beardman','Australia','PACE'],
  'Nikhil Chaudhary': ['Nikhil Chaudhary','Australia','SPIN'],
  'Nathan Smith': ['NG Smith','New Zealand','PACE'],
  'Brydon Carse': ['BA Carse','England','PACE'],
  'Nahid Rana': ['Nahid Rana','Bangladesh','PACE'],
  'Jayant Yadav': ['J Yadav','India','SPIN'],
  'Gurnoor Brar': ['Gurnoor Brar','India','PACE'],
  'Aman Khan': ['Aman Hakim Khan','India','PACE'],
  'Prashant Solanki': ['PH Solanki','India','SPIN'],
  'James Coles': ['James Coles','England','SPIN'],
};
type Totals = {runs:number; balls:number; outs:number; wickets:number; conceded:number; legal:number};
export type History = {style:"PACE"|"SPIN"|"UNKNOWN"; formats:Record<string, Totals>};

export function squadHistory(players: Member[]) {
  const history = new Map<string, History>();
  for (const format of ['ipl','t20s_male','odis_male','tests_male']) {
    const archive = JSON.parse(readFileSync('battle-'+format+'.json','utf8'));
    const targets = new Map<number, Member>();
    for (const p of players) {
      const identity = identities[p.name];
      if (!identity) continue;
      const index = archive.players.indexOf(identity[0]);
      if (index >= 0) targets.set(index,p);
    }
    for (const row of archive.rows) {
      const match = archive.matches[row[0]];
      for (const column of [1,2]) {
        const p = targets.get(row[column]);
        if (!p) continue;
        const [,country,style] = identities[p.name];
        if (format === 'ipl' ? Number(match[0].slice(0,4)) >= 2024 : !match[3].includes(country)) continue;
        if (!history.has(p.id)) history.set(p.id,{style,formats:{}});
        const formats = history.get(p.id)!.formats;
        const total = formats[format] ??= {runs:0,balls:0,outs:0,wickets:0,conceded:0,legal:0};
        if (column === 1) {
          total.runs += row[4]; total.balls += row[5]; total.outs += row[15];
        } else {
          total.wickets += row[9]; total.conceded += row[10]; total.legal += row[11];
        }
      }
    }
  }
  // England debut after the archive cutoff. Four T20Is through Dec 2, 2026.
  // https://cricketviz.in/players/james-coles
  const coles = players.find(p => p.name === 'James Coles');
  if (coles && !history.has(coles.id)) history.set(coles.id,{style:'SPIN',formats:{
    t20s_male:{runs:49,balls:46,outs:2,wickets:0,conceded:82,legal:54}
  }});
  for (const player of players) {
    if (history.has(player.id)) continue;
    const domestic = domesticHistory(player.name);
    if (domestic) history.set(player.id, domestic);
  }
  return new Map([...history].map(([id,h]) => [id, careerRating(h)] as const));
}

// Format-specific reference rates keep Test scoring rates out of T20 comparisons.
// Columns: weight, batting SR, batting average, economy, balls per wicket.
const reference: Record<string, number[]> = {
  domestic: [.5,135,28,8.5,22],
  youth: [.18,80,30,5,32],
  ipl: [1,135,28,8.5,22],
  t20s_male: [.8,130,26,8,21],
  odis_male: [.35,90,35,5.5,33],
  tests_male: [.2,55,38,3.3,60],
};
function careerRating(history: History) {
  let batWeight = 0, bowlWeight = 0, batPoints = 0, bowlPoints = 0;
  let balls = 0, deliveries = 0;
  const grade = (ratio:number) => Math.min(97,Math.max(40,80 + 40*(ratio-1)));
  for (const [format,t] of Object.entries(history.formats)) {
    const [weight,sr,average,economy,strike] = reference[format];
    if (t.balls) {
      const speed = 100*t.runs/t.balls/sr;
      const quality = t.outs ? .55*speed + .45*t.runs/t.outs/average : speed;
      const support = weight*t.balls/(t.balls+120);
      batWeight += support;
      batPoints += grade(quality)*support;
      balls += weight*t.balls;
    }
    if (t.legal) {
      const control = economy*t.legal/(6*Math.max(1,t.conceded));
      const support = weight*t.legal/(t.legal+90);
      bowlWeight += support;
      bowlPoints += grade(.55*control+.45*strike*t.wickets/t.legal)*support;
      deliveries += weight*t.legal;
    }
  }
  // Shrink thin samples toward the model's limited-evidence prior.
  const blend = (points:number,weight:number) => weight ? (points+65*.35)/(weight+.35) : null;
  return {style:history.style, balls, deliveries, batting:blend(batPoints,batWeight),
    bowling:blend(bowlPoints,bowlWeight),confidence:Math.min(.75,Math.max(batWeight,bowlWeight)*.65)};
}
