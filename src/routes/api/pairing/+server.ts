import { json } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import { getDb } from '$lib/server/db';
import { getAiProvider, aiDailyLimit } from '$lib/server/ai/config';
import { currentYear } from '$lib/phase';
import { handlePairing } from './_logic';

export const POST: RequestHandler = async ({ request, locals }) => {
  // API route: answer 401 JSON instead of redirecting to /login.
  const user = locals.user;
  if (!user) return json({ error: 'unauthorized' }, { status: 401 });

  let payload: unknown;
  try {
    payload = await request.json();
  } catch {
    return json({ error: 'invalid_request' }, { status: 400 });
  }

  const { db } = getDb();
  const ctx = { userId: user.id, householdId: user.householdId, isAdmin: user.isAdmin === 1 };
  const { status, body } = await handlePairing(db, ctx, getAiProvider(), payload, {
    timeZone: user.timezone,
    locale: locals.locale,
    currentYear: currentYear(user.timezone),
    dailyLimit: aiDailyLimit(process.env)
  });
  return json(body, { status });
};
