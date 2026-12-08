import * as THREE from "three"

import type { TerrainData, TrackData, WorldObject, WorldObjectType } from "../../shared/types"
import { config } from "./config"
import { createGroundRaycaster } from "./objectsRaycaster"

import { grass, forest, birch, orange, blossom } from "./terrainMesh"

export function genObjects(random: () => number, terrainData: TerrainData, trackData: TrackData): WorldObject[] {
    const n = Math.round(200 * trackData.size / config.terrain.size.max)
    const objects: WorldObject[] = []
    const getGroundSample = createGroundRaycaster(terrainData)

    const k = 1 / (3*n) * trackData.size
    for (let i = 1; i < n; i++) {
        for (let j = 1; j < n; j++) {
            if (random() < 0.05) continue

            let x = (i / n) * trackData.size - trackData.size/2
            x +=random()*k

            let z = (j / n) * trackData.size - trackData.size/2
            z += random()*k

            const ground = getGroundSample(x, z)
            if (ground === undefined) continue

            const color = `#${ground.color.getHexString()}`

            if (grass.includes(color) && random() > 0.05) continue

            const v = new THREE.Vector3(x, ground.height, z)

            let type: WorldObjectType

            if (forest.includes(color)) type = "forest"
            else if (birch.includes(color)) type = "birch"
            else if (orange.includes(color)) type = "orange"
            else if (blossom.includes(color)) type = "blossom"
            else type = "plains"

            type += Math.round(random()*2)

            const obj: WorldObject = {
                id: i*n + j,
                type,
                position: v,
                rotation: random() * 2 * Math.PI,
                scale: 1
            }
            objects.push(obj)
        }
    }

    return objects
}