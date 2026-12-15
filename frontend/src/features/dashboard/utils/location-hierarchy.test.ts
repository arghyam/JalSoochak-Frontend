import { describe, expect, it } from '@jest/globals'
import { hasHierarchyLevel } from './location-hierarchy'

const hierarchyOf = (...levels: number[]) => ({
  data: { hierarchyType: 'LGD', levels: levels.map((level) => ({ level })) },
})

describe('hasHierarchyLevel', () => {
  it('is unknown until the hierarchy has loaded', () => {
    expect(hasHierarchyLevel(undefined, 6)).toBeUndefined()
  })

  it('is unknown when the hierarchy came back without a body', () => {
    expect(hasHierarchyLevel(null, 6)).toBeUndefined()
  })

  it('finds a level the hierarchy has', () => {
    expect(hasHierarchyLevel(hierarchyOf(1, 2, 3, 4, 5, 6), 6)).toBe(true)
  })

  it('rejects a level the hierarchy lacks', () => {
    expect(hasHierarchyLevel(hierarchyOf(1, 2, 3, 4, 5), 6)).toBe(false)
  })

  it('rejects every level of a hierarchy with no levels', () => {
    expect(hasHierarchyLevel({}, 1)).toBe(false)
    expect(hasHierarchyLevel({ data: {} }, 1)).toBe(false)
  })
})
