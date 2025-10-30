import * as THREE from 'three';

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
let objects = [];

class Object {
    constructor()
}

class Orbit {
    constructor(radius, ) {
        this.radius = radius;
    }
}