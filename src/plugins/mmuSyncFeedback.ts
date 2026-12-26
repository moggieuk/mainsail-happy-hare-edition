export interface MmuBufferStatus {
    // Happy Hare's own estimate: -1 at the tension switch, +1 at the compression switch
    modelled?: number | null
    tension?: boolean | null
    compression?: boolean | null
    range?: number
    maxRange?: number
}

// v4 names the buffer in the unit's config and reports null without one; v3 only has the sensors
export function mmuHasBuffer(
    state: string | null | undefined,
    unitConfig: Record<string, unknown> | undefined,
    hasSensors: boolean
) {
    if (state === null || state === 'unavailable') return false
    if (unitConfig) return mmuBufferName(unitConfig) !== undefined

    return hasSensors
}

export function mmuBufferName(unitConfig: Record<string, unknown> | undefined) {
    const buffer = unitConfig?.buffer

    return typeof buffer === 'string' && buffer !== '' ? buffer : undefined
}

// arrows follow the switches alone; both triggered is the neutral position of some buffers
export function mmuBufferArrows(tension: boolean | null | undefined, compression: boolean | null | undefined) {
    if (tension && compression) return 'neutral'
    if (tension) return 'tension'
    if (compression) return 'compression'

    return ''
}

// the label follows the reported state; neutral is only named when both switches are triggered
export function mmuBufferLabel(
    state: string | null | undefined,
    tension: boolean | null | undefined,
    compression: boolean | null | undefined
) {
    if (state === 'tension') return 'tension'
    if (state === 'compressed') return 'compression'
    if (state === 'neutral') return tension && compression ? 'neutral' : ''
    if (state === 'inactive' || state === 'disabled') return state

    return ''
}

// piston position as a fraction of the travel: 0 at the tension end, 1 at the compression end
export function mmuBufferPiston(buffer: MmuBufferStatus) {
    const maximum = Math.max(0, buffer.maxRange ?? buffer.range ?? 1) || 1
    const range = Math.min(maximum, Math.max(0, buffer.range ?? maximum))
    const center = maximum / 2

    let position = Math.max(0, Math.min(maximum, center + ((buffer.modelled ?? 0) * range) / 2))
    // one triggered switch proves the piston is at least that far; both together mean neutral
    if (buffer.tension && !buffer.compression) position = Math.min(position, center - range / 2)
    if (buffer.compression && !buffer.tension) position = Math.max(position, center + range / 2)

    return position / maximum
}
