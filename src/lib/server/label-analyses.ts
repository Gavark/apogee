import { and, eq } from 'drizzle-orm';
import type { BaseSQLiteDatabase } from 'drizzle-orm/sqlite-core';
import * as schema from './db/schema';
import { NotFoundError, type HouseholdCtx } from './context';
import { countAiCallsToday } from './ai-quota';
import { cleanupQuietly, deletePhoto, isHouseholdPhotoPath, readPhoto, savePhoto, type PhotoMime } from './photos';
import { AiError, type AiErrorCode, type AiProvider, type LabelAnalysis, type LabelHints } from './ai/types';

type DB = BaseSQLiteDatabase<'sync', unknown, typeof schema>;

const { labelAnalyses } = schema;

export type AnalysisOutcome =
  | { ok: true; analysisId: number; analysis: LabelAnalysis; model: string }
  | { ok: false; analysisId: number | null; error: AiErrorCode | 'limit_reached' | 'invalid_photo' };

type StoreRow = { photoPath: string | null; result?: string; errorCode?: string; model?: string };

function insertRow(db: DB, ctx: HouseholdCtx, row: StoreRow): number {
  return db
    .insert(labelAnalyses)
    .values({ householdId: ctx.householdId, userId: ctx.userId, ...row })
    .returning({ id: labelAnalyses.id })
    .get().id;
}

export async function analyzeAndStore(
  db: DB,
  ctx: HouseholdCtx,
  provider: AiProvider | null,
  input: {
    photo: Uint8Array | null;
    existingPhotoPath?: string | null;
    hints: LabelHints | null;
    locale: 'fr' | 'en';
    currentYear: number;
    timeZone: string;
    dailyLimit: number;
    photosDir: string;
  }
): Promise<AnalysisOutcome> {
  let photoPath: string | null = null;
  let image: { data: Uint8Array; mimeType: PhotoMime } | null = null;
  let savedNew = false;

  if (input.photo) {
    try {
      const saved = savePhoto(input.photosDir, ctx.householdId, input.photo);
      photoPath = saved.path;
      savedNew = true;
      image = { data: input.photo, mimeType: saved.mime };
    } catch (e) {
      if (e instanceof RangeError) return { ok: false, analysisId: null, error: 'invalid_photo' };
      // Storage failure (permissions, disk full, bad mount): not the user's fault. Log the code only.
      const code = (e as NodeJS.ErrnoException).code;
      console.error('photo save failed:', typeof code === 'string' ? code : e instanceof Error ? e.name : 'unknown');
      return { ok: false, analysisId: null, error: 'unavailable' };
    }
  } else if (input.existingPhotoPath && isHouseholdPhotoPath(input.existingPhotoPath, ctx.householdId)) {
    const existing = readPhoto(input.photosDir, input.existingPhotoPath);
    if (existing) {
      photoPath = input.existingPhotoPath;
      image = { data: existing.bytes, mimeType: existing.mime };
    }
  }

  // Anything failing after the photo was written (e.g. the row cannot be stored) must not leave it orphaned.
  try {
    if (!provider) {
      const analysisId = insertRow(db, ctx, { photoPath, errorCode: 'not_configured' });
      return { ok: false, analysisId, error: 'not_configured' };
    }

    if (input.dailyLimit > 0 && countAiCallsToday(db, ctx.householdId, input.timeZone) >= input.dailyLimit) {
      const analysisId = insertRow(db, ctx, { photoPath, errorCode: 'limit_reached' });
      return { ok: false, analysisId, error: 'limit_reached' };
    }

    try {
      const { analysis, model } = await provider.analyzeLabel({
        image,
        hints: input.hints,
        locale: input.locale,
        currentYear: input.currentYear
      });
      const analysisId = insertRow(db, ctx, {
        photoPath,
        result: JSON.stringify(analysis),
        model
      });
      return { ok: true, analysisId, analysis, model };
    } catch (e) {
      let error: AiErrorCode = 'unavailable';
      if (!(e instanceof AiError)) console.error('label analysis failed:', e instanceof Error ? e.name : 'unknown');
      else error = e.code;
      const analysisId = insertRow(db, ctx, { photoPath, errorCode: error });
      return { ok: false, analysisId, error };
    }
  } catch (e) {
    if (savedNew) cleanupQuietly(() => deletePhoto(input.photosDir, photoPath));
    throw e;
  }
}

export function getOwnedAnalysis(
  db: DB,
  ctx: HouseholdCtx,
  analysisId: number
): { id: number; photoPath: string | null; analysis: LabelAnalysis | null; model: string | null } {
  const row = db
    .select()
    .from(labelAnalyses)
    .where(and(eq(labelAnalyses.id, analysisId), eq(labelAnalyses.householdId, ctx.householdId)))
    .get();
  if (!row) throw new NotFoundError('analysis not found');
  return {
    id: row.id,
    photoPath: row.photoPath,
    analysis: row.result ? (JSON.parse(row.result) as LabelAnalysis) : null,
    model: row.model
  };
}
