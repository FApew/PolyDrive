import * as THREE from "three"
import Delaunator from "delaunator"
import type { TerrainData, TerrainIndices, TerrainPositions, TerrainVertices, TrackData, TerrainColors } from "../../shared/types"
import { config } from "./config"

const grassColors = ["#9ce63b", "#9ee03a", "#99e437", "#9ee93b"]
const rockColor = ["#807b75", "#6c6863", "#898581", "#6d6a66"]

//fun - getTerrainData()
export function getTerrainData(positions: TerrainPositions, indices: TerrainIndices, colors: TerrainColors): TerrainData {
    return {
        inner: {
            positions: positions.inner,
            indices: indices.inner,
            colors: colors.inner
        },
        outer: {
            positions: positions.outer,
            indices: indices.outer,
            colors: colors.outer
        }
    }
}

//fun - getPositions
export function getPositions(terrainVertices: TerrainVertices): TerrainPositions {
    const pos: TerrainPositions = {
        inner: new Float32Array(terrainVertices.inner.length * 3),
        outer: new Float32Array(terrainVertices.outer.length * 3)
    }

    for (const key of Object.keys(pos) as Array<keyof TerrainPositions>) {
        const vertices = terrainVertices[key]!

        vertices.forEach((vtx, idx) => {
            const off = idx * 3
            pos[key][off] = vtx.pose.x
            pos[key][off + 1] = vtx.pose.y
            pos[key][off + 2] = vtx.pose.z
        })
    }

    return pos
}

//FUNCTION - getIndice()
export function getIndices(terrainVertices: TerrainVertices, trackData: TrackData): TerrainIndices {
    const tmpInd: { inner: Number[], outer: Number[] } = { inner: [], outer: [] }

    for (const key of Object.keys(tmpInd) as Array<keyof TerrainIndices>) {
        const { triangles } = Delaunator.from(
            terrainVertices[key],
            (vtx) => vtx.pose.x,
            (vtx) => vtx.pose.z
        )

        for (let i = 0; i < triangles.length; i += 3) {
            const [a, b, c] = [
                terrainVertices[key][triangles[i]!]!.pose,
                terrainVertices[key][triangles[i + 1]!]!.pose,
                terrainVertices[key][triangles[i + 2]!]!.pose
            ]

            if (
                !invalidTriangle((a.x + b.x) / 2, (a.z + b.z) / 2, key) &&
                !invalidTriangle((b.x + c.x) / 2, (b.z + c.z) / 2, key) &&
                !invalidTriangle((c.x + a.x) / 2, (c.z + a.z) / 2, key) &&
                !invalidTriangle(
                    (a.x + b.x + c.x) / 3,
                    (a.z + b.z + c.z) / 3,
                    key
                )
            ) {
                tmpInd[key].push(triangles[i]!, triangles[i+1]!, triangles[i+2]!)
            }
        }
    }

    const ind: TerrainIndices = {
        inner: Uint32Array.from(tmpInd.inner),
        outer: Uint32Array.from(tmpInd.outer)
    }

    return ind

    //fun - invalidTriangle()
    function invalidTriangle(x: number, z: number, side: "inner" | "outer"): boolean {
        const boundary = side === "inner" ? trackData.sidelines.right : trackData.sidelines.left
        let inside = false

        for (let i = 0, j = boundary.length - 1; i < boundary.length; j = i++) {
            const a = boundary[j]!
            const b = boundary[i]!
            const dx = b.x - a.x
            const dz = b.z - a.z
            const l2 = Math.pow(dx, 2) + Math.pow(dz, 2)

            if (l2 > 0) {
                const proj = THREE.MathUtils.clamp(((x - a.x) * dx + (z - a.z) * dz) / l2, 0, 1)

                const clX = a.x + proj * dx
                const clZ = a.z + proj * dz
                const distX = x - clX
                const distZ = z - clZ

                if (Math.pow(distX, 2) + Math.pow(distZ, 2) <= 1e-8) return false
            }

            if ((a.z > z) !== (b.z > z) && x < ((b.x - a.x) * (z - a.z)) / (b.z - a.z) + a.x) {
                inside = !inside
            }
        }

        return side == "inner" ? !inside : inside
    }
}
//!FUNCTION

export function getColors(
    terrainVertices: TerrainVertices, 
    terrainIndices: TerrainIndices, 
    random: () => number
): TerrainColors {
    const colors: TerrainColors = {
        inner: new Float32Array(terrainIndices.inner.length * 3),
        outer: new Float32Array(terrainIndices.outer.length * 3)
    }

    for (const key of Object.keys(colors) as Array<keyof TerrainPositions>) {
        const vertices = terrainVertices[key]!
        const rock = new THREE.Color("#777777")
        const grass = new THREE.Color("#4f8a38")

        for (let i = 0; i < terrainIndices[key].length; i += 3) {
            const [a, b, c] = [
                terrainIndices[key][i]!,
                terrainIndices[key][i + 1]!,
                terrainIndices[key][i + 2]!
            ]
            const normal = new THREE.Vector3().crossVectors(
                vertices[b]!.pose.clone().sub(vertices[a]!.pose),
                vertices[c]!.pose.clone().sub(vertices[a]!.pose)
            )

            if (normal.y < 0) normal.negate()
            const slope = Math.atan2(Math.hypot(normal.x, normal.z), normal.y)
            const color = slope > config.terrain.slope ? 
                getRockColor() : 
                getGroundColor(vertices[a]!.pose.x, vertices[a]!.pose.z, random)

            color.toArray(colors[key], i * 3)
            color.toArray(colors[key], i * 3 + 3)
            color.toArray(colors[key], i * 3 + 6)
        }
    }

    return colors

    function getRockColor(): THREE.Color {
        const base = new THREE.Color(rockColor[Math.floor(random() * rockColor.length)])
        return base
    }

    function getGroundColor(x: number, z: number, random: () => number): THREE.Color {
        const base = new THREE.Color(grassColors[Math.floor(random() * grassColors.length)])
        return base
    }
}