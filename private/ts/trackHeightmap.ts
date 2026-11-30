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

    const ZEDONG = 0.6

    //note - Original Heightmap
    const samples: number[] = []
    samples[0] = 0
    for (let i = 1; i < poses.length; i++) {
        samples[i] = samples[i - 1]! + poses[i]!.distanceTo(poses[i - 1]!)
    }
    const circ = samples[poses.length - 1]! + poses[poses.length - 1]!.distanceTo(poses[0]!)

    const rawH: number[] = []
    for (let i = 0; i < poses.length; i++) {
        const mode = getMode(i, centerline.modeNodes)

        const theta = (2 * Math.PI * samples[i]!) / circ
        const r = circ / (2 * Math.PI * cfg[mode].noise_config.freq)   // keeps feature size ≈ freq

        rawH[i] = noise(Math.cos(theta) * r, Math.sin(theta) * r) * cfg[mode].noise_config.ampl
    }

    let targetH = blur(rawH, 40)

    const limH: number[] = []
    let prev = targetH[0]!
    for (let i = 0; i < 2 * poses.length; i++) {
        
        prev += THREE.MathUtils.clamp(targetH[wrap(i)]! - prev, -ZEDONG, ZEDONG)
        if (i >= poses.length) limH[wrap(i)] = prev
    }

    let currentH = blur(limH, 10)

    return poses.map((pose, idx) => new THREE.Vector3(pose.x, currentH[idx]!, pose.z))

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

    //fun - wrap()
    function wrap(i: number): number {
        return ((i % poses.length) + poses.length) % poses.length
    }

    //fun - blur()
    function blur(src: number[], radius: number): number[] {
        const out: number[] = []
        for (let i = 0; i < poses.length; i++) {
            let sum = 0
            for (let k = -radius; k <= radius; k++) sum += src[wrap(i + k)]!
            out[i] = sum / (2 * radius + 1)
        }
        return out
    }
}
//!FUNCTION