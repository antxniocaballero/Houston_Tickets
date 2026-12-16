export type EstadoTicket = "Abierto" | "En curso" | "Resuelto" | "Cerrado";
export type Importancia = "Baja" | "Media" | "Alta" | "Crítica";
export type CategoriaTicket =
  | "Hardware"
  | "Software"
  | "Red"
  | "Correo"
  | "Otros";
export type RolUsuario = "Cliente" | "Tecnico" | "Admin";

export interface Comentario {
  id: string;
  autor: string;
  autorEmail?: string;
  rolAutor?: RolUsuario;
  texto: string;
  fecha: string;
}

export interface EventoHistorial {
  id: string;
  usuarioNombre: string;
  usuarioRol: string;
  accion: string;
  detalle: string;
  fecha: string;
}

export interface Ticket {
  id: string;
  titulo: string;
  descripcion: string;
  importancia: Importancia;
  categoria?: CategoriaTicket;
  estado: EstadoTicket;
  tecnico: string;
  fecha: string;
  imagenUri?: string;
  diagnosticoIA?: string;
  creadorEmail?: string;
  creadorNombre?: string;
  eliminado?: boolean;
  ticketsRelacionados?: string[];
  historial?: EventoHistorial[];
  comentarios: Comentario[];
}

export interface CuentaUsuario {
  email: string;
  password: string;
  nombre: string;
  rol?: RolUsuario;
  activo?: boolean;
}

export type UsuarioPublico = Omit<CuentaUsuario, "password">;

export const TECNICOS_DISPONIBLES = [
  "Sin asignar",
  "Carlos Mendoza",
  "Laura Gómez",
  "Antonio Caballero",
  "Sofía Ruiz",
];

export const ESTADOS: EstadoTicket[] = [
  "Abierto",
  "En curso",
  "Resuelto",
  "Cerrado",
];

export const CATEGORIAS_TICKET: CategoriaTicket[] = [
  "Hardware",
  "Software",
  "Red",
  "Correo",
  "Otros",
];

export const esSiguienteEstado = (
  estadoActual: EstadoTicket,
  nuevoEstado: EstadoTicket,
) => ESTADOS[ESTADOS.indexOf(estadoActual) + 1] === nuevoEstado;

export const IMPORTANCIAS: Importancia[] = ["Baja", "Media", "Alta", "Crítica"];
