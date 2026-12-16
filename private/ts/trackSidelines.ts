import * as THREE from "three"
import type { Centerline, Sidelines, ModeNodes, Mode, Point } from "../../shared/types";

import { config } from "./config"
const cfg = config.track

type Pivot = {pivot: THREE.Vector3, idx: number, lr: "left" | "right"}

type NearTurn = {
    l: THREE.Vector3[][],
    r: THREE.Vector3[][]
}

export let debugPivots: THREE.Vector3[]

//FUNCTION - getSideLines()
export function getSideLines(centerline: Centerline): Sidelines {
    centerline.modeNodes = getSectorNodes(centerline)
    const sidelines: Sidelines = getRawSidelines(centerline, centerline.modeNodes)
    

    const nearTurn: NearTurn = getNearTurn(centerline, sidelines)

    const pivots: Pivot[] = getPivots(nearTurn)
    debugPivots = pivots.map((p) => p.pivot)

    pivots.forEach((pivot) => {
        if (pivot.lr == "left") {
            fixCorner(sidelines.left, nearTurn.l, pivot)
        } else {
            fixCorner(sidelines.right, nearTurn.r, pivot)
        }
    })

    smoothSidelines(sidelines)

    //sidelines.right = sidelines.right.map((p, i) => p.setY(sidelines.left[i]!.y))

    return sidelines

    //fun - getSectorNodes()
    function getSectorNodes(centerline: Centerline): ModeNodes {
        const shiftedModes = [ ...centerline.modeNodes.modes ]
        shiftedModes.unshift(shiftedModes.pop()!)

        const sectorNodes = centerline.modeNodes.points.map((point, idx) => {
            const nextIdx = (idx + 1) % centerline.modeNodes.points.length

            const currMode = shiftedModes[idx]!
            const nextMode = shiftedModes[nextIdx]!

            const offset = Math.round((cfg.centerline_samples / centerline.points!.length) / 2)

            let newIdx
            if (cfg[currMode].track_width < cfg[nextMode].track_width) {
                newIdx = point + offset
            } else {
                newIdx = point - offset
            }

            return (newIdx + cfg.centerline_samples) % cfg.centerline_samples
        })

        const sortIdxs = sectorNodes.map((_, idx) => idx)
        sortIdxs.sort((a, b) => sectorNodes[a]! - sectorNodes[b]!)
        const points = sortIdxs.map(i => sectorNodes[i]!)
        const modes = sortIdxs.map(i => shiftedModes[i]!)

        return {points, modes}
    }

    //fun - getRawSidelines()
    function getRawSidelines(centerline: Centerline, sectorNodes: ModeNodes): Sidelines {
        const sidelines: Sidelines = {
            left: [],
            right: []
        }

        centerline.poses!.forEach((pose, idx, arr) => {
            const mode = getMode(idx, sectorNodes)

            const next = arr[(idx + 1) % arr.length]!
            const prev = arr[(idx - 1 + arr.length) % arr.length]!

            const tan = next.clone().sub(prev).normalize()
            const perp = new THREE.Vector3(
                -tan.z, 
                THREE.MathUtils.clamp(tan.y, -cfg.max_tilt, cfg.max_tilt), 
                tan.x
            ).normalize()

            sidelines.left.push(new THREE.Vector3(
                pose.x - perp.x * cfg[mode].track_width,
                pose.y - perp.y * cfg[mode].track_width,
                pose.z - perp.z * cfg[mode].track_width
            ))

            sidelines.right.push(new THREE.Vector3(
                pose.x + perp.x * cfg[mode].track_width,
                pose.y + perp.y * cfg[mode].track_width,
                pose.z + perp.z * cfg[mode].track_width
            ))
        })

        return sidelines

        //fun - getMode()
        function getMode(idx: number, sectorNodes: ModeNodes): Mode {
            let bot = 0
    
            while (
                idx > sectorNodes.points[bot]!
            ) {
                bot++
            }
    
            return sectorNodes.modes[bot % sectorNodes.modes.length]!
        }
    }

    //fun - getNearTurn()
    function getNearTurn(centerline: Centerline, sidelines: Sidelines): NearTurn {
        const nearTurn: NearTurn = {
            l: Array.from(
                { length: centerline.points.length * 2 },
                () => []
            ),
            r: Array.from(
                { length: centerline.points.length * 2 },
                () => []
            )
        }

        let inTurn = false, prevInTurn = false, turnIdx = 0
        centerline.poses!.forEach((pose, idx) => {
            prevInTurn = inTurn
            inTurn = false

            const turnDist = calcTurnDist(pose, centerline.points)
            if (turnDist > cfg.turn_size.min && turnDist < cfg.turn_size.max) {
                inTurn = true

                nearTurn.l[turnIdx]!.push(sidelines.left[idx]!)
                nearTurn.r[turnIdx]!.push(sidelines.right[idx]!)
            }

            if (!inTurn && prevInTurn) turnIdx++
        })

        return nearTurn

        //fun - calcTurnDist()
        function calcTurnDist(pose: THREE.Vector3, points: Point[]): number {
            const turns: THREE.Vector3[] = points.map((p) => {return p.pose})

            let min = Infinity
            for (let i = 0; i < turns.length; i++) {
                const flatPose = pose.clone().setY(0)
                const flatPoint = turns[i]!.clone().setY(0)

                min = Math.min(min, flatPose.distanceTo(flatPoint))
            }

            return min
        }
    }

    //FUNCTION - getPivots()
    function getPivots(nearTurn: NearTurn): Pivot[] {
        const pivots: Pivot[] = []

        for (let i = 1; i < nearTurn.l.length; i += 2) {
            const nextIdx = (i + 1) % nearTurn.l.length

            if (
                nearTurn.l[i]!.length < 2 ||
                nearTurn.l[nextIdx]!.length < 2 ||
                nearTurn.r[i]!.length < 2 ||
                nearTurn.r[nextIdx]!.length < 2
            ) continue

            const isLeftTurn: boolean = (
                nearTurn.l[i]![0]!.distanceTo(nearTurn.l[i]![1]!) < 
                nearTurn.r[i]![0]!.distanceTo(nearTurn.r[i]![1]!)
            )

            if (isLeftTurn) {
                const leftEntryCurve = genCornerCurve(nearTurn.l[i]!)
                const leftExitCurve = genCornerCurve(nearTurn.l[nextIdx]!)

                const pose = calcOverlap(leftEntryCurve, leftExitCurve)
                if (pose == -1) continue

                pivots.push({
                    pivot: pose, 
                    idx: i,
                    lr: "left"
                })
            } else {
                const rightEntryCurve = genCornerCurve(nearTurn.r[i]!)
                const rightExitCurve = genCornerCurve(nearTurn.r[nextIdx]!)

                const pose = calcOverlap(rightEntryCurve, rightExitCurve)
                if (pose == -1) continue

                pivots.push({
                    pivot: pose, 
                    idx: i,
                    lr: "right"
                })
            }
        }

        return pivots

        //fun - genCornerCurve()
        function genCornerCurve(points: THREE.Vector3[]): THREE.CatmullRomCurve3 {
            return  new THREE.CatmullRomCurve3(
                points,
                false,
                "centripetal",
                0
            )
        }

        //fun - calcOverlap()
        function calcOverlap(c1: THREE.CatmullRomCurve3, c2: THREE.CatmullRomCurve3): THREE.Vector3 | -1 {
            let p1 = c1.getPoints(Math.floor(cfg.centerline_samples / 100))
            let p2 = c2.getPoints(Math.floor(cfg.centerline_samples / 100))

            p1 = p1.map((p) => { return p.clone().setY(0)})
            p2 = p2.map((p) => { return p.clone().setY(0)})

            const avgP1: THREE.Vector3 = new THREE.Vector3(0, 0, 0)
            const avgP2: THREE.Vector3 = new THREE.Vector3(0, 0, 0)
            const avgT1: THREE.Vector3 = new THREE.Vector3(0, 0, 0)
            const avgT2: THREE.Vector3 = new THREE.Vector3(0, 0, 0)

            p1.forEach((p, idx, arr) => {
                avgP1.add(p)

                const next = arr[Math.min(idx + 1, arr.length - 1)]!
                const prev = arr[Math.max(idx - 1, 0)]!

                const tan = next.clone().sub(prev).normalize()
                avgT1.add(tan)
            })

            p2.forEach((p, idx, arr) => {
                avgP2.add(p)

                const next = arr[Math.min(idx + 1, arr.length - 1)]!
                const prev = arr[Math.max(idx - 1, 0)]!

                const tan = next.clone().sub(prev).normalize()
                avgT2.add(tan)
            })

            avgP1.set(avgP1.x / p1.length, 0, avgP1.z / p1.length)
            avgP2.set(avgP2.x / p2.length, 0, avgP2.z / p2.length)
            avgT1.normalize()
            avgT2.normalize()

            if (THREE.MathUtils.radToDeg(avgT1.angleTo(avgT2)) < 25) return -1

            return getIntersection(avgP1, avgP2, avgT1, avgT2)

            //fun - getIntersection()
            function getIntersection(p1: THREE.Vector3, p2: THREE.Vector3, t1: THREE.Vector3, t2: THREE.Vector3): THREE.Vector3 {
                //solve p1 + X*t1 = p2 + Y*v2
                const den = t1.x * t2.z - t1.z * t2.x
                const dx = p2.x - p1.x
                const dz = p2.z - p1.z

                const X = (dx * t2.z - dz * t2.x) / den

                return new THREE.Vector3(
                    p1.x + X * t1.x,
                    0,
                    p1.z + X * t1.z
                )
            }
        }
    }
    //!FUNCTION

    //FUNCTION - fixCorner()
    function fixCorner(
        sidePoints: THREE.Vector3[],
        nearTurnPoints: THREE.Vector3[][], 
        pivot: Pivot
    ): void {
        const nextIdx = (pivot.idx + 1) % nearTurnPoints.length

        const firstOuterPoint = nearTurnPoints[pivot.idx]![0]!
        const firstInnerPoint = nearTurnPoints[pivot.idx]![nearTurnPoints[pivot.idx]!.length - 1]!

        const lastOuterPoint = nearTurnPoints[nextIdx]![nearTurnPoints[nextIdx]!.length - 1]!
        const lastInnerPoint = nearTurnPoints[nextIdx]![0]!

        const outerStartIdx = sidePoints.indexOf(firstOuterPoint)
        const innerStartIdx = sidePoints.indexOf(firstInnerPoint)
        
        const outerEndIdx = sidePoints.indexOf(lastOuterPoint)
        const innerEndIdx = sidePoints.indexOf(lastInnerPoint)

        const avgY = (firstOuterPoint.y + lastOuterPoint.y) / 2

        const off = nextIdx == 0 ? Math.floor(cfg.centerline_samples / 2) : 0
        const offset = (i: number): number => {
            return (i + off) % sidePoints.length
        }

        snapToPivot(
            sidePoints,
            innerStartIdx, innerEndIdx,
            pivot.pivot.clone().setY(avgY), 
            offset
        )

        curveSide(
            sidePoints,
            outerStartIdx, outerEndIdx,
            innerStartIdx, innerEndIdx,
            pivot.pivot.clone().setY(avgY), 
            offset
        )

        smoothSlope(
            sidePoints,
            outerStartIdx, outerEndIdx,
            innerStartIdx, innerEndIdx,
            pivot.pivot.clone().setY(avgY), 
            offset
        )

        //fun - snapToPivot()
        function snapToPivot(
            sidePoints: THREE.Vector3[],
            innerStartIdx: number, 
            innerEndIdx: number,
            pivot: THREE.Vector3, 
            offset: (i: number) => number
        ): void {
            for (let i = offset(innerStartIdx + 1); i <= offset(innerEndIdx - 1); i++) {
                sidePoints[offset(i)]!.copy(pivot)
                sidePoints[offset(i)]!.y = avgY
            }
        }

        //fun - curveSide()
        function curveSide(
            sidePoints: THREE.Vector3[],
            outerStartIdx: number,
            outerEndIdx: number,
            innerStartIdx: number,
            innerEndIdx: number,
            pivot: THREE.Vector3,
            offset: (i: number) => number
        ): void {
            let entryPoints: THREE.Vector3[]
            let exitPoints: THREE.Vector3[]

            const farOuterStartIdx = outerStartIdx - cfg.turn_smoothness
            const farOuterEndIdx = outerEndIdx + cfg.turn_smoothness + 1

            entryPoints = sidePoints.slice(farOuterStartIdx, outerStartIdx - 1)
            entryPoints = entryPoints.filter((_, idx) => { return idx % 2 == 0 })

            exitPoints = sidePoints.slice(outerEndIdx + 2, farOuterEndIdx + 1)
            exitPoints = exitPoints.filter((_, idx) => { return idx % 2 == 0 })

            let turnPoints: THREE.Vector3[] = [ ...entryPoints ]
            turnPoints = turnPoints.concat(pivot)
            turnPoints = turnPoints.concat(exitPoints)
            turnPoints = turnPoints.map((p) => p.clone())

            const curve = new THREE.CatmullRomCurve3(
                turnPoints,
                false,
                "centripetal",
                0
            )

            const curvePoints = curve.getPoints(Math.floor(cfg.centerline_samples / 2))
            const midPoint = {idx: -1, dist: Infinity}

            for (let i = 0; i < curvePoints.length; i++) {
                const dist = pivot.distanceTo(curvePoints[i]!)

                if (dist < midPoint.dist) {
                    midPoint.idx = i
                    midPoint.dist = dist
                }
            }

            for (let i = offset(farOuterStartIdx); i < offset(farOuterEndIdx); i++) {

                if (i <= offset(innerStartIdx)) {
                    const num = offset(offset(i) - offset(farOuterStartIdx))
                    const den = offset(innerStartIdx) - offset(farOuterStartIdx) + 1

                    const curveIdx = Math.round(
                        midPoint.idx * (1 - Math.pow(1 - num / den, 2))
                    )

                    sidePoints[offset(i)]!.setX(curvePoints[curveIdx]!.x)
                    sidePoints[offset(i)]!.setZ(curvePoints[curveIdx]!.z)
                } else if (i >= offset(innerEndIdx)) {
                    const num = offset(offset(i + 1) - offset(innerEndIdx) + 1)
                    const den = offset(farOuterEndIdx) - offset(innerEndIdx) + 1

                    const curveIdx = Math.round(
                        midPoint.idx * (Math.pow(num / den, 2) + 1)
                    )

                    sidePoints[offset(i)]!.setX(curvePoints[curveIdx]!.x)
                    sidePoints[offset(i)]!.setZ(curvePoints[curveIdx]!.z)
                }
            }
        }

        //fun - smoothSlope()
        function smoothSlope(
            sidePoints: THREE.Vector3[],
            outerStartIdx: number,
            outerEndIdx: number,
            innerStartIdx: number,
            innerEndIdx: number,
            pivot: THREE.Vector3,
            offset: (i: number) => number
        ): void {

            const farOuterStartIdx = outerStartIdx - cfg.turn_smoothness
            const farOuterEndIdx = outerEndIdx + cfg.turn_smoothness + 1
            
            const startDY = pivot.y - sidePoints[innerStartIdx]!.y
            const endDY = sidePoints[innerEndIdx]!.y - pivot.y

            for (let i = offset(farOuterStartIdx); i < offset(farOuterEndIdx); i++) {
                if (i <= offset(innerStartIdx)) {
                    const t = (i - offset(farOuterStartIdx)) / (offset(innerStartIdx) - offset(farOuterStartIdx) + 1)
                    sidePoints[offset(i)]!.y += startDY * t
                } else if (i >= offset(innerEndIdx)) {
                    const t = 1 - (i - offset(innerEndIdx)) / (offset(farOuterEndIdx) - offset(innerEndIdx) + 1)
                    sidePoints[offset(i)]!.y -= endDY * t
                }
            }
        }
    }
    //!FUNCTION

    //fun - smoothSidelines()
    function smoothSidelines(sidelines: Sidelines): void {
        const passes = 8
        const strength = 0.5

        for (const sidePoints of [sidelines.left, sidelines.right]) {
            if (sidePoints.length < 3) continue

            for (let pass = 0; pass < passes; pass++) {
                const smoothed = sidePoints.map((point, idx, points) => {
                    const prev = points[(idx - 1 + points.length) % points.length]!
                    const next = points[(idx + 1) % points.length]!
                    const neighborAverage = prev.clone().add(next).multiplyScalar(0.5)

                    return point.clone().lerp(neighborAverage, strength)
                })

                sidePoints.forEach((point, idx) => point.copy(smoothed[idx]!))
            }
        }
    }
}
//!FUNCTION