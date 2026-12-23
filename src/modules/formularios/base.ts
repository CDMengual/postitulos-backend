export type Campo = {
  id: string
  label: string
  type: string
  required: boolean
  multiple?: boolean
  options?: string[]
}

export const BASE_CAMPOS_COMUNES: Campo[] = [
  { id: 'dni', label: 'DNI', type: 'text', required: true },
  { id: 'nombre', label: 'Nombre', type: 'text', required: true },
  { id: 'apellido', label: 'Apellido', type: 'text', required: true },
  { id: 'email', label: 'Correo electrónico', type: 'email', required: true },
  { id: 'celular', label: 'Celular de contacto', type: 'text', required: true },
  { id: 'distrito_residencia', label: 'Distrito de residencia', type: 'select', required: true },
  {
    id: 'titulo_docente_tramo_pedagogico',
    label: 'Título docente o tramo pedagógico',
    type: 'text',
    required: false,
  },
  {
    id: 'nivel_desempenio',
    label: '¿En qué nivel se desempeña? Seleccione el nivel en que posee mayor carga horaria.',
    type: 'select',
    required: false,
  },
  { id: 'dni_adjunto', label: 'Carga de DNI', type: 'file', required: true },
  { id: 'titulo_adjunto', label: 'Carga de título', type: 'file', required: true },
]
