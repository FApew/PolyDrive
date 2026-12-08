import * as THREE from "three"
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js"

import type { CarModelName, WorldObjectType } from "../../shared/types"

export const modelList: CarModelName[] = ["giulia", "f40", "targa4s"]

const objectModelsLoader = new GLTFLoader()
const [forest0Model, forest1Model] = await Promise.all([
    objectModelsLoader.loadAsync("/models/forest0.glb"),
    objectModelsLoader.loadAsync("/models/forest1.glb")
])

export const objectModels: Record<string, THREE.Group> = {
    "forest0": forest0Model.scene,
    "forest1": forest1Model.scene
}

export const imgs: Record<CarModelName, string> = {
    "giulia": "/imgs/alfa.svg",
    "f40": "/imgs/ferrari.svg",
    "targa4s": "/imgs/porsche.svg"
}

const [giuliaRes, f40Res, targa4sRes] = [
    await fetch("/engines/giulia.mr"),
    await fetch("/engines/f40.mr"),
    await fetch("/engines/targa4s.mr")
]

export const soundMRFiles: Record<CarModelName, string> = {
    giulia: await giuliaRes.text(),
    f40: await f40Res.text(),
    targa4s: await targa4sRes.text()
}