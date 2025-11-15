varying vec_4 a_position
uniform mat_4 u_modelmatrix
uniform mat_4 u_viewmatrix
uniform mat_4 u_projectionmatrix

void main()
{
    gl_Position = u_projectionmatrix * u_viewmatrix * u_modelmatrix * a_position;
}

