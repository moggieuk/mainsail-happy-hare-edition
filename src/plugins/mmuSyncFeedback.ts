export interface MmuSyncFeedbackBuffer {
    proportional: boolean
    reading: number
    tension: boolean | null | undefined
    compression: boolean | null | undefined
    gripped: boolean
    springState: string
    range: number
    maxRange: number
}

const clamp = (value: number) => Math.max(-1, Math.min(1, value))

/** Piston position from -1 (tension stop) to 1 (compression stop), as Happy Hare's sensors report it */
export function mmuSyncFeedbackPistonPosition(buffer: MmuSyncFeedbackBuffer, previous: number | null): number {
    const reach = buffer.maxRange > 0 ? Math.max(0, Math.min(1, buffer.range / buffer.maxRange)) : 1
    if (buffer.proportional) return clamp(buffer.reading) * reach

    const rest = buffer.springState === 'tension' ? -1 : buffer.springState === 'compression' ? 1 : 0
    const was = buffer.gripped && previous !== null ? previous : rest
    if (buffer.tension) return Math.min(was, -reach)
    if (buffer.compression) return Math.max(was, reach)

    const restSwitch = rest < 0 ? buffer.tension : buffer.compression
    if (!buffer.gripped && rest !== 0 && typeof restSwitch !== 'boolean') return rest

    return 0
}
