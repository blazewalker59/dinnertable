import { describe, expect, it } from 'vitest'
import { bindSqliteDb } from '@test/sqlite-db'

import { withFirstImage } from '@/server/images-store'

// A real SQLite with every migration, bound as env.DB for the app's db().
describe('withFirstImage', () => {
  it('adds the first photo of each recipe by sort order, or null when it has none', async () => {
    const { sqlite } = bindSqliteDb()
    sqlite.exec(`
      INSERT INTO members (id, email, display_name) VALUES (1, 'a@example.com', 'A');
      INSERT INTO sections (id, name, sort_order) VALUES (1, 'Mains', 0);
      INSERT INTO recipes (id, title, section_id, added_by_id) VALUES (1, 'A', 1, 1), (2, 'B', 1, 1), (3, 'C', 1, 1);
      INSERT INTO recipe_images (id, recipe_id, sort_order, added_by_id) VALUES
        ('a2', 1, 1, 1), ('a1', 1, 0, 1), ('c1', 3, 0, 1);
    `)
    expect(await withFirstImage([{ id: 3 }, { id: 2 }, { id: 1 }])).toEqual([
      { id: 3, imageId: 'c1' },
      { id: 2, imageId: null },
      { id: 1, imageId: 'a1' },
    ])
    expect(await withFirstImage([])).toEqual([])
  })
})
