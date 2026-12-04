import { genTerrainVertices } from "./terrainVertices"
import { getTerrainHeight } from "./terrainHeightmap"
import { getPositions, getIndices, getColors, getTerrainData } from "./terrainMesh"

import type { MeshData, TerrainColors, TerrainData, TerrainIndices, TerrainPositions, TerrainVertices, TerrainVtx, TrackData } from "../../shared/types"

//FUNCTION - genTerrain()
export function genTerrain(random: () => number, trackData: TrackData): TerrainData {
    const terrainVertices: TerrainVertices = genTerrainVertices(random, trackData)

    getTerrainHeight(random, terrainVertices)

    const positions: TerrainPositions = getPositions(terrainVertices)

    const indices: TerrainIndices = getIndices(terrainVertices, trackData)

    const colors : TerrainColors = getColors(terrainVertices, indices, random)

    const terrainData: TerrainData = getTerrainData(positions, indices, colors)
    return terrainData
}