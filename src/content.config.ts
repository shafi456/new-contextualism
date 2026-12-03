/**
 * Content models for the New Contextualism platform.
 *
 * Every collection is a folder of Markdown files in src/content/, editable in
 * code or through the editorial interface at /admin/ (Decap CMS, configured in
 * public/admin/config.yml — keep the two in step when a field changes).
 *
 * Integrity rules enforced here and in src/lib/content.ts:
 *  - every claim-bearing entry records its provenance (see PROVENANCE);
 *  - images require alternative text and a credit;
 *  - cross-references (layers, citation keys, events) must resolve, or the
 *    build fails;
 *  - every page in src/content/pages belongs to the site structure defined in
 *    src/lib/ia.ts and covers the sub-items listed there.
 */
import { defineCollection } from 'astro:content';
import { glob } from 'astro/loaders';
import { z } from 'astro/zod';
import { PROVENANCE } from './lib/provenance';

const provenance = z.enum(PROVENANCE);
const approval = z.enum(['pending', 'approved']).default('pending');

const md = (folder: string) =>
  glob({ pattern: '**/[^_]*.md', base: `./src/content/${folder}` });

// eslint-disable-next-line @typescript-eslint/no-explicit-any
const figure = (image: () => any) =>
  z.object({
    src: image(),
    alt: z.string().min(1, 'Every image needs alternative text.'),
    credit: z.string().min(1, 'Every image needs a credit.'),
    caption: z.string().optional(),
  });

/**
 * Images are optional in the editor: an entry saved without an image is
 * ignored. An image saved without its alternative text or credit is also left
 * out, with a warning in the build log, so the site keeps updating.
 */
const hasImage = (v: unknown) => {
  if (!v || typeof v !== 'object') return false;
  const f = v as { src?: unknown; alt?: unknown; credit?: unknown };
  if (!f.src) return false;
  const ok = (x: unknown) => typeof x === 'string' && x.trim().length > 0;
  if (ok(f.alt) && ok(f.credit)) return true;
  console.warn(`Image ${String(f.src)} is not shown: it needs alternative text and a credit.`);
  return false;
};
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const optionalFigure = (image: () => any) => z.preprocess((v) => (hasImage(v) ? v : undefined), figure(image).optional());
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const figureList = (image: () => any) =>
  z.preprocess((v) => (Array.isArray(v) ? v.filter(hasImage) : v), z.array(figure(image)).default([]));

/**
 * The ten contextual layers. The collection keeps its original name,
 * "dimensions", the founder's term in his April 2025 essay.
 */
const dimensions = defineCollection({
  loader: md('dimensions'),
  schema: z.object({
    /** Position in the order used on this platform. */
    number: z.number().int().min(1).max(10),
    name: z.string(),
    shortName: z.string().optional(),
    summary: z.string(),
    /** The founder's own characterisation of the layer. */
    keywords: z.array(z.string()).min(1),
    keywordsSource: z.string(),
    questions: z.array(z.string()).default([]),
    provenance: provenance.default('editorial-summary'),
    approval,
  }),
});

const projects = defineCollection({
  loader: md('projects'),
  schema: ({ image }) =>
    z.object({
      // Header. Only the title is required; every section below is optional
      // and is left out of the page while it is empty.
      title: z.string(),
      subtitle: z.string().optional(),
      status: z.enum(['completed', 'ongoing', 'conceptual']).default('conceptual'),
      kind: z.string().default(''),
      year: z.number().int().optional(),
      /** Year of the earliest published account of the project. */
      documented: z.number().int().optional(),
      location: z.string().default(''),
      studio: z.string().optional(),
      institution: z.string().optional(),
      team: z
        .array(z.object({ name: z.string(), role: z.string().optional() }))
        .default([]),
      /** One or two sentences for project cards and lists. */
      summary: z.string().default(''),
      /** The layers marked on the project (the ten marks), when the matrix gives no weights. */
      layers: z.array(z.string()).default([]),
      intro: z
        .object({ abstract: z.string().optional(), bigIdea: z.string().optional(), statement: z.string().optional() })
        .default({}),
      site: z
        .object({
          description: z.string().optional(),
          images: figureList(image),
          issues: z.array(z.string()).default([]),
          questions: z.array(z.string()).default([]),
        })
        .default({ images: [], issues: [], questions: [] }),
      read: z
        .object({
          notes: z.string().optional(),
          matrix: z
            .array(
              z.object({
                layer: z.string(),
                findings: z.string().optional(),
                issue: z.string().optional(),
                weight: z.enum(['high', 'medium', 'low']).nullish(),
                implication: z.string().optional(),
              }),
            )
            .default([]),
          issueMap: optionalFigure(image),
          analysis: figureList(image),
          precedents: z.array(z.object({ title: z.string(), lesson: z.string().optional() })).default([]),
        })
        .default({ matrix: [], analysis: [], precedents: [] }),
      plan: z
        .object({
          strategies: z
            .array(z.object({ title: z.string(), text: z.string().optional(), layers: z.array(z.string()).default([]) }))
            .default([]),
          programme: z.string().optional(),
          concept: z.string().optional(),
          conceptImages: figureList(image),
          masterplan: figureList(image),
        })
        .default({ strategies: [], conceptImages: [], masterplan: [] }),
      process: z
        .object({
          notes: z.string().optional(),
          formGeneration: figureList(image),
          decisions: z
            .array(z.object({ decision: z.string(), reason: z.string().optional(), layers: z.array(z.string()).default([]) }))
            .default([]),
          drawings: figureList(image),
          views: figureList(image),
          materials: z.string().optional(),
        })
        .default({ formGeneration: [], decisions: [], drawings: [], views: [] }),
      outcomes: z
        .object({
          notes: z.string().optional(),
          place: z.string().optional(),
          sustainability: z.string().optional(),
          engagement: z.string().optional(),
          impact: z.string().optional(),
          recognition: z.array(z.string()).default([]),
          reflection: z.string().optional(),
        })
        .default({ recognition: [] }),
      documents: z.array(z.object({ label: z.string(), file: z.string() })).default([]),
      links: z.array(z.object({ label: z.string(), url: z.url() })).default([]),
      layersBasis: z.enum(['reported', 'editorial']).default('reported'),
      layersNote: z.string().optional(),
      sources: z.array(z.string()).default([]),
      /**
       * Editorial classification used by the Projects section: design
       * proposals (architectural, urban, heritage and landscape), research and
       * documentation, teaching and studio work, and comparative and
       * experimental studies. A project may belong to several.
       */
      categories: z
        .array(z.enum(['architectural', 'urban', 'heritage-landscape', 'research', 'teaching', 'comparative']))
        .default([]),
      /** Points for the project map, with the precision each can claim. */
      places: z
        .array(
          z.object({
            name: z.string(),
            lat: z.number().min(-90).max(90),
            lon: z.number().min(-180).max(180),
            precision: z.enum(['site', 'locality', 'city', 'district', 'region']),
            /** Places with the same area share one marker on the map. */
            area: z.string().optional(),
            note: z.string().optional(),
          }),
        )
        .default([]),
      plate: z
        .enum(['river', 'canal', 'fabric', 'megablock', 'waterfront', 'hilltop', 'village', 'strata', 'studio'])
        .default('fabric'),
      cover: optionalFigure(image),
      gallery: figureList(image),
      featured: z.boolean().default(false),
      order: z.number().default(100),
      provenance: provenance.default('editorial-summary'),
      approval,
      draft: z.boolean().default(false),
      archived: z.boolean().default(false),
    }),
});

const publications = defineCollection({
  loader: md('publications'),
  schema: z.object({
    title: z.string(),
    /** "Family, Given" for people; organisations as written. */
    authors: z.array(z.string()).default([]),
    editors: z.array(z.string()).default([]),
    date: z.coerce.date().optional(),
    year: z.number().int().optional(),
    type: z.enum([
      'book',
      'edited-book',
      'chapter',
      'article',
      'essay',
      'conference-paper',
      'lecture',
      'report',
      'interview',
      'event-listing',
      'web-page',
      'thesis',
    ]),
    /**
     * new-contextualism: the movement's own record (shown in the archive)
     * founder: the founder's wider scholarship (shown in the archive)
     * reference: wider literature (reading lists)
     * source: documentary sources cited for facts (profiles, listings)
     */
    collection: z.enum(['new-contextualism', 'founder', 'reference', 'source']),
    venue: z.string().optional(),
    section: z.string().optional(),
    container: z.string().optional(),
    publisher: z.string().optional(),
    place: z.string().optional(),
    volume: z.string().optional(),
    issue: z.string().optional(),
    pages: z.string().optional(),
    doi: z.string().optional(),
    url: z.url().optional(),
    accessed: z.coerce.date().optional(),
    alsoPublished: z
      .array(
        z.object({
          venue: z.string(),
          date: z.coerce.date().optional(),
          url: z.url(),
        }),
      )
      .default([]),
    dimensions: z.array(z.string()).default([]),
    topics: z.array(z.string()).default([]),
    summary: z.string().optional(),
    event: z.string().optional(),
    citedBy: z.array(z.string()).default([]),
    provenance: provenance.default('published-source'),
    draft: z.boolean().default(false),
    archived: z.boolean().default(false),
  }),
});

const events = defineCollection({
  loader: md('events'),
  schema: ({ image }) => z.object({
    title: z.string(),
    type: z.enum([
      'workshop',
      'symposium',
      'lecture',
      'seminar',
      'conference',
      'call-for-papers',
      'exhibition',
    ]),
    start: z.coerce.date(),
    end: z.coerce.date().optional(),
    time: z.string().optional(),
    format: z.enum(['in-person', 'online', 'hybrid']).default('in-person'),
    location: z.string().optional(),
    organiser: z.string().optional(),
    programme: z
      .array(
        z.object({
          title: z.string(),
          speaker: z.string().optional(),
          record: z.string().optional(),
        }),
      )
      .default([]),
    participants: z
      .array(z.object({ name: z.string(), role: z.string().optional() }))
      .default([]),
    summary: z.string(),
    sources: z.array(z.string()).default([]),
    /** A poster for the event or call, shown beside it; used only with alternative text and a credit. */
    poster: optionalFigure(image),
    registration: z.url().optional(),
    deadline: z.coerce.date().optional(),
    provenance: provenance.default('editorial-summary'),
    draft: z.boolean().default(false),
    archived: z.boolean().default(false),
  }),
});

const people = defineCollection({
  loader: md('people'),
  schema: ({ image }) =>
    z.object({
      name: z.string(),
      honorific: z.string().optional(),
      role: z.string(),
      portrait: optionalFigure(image),
      appointments: z
        .array(
          z.object({
            title: z.string(),
            organisation: z.string(),
            period: z.string().optional(),
            source: z.string(),
          }),
        )
        .default([]),
      education: z
        .array(
          z.object({
            degree: z.string(),
            institution: z.string(),
            year: z.number().int().optional(),
            source: z.string(),
          }),
        )
        .default([]),
      affiliations: z
        .array(z.object({ title: z.string(), source: z.string() }))
        .default([]),
      presentations: z
        .array(
          z.object({
            title: z.string(),
            venue: z.string(),
            date: z.string(),
            source: z.string(),
          }),
        )
        .default([]),
      links: z.array(z.object({ label: z.string(), url: z.url() })).default([]),
      provenance: provenance.default('editorial-summary'),
      approval,
    }),
});

/**
 * The pages of the site structure: one Markdown file per page, in a folder
 * per section. Numbers and titles come from src/lib/ia.ts. A body may embed
 * modules (diagrams, lists, maps) with <!-- module: name key="value" -->.
 */
const pages = defineCollection({
  loader: md('pages'),
  schema: z.object({
    /** The page's address, as listed in src/lib/ia.ts. */
    path: z.string().regex(/^\/([a-z0-9-]+\/)*$/, 'A path starts and ends with a slash, e.g. /philosophy/principles/'),
    intro: z.string().optional(),
    updated: z.coerce.date().optional(),
    provenance: provenance.default('editorial-summary'),
    /** "none" for pages that make no claims needing the founder's approval, such as the sitemap. */
    approval: z.enum(['pending', 'approved', 'none']).default('pending'),
  }),
});

export const collections = {
  dimensions,
  projects,
  publications,
  events,
  people,
  pages,
};
