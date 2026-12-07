// /api/scores - the shared leaderboard. Scores live in Netlify Blobs (storage that comes with the site, nothing to set up).
// Optional: set BOARD_ADMIN_KEY in the site's environment variables to be able to remove an entry (see README).
import { getStore } from '@netlify/blobs';
import { handle } from '../lib/board.mjs';

export default async (req) => {
  const blobs = getStore({ name: 'leaderboard', consistency: 'strong' });
  const store = { get: () => blobs.get('boards-v1', { type: 'json' }), set: (data) => blobs.setJSON('boards-v1', data) };
  return handle(req, store, { adminKey: process.env.BOARD_ADMIN_KEY });
};

export const config = { path: '/api/scores' };
