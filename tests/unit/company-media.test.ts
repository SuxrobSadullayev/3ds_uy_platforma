import { describe, expect, it } from 'vitest'
import { annotationsSchema, makeCover, mimeForFile, moveItem } from '@/lib/company/media'

describe('media helpers', () => {
  it('picks the MIME type by extension within the kind', () => {
    expect(mimeForFile('model3d', 'House.GLB')).toBe('model/gltf-binary')
    expect(mimeForFile('model3d', 'house.gltf')).toBe('model/gltf+json')
    expect(mimeForFile('image', 'plan.svg')).toBeNull()
    expect(mimeForFile('floorplan', 'plan.svg')).toBe('image/svg+xml')
    expect(mimeForFile('panorama', 'tour.mp4')).toBe('video/mp4')
    expect(mimeForFile('video', 'clip.mov')).toBeNull()
  })

  it('moves items and keeps edges stable', () => {
    expect(moveItem(['a', 'b', 'c'], 'b', 'up')).toEqual(['b', 'a', 'c'])
    expect(moveItem(['a', 'b', 'c'], 'b', 'down')).toEqual(['a', 'c', 'b'])
    expect(moveItem(['a', 'b', 'c'], 'a', 'up')).toEqual(['a', 'b', 'c'])
    expect(moveItem(['a', 'b', 'c'], 'c', 'down')).toEqual(['a', 'b', 'c'])
    expect(moveItem(['a'], 'x', 'up')).toEqual(['a'])
  })

  it('makes a cover by moving it first', () => {
    expect(makeCover(['a', 'b', 'c'], 'c')).toEqual(['c', 'a', 'b'])
    expect(makeCover(['a', 'b'], 'x')).toEqual(['a', 'b'])
  })

  it('validates annotations', () => {
    expect(annotationsSchema.safeParse([{ label: 'Oshxona', x: 1, y: 0, z: -2.5, note: '12 m²' }]).success).toBe(true)
    expect(annotationsSchema.safeParse([{ label: '', x: 1, y: 0, z: 0 }]).success).toBe(false)
    expect(annotationsSchema.safeParse([{ label: 'A', x: Number.NaN, y: 0, z: 0 }]).success).toBe(false)
    expect(annotationsSchema.safeParse([{ label: 'A', x: 1e6, y: 0, z: 0 }]).success).toBe(false)
    expect(annotationsSchema.safeParse(Array.from({ length: 51 }, () => ({ label: 'A', x: 0, y: 0, z: 0 }))).success).toBe(false)
  })
})
