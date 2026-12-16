import RAPIER from "@dimforge/rapier3d-compat"
import alea from "alea"
import { genTrack } from "./track"
import { genTerrain } from "./terrain"
import { genObjects } from "./objects"
import { getDebugs } from "./debug"
import type { Debug, SerializedTrackData, TerrainData, TrackData, WorldManifest, WorldObject } from "../../shared/types"

import { config } from "./config"

const types = ["forest", "birch", "orange", "blossom", "dirt", "sand", "plains"]

const RoomWorldRecord: Record<string, RoomWorld> = {}

export async function initializePhysics(): Promise<void> {
    await RAPIER.init()
}

//CLASS - RoomWorld
class RoomWorld {
    id: string
    seed: number

    world: RAPIER.World
    dimension: number

    debug: Debug

    random: () => number

    terrain: TerrainData
    track: TrackData
    objects: WorldObject[]

    //fun - constructor()
    constructor(id: string, seed: number) {
        this.id = id
        this.seed = seed

        this.world = new RAPIER.World({x: 0, y: -9.807, z: 0})
        this.world.timestep = 1 / config.game.physics_fps

        this.random = alea(seed)

        this.dimension = Math.round(this.random() * (config.terrain.size.max - config.terrain.size.min) + config.terrain.size.min)

        this.track = genTrack(this.random, this.dimension, seed)
        
        this.terrain = genTerrain(this.random, this.track)

        this.objects = genObjects(this.random, this.terrain, this.track)

        this.debug = getDebugs()
    }

    dispose(): void {
        this.world.free()
    }
}
//!CLASS

//fun - createWorld()
export function createWorld(id: string, seed: number): WorldManifest {
    const roomWorld = new RoomWorld(id, seed)
    RoomWorldRecord[id] = roomWorld

    const manifest: WorldManifest = {
        id, seed,
        terrain: roomWorld.terrain,
        track: serializeTrack(roomWorld.track),
        objects: serializeObjects(roomWorld.objects),
        debug: roomWorld.debug
    }

    return manifest
}

//fun - destroyWorld()
export function destroyWorld(id: string): void {
    const roomWorld = RoomWorldRecord[id]
    if (!roomWorld) return

    roomWorld.dispose()
    delete RoomWorldRecord[id]
}

//fun - serializeTrack()
function serializeTrack(trackData: TrackData): SerializedTrackData {
    const data: SerializedTrackData = {
        size: trackData.size,
        centerlinePoses: new Float32Array(trackData.centerlinePoses.length * 3),
        sidelines: {
            left: new Float32Array(trackData.sidelines.left.length * 3),
            right: new Float32Array(trackData.sidelines.right.length * 3),
        },
        modeNodes: trackData.modeNodes
    }

    for (let i = 0; i < trackData.centerlinePoses.length; i++) {
        const pose = trackData.centerlinePoses[i]!
        const idx = i*3

        data.centerlinePoses[idx] = pose.x
        data.centerlinePoses[idx + 1] = pose.y
        data.centerlinePoses[idx + 2] = pose.z
    }

    for (let i = 0; i < trackData.sidelines.left.length; i++) {
        const pose = trackData.sidelines.left[i]!
        const idx = i*3

        data.sidelines.left[idx] = pose.x
        data.sidelines.left[idx + 1] = pose.y
        data.sidelines.left[idx + 2] = pose.z
    }

    for (let i = 0; i < trackData.sidelines.right.length; i++) {
        const pose = trackData.sidelines.right[i]!
        const idx = i*3

        data.sidelines.right[idx] = pose.x
        data.sidelines.right[idx + 1] = pose.y
        data.sidelines.right[idx + 2] = pose.z
    }

    return data
}

//fun - serializeObjects()
function serializeObjects(objects: WorldObject[]): Float32Array {
    const data = new Float32Array(objects.length * 8)

    for (let i = 0; i < objects.length; i++) {
        const obj = objects[i]!
        const idx = i*8

        data[idx] = obj.id
        data[idx + 1] = types.indexOf(obj.type.slice(0, obj.type.length - 1))
        data[idx + 2] = parseFloat(obj.type[obj.type.length - 1]!)
        data[idx + 3] = obj.position.x
        data[idx + 4] = obj.position.y
        data[idx + 5] = obj.position.z
        data[idx + 6] = obj.rotation
        data[idx + 7] = obj.scale
    }

    return data
}