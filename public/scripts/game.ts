import * as THREE from "three"
import { CSS2DRenderer } from "three/addons/renderers/CSS2DRenderer.js"
import Stats from "stats.js"
import { OrbitControls } from "three/addons/controls/OrbitControls.js"
import { scene, cameraMain, audioMain, objectLods } from "./runtime"

import { config } from "../../shared/YAMLConfigs"

//NOTE - Global Vars
let animationFrameId: number | null = null
let gameRenderer: THREE.WebGLRenderer | undefined
let gameLabelRenderer: CSS2DRenderer | undefined
let gameStats: Stats | undefined
let gameResizeHandler: (() => void) | undefined

const isMobile = window.matchMedia("(pointer: coarse)").matches
let shadowDistance = 500

//FUNCTION - gameSceneInit()
export async function gameSceneInit(): Promise<void> {
    objectLods.length = 0
    scene.background = new THREE.Color(/*0x10182E 0x87c3e9*/ 0)

    const sun = new THREE.DirectionalLight(0xffffff, 3)
    sun.name = "Sun"
    sun.castShadow = true
    const shadowQuality = config.game.shadow_quality
    sun.shadow.mapSize.set(shadowQuality, shadowQuality)
    sun.shadow.bias = -0.0005
    sun.shadow.normalBias = 0.1
    const sunOffset = new THREE.Vector3(-shadowDistance, shadowDistance, shadowDistance)
    sun.position.copy(sunOffset)
    scene.add(sun.target)
    sun.shadow.camera.left = -shadowDistance
    sun.shadow.camera.right = shadowDistance
    sun.shadow.camera.top = shadowDistance
    sun.shadow.camera.bottom = -shadowDistance
    sun.shadow.camera.near = 0.1
    sun.shadow.camera.far = shadowDistance * 4
    sun.shadow.camera.updateProjectionMatrix()
    scene.add(sun)

    const ambientLight = new THREE.AmbientLight(0xffffff, 0.5)
    ambientLight.name = "AmbientLight"
    scene.add(ambientLight)

    //note - Camera Init
    const camera = new THREE.PerspectiveCamera(
        75,
        window.innerWidth / window.innerHeight,
        0.1,
        10000
    )
    camera.position.set(config.debug.camera.x, config.debug.camera.y, config.debug.camera.z)
    cameraMain.object = camera

    //note - Renderer Init
    gameRenderer = new THREE.WebGLRenderer({ antialias: true })
    gameRenderer.setSize(window.innerWidth, window.innerHeight)
    gameRenderer.setPixelRatio(Math.min(window.devicePixelRatio, 2))
    gameRenderer.shadowMap.enabled = true
    gameRenderer.shadowMap.type = THREE.PCFShadowMap
    document.body.appendChild(gameRenderer.domElement)

    //note - 2D Renderer Init
    gameLabelRenderer = new CSS2DRenderer()
    gameLabelRenderer.setSize(window.innerWidth, window.innerHeight)
    gameLabelRenderer.domElement.style.position = "absolute"
    gameLabelRenderer.domElement.style.top = "0"
    gameLabelRenderer.domElement.style.pointerEvents = "none"
    document.body.appendChild(gameLabelRenderer.domElement)

    //note - Resize Handling
    gameResizeHandler = (): void => {
        cameraMain.object!.aspect = window.innerWidth / window.innerHeight
        cameraMain.object!.updateProjectionMatrix()

        gameRenderer?.setSize(window.innerWidth, window.innerHeight)
        gameLabelRenderer?.setSize(window.innerWidth, window.innerHeight)
    }
    window.addEventListener("resize", gameResizeHandler)

    //note - Stats Init
    gameStats = new Stats()
    gameStats.showPanel(0)
    document.body.appendChild(gameStats.dom)

    //note - Orbit Controls
    const controls = new OrbitControls(cameraMain.object, gameRenderer.domElement)
    controls.enableDamping = true
    controls.dampingFactor = 0.05
    controls.target.set(config.debug.camera.tx, config.debug.camera.ty, config.debug.camera.tz)
    controls.update()
    cameraMain.controls = controls

    let lastFrame = 0, accumulator = 0
    const shadowCenter = new THREE.Vector3()

    window.addEventListener("keydown", (e) => {
        if (e.key == "n") {
            console.log("Camera Debug Settings")
            console.log(
                "x:", camera.position.x, "\ny:", camera.position.y, "\nz:", camera.position.z,
                "\ntx:", controls.target.x, "\nty:", controls.target.y, "\ntz:", controls.target.z
            )
        }
    })

    //fun - gameLoop()
    function gameLoop(currentFrame: number): void {
        animationFrameId = requestAnimationFrame(gameLoop)
        
        if (lastFrame == 0) { lastFrame = currentFrame; return }

        const dt = (currentFrame - lastFrame) / 1000
        lastFrame = currentFrame

        accumulator += dt

        gameStats?.begin()

        while (accumulator >= 1 / config.game.physics_fps) {
            accumulator -= 1 / config.game.physics_fps
        }

        controls.update()
        shadowCenter.copy(cameraMain.object!.position)
        shadowCenter.y = 0
        objectLods.forEach(({ lod, positions }) => {
            let hasNearbyObject = false
            for (let index = 0; index < positions.length; index += 2) {
                const dx = positions[index]! - shadowCenter.x
                const dz = positions[index + 1]! - shadowCenter.z
                if (dx * dx + dz * dz <= shadowDistance * shadowDistance) {
                    hasNearbyObject = true
                    break
                }
            }
            const showSprites = !hasNearbyObject
            lod.levels[0]!.object.visible = !showSprites
            lod.levels[1]!.object.visible = showSprites
        })
        sun.target.position.copy(shadowCenter)
        sun.position.copy(shadowCenter).add(sunOffset)
        gameRenderer?.render(scene, cameraMain.object!)
        gameLabelRenderer?.render(scene, cameraMain.object!)
        gameStats?.end()
    }
    animationFrameId = requestAnimationFrame(gameLoop)
}
//!FUNCTION