/**
 * Happy Hare types
 *
 * Happy Hare is a Klipper extension for multi material units like the ERCF or Tradrack.
 * It adds the printer objects `mmu` and `mmu_machine`.
 * These types were moved from the MMU mixin and describe the fields used by Mainsail,
 * they were not checked against the Happy Hare source.
 *
 * @see https://github.com/moggieuk/Happy-Hare
 */

/** Direction of a filament movement: 1 load, 0 unknown, -1 unload */
export type MmuDirection = 1 | 0 | -1

export type MmuEncoderDetectionMode = 0 | 1 | 2

export type MmuAction =
    | 'Idle'
    | 'Loading'
    | 'Loading Ext'
    | 'Unloading'
    | 'Exiting Ext'
    | 'Forming Tip'
    | 'Cutting Tip'
    | 'Heating'
    | 'Checking'
    | 'Homing'
    | 'Selecting'
    | 'Cutting Filament'
    | 'Purging'
    | 'Preload'

export type MmuEspoolerState = 'rewind' | 'assist' | 'print' | 'off'

export interface MmuActiveFilament {
    filament_name?: string
    material?: string
    vendor?: string
    color?: string
    spool_id?: number
    temperature?: number
    td?: number | null
}

/** Status of the `mmu` object */
export interface MmuStatus {
    enabled: boolean
    num_gates: number
    is_homed: boolean
    print_state: string
    unit: number
    tool: number
    gate: number
    active_filament?: MmuActiveFilament
    num_toolchanges: number
    last_tool: number
    next_tool: number
    toolchange_purge_volume: number
    last_toolchange: string
    operation: string
    filament: string
    filament_position: number
    filament_position_live?: number
    filament_pos: number
    filament_direction: MmuDirection
    pending_spool_id: number
    ttg_map: number[]
    endless_spool_groups: number[]
    gate_status: number[]
    gate_filament_name: string[]
    gate_material: string[]
    gate_color: string[]
    gate_temperature: number[]
    gate_spool_id: number[]
    gate_speed_override: number[]
    gate_vendor?: string[]
    gate_td?: (number | null)[]
    gate_td1_color?: string[]
    gate_spool_rfid?: string[]
    gate_remaining_weight?: number[]
    gate_initial_weight?: number[]
    gate_color_rgb: number[][]
    slicer_color_rgb: number[][]
    tool_extrusion_multipliers: number[]
    tool_speed_multipliers: number[]
    slicer_tool_map: MmuSlicerToolMap
    action: MmuAction
    sync_drive: boolean
    sync_mode?: number
    sync_feedback_bias_modelled: number
    sync_feedback_bias_raw: number
    sync_feedback_enabled: boolean
    sync_feedback_state: string | null
    sync_feedback_flow_rate: number
    sync_feedback_flow_rate_calibrated?: number | null
    sync_feedback_rd_correction?: number | null
    tangle_prevention?: {
        enabled: boolean
        active: boolean
        boosted: boolean
    } | null
    flowguard?: {
        trigger: string
        reason: string
        level: number
        max_clog: number
        max_tangle: number
        active: boolean
        enabled: boolean
    }
    endless_spool_enabled: number
    print_start_detection: number
    reason_for_pause: string
    pause_hint?: string
    extruder_filament_remaining: number
    filament_cut_fragment?: number
    filament_remaining?: number
    filament_remaining_color?: string
    spoolman_support: 'off' | 'readonly' | 'push' | 'pull'
    bowden_progress: number
    homing?: MmuHoming | null
    espooler_active: MmuEspoolerState
    drying_state: MmuDryingState[]
    drying?: (MmuDryingCycle | null)[]
    sensors: {
        mmu_entry?: boolean
        mmu_exit?: boolean
        mmu_shared_exit?: boolean
        mmu_pre_gate?: boolean
        mmu_gear?: boolean
        mmu_gate?: boolean
        filament_compression?: boolean
        filament_proportional?: boolean
        filament_tension?: boolean
        extruder?: boolean
        toolhead?: boolean
    }
    selector?: MmuSelectorStatus
    servo?: MmuServoState
    grip?: MmuGripState
    encoder?: {
        enabled: boolean
        encoder_pos: number
        flow_rate: number
        detection_mode: MmuEncoderDetectionMode
        desired_headroom: number
        detection_length: number
        headroom: number
        min_headroom: number
    } | null
    espooler?: MmuEspoolerState[]
    config_changes?: Record<string, Record<string, unknown>>
    nfc?: MmuNfcStatus[]
    td1?: MmuTd1State[]
    gate_td1_color?: string[]
}

export type MmuServoState = 'Up' | 'Down' | 'Move' | 'Unknown'

export type MmuGripState = 'Gripped' | 'Released' | 'Unknown'

/** Selector status of the active unit (Happy Hare v4) */
export interface MmuSelectorStatus {
    servo?: MmuServoState
    grip?: MmuGripState
}

/** NFC readers of a unit, the per-gate readers keyed by gate */
export interface MmuNfcStatus {
    unit: string
    gates: Record<number, { enabled: boolean }>
}

export type MmuTd1State = '' | 'enabled' | 'auto' | 'disabled'

/** Status of the `mmu_machine` object, the units are available as `unit_<index>` */
export interface MmuMachineStatus {
    num_units: number
    happy_hare_version?: string
    [key: string]: number | string | MmuMachineUnit | undefined
}

export interface MmuHoming {
    endstops: string[]
    triggered: boolean
}

export interface MmuMachineUnit {
    name: string
    vendor:
        | '3MS'
        | 'AngryBeaver'
        | 'BoxTurtle'
        | 'EMU'
        | 'ERCF'
        | 'HappyHare'
        | 'KMS'
        | 'MMX'
        | 'NightOwl'
        | 'QuattroBox'
        | 'Tradrack'
        | 'VVD'
    version: string
    num_gates: number
    first_gate: number
    selector_type:
        | 'VirtualSelector'
        | 'RotarySelector'
        | 'ServoSelector'
        | 'LinearSelector'
        | 'LinearServoSelector'
        | 'LinearMultiGearServoSelector'
    variable_rotation_distances: boolean
    variable_bowden_lengths: boolean
    require_bowden_move: boolean
    filament_always_gripped: boolean
    can_crossload: boolean
    has_bypass: boolean
    multi_gear: boolean
    environment_sensor?: string
    environment_sensors?: string[]
    filament_heater?: string
    filament_heaters?: string[]
    nfc_readers?: string[]
    fan?: string
    fans?: string[]
}

export type MmuDryingState = '' | 'active' | 'queued' | 'complete' | 'canceled' | 'cancelled'

/** Drying cycle of a unit, the `mmu.drying` list is indexed by unit */
export interface MmuDryingCycle {
    temp: number | null
    time: number | null
    humidity_target: number | null
}

/** Status of a filament heater (a Klipper heater_generic) of a unit */
export interface MmuFilamentHeater {
    temperature: number
    target: number
    power: number
}

/** Status of an environment sensor of a unit */
export interface MmuEnvironmentSensor {
    temperature?: number
    humidity?: number
}

export interface MmuSlicerToolMap {
    tools: Record<string, MmuSlicerToolMapTool>
    referenced_tools: number[]
    initial_tool: number | null
    purge_volumes: number[][]
    total_toolchanges: number | null
    skip_automap: boolean
}

export interface MmuSlicerToolMapTool {
    color: string
    material: string
    temp: number
    name: string
    in_use: boolean
}

/** Status of `mmu_leds <unit>` objects */
export interface MmuLedsStatus {
    /** Number of LEDs of each segment */
    exit: number
    entry: number
    status: number
    logo: number
    /** A string, if it is set in the config */
    enabled: boolean | string
    /** A string, if it is set in the config */
    animation: boolean | string
    exit_effect: string
    entry_effect: string
    status_effect: string
    /** An RGB list, if the config contains a color */
    logo_effect: string | number[]
    num_gates: number
}
