import * as THREE from "three"
import { createNoise2D } from "simplex-noise"
import type { TrackData } from "../../shared/types"

import { config } from "./config"
import { genTrackCenterline } from "./trackCenterline"
import { getCenterlineHeight } from "./trackHeightmap"
const cfg = config.track

//FUNCTION - genTrack()
export function genTrack(random: () => number, dimension: number, seed: number): TrackData {

    const centerline = genTrackCenterline(seed, dimension)

    centerline.poses = getCenterlineHeight(random, centerline)

    const trackData: TrackData = {
        poses: centerline.poses,
        modeNodes: centerline.modeNodes
    }

    return trackData
}
//!FUNCTION