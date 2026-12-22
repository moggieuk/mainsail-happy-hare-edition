// @vitest-environment jsdom
import { describe, expect, it, vi } from 'vitest'
import Vue from 'vue'
import Vuex, { Store } from 'vuex'
import MmuUnitFooterClimate from '@/components/panels/Mmu/MmuUnitFooterClimate.vue'

vi.mock('@/plugins/i18n', () => ({ default: {} }))
vi.mock('@/plugins/router', () => ({ default: {} }))
Vue.use(Vuex)
Vue.prototype.$t = (key: string) => key

// the build type check resolves .vue files with a generic shim, so the used members are typed here
interface MmuUnitFooterClimateInstance {
    heaterPartText(heaterObj: { temperature: number; target: number; power: number }, state?: string): string
    $destroy(): void
}

describe('MmuUnitFooterClimate', () => {
    it('reads the canceled drying state of Happy Hare and the old spelling', () => {
        const store = new Store({ modules: { printer: { namespaced: true, state: {} } } })
        const footer = new MmuUnitFooterClimate({
            store,
            propsData: { mmuMachineUnit: {} },
        }) as unknown as MmuUnitFooterClimateInstance
        const heater = { temperature: 50, target: 55, power: 0.5 }

        expect(footer.heaterPartText(heater, 'canceled')).toBe('Panels.MmuPanel.DryingCancelled')
        expect(footer.heaterPartText(heater, 'cancelled')).toBe('Panels.MmuPanel.DryingCancelled')
        footer.$destroy()
    })
})
