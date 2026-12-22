import { describe, expect, it } from 'vitest'
import MmuUnitGateSpool from '@/components/panels/Mmu/MmuUnitGateSpool.vue'

// the build type check resolves .vue files with a generic shim, so the used members are typed here
interface GateSpoolInstance {
    isEspoolerAssist: boolean
    isEspoolerRewind: boolean
}

const createSpool = (gateIndex: number, espooler: string[]) => {
    const spool = new MmuUnitGateSpool({ propsData: { gateIndex } })

    Object.defineProperty(spool, '$store', { value: { state: { printer: { mmu: { gate: 0, espooler } } } } })

    return spool as unknown as GateSpoolInstance
}

describe('MmuUnitGateSpool espooler', () => {
    it.each([
        ['assist', true, false],
        ['print', true, false],
        ['rewind', false, true],
        ['off', false, false],
    ])('draws %s operation', (operation, assist, rewind) => {
        const spool = createSpool(1, ['off', operation])

        expect(spool.isEspoolerAssist).toBe(assist)
        expect(spool.isEspoolerRewind).toBe(rewind)
    })
})
