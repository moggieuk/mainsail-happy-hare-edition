// @vitest-environment jsdom
import { describe, expect, it, vi } from 'vitest'
import Vue from 'vue'
import Vuex, { Store } from 'vuex'
import MmuFilamentStatusSyncFeedback from '@/components/panels/Mmu/MmuFilamentStatusSyncFeedback.vue'
import { FILAMENT_POS_LOADED } from '@/components/mixins/mmu'

vi.mock('@/plugins/i18n', () => ({ default: {} }))
vi.mock('@/plugins/router', () => ({ default: {} }))
Vue.use(Vuex)

// the build type check resolves .vue files with a generic shim, so the used members are typed here
interface SyncFeedbackInstance {
    syncFeedbackPistonPos: number
    $el: Element
    $mount(): SyncFeedbackInstance
    $nextTick(): Promise<void>
}

const createBuffer = (mmu: Record<string, unknown>) => {
    const store = new Store({
        modules: { printer: { namespaced: true, state: { mmu: { filament_pos: FILAMENT_POS_LOADED, ...mmu } } } },
    })

    return (new MmuFilamentStatusSyncFeedback({ store }) as unknown as SyncFeedbackInstance).$mount()
}

const arrows = (buffer: SyncFeedbackInstance) =>
    [...buffer.$el.querySelectorAll('use')]
        .filter((use) => use.getAttribute('xlink:href') === '#sync-feedback')
        .map((arrow) => arrow.getAttribute('transform'))

const sensors = { filament_tension: false, filament_compression: false }

describe('MmuFilamentStatusSyncFeedback', () => {
    it('extends the buffer under compression and draws the arrows pressing inward', () => {
        const neutral = createBuffer({ sync_feedback_state: 'neutral', sensors })
        const compressed = createBuffer({
            sync_feedback_state: 'compressed',
            sensors: { ...sensors, filament_compression: true },
        })

        expect(compressed.syncFeedbackPistonPos).toBeGreaterThan(neutral.syncFeedbackPistonPos)
        expect(arrows(compressed)).toEqual(['translate(272, 235) scale(1.2)', 'translate(272, 235) scale(1.2,-1.2)'])
    })

    it('shortens the buffer under tension and draws the arrows pulling outward', () => {
        const neutral = createBuffer({ sync_feedback_state: 'neutral', sensors })
        const tension = createBuffer({
            sync_feedback_state: 'tension',
            sensors: { ...sensors, filament_tension: true },
        })

        expect(tension.syncFeedbackPistonPos).toBeLessThan(neutral.syncFeedbackPistonPos)
        expect(arrows(tension)).toEqual(['translate(272, 199) scale(1.2)', 'translate(272, 271) scale(1.2,-1.2)'])
    })

    it('moves a proportional piston with the sensor reading, not the modelled bias', () => {
        const buffer = createBuffer({
            sync_feedback_state: 'neutral',
            sync_feedback_bias_raw: 0.5,
            sync_feedback_bias_modelled: -0.5,
            sensors: { filament_proportional: true },
        })

        expect(buffer.syncFeedbackPistonPos).toBe(240)
    })

    it.each(['inactive', 'disabled'])('draws no arrows while sync feedback is %s', (state) => {
        expect(arrows(createBuffer({ sync_feedback_state: state, sensors }))).toEqual([])
    })

    it('draws no buffer for a Happy Hare v4 unit without one', () => {
        expect(createBuffer({ sync_feedback_state: null, sensors }).$el.nodeType).toBe(Node.COMMENT_NODE)
    })
})
