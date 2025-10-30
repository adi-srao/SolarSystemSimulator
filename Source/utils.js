class ObjectLoader 
{
    static async loadFiles(ObjPath, MtlPath) 
    {
        const objData = await fetch(ObjPath).then(response => response.text()); // Waits for the fetch to retrieve the .obj file's content and converts it to text
        const vertices = [];
        const normals = [];
        const textures = [];
        const faces = [];
        const lines = objData.split('\n');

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
                case 'usemtl': // Material
                    const materialType = parts[1];
                    break;
                case 'f': // Face
                    const face = { vertices: [], textures: [], normals: [], material: materialType };
                    for (let i = 1; i < parts.length; i++) 
                    {
                        const indices = parts[i].split('/');                                //Face data stored as vertex index + 1/texture index +1 /normal index +1
                        face.vertices.push(parseInt(indices[0]) - 1);
                        if (indices[1]) face.textures.push(parseInt(indices[1]) - 1);
                        if (indices[2]) face.normals.push(parseInt(indices[2]) - 1);
                    }
                    faces.push(face);
                    break;
            }

        const mtlData = await fetch(MtlPath).then(response => response.text()); // Waits for the fetch to retrieve the .mtl file's content and converts it to text
        const
        }
    }

}