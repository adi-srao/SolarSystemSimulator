async function loadFiles(ObjPath, MtlPath) 
{
    // Loading OBJ file
    const objData = await fetch(ObjPath).then(response => response.text()); // Waits for the fetch to retrieve the .obj file's content and converts it to text
    let vertices = [];
    let normals = [];
    let textures = [];
    let faces = [];
    let lines = objData.split('\n');

    for (let line of lines) 
    {
        line = line.trim();
        if (line.startsWith('#')) continue; // Skip comments

        const parts = line.split(' ');
        const identifier = parts[0];

        switch (identifier) 
        {
            case 'v': // Vertex
                vertices.push(parts.slice(1, 4).map(Number));
                break;
            case 'vn': // Normal
                normals.push(parts.slice(1, 4).map(Number));
                break;
            case 'vt': // Texture coordinate
                textures.push(parts.slice(1, 3).map(Number));
                break;
            case 'usemtl': break;   // Ignore Material Name
            case 'f': // Face
                let face = { vertices: [], textures: [], normals: []};
                for (let i = 1; i < parts.length; i++) 
                {
                    let indices = parts[i].split('/');                                //Face data stored as vertex index + 1/texture index +1 /normal index +1
                    face.vertices.push(parseInt(indices[0]) - 1);
                    if (indices[1]) face.textures.push(parseInt(indices[1]) - 1);
                    if (indices[2]) face.normals.push(parseInt(indices[2]) - 1);
                }
                faces.push(face);
                break;
        }
    }


    // Loading MTL file
    const mtlData = await fetch(MtlPath).then(response => response.text()); // Waits for the fetch to retrieve the .mtl file's content and converts it to text
    let specExp = 0.0;    
    let ambColour = [];
    let diffColour = [];
    let specColour = [];
    let emmissionColour = [];
    let linesMtl = mtlData.split('\n');
    
    for (let line of linesMtl) 
    {
        line = line.trim();
        if (line.startsWith('#')) continue; // Skip comments
        
        const parts = line.split(' ');
        const identifier = parts[0];

        switch (identifier)
        {
            case 'newmtl': break; // Ignore Material name
            case 'Ns':
                specExp = parseFloat(parts[1]);
                break;
            case 'Ka': break; // Ignore Ambient Colour
            case 'Kd':
                diffColour = parts.slice(1, 4).map(Number);
                break;
            case 'Ks':
                specColour = parts.slice(1, 4).map(Number);
                break;
            case 'Ke':
                emmissionColour = parts.slice(1, 4).map(Number);
                break;
            case 'Ni':
                refracIndex = parseFloat(parts[1]);
                break;
            case 'd':
                opaque = parseFloat(parts[1]);
                break;
            case 'illum': break; // Multiple Reflections are not wanted
        }
    }

    return new Planet(vertices, normals, textures, faces, specExp, ambColour, diffColour, 
        specColour, emmissionColour, opaqe);
}