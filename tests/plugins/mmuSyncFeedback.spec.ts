import { describe, expect, it } from 'vitest'
import { MmuSyncFeedbackBuffer, mmuSyncFeedbackPistonPosition } from '@/plugins/mmuSyncFeedback'

const buffer = (values: Partial<MmuSyncFeedbackBuffer> = {}): MmuSyncFeedbackBuffer => ({
    proportional: false,
    reading: 0,
    tension: false,
    compression: false,
    gripped: true,
    springState: 'none',
    range: 0,
    maxRange: 0,
    ...values,
})

describe('mmuSyncFeedbackPistonPosition', () => {
    it.each([
        [0.5, 0.5],
        [-1, -1],
        [1.4, 1],
    ])('places a proportional piston at its reading %s', (reading, position) => {
        expect(mmuSyncFeedbackPistonPosition(buffer({ proportional: true, reading }), null)).toBe(position)
    })

    it('scales a proportional reading to the sensor range within the travel', () => {
        const position = mmuSyncFeedbackPistonPosition(
            buffer({ proportional: true, reading: 0.6, range: 8, maxRange: 12 }),
            null
        )

        expect(position).toBeCloseTo(0.4)
    })

    it('ignores the switches and the spring rest of a proportional buffer', () => {
        const proportional = buffer({ proportional: true, reading: 0.2, tension: true, springState: 'tension' })

        expect(mmuSyncFeedbackPistonPosition({ ...proportional, gripped: false }, -1)).toBe(0.2)
    })

    it.each([
        [true, false, -1],
        [false, true, 1],
        [false, false, 0],
        [null, null, 0],
    ])('places a switch buffer by its switches (tension %s, compression %s)', (tension, compression, position) => {
        expect(mmuSyncFeedbackPistonPosition(buffer({ tension, compression }), 0)).toBe(position)
    })

    it('places the switches at the ends of the sensor range', () => {
        const geometry = { range: 6, maxRange: 12 }

        expect(mmuSyncFeedbackPistonPosition(buffer({ ...geometry, tension: true }), 0)).toBe(-0.5)
        expect(mmuSyncFeedbackPistonPosition(buffer({ ...geometry, compression: true }), 0)).toBe(0.5)
    })

    it('holds a piston beyond a switch while that switch stays triggered', () => {
        const geometry = { range: 6, maxRange: 12 }

        expect(mmuSyncFeedbackPistonPosition(buffer({ ...geometry, tension: true }), -1)).toBe(-1)
        expect(mmuSyncFeedbackPistonPosition(buffer({ ...geometry, compression: true }), 1)).toBe(1)
        expect(mmuSyncFeedbackPistonPosition(buffer({ ...geometry }), -1)).toBe(0)
    })

    it.each([
        ['tension', -1],
        ['compression', 1],
        ['neutral', 0],
        ['none', 0],
    ])('rests at the %s spring end when the extruder has let go of the filament', (springState, position) => {
        const free = buffer({ springState, gripped: false, tension: undefined, compression: undefined })

        expect(mmuSyncFeedbackPistonPosition(free, 0)).toBe(position)
    })

    it('lets a switch at the spring end report where a free piston is', () => {
        const free = { springState: 'tension', gripped: false, range: 6, maxRange: 12 }

        expect(mmuSyncFeedbackPistonPosition(buffer({ ...free, tension: false }), null)).toBe(0)
        expect(mmuSyncFeedbackPistonPosition(buffer({ ...free, tension: true }), 0)).toBe(-1)
        expect(mmuSyncFeedbackPistonPosition(buffer({ ...free, tension: null }), null)).toBe(-1)
    })

    it('starts from the spring rest when the extruder grips the filament', () => {
        const rest = { springState: 'tension', range: 6, maxRange: 12, tension: true }

        expect(mmuSyncFeedbackPistonPosition(buffer({ ...rest, gripped: true }), null)).toBe(-1)
    })
})
