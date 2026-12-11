import * as THREE from "three"

import type { MeshData, Point, Segment, Sidelines, TerrainData, WorldObject, WorldObjectType } from "../../shared/types"

import { config } from "../../shared/YAMLConfigs"
import { objectModels, objectSpriteTextures } from "./assetsLoader"
import { objectLods } from "./runtime"

const isMobile = window.matchMedia("(pointer: coarse)").matches

const objectModelSizes = new Map<string, THREE.Vector3>()
const objectSpriteGeometry = new THREE.PlaneGeometry(1, 1)
const objectSpriteMaterials = new Map<string, THREE.MeshBasicMaterial>()
const objectGroundSink = 0.15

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

//debugFun - debugShowObjectsPoints()
export function debugShowObjectsPoints(objects: WorldObject[], scene: THREE.Scene): void {
    if (objects.length === 0) return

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

//debugFun - debugShowObjectsModels()
export function debugShowObjectsModels(objects: WorldObject[], scene: THREE.Scene): void {
    objectLods.length = 0
    if (objects.length === 0) return

    const chunkSize = 250
    const modelGroups = new Map<string, {
        model: THREE.Group
        inverseModelMatrix: THREE.Matrix4
        chunks: Map<string, {
            objects: WorldObject[]
            transforms: THREE.Matrix4[]
        }>
    }>()

    objects.forEach((obj, idx) => {
        if (idx % 2 == 0 && isMobile) return

        const model = objectModels[obj.type]
        if (!model) return

        let modelGroup = modelGroups.get(obj.type)
        if (!modelGroup) {
            model.updateMatrixWorld(true)
            modelGroup = {
                model,
                inverseModelMatrix: model.matrixWorld.clone().invert(),
                chunks: new Map()
            }
            modelGroups.set(obj.type, modelGroup)
        }

        const chunkX = Math.floor(obj.position.x / chunkSize)
        const chunkZ = Math.floor(obj.position.z / chunkSize)
        const chunkKey = `${chunkX}:${chunkZ}`
        let transforms = modelGroup.chunks.get(chunkKey)
        if (!transforms) {
            transforms = { objects: [], transforms: [] }
            modelGroup.chunks.set(chunkKey, transforms)
        }

        transforms.objects.push(obj)
        transforms.transforms.push(new THREE.Matrix4().compose(
            new THREE.Vector3(obj.position.x, obj.position.y - objectGroundSink, obj.position.z),
            new THREE.Quaternion().setFromEuler(new THREE.Euler(0, obj.rotation, 0)),
            new THREE.Vector3(obj.scale, obj.scale, obj.scale)
        ))
    })

    modelGroups.forEach(({ model, inverseModelMatrix, chunks }, type) => {
        const spriteTexture = objectSpriteTextures[type]
        let size = objectModelSizes.get(type)
        if (spriteTexture && !size) {
            const bounds = new THREE.Box3().setFromObject(model).applyMatrix4(inverseModelMatrix)
            size = bounds.getSize(new THREE.Vector3())
            objectModelSizes.set(type, size)
        }

        let spriteMaterial = objectSpriteMaterials.get(type)
        if (spriteTexture && !spriteMaterial) {
            spriteMaterial = new THREE.MeshBasicMaterial({
                map: spriteTexture,
                transparent: true,
                alphaTest: 0.1,
                side: THREE.DoubleSide
            })
            spriteMaterial.onBeforeCompile = (shader): void => {
                shader.vertexShader = shader.vertexShader.replace(
                    "#include <project_vertex>",
                    `vec4 mvPosition = modelViewMatrix * instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0);
                    mvPosition.xy += position.xy * vec2(
                        length(instanceMatrix[0].xyz),
                        length(instanceMatrix[1].xyz)
                    );
                    gl_Position = projectionMatrix * mvPosition;`
                )
            }
            spriteMaterial.customProgramCacheKey = (): string => "instanced-billboard"
            objectSpriteMaterials.set(type, spriteMaterial)
        }

        chunks.forEach(({ objects, transforms }, chunkKey) => {
            const [chunkX, chunkZ] = chunkKey.split(":").map(Number)
            const originX = (chunkX! + 0.5) * chunkSize
            const originZ = (chunkZ! + 0.5) * chunkSize
            const lod = spriteTexture ? new THREE.LOD() : undefined
            const modelContainer = lod ? new THREE.Group() : scene
            const localize = lod
                ? new THREE.Matrix4().makeTranslation(-originX, 0, -originZ)
                : undefined

            if (lod) {
                lod.autoUpdate = false
                lod.position.set(originX, 0, originZ)
                const spriteContainer = new THREE.Group()

                const spriteObjects = objects.filter((obj, idx) => {
                    return idx % 2 == 0 && obj.type != "plains1"
                })

                const spriteInstances = new THREE.InstancedMesh(
                    objectSpriteGeometry,
                    spriteMaterial!,
                    spriteObjects.length
                )
                spriteInstances.name = `ObjectSprites:${type}:${chunkKey}`
                const spriteTransform = new THREE.Object3D()

                spriteObjects.forEach((object, index) => {
                    spriteTransform.position.set(
                        object.position.x - originX,
                        object.position.y - objectGroundSink + size!.y * object.scale / 2,
                        object.position.z - originZ
                    )
                    spriteTransform.scale.set(
                        size!.x * object.scale,
                        size!.y * object.scale,
                        1
                    )
                    spriteTransform.updateMatrix()
                    spriteInstances.setMatrixAt(index, spriteTransform.matrix)
                })

                spriteInstances.instanceMatrix.needsUpdate = true
                spriteInstances.computeBoundingSphere()
                spriteContainer.add(spriteInstances)

                lod.addLevel(modelContainer, 0)
                lod.addLevel(spriteContainer, 10)
                const positions = new Float32Array(objects.length * 2)
                objects.forEach((object, index) => {
                    positions[index * 2] = object.position.x
                    positions[index * 2 + 1] = object.position.z
                })
                objectLods.push({ lod, positions })
                scene.add(lod)
            }

            model.traverse((child) => {
                if (!(child instanceof THREE.Mesh)) return

                const meshTransform = inverseModelMatrix.clone().multiply(child.matrixWorld)
                const instances = new THREE.InstancedMesh(child.geometry, child.material, transforms.length)
                instances.name = `ObjectModels:${type}:${child.name || "mesh"}:${chunkKey}`
                instances.frustumCulled = true
                instances.castShadow = true
                instances.receiveShadow = true

                transforms.forEach((transform, index) => {
                    const matrix = transform.clone().multiply(meshTransform)
                    if (localize) matrix.premultiply(localize)
                    instances.setMatrixAt(index, matrix)
                })

                instances.instanceMatrix.needsUpdate = true
                instances.computeBoundingSphere()
                modelContainer.add(instances)
            })
        })
    })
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
    if (sidelines.left.length !== sidelines.right.length) {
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

//debugFun - debugShowTerrainMesh()
export function debugShowTerrainMesh(terrain: TerrainData, scene: THREE.Scene): void {
    addTerrainPart(terrain.inner, "TerrainInner", 0x00ff00)
    addTerrainPart(terrain.outer, "TerrainOuter", 0xffa500)

    //fun - addTerrainPart()
    function addTerrainPart(data: MeshData, name: string, wireframeColor: number): void {
        const positions = asFloat32Array(data.positions)
        const indices = asUint32Array(data.indices)
        const colors = asFloat32Array(data.colors)
        if (positions.length === 0 || indices.length === 0) return

        const showFaces = config.debug.show_terrain_faces
        const geometry = new THREE.BufferGeometry()
        if (showFaces) {
            const facePositions = new Float32Array(indices.length * 3)
            for (let i = 0; i < indices.length; i++) {
                const sourceOffset = indices[i]! * 3
                const targetOffset = i * 3
                facePositions[targetOffset] = positions[sourceOffset]!
                facePositions[targetOffset + 1] = positions[sourceOffset + 1]!
                facePositions[targetOffset + 2] = positions[sourceOffset + 2]!
            }

            geometry.setAttribute("position", new THREE.BufferAttribute(facePositions, 3))
            geometry.setAttribute("color", new THREE.BufferAttribute(colors, 3))
        } else {
            geometry.setAttribute("position", new THREE.BufferAttribute(positions, 3))
            geometry.setIndex(new THREE.BufferAttribute(indices, 1))
        }
        geometry.computeVertexNormals()

        const material = new THREE.MeshStandardMaterial({
            color: showFaces ? 0xffffff : wireframeColor,
            vertexColors: showFaces,
            side: THREE.DoubleSide,
            wireframe: !showFaces,
            flatShading: true
        })
        const terrainMesh = new THREE.Mesh(geometry, material)
        terrainMesh.name = name
        terrainMesh.castShadow = true
        terrainMesh.receiveShadow = true
        scene.add(terrainMesh)
    }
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

function asFloat32Array(data: Float32Array | ArrayBuffer): Float32Array {
    return data instanceof Float32Array ? data : new Float32Array(data)
}

function asUint32Array(data: Uint32Array | ArrayBuffer): Uint32Array {
    return data instanceof Uint32Array ? data : new Uint32Array(data)
}