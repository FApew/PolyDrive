import * as THREE from "three"
import type { Debug, Point, Segment, Sidelines, WorldObject } from "../../shared/types"

import { config } from "../../shared/YAMLConfigs"

//debugFun - debugShowSegments()
export function debugShowSegments(segments: Segment[], dim: number, scene: THREE.Scene): void {
    const m = new THREE.LineBasicMaterial({ color: 0x0000ff })
    
    segments.forEach((point, idx) => {
        const g = new THREE.BufferGeometry().setFromPoints(
            [new THREE.Vector3(
                dim*Math.cos(point.weight) / 2 * config.track.center, 
                0,
                dim*Math.sin(point.weight) / 2 * config.track.center
            ), 
            new THREE.Vector3(
                dim*Math.cos(point.weight) / 2 * (1 - config.track.border), 
                0, 
                dim*Math.sin(point.weight) / 2 * (1 - config.track.border)
            )]
        )
        let color = 0xffffff
        if (idx != 0) {
            const COLORLIST = [0x9ad24b, 0xff1e00, 0xcd7823, 0x11bddf, 0x95d0cc, 0xffdb4d, 0xff7a66]
            const MODES = ["casual", "f1", "rally", "touring", "hillclimb", "drift", "karting"]
            color = COLORLIST[MODES.indexOf(point.mode)]!
        }
        const m = new THREE.MeshBasicMaterial({ color })

        const line = new THREE.Line(g, m)
        scene.add(line)

        const g1 = new THREE.BoxGeometry(10, 10, 10)
        
        const cube = new THREE.Mesh(g1, m)
        cube.position.set(
            dim*Math.cos(point.weight) / 2 * (1 - config.track.border), 
            0, 
            dim*Math.sin(point.weight) / 2 * (1 - config.track.border)
        )
        
        scene.add(cube)
    })

    const g1 = new THREE.BufferGeometry().setFromPoints(
        new THREE.EllipseCurve(
            0, 0,
            dim / 2 * config.track.center, dim / 2 * config.track.center
        ).getPoints(100)
    )
    const line1 = new THREE.LineLoop(g1, m)
    line1.position.y = 0
    line1.rotateX(Math.PI / 2)
    scene.add(line1)

    const g2 = new THREE.BufferGeometry().setFromPoints(
        new THREE.EllipseCurve(
            0, 0,
            dim / 2 * (1 - config.track.border), dim / 2 * (1 - config.track.border)
        ).getPoints(100)
    )
    const line2 = new THREE.LineLoop(g2, m)
    line2.position.y = 0
    line2.rotateX(Math.PI / 2)
    scene.add(line2)
}

//debugFun - debugShowPoints()
export function debugShowPoints(points: Point[], centerline: THREE.Vector3[], scene: THREE.Scene): void {
    points.forEach((point, idx, arr) => {
        const g = new THREE.BoxGeometry(5, 5, 5)

        const t = (idx - 1) / (arr.length - 1)
        let color = new THREE.Color().setHSL(t, 1, 0.5)
        if (idx == 0) color.setHex(0xffffff)

        const m = new THREE.MeshBasicMaterial({ color })
        const cube = new THREE.Mesh(g, m)

        const y = config.debug.show_centerline ? getClosestY(point.pose, centerline) : 0

        cube.position.set(point.pose.x, y, point.pose.z)
        scene.add(cube)
    })
}

//debugFun - debugShowCenterline()
export function debugShowCenterline(poses: THREE.Vector3[], scene: THREE.Scene): void {

    const geometry = new THREE.BufferGeometry().setFromPoints(poses)
    const material = new THREE.LineBasicMaterial({ color: 0xffffff })

    const line = new THREE.LineLoop(geometry, material)
    line.name = "Centerline"

    scene.add(line)
}

//debugFun - debugShowPivots()
export function debugShowPivots(pivots: THREE.Vector3[], centerline: THREE.Vector3[], scene: THREE.Scene): void {
    pivots.forEach((pivot) => {
        const g1 = new THREE.BoxGeometry(1, 1, 1)
        const m1 = new THREE.MeshBasicMaterial({ color: 0x0000ff })

        const y = getClosestY(pivot, centerline)

        const g2 = new THREE.BufferGeometry().setFromPoints(
            [new THREE.Vector3(pivot.x, y + 10, pivot.z), new THREE.Vector3(pivot.x, y, pivot.z)]
        )
        const m2 = new THREE.LineBasicMaterial({ color: 0x0000ff })

        const cube = new THREE.Mesh(g1, m1)
        const line = new THREE.Line(g2, m2)
        cube.position.copy(pivot)
        cube.position.y = y + 10

        scene.add(cube)
        scene.add(line)
    })
}

//fun - getClosestY()
function getClosestY(point: THREE.Vector3, centerline: THREE.Vector3[]): number {
    let dist = point.distanceTo(centerline[0]!.clone().setY(0))
    let idx = 0
    for (let i = 1; i < centerline.length; i++) {
        const newDist = point.distanceTo(centerline[i]!.clone().setY(0))
        if (newDist < dist) {
            dist = newDist
            idx = i
        }
    }

    return centerline[idx]!.y
}

//debugFun - debugShowSidelines()
export function debugShowSidelines(sidelines: Sidelines, scene: THREE.Scene): void {

    const leftCurve = new THREE.CatmullRomCurve3(
        sidelines.left,
        true,
        "centripetal",
        0
    )

    const rightCurve = new THREE.CatmullRomCurve3(
        sidelines.right,
        true,
        "centripetal",
        0
    )

    const g1 = new THREE.BufferGeometry().setFromPoints(leftCurve.getPoints(config.track.centerline_samples))
    const g2 = new THREE.BufferGeometry().setFromPoints(rightCurve.getPoints(config.track.centerline_samples))
    const m1 = new THREE.LineBasicMaterial({ color: 0x00ff00 })
    const m2 = new THREE.LineBasicMaterial({ color: 0xff0000 })

    const line1 = new THREE.Line(g1, m1)
    line1.name = "SideLineLeft"

    const line2 = new THREE.Line(g2, m2)
    line1.name = "SideLineRight"

    scene.add(line1)
    scene.add(line2)
}

//debugFun - debugShowRoadMesh()
export function debugShowRoadMesh(
    sidelines: Sidelines,
    nearTurn: Debug["trackNearTurn"],
    scene: THREE.Scene
): void {
    if (sidelines.left.length != sidelines.right.length) {
        throw new Error("Cannot render road mesh: sideline sample counts do not match")
    }

    const sampleCount = sidelines.left.length
    if (sampleCount < 2) return

    const nearTurnSamples = Array.from({ length: sampleCount }, () => false)
    const betweenTurnSamples = Array.from({ length: sampleCount }, () => false)
    const turnRanges: ({ start: number, end: number } | undefined)[] = []

    for (let groupIdx = 0; groupIdx < Math.max(nearTurn.l.length, nearTurn.r.length); groupIdx++) {
        const leftPoints = nearTurn.l[groupIdx] ?? []
        const rightPoints = nearTurn.r[groupIdx] ?? []
        const points = leftPoints.length ? leftPoints : rightPoints
        const side = leftPoints.length ? sidelines.left : sidelines.right
        let start = sampleCount
        let end = -1

        for (const point of points) {
            let nearestIdx = 0
            let nearestDistance = Infinity

            for (let i = 0; i < side.length; i++) {
                const dx = point.x - side[i]!.x
                const dy = point.y - side[i]!.y
                const dz = point.z - side[i]!.z
                const distance = dx * dx + dy * dy + dz * dz
                if (distance < nearestDistance) {
                    nearestDistance = distance
                    nearestIdx = i
                }
            }

            nearTurnSamples[nearestIdx] = true
            start = Math.min(start, nearestIdx)
            end = Math.max(end, nearestIdx)
        }

        if (end >= 0) turnRanges[groupIdx] = { start, end }
    }

    for (let groupIdx = 1; groupIdx + 1 < turnRanges.length; groupIdx += 2) {
        const current = turnRanges[groupIdx]
        const next = turnRanges[groupIdx + 1]
        if (!current || !next) continue

        for (let i = current.end + 1; i < next.start; i++) {
            betweenTurnSamples[i] = true
        }
    }

    const lastTurn = turnRanges[turnRanges.length - 1]
    const firstTurn = turnRanges[0]
    if (lastTurn && firstTurn) {
        for (let i = lastTurn.end + 1; i < sampleCount; i++) {
            betweenTurnSamples[i] = true
        }
        for (let i = 0; i < firstTurn.start; i++) {
            betweenTurnSamples[i] = true
        }
    }

    const vertices: number[] = []
    const colors: number[] = []
    const indices: number[] = []

    for (let i = 0; i < sampleCount; i++) {
        const nextIdx = (i + 1) % sampleCount
        const left = sidelines.left[i]!
        const right = sidelines.right[i]!
        const nextLeft = sidelines.left[nextIdx]!
        const nextRight = sidelines.right[nextIdx]!
        const color = new THREE.Color(
            nearTurnSamples[i] ? 0xff00ff : betweenTurnSamples[i] ? 0xffff00 : 0x00ffff
        )
        const offset = vertices.length / 3

        vertices.push(
            left.x, left.y, left.z,
            right.x, right.y, right.z,
            nextLeft.x, nextLeft.y, nextLeft.z,
            nextRight.x, nextRight.y, nextRight.z
        )
        for (let vertex = 0; vertex < 4; vertex++) {
            colors.push(color.r, color.g, color.b)
        }
        indices.push(offset, offset + 1, offset + 2, offset + 1, offset + 3, offset + 2)
    }

    const geometry = new THREE.BufferGeometry()
    geometry.setAttribute("position", new THREE.Float32BufferAttribute(vertices, 3))
    geometry.setAttribute("color", new THREE.Float32BufferAttribute(colors, 3))
    geometry.setIndex(indices)
    geometry.computeVertexNormals()

    const material = new THREE.MeshBasicMaterial({
        color: 0xffffff,
        vertexColors: true,
        side: THREE.DoubleSide,
        wireframe: !config.debug.show_road_faces
    })
    const roadMesh = new THREE.Mesh(geometry, material)
    roadMesh.name = "RoadMesh"
    scene.add(roadMesh)
}

//debugFun - debugShowObjectsPoints()
export function debugShowObjectsPoints(objects: WorldObject[], scene: THREE.Scene): void {
    if (objects.length == 0) return

    const markerGeometry = new THREE.BoxGeometry(1, 1, 1)
    const markerMaterial = new THREE.MeshBasicMaterial({ color: 0x0000ff })
    const markers = new THREE.InstancedMesh(markerGeometry, markerMaterial, objects.length)
    const marker = new THREE.Object3D()
    const linePositions = new Float32Array(objects.length * 6)

    objects.forEach((object, idx) => {
        const { x, y, z } = object.position
        marker.position.set(x, y + 10, z)
        marker.updateMatrix()
        markers.setMatrixAt(idx, marker.matrix)

        const offset = idx * 6
        linePositions[offset] = x
        linePositions[offset + 1] = y + 10
        linePositions[offset + 2] = z
        linePositions[offset + 3] = x
        linePositions[offset + 4] = y
        linePositions[offset + 5] = z
    })

    markers.instanceMatrix.needsUpdate = true
    markers.name = "ObjectPoints"

    const lineGeometry = new THREE.BufferGeometry()
    lineGeometry.setAttribute("position", new THREE.BufferAttribute(linePositions, 3))
    const lines = new THREE.LineSegments(lineGeometry, new THREE.LineBasicMaterial({ color: 0x0000ff }))
    lines.name = "ObjectPointLines"

    scene.add(markers)
    scene.add(lines)
}