import { createNoise2D } from "simplex-noise"
import alea from "alea"

import type { TerrainData, TrackData } from "../../shared/types"

import { config } from "./config"

export function genTerrain(random: () => number, trackData: TrackData): TerrainData {

    const terrainData: TerrainData = {
        positions: undefined,
        indices: undefined,
        colors: undefined
    }

    return terrainData
}