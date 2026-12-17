import seasons from '../data/ipl-2027-domestic.json';
import type {History} from './squad-history';

type Sample = {name:string; year:number; league:string; source?:string} &
  Partial<History['formats'][string]>;

// Supplemental tournament totals. Omitted disciplines have no support.
// Balls inferred from runs and published SR only when the integer is unique.
const supplemental: Sample[] = [
  {name:'Siddharth Joon',year:2026,league:'state',runs:327,balls:160,
   source:'https://www.ipl.com/cricket/news/who-is-siddharth-joon-lsgs-rs-19-75-crore-signing-in-ipl-2027/'},
  {name:'Rahul Kumar',year:2026,league:'state',runs:273,balls:182,outs:7,
   source:'https://www.ipl.com/series/sher-e-punjab-t20-2026-130158/stats'},
  {name:'Navpreet Singh',year:2026,league:'state',legal:123,conceded:228,wickets:7,
   source:'https://www.ipl.com/series/sher-e-punjab-t20-2026-130158/stats/bowling-most-wickets/t20'},
  {name:'Onkar Tarmale',year:2026,league:'state',legal:93,conceded:140,wickets:7,
   source:'https://www.ipl.com/series/mumbai-t20-league-2026-130039/stats/bowling-most-wickets/t20'},
  {name:'Rohan Rana',year:2026,league:'state',runs:14,balls:13,outs:3,
   source:'https://advancecricket.com/player/rohan-rana/12379956'},
  {name:'Harnoor Singh',year:2025,league:'sma',runs:119,balls:74,outs:3,
   source:'https://cricketarchive.com/Archive/Events/40/Syed_Mushtaq_Ali_Trophy_2025-26/Punjab_Batting.html'},
  {name:'JJ Basson',year:2026,league:'u19',legal:216,conceded:144,wickets:9,
   source:'https://sports-pp.ndtv.com/icc-u19-world-cup-2026/stats/13454-17-bowling-statsdetail'},
  {name:'Uday Saharan',year:2024,league:'u19',runs:397,balls:511,outs:7,
   source:'https://mlb.cricbuzz.com/cricket-series/7175/icc-under-19-world-cup-2024/stats'},
];
// Daksh Kamra: U23 multi-day 2/21 without a verified ball count, excluded.
// https://cricinsights.in/articles/daksh-kamra-ipl-2027-scouting
const pace = new Set(['Abhilash Shetty','Divyansh Joshi','Manvanth Kumar','Paul Walter',
  'Pratyush Kumar','Raj Limbani','Samant Jakhar','Sukhdeep Singh Bajwa','Sairaj Patil',
  'Vivek Shelar','Navpreet Singh','Onkar Tarmale','Rohan Rana','JJ Basson']);
const spin = new Set(['Bailapudi Yeswanth','Badal Rawat','Emanjot Singh Chahal',
  'Jhathavedh Subramanyan','Kartik Chadha','Kanishk Chouhan','Krains Fuletra',
  'Kartik Yadav','Md Kounain Quraishi','Vicky Ostwal','Vikalp Tiwari','Aryaman Singh']);

// Pool equivalent balls before grading so additional tournaments don't each
// earn full confidence. Youth ODIs have separate scoring and wicket benchmarks.
export function domesticHistory(name:string): History | undefined {
  const formats: History['formats'] = {};
  for (const s of [...seasons,...supplemental]) {
    if (s.name !== name) continue;
    const key = s.league === 'u19' ? 'youth' : 'domestic';
    const t = formats[key] ??= {runs:0,balls:0,outs:0,wickets:0,legal:0,conceded:0};
    const weight = (s.league === 'state' ? .5 : 1) * (.4 + .2*(s.year-2023));
    for (const k of Object.keys(t) as (keyof typeof t)[]) t[k] += weight*(s[k] ?? 0);
  }
  if (!Object.keys(formats).length) return;
  return {style:pace.has(name) ? 'PACE' : spin.has(name) ? 'SPIN' : 'UNKNOWN',formats};
}
