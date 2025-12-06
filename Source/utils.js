// Setting up gl-matrix namespace
const { mat4, mat3, vec3, quat } = glMatrix;

async function loadFiles(ObjPath, MtlPath) 
{
    console.log(`Fetching ${ObjPath}...`);
    // Loading OBJ files
    const objData = await fetch(ObjPath).then(response => 
        {
        if (!response.ok) throw new Error(`Failed to load ${ObjPath}: ${response.status}`);
        return response.text();
        }
    );
    
    let vertices = [];
    let normals = [];
    let textures = [];
    let faces = [];
    let lines = objData.split('\n');

    for (let line of lines) 
    {
        line = line.trim();
        if (line.startsWith('#')) continue;

        const parts = line.split(' ');
        const identifier = parts[0];

        switch (identifier) 
        {
            case 'v':
                vertices.push(parts.slice(1, 4).map(Number));
                break;
            case 'vn':
                normals.push(parts.slice(1, 4).map(Number));
                break;
            case 'vt':
                textures.push(parts.slice(1, 3).map(Number));
                break;
            case 'usemtl': break;
            case 'f':
                let face = { vertices: [], textures: [], normals: []};
                for (let i = 1; i < parts.length; i++) 
                {
                    let indices = parts[i].split('/');
                    face.vertices.push(parseInt(indices[0]) - 1);
                    if (indices[1]) face.textures.push(parseInt(indices[1]) - 1);
                    if (indices[2]) face.normals.push(parseInt(indices[2]) - 1);
                }
                faces.push(face);
                break;
        }
    }

    console.log(`Fetching ${MtlPath}...`);
    // Loading MTL file
    const mtlData = await fetch(MtlPath).then(response => {
        if (!response.ok) throw new Error(`Failed to load ${MtlPath}: ${response.status}`);
        return response.text();
    });
    
    let specExp = 0.0;    
    let ambColour = [];
    let diffColour = [];
    let specColour = [];
    let emmissionColour = [];
    let opaque = 1.0;
    let linesMtl = mtlData.split('\n');
    
    for (let line of linesMtl) 
    {
        line = line.trim();
        if (line.startsWith('#')) continue;
        
        const parts = line.split(' ');
        const identifier = parts[0];

        switch (identifier)
        {
            case 'newmtl': break;
            case 'Ns':
                specExp = parseFloat(parts[1]);
                break;
            case 'Ka': break;
            case 'Kd':
                diffColour = parts.slice(1, 4).map(Number);
                console.log(`Material diffuse color: [${diffColour}]`);
                break;
            case 'Ks':
                specColour = parts.slice(1, 4).map(Number);
                break;
            case 'Ke':
                emmissionColour = parts.slice(1, 4).map(Number);
                break;
            case 'Ni': break;
            case 'd':
                opaque = parseFloat(parts[1]);
                break;
            case 'illum': break;
        }
    }

    return { vertices, normals, textures, faces, specExp, ambColour, diffColour, 
        specColour, emmissionColour, opaque };
}

// Shader Handling functions - loading, compiling and linking
async function loadShader(gl, type, path) 
{
    console.log(`Loading shader: ${path}`);
    const source = await fetch(path).then(response => {
        if (!response.ok) throw new Error(`Failed to load shader ${path}: ${response.status}`);
        return response.text();
    });
    return compileShader(gl, type, source);
}

function compileShader(gl, type, source) 
{
    const shader = gl.createShader(type);
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    
    return shader;
}

function createProgram(gl, vertexShader, fragmentShader) {
    const program = gl.createProgram();
    gl.attachShader(program, vertexShader);
    gl.attachShader(program, fragmentShader);
    gl.linkProgram(program);
    
    return program;
}

function setupEventListeners() 
{
    // Keyboard controls
    document.addEventListener('keydown', (event) => 
    {
        const key = event.key.toLowerCase();
        
        switch(key) 
        {
            case 'p':
                currentMode = MODES.PERSPECTIVE;
                console.log('Switched to Perspective mode');
                break;

            case 'o':
                currentMode = MODES.TOPVIEW;
                console.log('Switched to Orthographic Top View mode');
                break;

            case 'a':
                currentAxisDisplay = currentAxisDisplay === AXISDISPLAY.ALL 
                    ? AXISDISPLAY.NONE 
                    : AXISDISPLAY.ALL;
                console.log('Axis display:', currentAxisDisplay);
                break;

            // Pause/unpause selected planet
            case 'u': 
                if (selectedOrbitIndex >= 0 && selectedOrbitIndex < orbits.length) 
                {
                    const orbit = orbits[selectedOrbitIndex];
                    orbit.isPaused = !orbit.isPaused;
                    console.log(`Planet ${selectedOrbitIndex} ${orbit.isPaused ? 'paused' : 'resumed'}`);
                }
                break;

            // Increase speed of selected planet
            case 'i':
                if (selectedOrbitIndex >= 0 && selectedOrbitIndex < orbits.length) 
                {
                    orbits[selectedOrbitIndex].revolveSpeed *= 1.1;
                    console.log(`Planet ${selectedOrbitIndex} speed increased to ${orbits[selectedOrbitIndex].revolveSpeed.toFixed(3)}`);
                }
                break;

             // Decrease speed of selected planet
            case 'd':
                if (selectedOrbitIndex >= 0 && selectedOrbitIndex < orbits.length) 
                {
                    orbits[selectedOrbitIndex].revolveSpeed *= 0.9;
                    console.log(`Planet ${selectedOrbitIndex} speed decreased to ${orbits[selectedOrbitIndex].revolveSpeed.toFixed(3)}`);
                }
                break;

            // Scale down selected planet (only when paused)
            case 's': 
                if (selectedOrbitIndex >= 0 && selectedOrbitIndex < orbits.length) 
                {
                    const orbit = orbits[selectedOrbitIndex];
                    if (orbit.isPaused) 
                    {
                        orbit.planet.scale *= 0.9;
                        console.log(`Planet ${selectedOrbitIndex} scaled down to ${orbit.planet.scale.toFixed(3)}`);
                    } 
                    else
                        console.log('Planet must be paused to scale');
                }
                break;

            // Scale up selected planet
            case 'l': 
                if (selectedOrbitIndex >= 0 && selectedOrbitIndex < orbits.length) 
                {
                    const orbit = orbits[selectedOrbitIndex];
                    if (orbit.isPaused) 
                        {
                        orbit.planet.scale *= 1.1;
                        console.log(`Planet ${selectedOrbitIndex} scaled up to ${orbit.planet.scale.toFixed(3)}`);
                    } 
                    else
                        console.log('Planet must be paused to scale');
                }
                break;

             // Rotate using x, y, z keys
            case 'x':
                rotatePlanetAxis(0, 0.1);
                break;
            case 'y':
                rotatePlanetAxis(1, 0.1);
                break;
            case 'z': 
                rotatePlanetAxis(2, 0.1);
                break;

             // Add a new planet
            case '+':
                case '=':
                    addPlanet();
                    break;

             // Remove selected planet
            case '-':
                case '_':
                    deletePlanet();
                    break;
        }
    }
    );
    
    // Mouse press detection for selection (orthographic view) and camera rotation (perspective view)
    canvas.addEventListener('mousedown', (event) => 
    {
        if (currentMode === MODES.PERSPECTIVE) 
        {
            // Camera rotation in perspective mode
            isDragging = true;
            lastMousePos = { x: event.clientX, y: event.clientY };
        } 
        else if (currentMode === MODES.TOPVIEW) 
            handleObjectPicking(event);
    });
    
    canvas.addEventListener('mousemove', (event) => 
    {
        if (isDragging && currentMode === MODES.PERSPECTIVE) 
        {
            const deltaX = event.clientX - lastMousePos.x;
            const deltaY = event.clientY - lastMousePos.y;
            
            // Update camera rotation angles
            cameraRotation.y -= deltaX * 0.01; 
            cameraRotation.x -= deltaY * 0.01;
            
            // Clamp X rotation to prevent flipping
            cameraRotation.x = Math.max(-Math.PI / 2 + 0.1, Math.min(Math.PI / 2 - 0.1, cameraRotation.x));
            
            lastMousePos = { x: event.clientX, y: event.clientY };
        }
    });
    
    canvas.addEventListener('mouseup', () => { isDragging = false; });
    
    canvas.addEventListener('mouseleave', () => { isDragging = false; });
    
    // Mouse wheel for zooming in perspective mode
    canvas.addEventListener('wheel', (event) => 
    {
        if (currentMode === MODES.PERSPECTIVE) 
            {
            event.preventDefault();
            const zoomSpeed = 0.001;
            cameraDistance += event.deltaY * zoomSpeed * cameraDistance;
            cameraDistance = Math.max(15, Math.min(100, cameraDistance)); // Clamp distance
        }
    }
    );
}

// Rotate selected planet about a specific axis (only when paused)
function rotatePlanetAxis(axis, angle) 
{
    if (selectedOrbitIndex >= 0 && selectedOrbitIndex < orbits.length) 
    {
        const orbit = orbits[selectedOrbitIndex];
        if (orbit.isPaused) 
        {
            const rotQuat = quat.create();
            const axisVec = [0, 0, 0];
            axisVec[axis] = 1;
            quat.setAxisAngle(rotQuat, axisVec, angle);
            quat.multiply(orbit.planet.rotationQuat, rotQuat, orbit.planet.rotationQuat);
            
            const axisNames = ['X', 'Y', 'Z'];
            console.log(`Planet ${selectedOrbitIndex} rotated about ${axisNames[axis]} axis`);
        } 

        else
            console.log('Planet must be paused to manually rotate');
    } 

    else 
        console.log('No planet selected');
}

// Handle object picking using raycasting
function handleObjectPicking(event) 
{
    const rect = canvas.getBoundingClientRect();
    const x = event.clientX - rect.left;
    const y = event.clientY - rect.top;
    
    // Convert to NDC space
    const ndcX = (x / canvas.width) * 2 - 1;
    const ndcY = -((y / canvas.height) * 2 - 1);
    
    // Looking down Y axis, so working in XZ plane
    const aspect = canvas.width / canvas.height;
    const size = 25;
    
    // Convert NDC to world coordinates for top view
    const worldX = ndcX * size * aspect;
    const worldZ = ndcY * size;
    
    let closestOrbit = -1;
    let minDist = Infinity;
    
    // Find closest orbit path to click position
    for (let i = 0; i < orbits.length; i++) 
    {
        const orbit = orbits[i];
        
        // Calculate distance from click to orbit ellipse
        let minOrbitDist = Infinity;
        
        // Sample points along the orbit path to find closest distance
        for (let angle = 0; angle < Math.PI * 2; angle += 0.1) 
        {
            const orbX = orbit.semiMajorAxis * Math.cos(angle);
            const orbZ = orbit.semiMinorAxis * Math.sin(angle);
            const dx = orbX - worldX;
            const dz = orbZ - worldZ;
            const dist = Math.sqrt(dx * dx + dz * dz);
            minOrbitDist = Math.min(minOrbitDist, dist);
        }
        
        if (minOrbitDist < minDist) 
        {
            minDist = minOrbitDist;
            closestOrbit = i;
        }
    }
    
    // Update selection - select the orbit whose path is closest
    if (closestOrbit !== -1) 
    {
        // Deselect previous
        if (selectedOrbitIndex >= 0 && selectedOrbitIndex < orbits.length)
            orbits[selectedOrbitIndex].planet.diffColour = [...orbits[selectedOrbitIndex].planet.originalDiffColour];
        
        // Select new
        selectedOrbitIndex = closestOrbit;
        const pos = orbits[closestOrbit].getPosition();
        
        // Highlight with bright white
        orbits[selectedOrbitIndex].planet.diffColour = [1.0, 1.0, 1.0];
        
        console.log(`Selected planet ${selectedOrbitIndex} (distance to orbit: ${minDist.toFixed(2)})`);
    } 

    else 
    {
        // Deselect if clicking empty space
        if (selectedOrbitIndex >= 0 && selectedOrbitIndex < orbits.length)
            orbits[selectedOrbitIndex].planet.diffColour = [...orbits[selectedOrbitIndex].planet.originalDiffColour];

        selectedOrbitIndex = -1;
        console.log('Deselected all planets');
    }
}

// Add a new planet to the system
async function addPlanet() 
{
    try 
    {
        // Find the next available model (cycle through the available models)
        const Objects = ["Dodecahedron", "Icosahedron", "Octahedron", "Tetrahedron", "Cube", "Sphere"];
        const modelIndex = orbits.length % Objects.length;
        const objName = Objects[modelIndex];
        const objPath = `../Models/${objName}.obj`;
        const mtlPath = `../Models/${objName}.mtl`;
        
        console.log(`Adding new planet: ${objName}...`);
        
        const data = await loadFiles(objPath, mtlPath);
        
        // Find the largest current semi-major axis
        let maxRadius = 0;
        for (let orbit of orbits)
            maxRadius = Math.max(maxRadius, orbit.semiMajorAxis);
    
        // Add new orbit with spacing while check for overlap
        let newRadius = maxRadius + 3.5 + Math.random() * 1.5; // Variable spacing
        const scale = 0.5 + (orbits.length * 0.1);
        
        // Generate a random color for the new planet
        const hue = (orbits.length * 137.5) % 360; // Golden angle for color distribution
        const color = hsvToRgb(hue, 0.7, 0.8);
        
        const planet = new Planet(
            data.vertices, 
            data.normals, 
            data.textures, 
            data.faces, 
            data.specExp, 
            color,
            data.specColour, 
            [0.0, 0.0, 0.0],
            data.opaque,
            0.5 + orbits.length * 0.1,
            scale
        );
        
        const orbit = new Orbit(
            null,
            newRadius,
            planet,
            0.5 - orbits.length * 0.05
        );
        
        orbits.push(orbit);
        console.log(`Planet added successfully at radius ${newRadius.toFixed(2)}. Total planets: ${orbits.length}`);
    } 
    catch (error) 
    {
        console.error('Failed to add planet:', error);
    }
}

// Delete the selected planet (minimum 3 planets must remain)
function deletePlanet() 
{
    if (orbits.length <= 3) 
    {
        console.log('Cannot delete: minimum 3 planets required');
        return;
    }
    
    if (selectedOrbitIndex >= 0 && selectedOrbitIndex < orbits.length) 
    {
        console.log(`Deleting planet ${selectedOrbitIndex}...`);
        orbits.splice(selectedOrbitIndex, 1);
        selectedOrbitIndex = -1;
        console.log(`Planet deleted. Remaining planets: ${orbits.length}`);
    } 
    else 
        console.log('No planet selected for deletion');
}

// Helper function to convert HSV to RGB
function hsvToRgb(h, s, v) 
{
    const c = v * s;
    const x = c * (1 - Math.abs(((h / 60) % 2) - 1));
    const m = v - c;
    
    let r, g, b;
    
    if (h < 60)
        [r, g, b] = [c, x, 0];
    else if (h < 120)
        [r, g, b] = [x, c, 0];
    else if (h < 180)
        [r, g, b] = [0, c, x];
    else if (h < 240)
        [r, g, b] = [0, x, c];
    else if (h < 300)
        [r, g, b] = [x, 0, c];
    else
        [r, g, b] = [c, 0, x];
    
    return [r + m, g + m, b + m];
}