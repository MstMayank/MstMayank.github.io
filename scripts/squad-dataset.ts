import {readFileSync} from 'node:fs';
import dataset from '../prisma/data/ipl-rating-data.json';
import type {RatingDataset} from '../lib/ipl-auction/rating/types';

// Some roster players' IPL records sit under Cricsheet ids (listed in unmappedRosterNames), so the
// model treated them as having no IPL evidence (e.g. Vaibhav Sooryavanshi, Rohit Sharma, Rashid Khan).
// data/ipl-rating-identity-fixes.json links them; apply it to a copy of the dataset before rating.
const fixes = JSON.parse(readFileSync('data/ipl-rating-identity-fixes.json', 'utf8')).rows as Array<{playerId: string; archiveId: string}>;
export const data = structuredClone(dataset) as unknown as RatingDataset & {players: any[]; records: any[]};
for (const {playerId, archiveId} of fixes) {
  const archive = data.players.find(p => p.id === archiveId);
  const roster = data.players.find(p => p.id === playerId);
  if (!archive || !roster) throw new Error(`Identity fix not found: ${playerId} -> ${archiveId}`);
  Object.assign(roster, {
    playingRole: archive.playingRole, profileRole: archive.profileRole, bowlingStyle: archive.bowlingStyle,
    styleDescription: archive.styleDescription, battingHand: archive.battingHand, metadataStatus: 'IDENTITY_FIX',
  });
  data.players = data.players.filter(p => p.id !== archiveId);
  for (const record of data.records) if (record.playerId === archiveId) record.playerId = playerId;
}
