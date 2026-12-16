import * as THREE from "three"
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js"
import type { CarModelName } from "../../shared/types"

export const modelList: CarModelName[] = ["giulia", "f40", "targa4s"]

const gltfLoader = new GLTFLoader()
const [f0M, f1M, f2M, f3M, b0M, b1M, b2M, b3M, o0M, o1M, o2M, o3M, c0M, c1M, c2M, c3M, p1M] = await Promise.all([
    gltfLoader.loadAsync("/models/forest0.glb"),
    gltfLoader.loadAsync("/models/forest1.glb"),
    gltfLoader.loadAsync("/models/forest2.glb"),
    gltfLoader.loadAsync("/models/forest3.glb"),
    gltfLoader.loadAsync("/models/birch0.glb"),
    gltfLoader.loadAsync("/models/birch1.glb"),
    gltfLoader.loadAsync("/models/birch2.glb"),
    gltfLoader.loadAsync("/models/birch3.glb"),
    gltfLoader.loadAsync("/models/orange0.glb"),
    gltfLoader.loadAsync("/models/orange1.glb"),
    gltfLoader.loadAsync("/models/orange2.glb"),
    gltfLoader.loadAsync("/models/orange3.glb"),
    gltfLoader.loadAsync("/models/blossom0.glb"),
    gltfLoader.loadAsync("/models/blossom1.glb"),
    gltfLoader.loadAsync("/models/blossom2.glb"),
    gltfLoader.loadAsync("/models/blossom3.glb"),
    gltfLoader.loadAsync("/models/plains1.glb")
])

export const objectModels: Record<string, THREE.Group> = {
    "forest0": f0M.scene,
    "forest1": f1M.scene,
    "forest2": f2M.scene,
    "forest3": f3M.scene,
    "birch0": b0M.scene,
    "birch1": b1M.scene,
    "birch2": b2M.scene,
    "birch3": b3M.scene,
    "orange0": o0M.scene,
    "orange1": o1M.scene,
    "orange2": o2M.scene,
    "orange3": o3M.scene,
    "blossom0": c0M.scene,
    "blossom1": c1M.scene,
    "blossom2": c2M.scene,
    "blossom3": c3M.scene,
    "plains0": f2M.scene,
    "plains1": p1M.scene
}

export const objectSprites = {
    "forest0": "/imgs/forest0.png",
    "forest1": "/imgs/forest1.png",
    "forest2": "/imgs/forest2.png",
    "forest3": "/imgs/forest3.png",
    "birch0": "/imgs/birch0.png",
    "birch1": "/imgs/birch1.png",
    "birch2": "/imgs/birch2.png",
    "birch3": "/imgs/birch3.png",
    "orange0": "/imgs/orange0.png",
    "orange1": "/imgs/orange1.png",
    "orange2": "/imgs/orange2.png",
    "orange3": "/imgs/orange3.png",
    "blossom0": "/imgs/blossom0.png",
    "blossom1": "/imgs/blossom1.png",
    "blossom2": "/imgs/blossom2.png",
    "blossom3": "/imgs/blossom3.png",
    "plains0": "/imgs/forest2.png",
    "plains1": "/imgs/forest0.png",

}

const textureLoader = new THREE.TextureLoader()
export const objectSpriteTextures: Record<string, THREE.Texture> = {}
await Promise.all(Object.entries(objectSprites).map(async ([type, path]) => {
    const texture = await textureLoader.loadAsync(path)
    texture.colorSpace = THREE.SRGBColorSpace
    objectSpriteTextures[type] = texture
}))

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