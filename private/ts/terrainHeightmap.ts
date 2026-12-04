import { createNoise2D } from "simplex-noise"

import type { TerrainVertices } from "../../shared/types"
import { config } from "./config"

export function getTerrainHeight(random: () => number, terrainVertices: TerrainVertices): void {
    const noise = createNoise2D(random)

    for (const key of Object.keys(terrainVertices) as Array<keyof TerrainVertices>) {
        const vertices = terrainVertices[key]

        for (let i = 0; i < vertices.length; i++) {
            const vtx = vertices[i]!
            if (vtx.dist < 0) continue

            const cfg = config.track[vtx.mode].terrain_noise

            let hillNoise = noise(vtx.pose.x / cfg.freq, vtx.pose.z / cfg.freq) * cfg.ampl
            hillNoise = Math.max(-20, hillNoise)

            const h = vtx.pose.y + hillNoise// + backNoise

            if (vtx.dist < 100) {
                const t = (vtx.dist / 100) ** 2
                vtx.pose.setY(vtx.pose.y * (1-t) + h*t)
            } else {
                vtx.pose.setY(h)
            }
        }

        blur(vertices, 15)

        for (let i = 0; i < vertices.length; i++) {
            const vtx = vertices[i]!

            if (vtx.dist < -1) continue
            vtx.pose.y -= 0.2
            if (vtx.dist < 0) continue

            const cfg = config.track[vtx.mode].terrain_noise

            let s = 1

            if (vtx.dist > 15 && vtx.dist <= 30) s = 2
            if (vtx.dist > 30 && vtx.dist <= 70) s = 4
            if (vtx.dist > 70 && vtx.dist <= 150) s = 8
            if (vtx.dist > 150 && vtx.dist <= 300) s = 16
            if (vtx.dist > 300) s = 32

            const backNoise = noise(vtx.pose.x, vtx.pose.z) * s * 0.5

            const h = vtx.pose.y + backNoise - 0.5
            vtx.pose.setY(h)
        }
    }

    function blur( vertices: TerrainVertices[keyof TerrainVertices], r: number): void {
        const cells = new Map<string, number[]>()

        for (let i = 0; i < vertices.length; i++) {
            const cellX = Math.floor(vertices[i]!.pose.x / r)
            const cellZ = Math.floor(vertices[i]!.pose.z / r)

            const key = `${cellX},${cellZ}`
            const cell = cells.get(key)

            if (cell) {
                cell.push(i)
            } else {
                cells.set(key, [i])
            }
        }

        vertices.forEach((vtx) => {
            if (vtx.dist < 0) return
            
            const x = Math.floor(vtx.pose.x / r)
            const z = Math.floor(vtx.pose.z / r)
            let sum = 0
            let o = 0

            for (let i = x - 1; i <= x + 1; i++) {
                for (let j = z - 1; j <= z + 1; j++) {
                    for (const k of cells.get(`${i},${j}`) ?? []) {
                        const dx = vertices[k]!.pose.x - vtx.pose.x
                        const dz = vertices[k]!.pose.z - vtx.pose.z

                        if (dx * dx + dz * dz > Math.pow(r, 2)) continue
                        sum += vertices[k]!.pose.y
                        o++
                    }
                }
            }

            
            vtx.pose.setY(sum / o) 
        })
    }
}