import * as THREE from "three"
import type { Mode, Point, RoomState, Segment, Sidelines, WorldManifest } from "../../shared/types"

import { params, socket, updateUrl, scene } from "./runtime"

import { config } from "../../shared/YAMLConfigs"
import { updateInfos, closeSideBar } from "./UI"
import {lobbyInit, isLobbyCode, isLobbyJoinable, joinLobby, clearLobby} from "./lobby"
import { gameSceneInit } from "./game"
import { debugShowPoints, debugShowSegments, debugShowCenterline, debugShowSidelines, debugShowRoadMesh, debugShowTerrainMesh, debugShowPivots, debugShowObjectsPoints, debugShowObjectsModels } from "./debug"

import { changeReadyState } from "./lobby"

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

    const centerlinePoses: THREE.Vector3[] = manifest.track.centerlinePoses.map((pose) => {
        return new THREE.Vector3(pose.x, pose.y, pose.z)
    })

    const sidelines: Sidelines = {
        left: manifest.track.sidelines.left.map((p: THREE.Vector3) => new THREE.Vector3(p.x, p.y, p.z)),
        right: manifest.track.sidelines.right.map((p: THREE.Vector3) => new THREE.Vector3(p.x, p.y, p.z))
    }

    if (config.debug.show_centerline) debugShowCenterline(centerlinePoses, scene)
    if (config.debug.show_side_lines) debugShowSidelines(sidelines, scene)
    if (config.debug.show_road_mesh) debugShowRoadMesh(sidelines, scene)
    if (config.debug.show_terrain_mesh) debugShowTerrainMesh(manifest.terrain, scene)
    if (config.debug.show_object_points) debugShowObjectsPoints(manifest.objects, scene)
    if (config.debug.show_object_models) debugShowObjectsModels(manifest.objects, scene)

    //note - debugShowPoints
    if (config.debug.show_points) {
        const debugPoints: Point[] = manifest.debug.trackPoints.map((point): Point => {
            return {
                mode: point.mode as Mode,
                pose: new THREE.Vector3(point.pose.x, point.pose.y, point.pose.z)
            }
        })

        debugShowPoints(debugPoints, centerlinePoses, scene)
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
            return new THREE.Vector3(pivot.x, pivot.y, pivot.z)
        })

        debugShowPivots(debugPivots, centerlinePoses, scene)
    }
    
    loadingScreen.classList.remove("selected")
})

//fun - getRoomState()
async function getRoomState(code: string): Promise<RoomState> {
    const res = await socket.emitWithAck("getRoomState", code)
    return res
}

//!SECTION