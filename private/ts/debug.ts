import { debugPoints, debugSegments } from "./trackCenterline"
import { debugPivots } from "./trackSidelines"
import type { Debug } from "../../shared/types"

export function getDebugs(): Debug {
    const debug: Debug = {
        trackPoints: debugPoints,
        trackSegments: debugSegments,
        trackPivots: debugPivots
    }

    return debug
}