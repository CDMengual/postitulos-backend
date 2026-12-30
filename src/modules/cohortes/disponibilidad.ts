const getCapacidad = (value: number | null | undefined) => Math.max(value ?? 0, 0)

export const calcularDisponibilidad = ({
  cupos,
  cuposListaEspera,
  inscriptosTotales,
  enEspera,
}: {
  cupos?: number | null
  cuposListaEspera?: number | null
  enEspera: number
  inscriptosTotales: number
}) => {
  const capacidadRegular = getCapacidad(cupos)
  const capacidadEspera = getCapacidad(cuposListaEspera)
  const cuposTotales = capacidadRegular + capacidadEspera
  const inscriptosRegulares = Math.min(inscriptosTotales - enEspera, capacidadRegular)
  const inscriptosEspera = inscriptosTotales - inscriptosRegulares
  const cuposDisponibles = Math.max(Math.min(capacidadRegular - inscriptosRegulares, cuposTotales - inscriptosTotales), 0)
  const cuposEsperaDisponibles = Math.max(capacidadEspera - inscriptosEspera, 0)
  const cuposTotalesDisponibles = Math.max(cuposTotales - inscriptosTotales, 0)

  return {
    cupos: capacidadRegular,
    cuposListaEspera: capacidadEspera,
    cuposTotales,
    inscriptosRegulares,
    inscriptosEspera,
    inscriptosTotales,
    cuposDisponibles,
    cuposEsperaDisponibles,
    cuposTotalesDisponibles,
    inscripcionHabilitada: cuposTotalesDisponibles > 0,
  }
}

type Convocatoria = {
  estado: string
  inscripcionPausada: boolean
  formularioId: number | null
  fechaInicioInscripcion: Date | null
  fechaFinInscripcion: Date | null
}

const calendario = new Intl.DateTimeFormat('sv-SE', { timeZone: 'America/Argentina/Buenos_Aires' })

export function periodo(c: Convocatoria, now = new Date()) {
  const hoy = calendario.format(now)
  if (c.fechaFinInscripcion && hoy > c.fechaFinInscripcion.toISOString().slice(0, 10)) return 'Cerrada'
  if (c.fechaInicioInscripcion && hoy < c.fechaInicioInscripcion.toISOString().slice(0, 10)) return 'Próximamente'
  return null
}

export function bloqueo(c: Convocatoria, now = new Date()) {
  if (c.estado !== 'ACTIVA') return 'Cerrada'
  if (c.inscripcionPausada) return 'Pausada'
  if (!c.formularioId) return 'Sin formulario'
  return periodo(c, now)
}

export function evaluarConvocatoria(c: Convocatoria & {
  cupos: number | null
  cuposListaEspera: number | null
  inscriptos: { estado: string }[]
}, now = new Date()) {
  const capacidad = calcularDisponibilidad({
    cupos: c.cupos,
    cuposListaEspera: c.cuposListaEspera,
    inscriptosTotales: c.inscriptos.length,
    enEspera: c.inscriptos.filter(i => i.estado === 'LISTA_ESPERA').length,
  })
  const motivo = bloqueo(c, now)
  const estadoInscripcion = motivo ?? (!capacidad.inscripcionHabilitada ? 'Cupos agotados'
    : capacidad.cuposDisponibles ? 'Abierta' : 'Lista de espera')
  return {
    ...capacidad, estadoInscripcion,
    inscripcionHabilitada: !motivo && capacidad.inscripcionHabilitada,
    tieneCuposDisponibles: capacidad.inscripcionHabilitada,
    sinCuposDisponibles: !capacidad.inscripcionHabilitada,
  }
}

export const ocupacionSelect = {
  select: { estado: true },
  where: { estado: { not: 'RECHAZADA' as const } },
}
