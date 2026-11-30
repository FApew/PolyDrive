import { debugPoints, debugSegments } from "./trackCenterline"

import type { Debug } from "../../shared/types"
import { debugPivots } from "./trackSidelines"

export function getDebugs(): Debug {
    const debug: Debug = {
        trackPoints: debugPoints,
        trackSegments: debugSegments,
        trackPivots: debugPivots
    }

    return debug
}