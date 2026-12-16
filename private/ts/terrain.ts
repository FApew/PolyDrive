import { genTerrainVertices } from "./terrainVertices"
import { getTerrainHeight } from "./terrainHeightmap"
import { getSerializedPositions, getSerializedIndices, getSerializedColors, getTerrainData } from "./terrainMesh"
import type { TerrainColors, TerrainData, TerrainIndices, TerrainPositions, TerrainVertices, TrackData } from "../../shared/types"

//FUNCTION - genTerrain()
export function genTerrain(random: () => number, trackData: TrackData): TerrainData {
    const terrainVertices: TerrainVertices = genTerrainVertices(random, trackData)

    getTerrainHeight(random, terrainVertices)

    const positions: TerrainPositions = getSerializedPositions(terrainVertices)

    const indices: TerrainIndices = getSerializedIndices(terrainVertices, trackData)

    const colorData: TerrainColors = getSerializedColors(terrainVertices, indices, random)

    const terrainData: TerrainData = getTerrainData(positions, indices, colorData)

    return terrainData
}