import * as THREE from "three"
import { objectLods } from "./runtime"
import { objectModels, objectSpriteTextures } from "./assetsLoader"
import type { TerrainData, MeshData, Mode, ModeNodes, Sidelines, WorldObject, TrackData } from "../../shared/types"

import { config } from "../../shared/YAMLConfigs"

type GeometryBuffers = { positions: number[], indices: number[] }
type roadPoint = { point: THREE.Vector3, lateral: THREE.Vector3 }

const isMobile = window.matchMedia("(pointer: coarse)").matches

//FUNCTION - buildTerrainMesh()
export function buildTerrainMesh(terrain: TerrainData, scene: THREE.Scene): void {
    addTerrainPart(terrain.inner, "TerrainInner", 0x00ff00)
    addTerrainPart(terrain.outer, "TerrainOuter", 0xffa500)

    //fun - addTerrainPart()
    function addTerrainPart(data: MeshData, name: string, wireframeColor: number): void {
        const positions = new Float32Array(data.positions)
        const indices = new Uint32Array(data.indices)
        const colors = new Float32Array(data.colors)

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
//!FUNCTION

//FUNCTION - buildRoadVisuals()
export function buildRoadVisuals(track: TrackData, scene: THREE.Scene): void {
    const { sidelines, modeNodes } = track
    const sampleN = sidelines.left.length

    const centerSamples: roadPoint[] = []
    const sampleModes: Mode[] = []
    let currIdx = 0

    for (let i = 0; i < sampleN; i++) {
        centerSamples.push({
            point: sidelines.left[i]!.clone().add(sidelines.right[i]!).multiplyScalar(0.5),
            lateral: sidelines.right[i]!.clone().sub(sidelines.left[i]!).normalize()
        })

        while (currIdx < modeNodes.points.length && i > modeNodes.points[currIdx]!) {
            currIdx++
        }
        sampleModes.push(modeNodes.modes[currIdx % modeNodes.modes.length]!)
    }

    const roadBuffers = new Map<Mode, GeometryBuffers>()
    for (let i = 0; i < sampleN; i++) {
        const nextIdx = (i + 1) % sampleN
        const mode = sampleModes[i]!

        const buffers = getBuffers(roadBuffers, mode)
        const off = buffers.positions.length / 3

        buffers.positions.push(
            sidelines.left[i]!.x, sidelines.left[i]!.y, sidelines.left[i]!.z,
            sidelines.right[i]!.x,  sidelines.right[i]!.y,  sidelines.right[i]!.z,
            sidelines.left[nextIdx]!.x, sidelines.left[nextIdx]!.y, sidelines.left[nextIdx]!.z,
            sidelines.right[nextIdx]!.x, sidelines.right[nextIdx]!.y, sidelines.right[nextIdx]!.z
        )
        buffers.indices.push(off, off + 1, off + 2, off + 1, off + 3, off + 2)
    }

    roadBuffers.forEach((buffers, mode) => {
        const g = new THREE.BufferGeometry()
        g.setAttribute("position", new THREE.Float32BufferAttribute(buffers.positions, 3))
        g.setIndex(buffers.indices)
        g.computeVertexNormals()

        const road = new THREE.Mesh(g, new THREE.MeshStandardMaterial({
            color: config.debug.show_road_mesh ? 0x00ffff : config.track[mode].road_visuals.asphalt_color,
            roughness: config.road.asphalt_roughness,
            side: THREE.DoubleSide,
            wireframe: config.debug.show_road_mesh && !config.debug.show_road_faces
        }))

        road.name = `RoadSurface:${mode}`
        road.receiveShadow = true
        scene.add(road)
    })

    if (config.debug.show_road_mesh) return

    const cumL = [0]
    for (let i = 0; i < sampleN; i++) {
        cumL.push(
            cumL[i]! + centerSamples[i]!.point.distanceTo(centerSamples[(i + 1) % sampleN]!.point)
        )
    }

    const striceEdge = new Map<Mode, GeometryBuffers>()
    const strisceCenter = new Map<Mode, GeometryBuffers>()

    addStrisciaContinua("left")
    addStrisciaContinua("right")

    for (let i = 0; i < sampleN; i++) {
        const mode = sampleModes[i]!

        const style = config.track[mode].road_visuals
        if (style.center_marking_color == null) continue

        const segStart = cumL[i]!
        const segEnd = cumL[i + 1]!

        let curr = segStart
        const l = style.center_dash_length + style.center_dash_gap

        while (curr < segEnd) {
            const phase = curr % l

            if (phase < style.center_dash_length) {
                const dashEnd = Math.min(segEnd, curr + style.center_dash_length - phase)
                addStriciaSegment(
                    strisceCenter,
                    mode,
                    sampleAt(curr),
                    sampleAt(dashEnd),
                    config.road.marking_width
                )
                curr = dashEnd
            } else {
                curr = Math.min(segEnd, curr + l - phase)
            }
        }
    }

    addMarkingMeshes(striceEdge, mode => config.track[mode].road_visuals.edge_marking_color)
    addMarkingMeshes(strisceCenter, mode => config.track[mode].road_visuals.center_marking_color)

    //fun - getBuffers()
    function getBuffers(modeBuffers: Map<Mode, GeometryBuffers>, mode: Mode): GeometryBuffers {
        let buffers = modeBuffers.get(mode)
        if (!buffers) {
            buffers = { positions: [], indices: [] }
            modeBuffers.set(mode, buffers)
        }
        return buffers
    }

    //fun - addStriciaSegment()
    function addStriciaSegment(
        modeBuffers: Map<Mode, GeometryBuffers>,
        mode: Mode,
        start: roadPoint, end: roadPoint,
        width: number
    ): void {
        const buffers = getBuffers(modeBuffers, mode)

        const startLeft = start.point.clone().addScaledVector(start.lateral, -width / 2)
        const startRight = start.point.clone().addScaledVector(start.lateral, width / 2)

        const endLeft = end.point.clone().addScaledVector(end.lateral, -width / 2)
        const endRight = end.point.clone().addScaledVector(end.lateral, width / 2)

        const off = buffers.positions.length / 3

        buffers.positions.push(
            startLeft.x, startLeft.y + config.road.marking_height, startLeft.z,
            startRight.x, startRight.y + config.road.marking_height, startRight.z,
            endLeft.x, endLeft.y + config.road.marking_height, endLeft.z,
            endRight.x, endRight.y + config.road.marking_height, endRight.z
        )
        buffers.indices.push(off, off + 1, off + 2, off + 1, off + 3, off + 2)
    }

    //fun - addStrisciaContinua()
    function addStrisciaContinua(side: "left" | "right"): void {
        for (let i = 0; i < sampleN; i++) {
            const mode = sampleModes[i]!
            if (config.track[mode].road_visuals.edge_marking_color == null) continue

            const nextIdx = (i + 1) % sampleN
            const start = centerSamples[i]!
            const end = centerSamples[nextIdx]!
            const dir = side == "left" ? 1 : -1

            const startPoint = (side == "left" ? sidelines.left[i]! : sidelines.right[i]!)
                .clone()
                .addScaledVector(start.lateral, dir * config.road.edge_marking_inset)
                
            const endPoint = (side == "left" ? sidelines.left[nextIdx]! : sidelines.right[nextIdx]!)
                .clone()
                .addScaledVector(end.lateral, dir * config.road.edge_marking_inset)

            addStriciaSegment(
                striceEdge,
                mode,
                { point: startPoint, lateral: start.lateral },
                { point: endPoint, lateral: end.lateral },
                config.road.marking_width
            )
        }
    }

    //fun - sampleAt()
    function sampleAt(distance: number): roadPoint {
        const target = Math.min(distance, cumL[sampleN]!)
        let seg = 0
        while (seg < sampleN - 1 && cumL[seg + 1]! < target) {
            seg++
        }

        const l = cumL[seg + 1]! - cumL[seg]!
        const fraction = l == 0 ? 0 : (target - cumL[seg]!) / l
        const start = centerSamples[seg]!
        const end = centerSamples[(seg + 1) % sampleN]!

        return {
            point: start.point.clone().lerp(end.point, fraction),
            lateral: start.lateral.clone().lerp(end.lateral, fraction).normalize()
        }
    }

    //fun - addMarkingMeshes()
    function addMarkingMeshes(
        modeBuffers: Map<Mode, GeometryBuffers>,
        getColor: (mode: Mode) => number | null
    ): void {
        modeBuffers.forEach((buffers, mode) => {
            const color = getColor(mode)
            if (color == null) return

            const g = new THREE.BufferGeometry()
            g.setAttribute("position", new THREE.Float32BufferAttribute(buffers.positions, 3))
            g.setIndex(buffers.indices)
            g.computeVertexNormals()

            const markings = new THREE.Mesh( g, new THREE.MeshStandardMaterial({
                color,
                roughness: config.road.marking_roughness,
                side: THREE.DoubleSide
            }))
            
            markings.name = `RoadMarkings:${mode}`
            scene.add(markings)
        })
    }
}
//!FUNCTION

//FUNCTION - buildObjectsLOD()
export function buildObjectsLOD(objects: WorldObject[], scene: THREE.Scene): void {
    objectLods.length = 0
    if (objects.length == 0) return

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
            new THREE.Vector3(obj.position.x, obj.position.y - 0.15, obj.position.z),
            new THREE.Quaternion().setFromEuler(new THREE.Euler(0, obj.rotation, 0)),
            new THREE.Vector3(obj.scale, obj.scale, obj.scale)
        ))
    })

    modelGroups.forEach(({ model, inverseModelMatrix, chunks }, type) => {
        const spriteTexture = objectSpriteTextures[type]

        const bounds = new THREE.Box3().setFromObject(model).applyMatrix4(inverseModelMatrix)
        const size = bounds.getSize(new THREE.Vector3())

        const spriteMaterial = new THREE.MeshBasicMaterial({
            map: spriteTexture ?? null,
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

        chunks.forEach(({ objects, transforms }, chunkKey) => {
            const [chunkX, chunkZ] = chunkKey.split(":").map(Number)

            const originX = (chunkX! + 0.5) * chunkSize
            const originZ = (chunkZ! + 0.5) * chunkSize

            const lod = spriteTexture ? new THREE.LOD() : undefined
            const modelContainer = lod ? new THREE.Group() : scene
            const localize = lod? new THREE.Matrix4().makeTranslation(-originX, 0, -originZ) : undefined

            if (lod) {
                lod.autoUpdate = false
                lod.position.set(originX, 0, originZ)
                const spriteContainer = new THREE.Group()

                const spriteObjects = objects.filter((obj, idx) => {
                    return idx % 2 == 0 && obj.type != "plains1"
                })

                const spriteInstances = new THREE.InstancedMesh(
                    new THREE.PlaneGeometry(1, 1),
                    spriteMaterial!,
                    spriteObjects.length
                )
                spriteInstances.name = `ObjectSprites:${type}:${chunkKey}`
                const spriteTransform = new THREE.Object3D()

                spriteObjects.forEach((object, index) => {
                    spriteTransform.position.set(
                        object.position.x - originX,
                        object.position.y - 0.15 + size.y * object.scale / 2,
                        object.position.z - originZ
                    )

                    spriteTransform.scale.set(object.scale * size.x, object.scale * size.y, 1)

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
//!FUNCTION