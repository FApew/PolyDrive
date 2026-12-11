import * as THREE from "three"
import { createNoise2D } from "simplex-noise"
import type { Centerline, Sidelines, TrackData } from "../../shared/types"

import { genTrackCenterline } from "./trackCenterline"
import { getCenterlineHeight } from "./trackHeightmap"
import { getSideLines } from "./trackSidelines"

//FUNCTION - genTrack()
export function genTrack(random: () => number, dimension: number, seed: number): TrackData {

    const centerline: Centerline = genTrackCenterline(seed, dimension)

    centerline.poses = getCenterlineHeight(random, centerline)

    const sidelines: Sidelines = getSideLines(centerline)

    const trackData: TrackData = {
        size: dimension,
        centerlinePoses: centerline.poses,
        sidelines: sidelines,
        modeNodes: centerline.modeNodes
    }

    return trackData
}
//!FUNCTION