import assert from 'node:assert/strict';
import test from 'node:test';
import {domesticHistory} from '../scripts/squad-domestic';
import {squadHistory} from '../scripts/squad-history';
import squads from '../data/ipl-2027-squads.json';
import type {Member} from '../lib/ipl-auction/rating/expert';

test('separate youth estimates, discount local tournaments and preserve missing disciplines', () => {
  const players = (Object.values(squads).flat() as Member[]).filter(p => domesticHistory(p.name));
  assert.equal(players.length,37);
  const ratings = squadHistory(players);
  const get = (name:string) => ratings.get(players.find(p => p.name === name)!.id)!;
  assert.equal(get('Siddharth Joon').balls,40);
  assert.equal(get('Siddharth Joon').bowling,null);
  assert.equal(get('JJ Basson').batting,null);
  assert.ok(get('JJ Basson').deliveries < 216);
  assert.ok(get('Paul Walter').confidence > get('Rohan Rana').confidence);
  assert.equal(domesticHistory('Daksh Kamra'),undefined);
  assert.deepEqual(Object.keys(domesticHistory('Uday Saharan')!.formats).sort(),['domestic','youth']);
});
