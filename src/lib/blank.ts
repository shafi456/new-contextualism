import { z } from 'astro/zod';

/**
 * A field that an editor may leave blank in the editorial interface.
 *
 * Decap CMS saves a field that was filled in and then cleared as "" (and an
 * emptied dropdown as null) instead of leaving it out. The field's own rule
 * then rejects that value (a year must be a number, a date a real date, a
 * link a full address), so one blank field failed the whole build and
 * stopped every deploy. Here a blank value counts as "not set": an optional
 * field stays empty, and a field with a default takes its default.
 */
export const allowBlank = <T extends z.ZodType>(field: T) =>
  z.preprocess((v) => (v === null || v === '' ? undefined : v), field);
