let gl, canvas, program;

const MODES = {
    TOPVIEW: 'topview',
    PERSPECTIVE: 'perspective'
};

const AXISDISPLAY = {
    NONE: 'none',
    ALL: 'all',
}

let currentMode = MODES.PERSPECTIVE;
let currentAxisDisplay = AXISDISPLAY.ALL;

let vertices = [];
let centres = [];
let orbits = [];

class Planet {
    constructor(vertices, normals, textures, faces, specExp, diffColour, specColour, 
        emmissionColour, opaque, rotateSpeed)
    {
        
    }
}

class Orbit {
    constructor(star, radius, planet, revolveSpeed) {
        this.star = star;
        this.radius = radius;
        this.planet = planet;
        this.revolveSpeed = revolveSpeed;
    }


}