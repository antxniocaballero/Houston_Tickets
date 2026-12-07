export type EstadoTicket = "Nueva" | "En proceso" | "Terminada" | "Eliminada";
export type Importancia = "Baja" | "Media" | "Alta" | "Crítica";

export interface Comentario {
  id: string;
  autor: string;
  texto: string;
  fecha: string;
}

export interface Ticket {
  id: string;
  titulo: string;
  descripcion: string;
  importancia: Importancia;
  estado: EstadoTicket;
  tecnico: string;
  fecha: string;
  imagenUri?: string;
  diagnosticoIA?: string;
  comentarios: Comentario[];
}

export interface CuentaUsuario {
  email: string;
  password: string;
  nombre: string;
}

export const TECNICOS_DISPONIBLES = [
  "Sin asignar",
  "Carlos Mendoza",
  "Laura Gómez",
  "Antonio Caballero",
  "Sofía Ruiz",
];

export const ESTADOS: EstadoTicket[] = [
  "Nueva",
  "En proceso",
  "Terminada",
  "Eliminada",
];
export const IMPORTANCIAS: Importancia[] = ["Baja", "Media", "Alta", "Crítica"];
