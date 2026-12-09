import { z } from 'astro/zod';

/**
 * A dropdown that the editorial interface lets an editor leave empty.
 *
 * Decap CMS saves an emptied dropdown as null, which the field's own rule
 * would reject, so one empty dropdown failed the whole build and stopped
 * every deploy. Here an empty value counts as "not set", and the field's
 * default applies instead.
 */
export const optionalChoice = <T extends z.ZodType>(field: T) =>
  z.preprocess((v) => (v === null || v === '' ? undefined : v), field);
