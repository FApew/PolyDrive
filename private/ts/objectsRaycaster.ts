import * as THREE from "three"
import { config } from "./config"

import type { TerrainData } from "../../shared/types"

export type GroundSample = {
    height: number,
    color: THREE.Color
}

export function createGroundRaycaster(terrain: TerrainData): (x: number, z: number) => GroundSample | undefined {
    const cs = 128
    const trianglesByCell = new Map<string, {positions: number[], colors: number[]}>()

    let minY = Infinity
    let maxY = -Infinity

    for (const mesh of [terrain.inner, terrain.outer]) {
        const { positions, indices } = mesh

        for (let i = 0; i < indices.length; i += 3) {
            const a = indices[i]! * 3
            const b = indices[i + 1]! * 3
            const c = indices[i + 2]! * 3

            const ax = positions[a]!, ay = positions[a + 1]!, az = positions[a + 2]!
            const bx = positions[b]!, by = positions[b + 1]!, bz = positions[b + 2]!
            const cx = positions[c]!, cy = positions[c + 1]!, cz = positions[c + 2]!

            const minCellX = Math.floor(Math.min(ax, bx, cx) / cs)
            const maxCellX = Math.floor(Math.max(ax, bx, cx) / cs)

            const minCellZ = Math.floor(Math.min(az, bz, cz) / cs)
            const maxCellZ = Math.floor(Math.max(az, bz, cz) / cs)

            const triangle = [ax, ay, az, bx, by, bz, cx, cy, cz]

            const colorOffset = i * 3
            const color = [
                mesh.colors[colorOffset]!, mesh.colors[colorOffset + 1]!, mesh.colors[colorOffset + 2]!
            ]
            const triangleColors = [...color, ...color, ...color]

            minY = Math.min(minY, ay, by, cy)
            maxY = Math.max(maxY, ay, by, cy)

            for (let cellX = minCellX; cellX <= maxCellX; cellX++) {
                for (let cellZ = minCellZ; cellZ <= maxCellZ; cellZ++) {
                    const key = `${cellX},${cellZ}`
                    const cell = trianglesByCell.get(key)
                    if (cell) {
                        cell.positions.push(...triangle)
                        cell.colors.push(...triangleColors)
                    } else {
                        trianglesByCell.set(key, {
                            positions: triangle.slice(),
                            colors: triangleColors.slice()
                        })
                    }
                }
            }
        }
    }

    const material = new THREE.MeshBasicMaterial({ side: THREE.DoubleSide })
    const cells = new Map<string, THREE.Mesh>()
    for (const [key, cell] of trianglesByCell) {
        const geometry = new THREE.BufferGeometry()
        geometry.setAttribute("position", new THREE.Float32BufferAttribute(cell.positions, 3))
        geometry.setAttribute("color", new THREE.Float32BufferAttribute(cell.colors, 3))
        geometry.computeBoundingSphere()
        cells.set(key, new THREE.Mesh(geometry, material))
    }

    const raycaster = new THREE.Raycaster()
    raycaster.far = maxY - minY + 2
    const rayOrigin = new THREE.Vector3()
    const rayDirection = new THREE.Vector3(0, -1, 0)
    const intersections: THREE.Intersection[] = []

    return (x: number, z: number): GroundSample | undefined => {
        const key = `${Math.floor(x / cs)},${Math.floor(z / cs)}`
        const cell = cells.get(key)
        if (!cell) return undefined

        rayOrigin.set(x, maxY + 1, z)
        raycaster.set(rayOrigin, rayDirection)
        intersections.length = 0
        raycaster.intersectObject(cell, false, intersections)

        for (const intersection of intersections) {
            const normal = intersection.face?.normal
            const faceIndex = intersection.faceIndex
            const colors = cell.geometry.getAttribute("color")
            if (!normal || faceIndex === undefined || !colors) continue

            const slope = Math.atan2(Math.hypot(normal.x, normal.z), Math.abs(normal.y))
            if (slope <= config.terrain.slope) {
                const colorIndex = faceIndex! * 3
                const color = new THREE.Color()
                color.r = colors.getX(colorIndex)
                color.g = colors.getY(colorIndex)
                color.b = colors.getZ(colorIndex)

                return {height: intersection.point.y, color}
            }
        }

        return undefined
    }
}