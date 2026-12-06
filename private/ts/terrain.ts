import { genTerrainVertices } from "./terrainVertices"
import { getTerrainHeight } from "./terrainHeightmap"
import { getPositions, getIndices, getColors, getTerrainComplex } from "./terrainMesh"

import type { TerrainColorData, TerrainComplex, TerrainIndices, TerrainPositions, TerrainVertices, TrackData } from "../../shared/types"

//FUNCTION - genTerrain()
export function genTerrain(random: () => number, trackData: TrackData): TerrainComplex {
    const terrainVertices: TerrainVertices = genTerrainVertices(random, trackData)

    getTerrainHeight(random, terrainVertices)

    const positions: TerrainPositions = getPositions(terrainVertices)

    const indices: TerrainIndices = getIndices(terrainVertices, trackData)

    const colorData: TerrainColorData = getColors(terrainVertices, indices, random)

    const terrainComplex: TerrainComplex = getTerrainComplex(positions, indices, colorData)

    return terrainComplex
}