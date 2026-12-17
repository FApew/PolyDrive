import * as THREE from "three"
import type { Range } from "../types"

type NoiseConfig = {freq: number, ampl: number}

type RoadVisualConfig = {
    asphalt_color: number,
    edge_marking_color: number | null,
    center_marking_color: number | null,
    center_dash_length: number,
    center_dash_gap: number
}

type TrackTune = {
    segment_weight: number,
    track_width: number,
    road_visuals: RoadVisualConfig,
    max_anchor_per_segment: number,
    multiple_anchors_chance: number,
    middle_cross_chance: number,
    middle_cross_distance: number,
    anchor_distance: Range,
    curve_angle: Range,
    track_noise: NoiseConfig
    terrain_noise: NoiseConfig
}

type CarModel = {
    wheel_size: number,
    wheel_pos: THREE.Vector3,

    headlights_pos: THREE.Vector3,
    backlights_pos: THREE.Vector3,
    
    default_color: THREE.ColorRepresentation,

    elevation: number
}
 
type CarTune = {
    frictionSlip: number,
    sideFrictionStiffness: number,
    suspensionStiffness: number,
    suspensionCompression: number,
    suspensionRelaxation: number,
    maxSuspensionTravel: number,
    engineForce: number
}

type SettingSlider = {
    type: "slider",
    label: string,
    range: Range,
    step: number,
    default: number
}

type Settings = {
    main_volume: SettingSlider
}

export type GameConfig = {
    game: {
        default_fps: number
        physics_fps: number

        shadow_quality: number

        codes_length: number
        username_length: number
        lobby_max_size: number

        starting_timer: number
    }

    debug: {
        insta_ready: boolean

        show_segments: boolean
        show_points: boolean
        show_centerline: boolean
        show_side_lines: boolean
        show_road_mesh: boolean
        show_road_faces: boolean
        show_terrain_mesh: boolean
        show_terrain_faces: boolean
        show_pivots: boolean
        show_object_points: boolean
        show_object_models: boolean

        camera : { x: number, y: number, z: number, tx: number, ty: number, tz: number }

        camera_follow: boolean

        debug_seed: number
        lock_seed: boolean
    }

    terrain: {
        size: Range
        mesh_main_density: number
        slope: number
    }

    lobby: {
        orbit_constraints: {
            polar_angle: Range
            zoom: Range
        }
    }

    road: {
        marking_width: number
        marking_height: number
        edge_marking_inset: number
        asphalt_roughness: number
        marking_roughness: number
        elevation: number
    }

    car: {
        camera_follow_smoothness: number

        models: {giulia: CarModel, f40: CarModel, targa4s: CarModel}

        tuning: { f1: CarTune }
    }

    track: {
        centerline_samples: number

        turn_size: Range
        turn_smoothness: number

        segments: Range
        max_segment_variation: number
        segment_border: number
        min_sector_length: number
        change_sector_chance: number

        border: number
        center: number

        max_tilt: number
        max_slope: number

        max_tries: number

        casual: TrackTune
        f1: TrackTune
        rally: TrackTune
        touring: TrackTune
        hillclimb: TrackTune
        drift: TrackTune
        karting: TrackTune
    }

    settings: Settings
}