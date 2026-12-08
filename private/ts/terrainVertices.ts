import * as THREE from "three"

import type { TrackData, TerrainVertices, ModeNodes, Mode, TerrainVtx } from "../../shared/types"

import { config } from "./config"
import { min } from "three/tsl"
const cfg = config.terrain

//FUNCTION - genTerrainVertices()
export function genTerrainVertices(random: () => number, trackData: TrackData): TerrainVertices {
    
    const vertices = genVertices(trackData.size)

    const terrainVertices: TerrainVertices = divideVertices(vertices, trackData)

    return terrainVertices

    //fun - genVertices
    function genVertices(dim: number): TerrainVtx[] {
        const l = Math.floor(dim * cfg.mesh_main_density) * 32

        const vertices: TerrainVtx[] = []

        const k = 1 / (3*l) * dim
        for (let i = 0; i <= l; i++) {
            for (let j = 0; j <= l; j++) {
                const x = (i / l) * dim - dim/2
                const z = (j / l) * dim - dim/2

                let minDist = Infinity, minIdx = 0
                trackData.centerlinePoses.forEach((p, idx) => {
                    const dx = x - p.x
                    const dz = z - p.z
                    const dist2 = dx*dx + dz*dz
                    if (dist2 < minDist) {
                        minDist = dist2
                        minIdx = idx
                    }
                })

                minDist = Math.sqrt(minDist)
                const y = trackData.centerlinePoses[minIdx]!.y

                let s = 1

                if (minDist > 15 && minDist <= 30) s = 2
                if (minDist > 30 && minDist <= 70) s = 4
                if (minDist > 70 && minDist <= 150) s = 8
                if (minDist > 150 && minDist <= 300) s = 16
                if (minDist > 300) s = 32

                if (i % s != 0 || j % s != 0) continue

                const v = new THREE.Vector3(x, y, z)

                if (i != 0 && j != 0 && i != l && j != l) {
                    v.x += random()*k*s
                    v.z += random()*k*s
                }

                const mode = getMode(minIdx, trackData.modeNodes)
                if (minDist < config.track[mode].track_width * 2) continue
                
                const vtx: TerrainVtx = {
                    pose: v,
                    dist: minDist,
                    mode: mode
                }
                
                vertices.push(vtx)
            }
        }

        return vertices
    }

    //fun - divideVertices()
    function divideVertices(vertices: TerrainVtx[], trackData: TrackData): TerrainVertices {
        const terrainVertices: TerrainVertices = {
            inner: [],
            outer: []
        }

        for (let i = vertices.length - 1; i >= 0; i--) {
            let minLeft = Infinity, minRight = Infinity

            trackData.sidelines.left.forEach((p) => {
                const dx =  vertices[i]!.pose.x - p.x
                const dz = vertices[i]!.pose.z - p.z
                const dist2 = dx*dx + dz*dz
                if (dist2 < minLeft) minLeft = dist2
            })

            trackData.sidelines.right.forEach((p) => {
                const dx =  vertices[i]!.pose.x - p.x
                const dz = vertices[i]!.pose.z - p.z
                const dist2 = dx*dx + dz*dz
                if (dist2 < minRight) minRight = dist2
            })

            if (minLeft < minRight) {
                terrainVertices.outer.push(vertices.pop()!)
            } else {
                terrainVertices.inner.push(vertices.pop()!)
            }
        }

        const leftOuterVertices: TerrainVtx[] = []
        trackData.sidelines.left.forEach((vtx, idx) => {

            const mode = getMode(idx, trackData.modeNodes)

            const innerVtx: TerrainVtx = {
                pose: vtx.clone(),
                dist: -2,
                mode
            }
            terrainVertices.outer.push(innerVtx)
            
            const v = vtx.clone().sub(trackData.centerlinePoses[idx]!)
            const newPose = vtx.clone().add(v.multiplyScalar(0.2))

            if (idx != 0 && newPose.distanceTo(leftOuterVertices[leftOuterVertices.length - 1]!.pose) < 5) return

            const outerVtx: TerrainVtx = {
                pose: newPose,
                dist: -1,
                mode
            }
            leftOuterVertices.push(outerVtx)
        })
        terrainVertices.outer = terrainVertices.outer.concat(leftOuterVertices)

        const rightOuterVertices: TerrainVtx[] = []
        trackData.sidelines.right.forEach((vtx, idx) => {

            const mode = getMode(idx, trackData.modeNodes)

            const innerVtx: TerrainVtx = {
                pose: vtx.clone(),
                dist: -2,
                mode
            }
            terrainVertices.inner.push(innerVtx)
            
            const v = vtx.clone().sub(trackData.centerlinePoses[idx]!)
            const newPose = vtx.clone().add(v.multiplyScalar(0.2))

            if (idx != 0 && newPose.distanceTo(rightOuterVertices[rightOuterVertices.length - 1]!.pose) < 5) return

            const outerVtx: TerrainVtx = {
                pose: newPose,
                dist: -1,
                mode
            }
            rightOuterVertices.push(outerVtx)
        })
        terrainVertices.inner = terrainVertices.inner.concat(rightOuterVertices)

        return terrainVertices
    }

    //fun - getMode()
    function getMode(idx: number, modeNodes: ModeNodes): Mode {
        let bot = 0

        while (bot < modeNodes.points.length && idx > modeNodes.points[bot]!) {
            bot++
        }

        return modeNodes.modes[bot % modeNodes.modes.length]!
    }
}

