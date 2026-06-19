# Solar System Simulator
### GPU-Accelerated 3D WebGL Rendering

An interactive 3D solar system simulation built with raw WebGL (no Three.js or external 3D libraries), featuring a full Model–View–Projection pipeline, per-fragment Phong lighting, depth buffering, and dynamic planet/orbit management.

---

## Features

- **Full MVP transformation pipeline** implemented in GLSL vertex shaders — model, view, and projection matrices computed and composed entirely on the GPU
- **Per-fragment Phong lighting** with diffuse and specular terms, vertex normal interpolation, and correct normalisation in the fragment shader
- **Depth buffering** for correct occlusion of overlapping planetary bodies and orbits
- **Dynamic planet and orbit management** — add and remove planets at runtime with coupled data structures that prevent orphaned entities and stale GPU buffers
- **Continuous simultaneous animation** — planets spin on their own axes while orbiting, with local rotation and scaling isolated from orbital translation via matrix composition order (`Translation * Rotation * Scale`)
- **State-machine input system** with mode-locked editing to prevent interaction with objects mid-modification

---

## Rendering Pipeline

```
CPU (JavaScript)
   │
   ├── Model Matrix  (per-planet: Translation × Rotation × Scale)
   ├── View Matrix   (camera position / orientation)
   └── Projection Matrix (perspective)
          │
          ▼
   GLSL Vertex Shader
   ├── gl_Position = Projection × View × Model × vertex
   └── Transformed normals passed to fragment stage
          │
          ▼
   GLSL Fragment Shader
   ├── Diffuse:  dot(normal, lightDir)
   └── Specular: Phong reflection term
          │
          ▼
   Framebuffer (with depth test enabled)
```

The transformation order `Translation * Rotation * Scale` ensures scaling and rotation occur around the object's local origin before the planet is positioned in world space. Orbital animation modifies only the translation component, leaving local spin and scale entirely independent.

---

## Dynamic Entity Management

Planets and their orbits are always created and destroyed as a pair, sharing the same index across both arrays. All mutations go through dedicated registration/deregistration functions — no rendering code touches the arrays directly. GPU vertex buffers are fully rebuilt on every modification, ensuring the renderer never draws from stale references. Editing is gated behind strict mode switching, preventing interaction with objects in mid-transition.

---

## Repository Structure

```
.
├── Source/          # JavaScript WebGL engine + GLSL shaders
├── Models/          # Planet geometry / mesh data
├── Screenshots/     # Preview images
└── Demo/            # Runnable demo
```

## Running

Open `Demo/index.html` (or equivalent entry point) in any WebGL-capable browser. No build step or dependencies required.

---

## Tech Stack

- **WebGL** (raw, no abstraction libraries)
- **JavaScript** — scene graph, entity management, input state machine
- **GLSL** — vertex and fragment shaders for MVP transforms and Phong lighting
- **HTML/CSS** — UI shell
