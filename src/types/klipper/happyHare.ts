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

export type MmuAction =
    | 'Idle'
    | 'Loading'
    | 'Loading Ext'
    | 'Unloading'
    | 'Exiting Ext'
    | 'Preload'
    | 'Forming Tip'
    | 'Cutting Tip'
    | 'Heating'
    | 'Checking'
    | 'Homing'
    | 'Selecting'
    | 'Cutting Filament'
    | 'Purging'

export type MmuEspoolerState = 'rewind' | 'assist' | 'print' | 'off' | ''

export type MmuSyncFeedbackState = 'compressed' | 'tension' | 'neutral' | 'inactive' | 'disabled' | 'unavailable'

export type MmuTd1State = '' | 'enabled' | 'auto' | 'disabled'

export interface MmuActiveFilament {
    filament_name?: string
    material?: string
    vendor?: string
    color?: string
    spool_id?: number
    temperature?: number
    td?: number | null
}

export interface MmuSelectorStatus {
    servo?: 'Up' | 'Down' | 'Move' | 'Unknown'
    grip?: 'Gripped' | 'Released' | 'Unknown'
    has_bypass?: boolean
}

export interface MmuEncoderStatus {
    enabled: boolean
    encoder_pos: number
    flow_rate: number
    /** 0 off, 1 automatic, 2 static */
    detection_mode: number
    desired_headroom: number
    detection_length: number
    headroom: number
    min_headroom: number
    analog?: {
        value: number
        count: number
        max_speed?: number
    }
}

export interface MmuFlowguardStatus {
    active: boolean
    enabled: boolean | number
    encoder_mode?: number
    trigger?: string
    reason?: string
    level?: number
    max_clog?: number
    max_tangle?: number
}

export interface MmuTanglePreventionStatus {
    enabled: boolean
    active: boolean
    boosted: boolean
    threshold: number
    release: number
}

export interface MmuHomingStatus {
    endstops: string[]
    [key: string]: unknown
}

export interface MmuDryingStatus {
    temp: number | null
    time: number | null
    humidity_target: number | null
    start_time: number | null
    end_time: number | null
}

export interface MmuNfcReaderStatus {
    enabled: boolean
    active: boolean
    alive: boolean
    present: boolean
    uid: string | null
}

export interface MmuNfcStatus {
    unit: string
    polling: boolean
    shared: MmuNfcReaderStatus | null
    gates: Record<string, MmuNfcReaderStatus>
}

export interface MmuFanStatus {
    gate: number | null
    name: string
    mode: string
    speed: number
}

export interface MmuFansStatus {
    unit: string
    first_gate: number
    per_gate: boolean
    enabled: boolean
    modes: (number | null)[]
    fans?: MmuFanStatus[]
}

export interface MmuPendingNfcTag {
    uid: string
    unit: number | string | null
    deep_read: boolean
}

export interface MmuPendingTd1 {
    td: number | null
    color: string | null
    scan_time: number
}

/** Status of the `mmu` object. Optional fields are missing in Happy Hare v3 or in v4. */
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
    filament_cut_fragment?: number
    filament_cut_fragment_position?: number | null
    filament_remaining?: number
    filament_remaining_color?: string
    filament_remaining_material?: string
    filament_remaining_temp?: number
    homing?: MmuHomingStatus | null
    config_changes?: Record<string, Record<string, unknown>>
    pending_spool_id: number
    pending_spool_id_timeout?: number | null
    pending_nfc_tag?: MmuPendingNfcTag | null
    pending_td1?: MmuPendingTd1 | null
    ttg_map: number[]
    endless_spool_groups: number[]
    gate_status: number[]
    gate_filament_name: string[]
    gate_material: string[]
    gate_vendor?: string[]
    gate_color: string[]
    gate_temperature: number[]
    gate_spool_id: number[]
    gate_speed_override: number[]
    gate_color_rgb: number[][]
    gate_remaining_weight?: number[]
    gate_initial_weight?: number[]
    gate_td?: (number | null)[]
    gate_td1_color?: string[]
    gate_spool_rfid?: string[]
    nfc?: MmuNfcStatus[]
    td1?: MmuTd1State[]
    slicer_color_rgb: number[][]
    tool_extrusion_multipliers: number[]
    tool_speed_multipliers: number[]
    slicer_tool_map: MmuSlicerToolMap
    action: MmuAction
    has_bypass?: boolean
    sync_drive: boolean
    sync_mode?: number
    sync_feedback_bias_modelled: number | null
    sync_feedback_bias_raw: number | null
    sync_feedback_enabled: boolean | null
    sync_feedback_state: MmuSyncFeedbackState | null
    sync_feedback_flow_rate: number | null
    sync_feedback_flow_rate_calibrated?: number | null
    sync_feedback_rd_correction?: number | null
    flowguard?: MmuFlowguardStatus | null
    tangle_prevention?: MmuTanglePreventionStatus | null
    endless_spool_enabled: number
    print_start_detection: number
    reason_for_pause: string
    pause_hint?: string
    hotend_off_time?: number | null
    idle_timeout_time?: number | null
    spoolman_support: 'off' | 'readonly' | 'push' | 'pull'
    bowden_progress: number
    espooler_active?: MmuEspoolerState
    espooler?: MmuEspoolerState[]
    drying_state: MmuDryingState[]
    drying?: (MmuDryingStatus | null)[]
    fans?: MmuFansStatus[]
    sensors: {
        mmu_entry?: boolean | null
        mmu_exit?: boolean | null
        mmu_shared_exit?: boolean | null
        mmu_pre_gate?: boolean | null
        mmu_gear?: boolean | null
        mmu_gate?: boolean | null
        encoder?: boolean | null
        filament_compression?: boolean | null
        filament_proportional?: boolean | null
        filament_tension?: boolean | null
        extruder?: boolean | null
        toolhead?: boolean | null
    }
    selector?: MmuSelectorStatus
    servo?: 'Up' | 'Down' | 'Move' | 'Unknown'
    grip?: 'Gripped' | 'Released' | 'Unknown'
    encoder?: MmuEncoderStatus | null
}

/** Status of the `mmu_machine` object, the units are available as `unit_<index>` */
export interface MmuMachineStatus {
    num_units: number
    num_gates?: number
    happy_hare_version?: string
    [key: string]: number | string | MmuMachineUnit | undefined
}

export interface MmuMachineUnit {
    name: string
    display_name?: string
    vendor:
        | '3DChameleon'
        | '3MS'
        | 'AngryBeaver'
        | 'BoxTurtle'
        | 'EMU'
        | 'ERCF'
        | 'HappyHare'
        | 'HTLF'
        | 'KMS'
        | 'LowRider'
        | 'MMX'
        | 'MMX6'
        | 'NightOwl'
        | 'Other'
        | 'PicoMMU'
        | 'Prusa'
        | 'QIDI'
        | 'QuattroBox'
        | 'Tradrack'
        | 'VVD'
    version: string
    num_gates: number
    first_gate: number
    selector_type:
        | 'VirtualSelector'
        | 'LinearSelector'
        | 'LinearServoSelector'
        | 'LinearMultiGearSelector'
        | 'LinearMultiGearServoSelector'
        | 'ServoSelector'
        | 'RotarySelector'
        | 'MacroSelector'
        | 'IndexedSelector'
    is_homed?: boolean
    variable_rotation_distances: boolean
    variable_bowden_lengths: boolean
    require_bowden_move: boolean
    filament_always_gripped: boolean
    can_crossload: boolean
    has_bypass: boolean
    multi_gear: boolean
    filament_buffer?: boolean
    environment_sensor?: string
    environment_sensors?: string[]
    filament_heater?: string
    filament_heaters?: string[]
    encoders?: string[]
    fan?: string
    fans?: string[]
    vent_servo?: string
    vent_servos?: string[]
    nfc_reader?: string
    nfc_readers?: (string | null)[]
    td1_device?: string
    td1_devices?: (string | null)[]
}

export type MmuDryingState = '' | 'active' | 'queued' | 'complete' | 'canceled' | 'cancelled'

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
