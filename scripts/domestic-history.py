"""Rebuild season totals from Cricsheet JSON ZIPs in the directory passed as argv[1]."""
import json
import sys
from collections import defaultdict, Counter
from pathlib import Path
from zipfile import ZipFile

# Checked against state/club and auction register. Names only link the roster to IDs.
players = {
    '6b3fb8f8':'Abhilash Shetty', 'b11d8647':'Ashwin Hebbar', '13343b2e':'Bailapudi Yeswanth',
    '5b437ef5':'Badal Rawat', '989006c5':'Divyansh Joshi', '1a4900b4':'Emanjot Singh Chahal',
    'eb19d010':'Jhathavedh Subramanyan', 'a0b59259':'Kartik Chadha', '4014f320':'Kanishk Chouhan',
    '49c05e35':'Krains Fuletra', '7bdcc4d2':'Kodimela Himateja', '3f906330':'Kartik Yadav',
    '73aee6dd':'Manvanth Kumar', '26d4bd85':'Md Kounain Quraishi', '57590dbb':'Paul Walter',
    '87657dc6':'Pratyush Kumar', '4a9a8c3d':'Pukhraj Mann', '04d1cdd2':'Raj Limbani',
    'ec181c76':'Samant Jakhar', '5b7c8d40':'SDNV Prasad', '889e817b':'Sukhdeep Singh Bajwa',
    '79b35258':'Sairaj Patil', 'd7cdefa9':'Sarthak Ranjan', '09919b95':'Uday Saharan',
    '996e8568':'Vicky Ostwal', '16e94e65':'Vikalp Tiwari', '386a79ff':'Vivek Shelar',
    '5e941faa':'Yash Rathod', '29d8f4f5':'Aryaman Singh', 'd25e7bb5':'Aman Rao',
}
totals = defaultdict(Counter)
for league in ('sma','ntb','hnd','sat','ilt','bbl'):
    # https://cricsheet.org/downloads/{league}_json.zip
    with ZipFile(Path(sys.argv[1]) / (league+'.zip')) as archive:
        for filename in archive.namelist():
            if not filename.endswith('.json'):
                continue
            match = json.loads(archive.read(filename))
            info = match['info']
            date = info['dates'][0]
            if info['gender'] != 'male' or not '2023-01-01' <= date <= '2026-12-16':
                continue
            ids = info['registry']['people']
            selected = {p: totals[pid,league,int(date[:4])] for p,pid in ids.items()
                        if pid in players and p in sum(info['players'].values(), [])}
            if not selected:
                continue
            for innings in match['innings']:
                if innings.get('super_over'):
                    continue
                for over in innings['overs']:
                    for d in over['deliveries']:
                        extras = d.get('extras', {})
                        bat, bowl = selected.get(d['batter']), selected.get(d['bowler'])
                        if bat is not None:
                            bat['runs'] += d['runs']['batter']
                            bat['balls'] += int('wides' not in extras)
                        if bowl is not None:
                            bowl['legal'] += int('wides' not in extras and 'noballs' not in extras)
                            bowl['conceded'] += d['runs']['batter'] + extras.get('wides',0) + extras.get('noballs',0)
                        for w in d.get('wickets', []):
                            if w['player_out'] in selected and w['kind'] not in ('retired hurt','retired not out'):
                                selected[w['player_out']]['outs'] += 1
                            if bowl is not None and w['kind'] in ('caught','caught and bowled','stumped','bowled','lbw','hit wicket'):
                                bowl['wickets'] += 1

rows = [dict(name=players[pid], registry=pid, league=league, year=year,
             **{k:t[k] for k in ('runs','balls','outs','legal','conceded','wickets')})
        for (pid,league,year),t in sorted(totals.items()) if t['balls'] or t['legal']]
Path('data/ipl-2027-domestic.json').write_text('[\n'+',\n'.join(map(json.dumps, rows))+'\n]\n')
