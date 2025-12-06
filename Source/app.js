let gl, canvas, program;

const MODES = {
    TOPVIEW: 'topview',
    PERSPECTIVE: 'perspective'
};

const AXISDISPLAY = {
    NONE: 'none',
    ALL: 'all',
};

let currentMode = MODES.PERSPECTIVE;
let currentAxisDisplay = AXISDISPLAY.ALL;

let planets = [];
let orbits = [];
let axes = null;
let time = 0;

// Selection and interaction state
let selectedOrbitIndex = -1;
let isPaused = false;

// Camera rotation state (for 3D view mode)
let cameraRotation = { x: 0.3, y: 0 }; // Start with slight downward angle
let isDragging = false;
let lastMousePos = { x: 0, y: 0 };
let cameraDistance = 50; // Distance from origin

class Planet 
{
    constructor(vertices, normals, textures, faces, specExp, diffColour, specColour, 
        emmissionColour, opaque, rotateSpeed, scale = 1.0)
    {
        this.vertices = vertices;
        this.normals = normals;
        this.textures = textures;
        this.faces = faces;
        this.specExp = specExp;
        this.diffColour = (diffColour && diffColour.length === 3) ? diffColour : [0.8, 0.8, 0.8];
        this.originalDiffColour = [...this.diffColour]; // Store original color
        this.specColour = (specColour && specColour.length === 3) ? specColour : [1.0, 1.0, 1.0];
        this.emmissionColour = (emmissionColour && emmissionColour.length === 3) ? emmissionColour : [0.0, 0.0, 0.0];
        this.opaque = opaque;
        this.rotateSpeed = rotateSpeed;
        this.scale = scale;
        this.originalScale = scale; // Store original scale
        
        // Rotation quaternion using glMatrix (identity)
        this.rotationQuat = quat.create();
        
        this.setupBuffers();
    }
    
    // Populate position and normal buffers
    setupBuffers() 
    {
        let positionData = [];
        let normalData = [];
        
        for (let face of this.faces) {
            const numVertices = face.vertices.length;
            
            for (let i = 0; i < numVertices - 2; i++) 
            {
                const indices = [0, i + 1, i + 2];
                
                for (let idx of indices) 
                {
                    const vIdx = face.vertices[idx];
                    if (vIdx >= 0 && vIdx < this.vertices.length)
                        positionData.push(...this.vertices[vIdx]);
                    
                    if (face.normals.length > 0) 
                    {
                        const nIdx = face.normals[idx];
                        if (nIdx >= 0 && nIdx < this.normals.length)
                            normalData.push(...this.normals[nIdx]);
                    }
                }
            }
        }
        
        this.positionBuffer = gl.createBuffer();
        gl.bindBuffer(gl.ARRAY_BUFFER, this.positionBuffer);
        gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(positionData), gl.STATIC_DRAW);
        
        this.normalBuffer = gl.createBuffer();
        gl.bindBuffer(gl.ARRAY_BUFFER, this.normalBuffer);
        gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(normalData), gl.STATIC_DRAW);
        
        this.vertexCount = positionData.length / 3;
        
        console.log(`Buffer created: ${this.vertexCount} vertices, color: [${this.diffColour}]`);
    }
    
    updateRotation(deltaTime) 
    {
        // Rotate around Y axis using glMatrix
        const angle = this.rotateSpeed * deltaTime;
        const rotQuat = quat.create();
        quat.setAxisAngle(rotQuat, [0, 1, 0], angle);
        quat.multiply(this.rotationQuat, rotQuat, this.rotationQuat);
    }
    
    getModelMatrix(position = [0, 0, 0]) 
    {
        const modelMatrix = mat4.create();
        
        // Translate
        mat4.translate(modelMatrix, modelMatrix, position);
        
        // Rotate using quaternion
        const rotationMatrix = mat4.create();
        mat4.fromQuat(rotationMatrix, this.rotationQuat);
        mat4.multiply(modelMatrix, modelMatrix, rotationMatrix);
        
        // Scale
        mat4.scale(modelMatrix, modelMatrix, [this.scale, this.scale, this.scale]);
        
        return modelMatrix;
    }
    
    render(modelMatrix, lightPosition, viewPosition) 
    {
        // Bind position buffer
        const positionLoc = gl.getAttribLocation(program, 'a_position');
        gl.bindBuffer(gl.ARRAY_BUFFER, this.positionBuffer);
        gl.enableVertexAttribArray(positionLoc);
        gl.vertexAttribPointer(positionLoc, 3, gl.FLOAT, false, 0, 0);
        
        // Bind normal buffer
        const normalLoc = gl.getAttribLocation(program, 'a_normal');
        gl.bindBuffer(gl.ARRAY_BUFFER, this.normalBuffer);
        gl.enableVertexAttribArray(normalLoc);
        gl.vertexAttribPointer(normalLoc, 3, gl.FLOAT, false, 0, 0);
        
        // Set up uniforms
        const modelLoc = gl.getUniformLocation(program, 'u_model');
        const colorLoc = gl.getUniformLocation(program, 'u_color');
        const lightPosLoc = gl.getUniformLocation(program, 'u_lightPosition');
        const viewPosLoc = gl.getUniformLocation(program, 'u_viewPosition');
        const ambientLoc = gl.getUniformLocation(program, 'u_ambientColor');
        const specularLoc = gl.getUniformLocation(program, 'u_specularColor');
        const shininessLoc = gl.getUniformLocation(program, 'u_shininess');
        const emissionLoc = gl.getUniformLocation(program, 'u_emissionColor');
        
        gl.uniformMatrix4fv(modelLoc, false, modelMatrix);
        gl.uniform3fv(colorLoc, new Float32Array(this.diffColour));
        gl.uniform3fv(lightPosLoc, new Float32Array(lightPosition));
        gl.uniform3fv(viewPosLoc, new Float32Array(viewPosition));
        gl.uniform3fv(ambientLoc, new Float32Array([0.05, 0.05, 0.05])); // Minimal ambient lighting
        gl.uniform3fv(specularLoc, new Float32Array(this.specColour));
        gl.uniform1f(shininessLoc, this.specExp);
        gl.uniform3fv(emissionLoc, new Float32Array(this.emmissionColour));
        
        // Draw
        gl.drawArrays(gl.TRIANGLES, 0, this.vertexCount);
        
        const err = gl.getError();
        if (err !== 0 && !this.errorLogged) {
            console.error(`WebGL error during draw: ${err}`);
            this.errorLogged = true;
        }
    }
}

class Orbit 
{
    constructor(star, radius, planet, revolveSpeed) 
    {
        this.star = star;
        this.radius = radius;
        this.semiMajorAxis = radius;
        this.semiMinorAxis = radius * (0.7); // 70-95% of major axis
        this.planet = planet;
        this.revolveSpeed = revolveSpeed;
        this.originalRevolveSpeed = revolveSpeed;
        this.angle = Math.random() * Math.PI * 2; // Random starting angle
        this.revolutionQuat = quat.create();
        this.isPaused = false;
        this.manualRotationAxis = null;
        
        // Create elliptical orbit geometry
        this.createOrbitEllipse();
    }
    
    // Outline elliptical orbit path
    createOrbitEllipse() 
    {
        const segments = 200;
        const vertices = [];
        
        for (let i = 0; i <= segments; i++) 
        {
            const theta = (i / segments) * Math.PI * 2;
            const x = this.semiMajorAxis * Math.cos(theta);
            const z = this.semiMinorAxis * Math.sin(theta);
            vertices.push(x, 0, z);
        }
        
        this.orbitBuffer = gl.createBuffer();
        gl.bindBuffer(gl.ARRAY_BUFFER, this.orbitBuffer);
        gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(vertices), gl.STATIC_DRAW);
        this.orbitVertexCount = segments + 1;
    }
    
    renderOrbit(viewProjectionMatrix) 
    {
        const positionLoc = gl.getAttribLocation(program, 'a_position');
        if (positionLoc === -1) return;
        
        gl.bindBuffer(gl.ARRAY_BUFFER, this.orbitBuffer);
        gl.enableVertexAttribArray(positionLoc);
        gl.vertexAttribPointer(positionLoc, 3, gl.FLOAT, false, 0, 0);
        
        // Set identity model matrix for orbit
        const modelLoc = gl.getUniformLocation(program, 'u_model');
        const identityMatrix = mat4.create();
        gl.uniformMatrix4fv(modelLoc, false, identityMatrix);
        
        // Set white color for orbit
        const colorLoc = gl.getUniformLocation(program, 'u_color');
        gl.uniform3fv(colorLoc, new Float32Array([1.0, 1.0, 1.0]));
        
        // Turn off lighting for orbit lines by setting emission to white
        const emissionLoc = gl.getUniformLocation(program, 'u_emissionColor');
        gl.uniform3fv(emissionLoc, new Float32Array([1.0, 1.0, 1.0]));
        
        // Draw orbit as line loop
        gl.drawArrays(gl.LINE_LOOP, 0, this.orbitVertexCount);
        
        // Reset emission
        gl.uniform3fv(emissionLoc, new Float32Array([0.0, 0.0, 0.0]));
    }
    
    updateRevolution(deltaTime) 
    {
        // Only revolve if not paused
        if (!this.isPaused) {
            this.angle += this.revolveSpeed * deltaTime;
            quat.setAxisAngle(this.revolutionQuat, [0, 1, 0], this.angle);
        }
    }
    
    getPosition() 
    {
        // Calculate position based on elliptical orbit
        const x = this.semiMajorAxis * Math.cos(this.angle);
        const z = this.semiMinorAxis * Math.sin(this.angle);
        const starPos = this.star ? [0, 0, 0] : [0, 0, 0];
        
        return [starPos[0] + x, starPos[1], starPos[2] + z];
    }
    
    render() 
    {
        const position = this.getPosition();
        const modelMatrix = this.planet.getModelMatrix(position);
        // Pass light and view positions (these will be set in main render loop)
        this.planet.render(modelMatrix, this.lightPosition || [0, 0, 0], this.viewPosition || [0, 10, 25]);
    }
}

async function init() 
{
    canvas = document.getElementById('gl-canvas');
    gl = canvas.getContext('webgl');
    
    // Load shaders
    try 
    {
        const vertexShader = await loadShader(gl, gl.VERTEX_SHADER, './vertex_shader.glsl');
        const fragmentShader = await loadShader(gl, gl.FRAGMENT_SHADER, './fragment_shader.glsl');
        
        if (!vertexShader || !fragmentShader) 
        {
            console.error('Failed to load shaders');
            return;
        }

        program = createProgram(gl, vertexShader, fragmentShader);
        
        if (!program) 
        {
            console.error('Failed to create program');
            return;
        }
        
        console.log('Program created successfully');
        gl.useProgram(program);
    } 
    catch (error) 
    {
        console.error('Error loading shaders:', error);
        return;
    }
    
    // Load models
    await loadModels();
    
    // Set up WebGL state
    gl.enable(gl.DEPTH_TEST);
    gl.disable(gl.CULL_FACE);
    gl.clearColor(0.1, 0.1, 0.2, 1.0);
    gl.viewport(0, 0, canvas.width, canvas.height);
    
    console.log('WebGL setup complete');
    console.log('Canvas size:', canvas.width, 'x', canvas.height);
    
    // Set up event listeners
    setupEventListeners();
    
    console.log('Initialization complete, starting render loop');
    
    // Start render loop
    requestAnimationFrame(render);
}

async function loadModels() 
{    
    try 
    {
        const Objects = ["Sphere", "Dodecahedron", "Icosahedron", "Octahedron", "Tetrahedron", "Cube"];

        for (let i = 0; i < Objects.length; i++) 
        {
            const objName = Objects[i];
            const objPath = `../Models/${objName}.obj`;
            const mtlPath = `../Models/${objName}.mtl`;
            
            console.log(`Loading ${objName}...`);
            
            try {
                const data = await loadFiles(objPath, mtlPath);
                
                console.log(`${objName} loaded: ${data.vertices.length} vertices, ${data.faces.length} faces`);
                
                let scale = 0.5 + i * 0.1;
                let emissionColor = [0.0, 0.0, 0.0];
                
                if (i === 0) {
                    scale = 4;
                    emissionColor = [5, 5, 5]; // White emission for sun
                }
                
                const planet = new Planet(
                    data.vertices, 
                    data.normals, 
                    data.textures, 
                    data.faces, 
                    data.specExp, 
                    data.diffColour,
                    data.specColour, 
                    emissionColor,
                    data.opaque,
                    0.5 + i * 0.2,
                    scale
                );
                
                if (i === 0) 
                    planets.push(planet);
                else 
                {
                    const orbit = new Orbit(
                        null,
                        3.0 + i * 4,
                        planet,
                        0.5 - i * 0.08
                    );
                    orbits.push(orbit);
                }
            } 
            catch (error) 
            {
                console.error(`Failed to load ${objName}:`, error);
            }
        }
        
        // Load axis model
        console.log('Loading Axis...');
        try 
        {
            const axisData = await loadFiles('../Models/Axis.obj', '../Models/Axis.mtl');
            console.log(`Axis loaded: ${axisData.vertices.length} vertices, ${axisData.faces.length} faces`);
            
            axes = new Planet(
                axisData.vertices,
                axisData.normals,
                axisData.textures,
                axisData.faces,
                axisData.specExp,
                axisData.diffColour,
                axisData.specColour,
                [0.4, 0, 0],
                axisData.opaque,
                0,
                1
            );
        } 
        catch (error) 
        {
            console.error('Failed to load Axis:', error);
        }
        
    } 
    catch (error) 
    { 
        console.error('Error loading models:', error); 
    }
}

let lastTime = 0;
let frameCount = 0;

function render(currentTime) {
    currentTime *= 0.001;
    const deltaTime = currentTime - lastTime;
    lastTime = currentTime;
    frameCount++;
    
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    
    if (frameCount % 120 === 0)
        console.log(`Frame ${frameCount}: Rendering ${planets.length} planets, ${orbits.length} orbits`);
    
    time += deltaTime;
    
    // Set up projection matrix using glMatrix
    const aspect = canvas.width / canvas.height;
    const projectionMatrix = mat4.create();
    
    if (currentMode === MODES.PERSPECTIVE)
        mat4.perspective(projectionMatrix, Math.PI / 4, aspect, 0.1, 100.0);
    else 
    {
        const size = 25;
        mat4.ortho(projectionMatrix, -size * aspect, size * aspect, -size, size, 0.1, 100.0);
    }
    
    // Set up view matrix using glMatrix
    let eye, center, up;
    if (currentMode === MODES.TOPVIEW) 
    {
        eye = vec3.fromValues(0, 70, 0);
        center = vec3.fromValues(0, 0, 0);
        up = vec3.fromValues(0, 0, -1); // Z-axis points up in top view
    } 
    else 
    {
        // Calculate camera position based on rotation angles
        const eyeX = cameraDistance * Math.sin(cameraRotation.y) * Math.cos(cameraRotation.x);
        const eyeY = cameraDistance * Math.sin(cameraRotation.x);
        const eyeZ = cameraDistance * Math.cos(cameraRotation.y) * Math.cos(cameraRotation.x);
        
        eye = vec3.fromValues(eyeX, eyeY, eyeZ);
        center = vec3.fromValues(0, 0, 0);
        up = vec3.fromValues(0, 1, 0); // Y-axis points up in perspective view
    }
    const viewMatrix = mat4.create();
    mat4.lookAt(viewMatrix, eye, center, up);
    
    // Combine projection and view
    const viewProjectionMatrix = mat4.create();
    mat4.multiply(viewProjectionMatrix, projectionMatrix, viewMatrix);
    
    const viewProjLoc = gl.getUniformLocation(program, 'u_viewProjection');
    gl.uniformMatrix4fv(viewProjLoc, false, viewProjectionMatrix);
    
    if (frameCount === 1)
        console.log(`Camera: eye=[${eye}], center=[${center}], mode=${currentMode}`);
    
    // Update and render planets about their own centres
    for (let planet of planets) 
    {
        planet.updateRotation(deltaTime);
        const modelMatrix = planet.getModelMatrix([0, 0, 0]);
        planet.render(modelMatrix, [0, 5, 10], eye); // Light position and view position
    }
    
    // Render orbit paths
    for (let orbit of orbits) 
        orbit.renderOrbit(viewProjectionMatrix);
    
    // Update and render orbiting planets
    for (let orbit of orbits) 
    {
        orbit.lightPosition = [0, 5, 10];
        orbit.viewPosition = eye;
        orbit.updateRevolution(deltaTime);
        
        // Only update planet rotation if not paused
        if (!orbit.isPaused)
            orbit.planet.updateRotation(deltaTime);
            
        orbit.render();
    }
    
    if (currentAxisDisplay === AXISDISPLAY.ALL && axes)
        drawAxes(eye);
    
    requestAnimationFrame(render);
}

function drawAxes(eye) 
{
    const modelMatrix = mat4.create();
    mat4.translate(modelMatrix, modelMatrix, [0, 15, 0]);
    axes.render(modelMatrix, [0, 5, 10], eye);
}

window.addEventListener('load', init);