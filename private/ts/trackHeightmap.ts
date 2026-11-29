import * as THREE from "three"
import { createNoise2D } from "simplex-noise"
import type { Centerline, ModeNodes, Mode } from "../../shared/types"

import { config } from "./config"
const cfg = config.track

//FUNCTION - getCenterlineHeight()
export function getCenterlineHeight(
    random: () => number,
    centerline: Centerline
): THREE.Vector3[] {

    const noise = createNoise2D(random)

    const curve = new THREE.CatmullRomCurve3(
        centerline.points.map(point => point.pose),
        true,
        "centripetal",
        0
    )

    let poses = curve.getPoints(cfg.centerline_samples)
    poses.pop()

    //note - Original Heightmap
    poses = poses.map((pose, idx) => {
        const mode = getMode(idx, centerline.modeNodes)
        const currentCfg = cfg[mode].noise_config

        const y = noise(idx / currentCfg.freq, 0) * currentCfg.ampl

        return new THREE.Vector3(pose.x, y, pose.z)
    })
    const originalH = poses.map(p => p.y)

    centerline.modeNodes.points.forEach(point => {

        // Find smoothing interval around the boundary
        let bot = point, top = point

        let dist = 0
        while (dist < cfg.heightmap_smoothness) {
            const next = wrap(bot - 1)
            dist += xzDistance(bot, next)
            bot = next

            if (dist > config.terrain.size.max) return
        }

        dist = 0
        while (dist < cfg.heightmap_smoothness) {
            const next = wrap(top + 1)
            dist += xzDistance(top, next)
            top = next

            if (dist > config.terrain.size.max) return
        }

        const idxArr: number[] = []
        let idx = bot

        do {
            idxArr.push(idx)

            if (idx != top) idx = wrap(idx + 1)
        } while (idx != top)

        const botY = originalH[bot]!
        const topY = originalH[top]!

        const startD = getDerivative(bot)
        const endD = getDerivative(top)

        const distances = [0]

        for (let i = 1; i < idxArr.length; i++) {
            const prev = idxArr[i - 1]!
            const curr = idxArr[i]!

            distances.push(
                distances[i - 1]! + xzDistance(prev, curr)
            )
        }

        const length = distances[distances.length - 1]!

        if (length < 1e-8) return

        for (let i = 0; i < idxArr.length; i++) {
            const t = distances[i]! / length
            const sample = idxArr[i]!

            const y = hermite(
                botY,
                topY,
                startD * length,
                endD * length,
                t
            )

            poses[sample]!.setY(y)
        }
    })

    return poses

    //fun - getMode()
    function getMode(idx: number, modeNodes: ModeNodes): Mode {
        let bot = 0

        while (
            bot < modeNodes.points.length &&
            modeNodes.points[bot + 1]! < idx
        ) {
            bot++
        }

        return modeNodes.modes[bot]!
    }

    //fun - xzDistance()
    function xzDistance(a: number, b: number): number {
        const dx = poses[a]!.x - poses[b]!.x
        const dz = poses[a]!.z - poses[b]!.z
        return Math.sqrt(dx * dx + dz * dz)
    }

    //fun - wrap()
    function wrap(i: number): number {
        return ((i % poses.length) + poses.length) % poses.length
    }

    //fun - getDerivative()
    function getDerivative(idx: number): number {
        const prev = wrap(idx - 1)
        const next = wrap(idx + 1)

        const h0 = xzDistance(prev, idx)
        const h1 = xzDistance(idx, next)

        const y0 = originalH[prev]!
        const y1 = originalH[idx]!
        const y2 = originalH[next]!

        if (h0 < 1e-8 || h1 < 1e-8) return 0

        return (
            -h1 / (h0 * (h0 + h1)) * y0 +
            (h1 - h0) / (h0 * h1) * y1 +
            h0 / (h1 * (h0 + h1)) * y2
        )
    }

    //fun - hermite()
    function hermite(
        y0: number, y1: number,
        m0: number, m1: number,
        t: number
    ): number {

        const t2 = t * t
        const t3 = t2 * t

        return (
            (2 * t3 - 3 * t2 + 1) * y0 +
            (t3 - 2 * t2 + t) * m0 +
            (-2 * t3 + 3 * t2) * y1 +
            (t3 - t2) * m1
        )
    }
}
//!FUNCTION