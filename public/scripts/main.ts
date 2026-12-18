import * as THREE from "three"
import { params, socket, updateUrl, scene } from "./runtime"
import { updateInfos, closeSideBar } from "./UI"
import { lobbyInit, isLobbyCode, isLobbyJoinable, joinLobby, clearLobby} from "./lobby"
import { gameSceneInit } from "./game"
import { buildTerrainMesh, buildObjectsLOD, buildRoadVisuals } from "./worldVisuals"
import { debugShowPoints, debugShowSegments, debugShowCenterline, debugShowSidelines, debugShowPivots, debugShowObjectsPoints, debugShowRoadMesh } from "./debug"
import { changeReadyState } from "./lobby"
import type { Mode, Point, RoomState, Segment, SerializedTrackData, TrackData, WorldManifest, WorldObject } from "../../shared/types"

import { config } from "../../shared/YAMLConfigs"

//SECTION - Initialization
socket.emit("ping", Date.now())

//NOTE - Global Vars
let state: RoomState = "lobby"

//socket_In - Init
socket.on("Init", async () => {
    const code = params.get("code")

    if (code) {
        if (!isLobbyCode(code)) {
            await inLobby()
            invalidRoom()
            loadingScreen.classList.remove("selected")
        } else {
            if (!await isLobbyJoinable(code, false)) {
                await inLobby()
                invalidRoom()
                loadingScreen.classList.remove("selected")
            }

            state = await getRoomState(code)

            switch (state) {
                case "lobby": {
                    await inLobby()
                    await joinLobby(code, false)
                    loadingScreen.classList.remove("selected")

                    break
                }

                default: {
                    await inLobby()
                    invalidRoom()
                    loadingScreen.classList.remove("selected")
                }
            }
        }
    } else {
        await inLobby()
        loadingScreen.classList.remove("selected")
    }

    if (config.debug.insta_ready) changeReadyState(true)

    async function inLobby(): Promise<void> {
        await lobbyInit()
        updateInfos()
    }

    function invalidRoom(): void {
        params.delete("code")
        updateUrl()
        alert("Code Invalid or Room Full")
    }
})

//!SECTION

//SECTION - Room Handler
const $ = (id: string): HTMLElement => {return document.getElementById(id)!}
const topText = $("topText") as HTMLDivElement
const loadingScreen = $("loadingScreen") as HTMLDivElement

//socket_In - initStartTimer
socket.on("initStartTimer", () => {
    topText.classList.add("selected")
    topText.innerHTML = `Starting in ${config.game.starting_timer}s`
})

//socket_In - startTimerUpdate
socket.on("startTimerUpdate", (sec: number) => {
    topText.innerHTML = `Starting in ${sec}s`
})

//socket_In - abortStartTimer
socket.on("abortStartTimer", () => {
    topText.classList.remove("selected")
})

//socket_In - startTimerFinish
socket.on("startTimerFinish", () => {
    topText.classList.remove("selected")
    loadingScreen.classList.add("selected")
    closeSideBar()
})

//socket_In - gameRoomLoadingDone
socket.on("gameRoomLoadingDone", (manifest: WorldManifest) => {
    clearLobby()
    gameSceneInit()
    
    console.log(manifest)
    buildVisualWorld(manifest)
    
    loadingScreen.classList.remove("selected")
})

//fun - buildVisualWorld()
function buildVisualWorld(manifest: WorldManifest): void {
    const terrain = manifest.terrain
    const track = deserializeTrack(manifest.track)
    const objects = deserializeObjects(manifest.objects)

    if (config.debug.show_terrain_mesh || config.debug.show_terrain_faces) {
        buildTerrainMesh(terrain, scene)
    }

    if (config.debug.show_object_models) {
        buildObjectsLOD(objects, scene)
    }

    if (config.debug.show_road_faces) {
        buildRoadVisuals(track, scene)
    }

    debug(manifest)
}

//fun - deserializeTrack()
function deserializeTrack(serializedTrackData: SerializedTrackData): TrackData {
    const trackData: TrackData = {
        size: serializedTrackData.size,
        centerlinePoses: [],
        sidelines: {left: [], right: []},
        modeNodes: serializedTrackData.modeNodes
    }

    const serializedPoses = new Float32Array(serializedTrackData.centerlinePoses)
    for (let i = 0; i < serializedPoses.length; i += 3) {
        const idx = i / 3

        trackData.centerlinePoses[idx] = new THREE.Vector3(
            serializedPoses[i],
            serializedPoses[i + 1],
            serializedPoses[i + 2]
        )
    }

    const serializedLeft = new Float32Array(serializedTrackData.sidelines.left)
    for (let i = 0; i < serializedLeft.length; i += 3) {
        const idx = i / 3

        trackData.sidelines.left[idx] = new THREE.Vector3(
            serializedLeft[i],
            serializedLeft[i + 1],
            serializedLeft[i + 2]
        )
    }

    const serializedRight = new Float32Array(serializedTrackData.sidelines.right)
    for (let i = 0; i < serializedRight.length; i += 3) {
        const idx = i / 3

        trackData.sidelines.right[idx] = new THREE.Vector3(
            serializedRight[i],
            serializedRight[i + 1],
            serializedRight[i + 2]
        )
    }

    return trackData
}


//fun deserializeObjects()
const types = ["forest", "birch", "orange", "blossom", "dirt", "sand", "plains"]
function deserializeObjects(o: Float32Array): WorldObject[] {
    const objects: WorldObject[] = []

    const serializedObjects = new Float32Array(o)
    for (let i = 0; i < serializedObjects.length; i += 8) {
        const idx = i / 8

        const obj: WorldObject = {
            id: serializedObjects[i]!,
            type: types[serializedObjects[i + 1]!] + serializedObjects[i + 2]!.toString(),
            position: new THREE.Vector3(
                serializedObjects[i + 3],
                serializedObjects[i + 4],
                serializedObjects[i + 5]
            ),
            rotation: serializedObjects[i + 6]!,
            scale: serializedObjects[i + 7]!
        }

        objects[idx] = obj
    }

    return objects
}

//fun - getRoomState()
async function getRoomState(code: string): Promise<RoomState> {
    const res = await socket.emitWithAck("getRoomState", code)
    return res
}

//fun - debug()
function debug(manifest: WorldManifest): void {
    const track = deserializeTrack(manifest.track)
    const objects = deserializeObjects(manifest.objects)

    if (config.debug.show_centerline) debugShowCenterline(track.centerlinePoses, scene)
    if (config.debug.show_side_lines) debugShowSidelines(track.sidelines, scene)
    
    if (config.debug.show_object_points) debugShowObjectsPoints(objects, scene)

    if (config.debug.show_road_mesh) debugShowRoadMesh(track.sidelines, manifest.debug.trackNearTurn, scene)

    //note - debugShowPoints
    if (config.debug.show_points) {
        const debugPoints: Point[] = manifest.debug.trackPoints.map((point): Point => {
            return {
                mode: point.mode as Mode,
                pose: new THREE.Vector3(point.pose.x, point.pose.y, point.pose.z)
            }
        })

        debugShowPoints(debugPoints, track.centerlinePoses, scene)
    }

    //note - debugShowSegments
    if (config.debug.show_segments) {
        const debugSegments: Segment[] = manifest.debug.trackSegments.map((segment) => {
            return {
                weight: segment.weight as number,
                mode: segment.mode as Mode
            }
        })

        debugShowSegments(debugSegments, manifest.track.size, scene)
    }

    //note - debugShowPivots
    if (config.debug.show_pivots) {
        const debugPivots: THREE.Vector3[] = manifest.debug.trackPivots.map((pivot) => {
            return new THREE.Vector3(pivot.pivot.x, pivot.pivot.y, pivot.pivot.z)
        })

        debugShowPivots(debugPivots, track.centerlinePoses, scene)
    }
}

//!SECTIION