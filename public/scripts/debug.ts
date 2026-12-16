import * as THREE from "three"
import type { Point, Segment, Sidelines, WorldObject } from "../../shared/types"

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
export function debugShowRoadMesh(sidelines: Sidelines, scene: THREE.Scene): void {
    if (sidelines.left.length != sidelines.right.length) {
        throw new Error("Cannot render road mesh: sideline sample counts do not match")
    }

    const sampleCount = sidelines.left.length
    if (sampleCount < 2) return

    const vertices: number[] = []
    const indices: number[] = []

    for (let i = 0; i < sampleCount; i++) {
        const left = sidelines.left[i]!
        const right = sidelines.right[i]!
        vertices.push(left.x, left.y, left.z, right.x, right.y, right.z)
    }

    for (let i = 0; i < sampleCount; i++) {
        const current = i * 2
        const next = ((i + 1) % sampleCount) * 2
        indices.push(current, current + 1, next, current + 1, next + 1, next)
    }

    const geometry = new THREE.BufferGeometry()
    geometry.setAttribute("position", new THREE.Float32BufferAttribute(vertices, 3))
    geometry.setIndex(indices)
    geometry.computeVertexNormals()

    const material = new THREE.MeshBasicMaterial({
        color: 0x00ffff,
        side: THREE.DoubleSide,
        wireframe: true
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