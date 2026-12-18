import * as THREE from "three"

export type Range = {min: number, max: number}

//SECTION - Track

export type Point = {pose: THREE.Vector3, mode: Mode}
export type Segment = {weight: number, mode: Mode}

export type Mode = "casual" | "rally" | "f1" | "touring" | "hillclimb" | "drift" | "karting"
export type ModeNodes = {points: number[], modes: Mode[]}

export type Centerline = {
    points: Point[],
    poses: THREE.Vector3[] | undefined,
    modeNodes: ModeNodes
}

export type Sidelines = {
    left: THREE.Vector3[],
    right: THREE.Vector3[]
}

export type TrackData = {
    size: number
    centerlinePoses: THREE.Vector3[],
    sidelines: Sidelines,
    modeNodes: ModeNodes
}

export type SerializedTrackData = {
    size: number
    centerlinePoses: Float32Array
    sidelines: {left: Float32Array, right: Float32Array}
    modeNodes: ModeNodes
}

//!SECTION

//SECTION - Terrain

export type MeshData = {
    positions: Float32Array
    indices: Uint32Array
    colors: Float32Array
}

export type TerrainData = {
    inner: MeshData,
    outer: MeshData
}

export type TerrainVtx = {
    pose: THREE.Vector3,
    dist: number,
    mode: Mode
}

export type TerrainVertices = {
    inner: TerrainVtx[],
    outer: TerrainVtx[]
}

export type TerrainPositions = {
    inner: Float32Array,
    outer: Float32Array
}

export type TerrainIndices = {
    inner: Uint32Array,
    outer: Uint32Array
}

export type TerrainColors = {
    inner: Float32Array,
    outer: Float32Array
}

//!SECTION

//SECTION - Physiscs & World Generation

export type WorldObjectType = "forest" | "birch" | "orange" | "blossom" | "sand" | "dirt" |"plains"

export type WorldObject = {
    id: number,
    type: string,
    position: THREE.Vector3,
    rotation: number,
    scale: number
}

export type Debug = {
    trackPoints: Point[],
    trackSegments: Segment[],
    trackPivots: {
        pivot: THREE.Vector3, 
        start: number[], 
        end: number[], 
        lr: "left" | "right"
    }[],
    trackNearTurn: {
        l: THREE.Vector3[][],
        r: THREE.Vector3[][]
    }
}

export type WorldManifest = {
    id: string,
    seed: number,

    terrain: TerrainData,
    track: SerializedTrackData,
    objects: Float32Array

    debug: Debug
}

//!SECTION

//SECTION - CarModel & Visuals & Audio

export type CarModelName = "giulia" | "f40" | "targa4s"

export type CarVisuals = {
    model: CarModelName,
    color: THREE.ColorRepresentation
}

//!SECTION

//SECTION - Players & Rooms & Lobby

export type RoomState = "lobby" | "starting" | "running"

export type LobbyPlayer = {
    id: string | undefined,
    username: string,
    ready: boolean,
    carVisuals: CarVisuals,
    throttle: number,
    steer: number,
    lights: boolean
}

export type PlayerChangeType = "color" | "model" | "username" | "ready"

export type DefaultChange = {
    player: LobbyPlayer,
    changeType: PlayerChangeType
}

//!SECTION

//SECTION - UIs

export type SettingsIDs = "main_volume"

export type Volumes = {
    main: number,
    engine: number
}

//!SECTION