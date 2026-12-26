import type { ApiClient } from '@/lib/api/client';
import type { Menu, MenuImportJob, MenuItem, ModifierGroup } from '@/lib/api/types';
import { ApiError } from '@/lib/api/errors';
import { parseMenuText } from '@/lib/menuImport/parseMenuText';
import { matchExistingDuplicates, summarizeImport } from '@/lib/menuImport/mergeImportItems';
import { sampleFileOrUrlDraft } from './menuImportSeed';
import { nextId, venueById } from './world';
import type { MockContext } from './mockContext';

const MAX_SOURCE_BYTES = 15_728_640;

/** Mock engine for Menu Setup imports (files, website link, and pasted text/CSV). */
export function mockOwnerMenuImportCalls(ctx: MockContext) {
  const { world, gate, now } = ctx;

  const menuOf = (venueId: string): Menu => {
    const menu = world.menus[venueById(world, venueId).slug];
    if (!menu) throw new ApiError(404, 'not_found', 'Menu not found');
    return menu;
  };

  return {
    async ownerCreateMenuSourceUpload(venueId, body) {
      await gate();
      venueById(world, venueId);
      if (body.sizeBytes <= 0 || body.sizeBytes > MAX_SOURCE_BYTES) {
        throw new ApiError(400, 'validation', 'File must be 15 MB or smaller.');
      }
      const mediaId = nextId(world, 'src');
      return {
        mediaId,
        uploadUrl: `https://mock.cravins.app/private-upload/${mediaId}`,
        expiresAt: new Date(now() + 15 * 60_000).toISOString(),
      };
    },

    async ownerCreateMenuImport(venueId, body) {
      await gate();
      const menu = menuOf(venueId);
      const stamp = new Date(now()).toISOString();
      const id = nextId(world, 'imp');

      let items: MenuImportJob['items'] = [];
      let modifierGroups: MenuImportJob['modifierGroups'] = [];
      let questions: MenuImportJob['questions'] = [];
      let files: MenuImportJob['files'] = [];
      let sourceUrl: string | null = null;

      if (body.mode === 'text') {
        const text = body.text?.trim() ?? '';
        if (!text) throw new ApiError(400, 'validation', 'Paste or type a menu first.');
        const parsed = parseMenuText(text);
        items = matchExistingDuplicates(parsed.items, menu);
        files = [
          {
            mediaId: nextId(world, 'txt'),
            filename: parsed.format === 'csv' ? 'Pasted CSV' : 'Pasted menu text',
            status: 'reading',
            itemsFound: items.length,
            pageCount: 1,
            previewUrl: null,
            error: null,
          },
        ];
      } else if (body.mode === 'url') {
        const url = body.url?.trim() ?? '';
        if (!/^https?:\/\//i.test(url)) {
          throw new ApiError(400, 'validation', 'Enter a website link starting with https://');
        }
        sourceUrl = url;
        const host = url.replace(/^https?:\/\//i, '').split('/')[0] ?? 'website';
        const draft = sampleFileOrUrlDraft(host, menu);
        items = draft.items;
        modifierGroups = draft.modifierGroups;
        questions = draft.questions;
        files = [
          {
            mediaId: nextId(world, 'url'),
            filename: host,
            status: 'reading',
            itemsFound: items.length,
            pageCount: 1,
            previewUrl: null,
            error: null,
          },
        ];
      } else {
        const uploaded = body.files ?? [];
        if (uploaded.length === 0) {
          throw new ApiError(400, 'validation', 'Add at least one menu file or photo.');
        }
        const draft = sampleFileOrUrlDraft(uploaded[0]!.filename, menu);
        items = draft.items;
        modifierGroups = draft.modifierGroups;
        questions = draft.questions;
        files = uploaded.map((file, idx) => ({
          mediaId: file.mediaId,
          filename: file.filename,
          status: idx === 0 ? 'reading' : 'queued',
          itemsFound: idx === 0 ? items.length : 0,
          pageCount: file.contentType === 'application/pdf' ? 2 : 1,
          previewUrl: file.contentType.startsWith('image/')
            ? 'https://mock.cravins.app/media/img/banner-mamas.jpg'
            : null,
          error: null,
        }));
      }

      const job: MenuImportJob = {
        id,
        venueId,
        mode: body.mode,
        status: 'reading',
        progressPercent: 45,
        statusText: 'Reading dishes and prices…',
        sourceUrl,
        files,
        questions,
        modifierGroups,
        items,
        summary: summarizeImport(items, modifierGroups),
        error: null,
        createdAt: stamp,
        updatedAt: stamp,
      };
      world.menuImports.set(id, { job, polls: 0 });
      return job;
    },

    async ownerGetMenuImport(venueId, importId) {
      await gate();
      const entry = world.menuImports.get(importId);
      if (!entry || entry.job.venueId !== venueId) {
        throw new ApiError(404, 'not_found', 'Menu import not found.');
      }
      if (entry.job.status === 'reading') {
        entry.polls += 1;
        entry.job = {
          ...entry.job,
          status: 'ready',
          progressPercent: 100,
          statusText: `Found ${entry.job.items.length} dishes`,
          files: entry.job.files.map((file) => ({ ...file, status: 'done' })),
          updatedAt: new Date(now()).toISOString(),
        };
      }
      return entry.job;
    },

    async ownerApplyMenuImport(venueId, importId, body) {
      await gate();
      const entry = world.menuImports.get(importId);
      if (!entry || entry.job.venueId !== venueId) {
        throw new ApiError(404, 'not_found', 'Menu import not found.');
      }
      if (entry.job.status === 'applied') {
        throw new ApiError(409, 'already_applied', 'This menu import has already been saved.');
      }
      const menu = menuOf(venueId);

      const groupKeyToId = new Map<string, string>();
      let modifierGroupsCreated = 0;
      for (const group of body.modifierGroups ?? []) {
        if (group.existingGroupId) {
          groupKeyToId.set(group.key, group.existingGroupId);
          continue;
        }
        const created: ModifierGroup = {
          id: nextId(world, 'mg'),
          name: { en: group.name },
          min: group.min,
          max: group.max,
          options: group.options.map((opt) => ({
            id: nextId(world, 'mo'),
            name: { en: opt.name },
            pricePesewas: opt.pricePesewas,
          })),
        };
        menu.modifierGroups = [...(menu.modifierGroups ?? []), created];
        groupKeyToId.set(group.key, created.id);
        modifierGroupsCreated += 1;
      }

      const catByName = new Map<string, string>();
      for (const cat of menu.categories) {
        catByName.set(cat.name.en.trim().toLowerCase(), cat.id);
      }
      let categoriesCreated = 0;
      const ensureCategory = (name: string): string => {
        const key = name.trim().toLowerCase();
        const existing = catByName.get(key);
        if (existing) return existing;
        const id = nextId(world, 'cat');
        const kind = /drink|beverage|bar|juice|cocktail|coffee|tea|smoothie/i.test(name)
          ? 'drinks'
          : 'food';
        menu.categories.push({
          id,
          name: { en: name.trim() },
          kind,
          position: menu.categories.length,
        });
        catByName.set(key, id);
        categoriesCreated += 1;
        return id;
      };

      let createdCount = 0;
      let updatedCount = 0;
      let skippedCount = 0;
      const createdItemIds: string[] = [];
      const libraryById = new Map((menu.modifierGroups ?? []).map((g) => [g.id, g]));

      for (const item of body.items) {
        if (item.mergeAction === 'skip') {
          skippedCount += 1;
          continue;
        }
        const categoryId = ensureCategory(item.categoryName);
        const modifierGroupIds = (item.modifierGroupKeys ?? [])
          .map((key) => groupKeyToId.get(key))
          .filter((id): id is string => Boolean(id));
        const resolvedGroups = modifierGroupIds
          .map((id) => libraryById.get(id))
          .filter((g): g is ModifierGroup => Boolean(g));

        if (item.mergeAction === 'update' && item.duplicateOfItemId) {
          const existingIdx = menu.items.findIndex((d) => d.id === item.duplicateOfItemId);
          if (existingIdx >= 0) {
            const current = menu.items[existingIdx]!;
            menu.items[existingIdx] = {
              ...current,
              categoryId,
              name: { ...current.name, en: item.name },
              description: item.description
                ? { ...current.description, en: item.description }
                : current.description,
              pricePesewas: item.pricePesewas,
              allergens:
                item.allergens && item.allergens.length > 0 ? item.allergens : current.allergens,
              modifierGroupIds: modifierGroupIds.length
                ? modifierGroupIds
                : current.modifierGroupIds,
              modifierGroups: resolvedGroups.length ? resolvedGroups : current.modifierGroups,
            };
            updatedCount += 1;
            continue;
          }
        }

        const newItem: MenuItem = {
          id: nextId(world, 'itm'),
          categoryId,
          name: { en: item.name },
          description: { en: item.description ?? '' },
          pricePesewas: item.pricePesewas,
          photo: null,
          available: true,
          dietary: item.dietary ?? [],
          allergens: item.allergens ?? [],
          badges: [],
          modifierGroupIds,
          modifierGroups: resolvedGroups,
          position: menu.items.length,
        };
        menu.items.push(newItem);
        createdItemIds.push(newItem.id);
        createdCount += 1;
      }

      entry.job = {
        ...entry.job,
        status: 'applied',
        updatedAt: new Date(now()).toISOString(),
      };

      return {
        importId,
        createdCount,
        updatedCount,
        skippedCount,
        categoriesCreated,
        modifierGroupsCreated,
        createdItemIds,
      };
    },
  } satisfies Partial<ApiClient>;
}
