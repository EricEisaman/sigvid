import { describe, expect, it } from 'vitest'
import { isStorageProtectedPath } from './route-path'

describe('isStorageProtectedPath', () => {
  it('protects workspace routes at the root', () => {
    expect(isStorageProtectedPath('/projects', '/')).toBe(true)
    expect(isStorageProtectedPath('/editor/project-1', '/')).toBe(true)
    expect(isStorageProtectedPath('/docs', '/')).toBe(false)
  })

  it('protects workspace routes under the GitHub Pages base path', () => {
    expect(isStorageProtectedPath('/sigvid/projects', '/sigvid/')).toBe(true)
    expect(isStorageProtectedPath('/sigvid/editor/project-1', '/sigvid/')).toBe(true)
    expect(isStorageProtectedPath('/sigvid/docs', '/sigvid/')).toBe(false)
    expect(isStorageProtectedPath('/sigvidprojects', '/sigvid/')).toBe(false)
  })
})
