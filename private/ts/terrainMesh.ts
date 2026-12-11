import * as THREE from "three"
import Delaunator from "delaunator"
import type { TerrainIndices, TerrainPositions, TerrainVertices, TrackData, TerrainColors, TerrainColorData, TerrainComplex, TerrainVtx } from "../../shared/types"
import { config } from "./config"
import { createNoise2D } from "simplex-noise"

const grass = ["#94d41b", "#8fcc1d", "#98da20", "#91d317"]
export const rock = ["#807b75", "#6c6863", "#817e7b", "#6d6a66"]
export const sand = ["#decfac"]
export const dirt = ["#89603f", "#986d49"]
export const forest = ["#4faa1e", "#53b81c", "#4da81c", "#66b31f"]
export const orange = ["#b6612f", "#c26c0a", "#e36804"]
export const birch = ["#b5f85c", "#b1ee55", "#b3ee66", "#c0ff6d"]
export const blossom = ["#df8a94", "#dea3ae", "#d18b95"]

//fun - getTerrainData()
export function getTerrainComplex(positions: TerrainPositions, indices: TerrainIndices, colorData: TerrainColorData): TerrainComplex {
    return {
        data: {
            inner: {
            positions: positions.inner,
            indices: indices.inner,
            colors: colorData.colors.inner
            },
            outer: {
                positions: positions.outer,
                indices: indices.outer,
                colors: colorData.colors.outer
            }
        },
        slopes: colorData.slopes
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
    const tmpInd: { inner: number[], outer: number[] } = { inner: [], outer: [] }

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

            if (!(terrainVertices[key][triangles[i]!]!.dist > 10)) {
                if (invalidTriangle((a.x + b.x) / 2, (a.z + b.z) / 2, key)) continue
                if (invalidTriangle((b.x + c.x) / 2, (b.z + c.z) / 2, key)) continue
                if (invalidTriangle((c.x + a.x) / 2, (c.z + a.z) / 2, key)) continue
                if (invalidTriangle((a.x + b.x + c.x) / 3, (a.z + b.z + c.z) / 3, key)) continue
            }

            tmpInd[key].push(triangles[i]!, triangles[i+1]!, triangles[i+2]!)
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
            const l2 = dx*dx + dz*dz

            if (l2 > 0) {
                const proj = THREE.MathUtils.clamp(((x - a.x) * dx + (z - a.z) * dz) / l2, 0, 1)

                const clX = a.x + proj * dx
                const clZ = a.z + proj * dz
                const distX = x - clX
                const distZ = z - clZ

                if (distX*distX + distZ*distZ <= 1e-8) return false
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
): TerrainColorData {
    const colors: TerrainColors = {
        inner: new Float32Array(terrainIndices.inner.length * 3),
        outer: new Float32Array(terrainIndices.outer.length * 3)
    }

    const slopes: number[] = []

    const noise = createNoise2D(random)

    for (const key of Object.keys(colors) as Array<keyof TerrainPositions>) {
        const vertices = terrainVertices[key]!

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
            const isRock = slope > config.terrain.slope

            if (isRock) slopes.push(i/3)

            const color = isRock ? 
                getRockColor(random) : 
                getGroundColor(vertices[a]!, random)

            color.toArray(colors[key], i*3)
            color.toArray(colors[key], i*3 + 3)
            color.toArray(colors[key], i*3 + 6)
        }
    }

    return {colors, slopes}

    function getRockColor(random: () => number): THREE.Color {
        const base = new THREE.Color(rock[Math.floor(random() * rock.length)])
        return base
    }

    function getGroundColor(vtx: TerrainVtx, random: () => number): THREE.Color {
        const val = noise(vtx.pose.x / 400, vtx.pose.z / 400)
        const base = new THREE.Color(grass[getRandomIdx(grass)])

        let color
        switch (vtx.mode) {
            case "casual": {
                if (val > 0.2) {
                    color = new THREE.Color(forest[getRandomIdx(forest)])
                } else if (val < -0.4) {
                    color = new THREE.Color(birch[getRandomIdx(birch)])
                } else { color = base }

                break
            }

            case "f1": {
                if (val > -0.3 && vtx.dist < 30) {
                    color = new THREE.Color(sand[getRandomIdx(sand)])
                } else { color = base }

                break
            }

            case "rally": {
                if (val > 0.2 && vtx.dist < 60) {
                    color = new THREE.Color(dirt[getRandomIdx(dirt)])
                } else if (val < -0.5) {
                    color = new THREE.Color(forest[getRandomIdx(forest)])
                } else { color = base }

                break
            }

            case "hillclimb": {
                if (val > 0.6) {
                    color = new THREE.Color(orange[getRandomIdx(orange)])
                } else if (val < -0.3) {
                    color = new THREE.Color(forest[getRandomIdx(forest)])
                } else { color = base }

                break
            }

            case "drift": {
                if (val > 0.6) {
                    color = new THREE.Color(blossom[getRandomIdx(blossom)])
                } else if (val < -0.4) {
                    color = new THREE.Color(birch[getRandomIdx(birch)])
                } else { color = base }

                break
            }

            case "touring": {
                if (val > 0.6) {
                    color = new THREE.Color(forest[getRandomIdx(forest)])
                } else { color = base }

                break
            }

            case "karting": {
                if (val > 0.3 && vtx.dist < 15) {
                    color = new THREE.Color(sand[getRandomIdx(sand)])
                } else { color = base }

                break
            }
            
            default: {
                color = base
            }
        }
        
        return color

        function getRandomIdx(arr: Array<string>): number {
            return Math.floor(arr.length * random())
        }
    }
}