import { debugPoints, debugSegments } from "./trackCenterline"
import { debugNearTurn, debugPivots } from "./trackSidelines"
import type { Debug } from "../../shared/types"

export function getDebugs(): Debug {
    const debug: Debug = {
        trackPoints: debugPoints,
        trackSegments: debugSegments,
        trackPivots: debugPivots,
        trackNearTurn: debugNearTurn
    }

    return debug
}