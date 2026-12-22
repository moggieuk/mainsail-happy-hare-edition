import Component from 'vue-class-component'
import { W3C_COLORS } from '@/plugins/w3c'
import { Mixins } from 'vue-property-decorator'
import BaseMixin from '@/components/mixins/base'
import type {
    MmuAction,
    MmuActiveFilament,
    MmuDirection,
    MmuMachineStatus,
    MmuMachineUnit,
    MmuStatus,
} from '@/types/klipper/happyHare'
import type { SpoolmanSpool } from '@/types/spoolman'

type MmuSensorName = keyof MmuStatus['sensors']
type MmuUnitGateMenuDisabled = boolean | ((gate: number) => boolean)
type MmuUnitGateMenuAction = { kind: 'gcode'; command: string } | { kind: 'call'; fn: (gate: number) => void }

export interface MmuGateFilament {
    name: string | null
    material: string | null
    vendor: string | null
    color: string | null
    spoolId: number
    temperature: number
    td: number | null
    td1Color: string | null
    rfid: string | null
    remainingWeight: number
    initialWeight: number
}

export interface MmuUnitGateContextMenuItem {
    icon: string
    label: string
    loading: string
    disabled?: MmuUnitGateMenuDisabled
    action: MmuUnitGateMenuAction
}

export const NO_FILAMENT_COLOR = '#808182E3'

export const TOOL_GATE_BYPASS = -2
export const TOOL_GATE_UNKNOWN = -1

export const GATE_UNKNOWN = -1
export const GATE_EMPTY = 0
export const GATE_AVAILABLE = 1 // Available to load from either buffer or spool
export const GATE_AVAILABLE_FROM_BUFFER = 2

export const UNIT_UNKNOWN = -1

export const FILAMENT_SPEED_OVERRIDE_MIN = 10
export const FILAMENT_SPEED_OVERRIDE_MAX = 150

export const MmuTtgMap_START_X = 10
export const MmuTtgMap_START_Y = 8
export const MmuTtgMap_VERTICAL_SPACING = 12
export const MmuTtgMap_GROUP_SPACING = 12
export const MmuTtgMap_MAP_SPACE = 80
export const MmuTtgMap_LEADER = 10

export const FILAMENT_POS_UNKNOWN = -1
export const FILAMENT_POS_UNLOADED = 0 // Parked in gate
export const FILAMENT_POS_HOMED_GATE = 1 // Homed at either gate or gear sensor (currently assumed mutually exclusive sensors)
export const FILAMENT_POS_START_BOWDEN = 2 // Point of fast load portion
export const FILAMENT_POS_IN_BOWDEN = 3 // Some unknown position in the bowden
export const FILAMENT_POS_END_BOWDEN = 4 // End of fast load portion
export const FILAMENT_POS_HOMED_ENTRY = 5 // Homed at entry sensor
export const FILAMENT_POS_HOMED_EXTRUDER = 6 // Collision homing case at extruder gear entry
export const FILAMENT_POS_EXTRUDER_ENTRY = 7 // Past extruder gear entry
export const FILAMENT_POS_HOMED_TS = 8 // Homed at toolhead sensor
export const FILAMENT_POS_IN_EXTRUDER = 9 // In extruder past toolhead sensor
export const FILAMENT_POS_LOADED = 10 // Homed to nozzle

export const DRIVE_EXTRUDER_SYNCED_TO_GEAR = 1
export const DRIVE_GEAR_SYNCED_TO_EXTRUDER = 3

export const SENSOR_ENTRY = 'mmu_entry'
export const SENSOR_EXIT = 'mmu_exit'
export const SENSOR_SHARED_EXIT = 'mmu_shared_exit'

// Happy Hare v3 names for the v4 gate sensors and gate homing endstops
const V3_SENSOR_NAMES: Partial<Record<MmuSensorName, MmuSensorName>> = {
    [SENSOR_ENTRY]: 'mmu_pre_gate',
    [SENSOR_EXIT]: 'mmu_gear',
    [SENSOR_SHARED_EXIT]: 'mmu_gate',
}

function presentSensorName(sensors: MmuStatus['sensors'] | undefined, sensorName: MmuSensorName) {
    if (sensors === undefined) return undefined
    if (sensorName in sensors) return sensorName

    const v3Name = V3_SENSOR_NAMES[sensorName]

    return v3Name !== undefined && v3Name in sensors ? v3Name : undefined
}

export const DIRECTION_LOAD = 1 satisfies MmuDirection
export const DIRECTION_UNKNOWN = 0 satisfies MmuDirection
export const DIRECTION_UNLOAD = -1 satisfies MmuDirection

export const ACTION_IDLE = 'Idle' satisfies MmuAction
export const ACTION_LOADING = 'Loading' satisfies MmuAction
export const ACTION_LOADING_EXTRUDER = 'Loading Ext' satisfies MmuAction
export const ACTION_UNLOADING = 'Unloading' satisfies MmuAction
export const ACTION_UNLOADING_EXTRUDER = 'Exiting Ext' satisfies MmuAction
export const ACTION_FORMING_TIP = 'Forming Tip' satisfies MmuAction
export const ACTION_CUTTING_TIP = 'Cutting Tip' satisfies MmuAction
export const ACTION_HEATING = 'Heating' satisfies MmuAction
export const ACTION_CHECKING = 'Checking' satisfies MmuAction
export const ACTION_HOMING = 'Homing' satisfies MmuAction
export const ACTION_SELECTING = 'Selecting' satisfies MmuAction
export const ACTION_CUTTING_FILAMENT = 'Cutting Filament' satisfies MmuAction
export const ACTION_PURGING = 'Purging' satisfies MmuAction

@Component({})
export default class MmuMixin extends Mixins(BaseMixin) {
    get mmu(): MmuStatus | undefined {
        return this.$store.state.printer.mmu ?? undefined
    }

    get hasMmuEncoder() {
        return this.mmu?.encoder != null
    }

    get hasFilamentProportionalSensor() {
        return this.hasMmuSensor('filament_proportional')
    }

    get hasFilamentCompressionSensor() {
        return this.hasMmuSensor('filament_compression')
    }

    get hasFilamentTensionSensor() {
        return this.hasMmuSensor('filament_tension')
    }

    get hasSyncFeedback(): boolean {
        if (this.mmu?.sync_feedback_state === null) return false

        return this.hasFilamentCompressionSensor || this.hasFilamentTensionSensor || this.hasFilamentProportionalSensor
    }

    get syncFeedbackReading(): number {
        return this.mmu?.sync_feedback_bias_raw ?? 0
    }

    get mmuMachine(): MmuMachineStatus | undefined {
        return this.$store.state.printer.mmu_machine ?? undefined
    }

    get mmuSettings(): Record<string, unknown> {
        const settings = this.$store.state.printer.configfile?.settings ?? {}
        const changes = this.mmu?.config_changes ?? {}
        const unitName = this.getMmuMachineUnit(Math.max(this.mmuUnit, 0))?.name ?? ''
        const sections = ['mmu', 'mmu_parameters', `mmu_unit_parameters ${unitName}`.toLowerCase()]

        return Object.assign({}, ...sections.map((section) => ({ ...settings[section], ...changes[section] })))
    }

    get mmuSoftwareVars(): Record<string, unknown> {
        return this.$store.state.printer['gcode_macro _MMU_SOFTWARE_VARS'] ?? {}
    }

    get mmuNumGates() {
        return this.mmu?.num_gates ?? 0
    }

    get spoolWidth() {
        if (this.mmuNumGates <= 8) return 56
        if (this.mmuNumGates <= 16) return 48

        return 40
    }

    get ttgMap() {
        return this.mmu?.ttg_map ?? []
    }

    get endlessSpoolGroups() {
        return this.mmu?.endless_spool_groups ?? []
    }

    get mmuAction() {
        return this.mmu?.action ?? ACTION_IDLE
    }

    get mmuPrintState() {
        return this.mmu?.print_state ?? ''
    }

    get mmuSensors() {
        return this.mmu?.sensors ?? undefined
    }

    get mmuEncoder() {
        return this.mmu?.encoder ?? undefined
    }

    get mmuNumUnits() {
        return this.mmuMachine?.num_units ?? 1
    }

    get mmuUnit() {
        return this.mmu?.unit ?? UNIT_UNKNOWN
    }

    get mmuGate() {
        return this.mmu?.gate ?? TOOL_GATE_UNKNOWN
    }

    get mmuTool() {
        return this.mmu?.tool ?? TOOL_GATE_UNKNOWN
    }

    get mmuFilamentPos() {
        return this.mmu?.filament_pos ?? FILAMENT_POS_UNKNOWN
    }

    get mmuBypassFilament(): MmuActiveFilament | null {
        if (this.mmuGate !== TOOL_GATE_BYPASS) return null

        return this.mmu?.active_filament ?? null
    }

    get mmuSyncDrive() {
        return this.mmu?.sync_drive ?? false
    }

    get mmuDrivesSynced() {
        const syncMode = this.mmu?.sync_mode
        if (syncMode === undefined) return this.mmuSyncDrive

        return syncMode === DRIVE_EXTRUDER_SYNCED_TO_GEAR || syncMode === DRIVE_GEAR_SYNCED_TO_EXTRUDER
    }

    get mmuReasonForPause() {
        return this.mmu?.reason_for_pause ?? ''
    }

    get mmuPauseHint() {
        return this.mmu?.pause_hint ?? ''
    }

    get mmuSpoolmanSupport() {
        return this.mmu?.spoolman_support ?? 'off'
    }

    get mmuServo() {
        return this.mmu?.selector?.servo ?? this.mmu?.servo ?? 'Unknown'
    }

    get mmuGrip() {
        return this.mmu?.selector?.grip ?? this.mmu?.grip ?? 'Unknown'
    }

    get mmuEspoolers() {
        return this.mmu?.espooler
    }

    get configGateHomingEndstop(): string {
        const endstop = this.mmuSettings?.gate_homing_endstop
        if (typeof endstop !== 'string') return ''

        const v4Name = Object.entries(V3_SENSOR_NAMES).find(([, v3Name]) => v3Name === endstop)?.[0]

        return v4Name ?? endstop
    }

    get canSend(): boolean {
        const idleTimeout = this.$store.state.printer.idle_timeout?.state ?? ''

        return this.klipperReadyForGui && this.printer_state !== 'printing' && idleTimeout !== 'Printing'
    }

    /*
     * Helper functions
     */

    getMmuMachineUnit(unitIndex: number): MmuMachineUnit | undefined {
        return (this.mmuMachine?.[`unit_${unitIndex}`] as MmuMachineUnit) ?? undefined
    }

    getMmuGateStatus(gateIndex: number): number {
        if (gateIndex === TOOL_GATE_BYPASS) {
            // the bypass has no gate status, so we use the filament position
            if (this.mmuGate === TOOL_GATE_BYPASS && this.mmuFilamentPos === FILAMENT_POS_LOADED) return GATE_AVAILABLE

            return GATE_EMPTY
        }

        return this.mmu?.gate_status?.[gateIndex] ?? GATE_EMPTY
    }

    getMmuGateFilament(gateIndex: number): MmuGateFilament {
        if (gateIndex === TOOL_GATE_BYPASS) {
            const filament = this.mmuBypassFilament
            const spoolId = filament?.spool_id ?? -1

            return {
                name: filament?.filament_name || null,
                material: filament?.material || null,
                vendor: filament?.vendor || null,
                color: filament?.color || null,
                spoolId: spoolId > 0 ? spoolId : -1,
                temperature: filament?.temperature || -1,
                td: filament?.td ?? null,
                td1Color: null,
                rfid: null,
                remainingWeight: -1,
                initialWeight: -1,
            }
        }

        const spoolId = this.mmu?.gate_spool_id?.[gateIndex] ?? -1

        return {
            name: this.mmu?.gate_filament_name?.[gateIndex] || null,
            material: this.mmu?.gate_material?.[gateIndex] || null,
            vendor: this.mmu?.gate_vendor?.[gateIndex] || null,
            color: this.mmu?.gate_color?.[gateIndex] || null,
            spoolId: spoolId > 0 ? spoolId : -1,
            temperature: this.mmu?.gate_temperature?.[gateIndex] || -1,
            td: this.mmu?.gate_td?.[gateIndex] ?? null,
            td1Color: this.mmu?.gate_td1_color?.[gateIndex] || null,
            rfid: this.mmu?.gate_spool_rfid?.[gateIndex] || null,
            remainingWeight: this.mmu?.gate_remaining_weight?.[gateIndex] ?? -1,
            initialWeight: this.mmu?.gate_initial_weight?.[gateIndex] ?? -1,
        }
    }

    /**
     * Color of the gate (or bypass): Happy Hare color first, then the color of the assigned Spoolman spool.
     */
    getMmuGateColor(gateIndex: number): string | null {
        const filament = this.getMmuGateFilament(gateIndex)
        if (filament.color) return filament.color
        if (filament.spoolId < 0) return null

        const spool: SpoolmanSpool | null = this.$store.getters['server/spoolman/getSpool'](filament.spoolId)

        return spool?.filament?.color_hex || null
    }

    getMmuGateWeight(gateIndex: number, spool: SpoolmanSpool | null): { remaining: number; total: number } | null {
        if (spool) {
            const remaining = spool.remaining_weight ?? null
            const total = spool.initial_weight ?? spool.filament?.weight ?? null
            if (remaining === null || total === null) return null

            return { remaining, total }
        }

        const filament = this.getMmuGateFilament(gateIndex)
        if (filament.initialWeight <= 0 || filament.remainingWeight < 0) return null

        return { remaining: filament.remainingWeight, total: filament.initialWeight }
    }

    /**
     * True, if Happy Hare publishes identifying metadata for the bypass. A measurement only (e.g. `td`)
     * doesn't identify the filament.
     */
    get hasMmuBypassFilamentIdentity(): boolean {
        const filament = this.getMmuGateFilament(TOOL_GATE_BYPASS)

        return !!(filament.name || filament.material || filament.vendor || filament.color || filament.spoolId > 0)
    }

    hasMmuSensor(sensorName: MmuSensorName) {
        return presentSensorName(this.mmuSensors, sensorName) !== undefined
    }

    getMmuSensor(sensorName: MmuSensorName) {
        const name = presentSensorName(this.mmuSensors, sensorName)

        return name === undefined ? undefined : this.mmuSensors?.[name]
    }

    doSend(gcode: string) {
        return this.$store.dispatch('printer/sendGcode', gcode)
    }

    /**
     * MMU actions like MMU_EJECT can be started from the MMU controls and from the gate menus,
     * so their loading state is stored globally instead of in the component, which sends the G-Code.
     */
    async doSendWithSharedLoading(gcode: string, loading: string) {
        await this.$store.dispatch('socket/addLoading', { name: loading })
        await this.doSend(gcode)
        await this.$store.dispatch('socket/removeLoading', { name: loading })
    }

    formColorString(color: string | null) {
        if (!color) return NO_FILAMENT_COLOR

        const namedColor = W3C_COLORS.find((c) => c.name === color.toLowerCase())
        if (namedColor) {
            return namedColor.hex.length === 7 ? `${namedColor.hex}FF` : namedColor.hex.toUpperCase()
        }

        const hexPattern = /^#?([0-9A-Fa-f]{6}([0-9A-Fa-f]{2})?)$/
        const match = color.match(hexPattern)
        if (!match) return NO_FILAMENT_COLOR

        const hex = match[1]
        const normalized = `#${hex}${hex.length === 6 ? 'FF' : ''}`

        return normalized.toUpperCase()
    }
}
