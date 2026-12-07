import {
  CategoriaTicket,
  CuentaUsuario,
  EstadoTicket,
  esSiguienteEstado,
  EventoHistorial,
  Importancia,
  IMPORTANCIAS,
  Ticket,
} from "../types/ticket";

export type ErrorValidacionEntrada = "nombre" | "correo" | "contrasena";
export type ErrorValidacionTicket =
  | "titulo"
  | "descripcion"
  | "categoria"
  | "importancia";
export type ErrorRegistro = ErrorValidacionEntrada | "duplicado";

const EMAIL_VALIDO = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export const validarEmail = (email: string) =>
  EMAIL_VALIDO.test(email.trim());

export const validarNombre = (nombre: string) => nombre.trim().length >= 3;

export const validarContrasena = (contrasena: string) =>
  contrasena.trim().length >= 4;

export const validarDatosRegistro = (
  nombre: string,
  email: string,
  contrasena: string,
): ErrorValidacionEntrada | null => {
  if (!validarNombre(nombre)) return "nombre";
  if (!validarEmail(email)) return "correo";
  if (!validarContrasena(contrasena)) return "contrasena";
  return null;
};

export const validarCredenciales = (
  email: string,
  contrasena: string,
): Exclude<ErrorValidacionEntrada, "nombre"> | null => {
  if (!validarEmail(email)) return "correo";
  if (!validarContrasena(contrasena)) return "contrasena";
  return null;
};

export const autenticarCuenta = (
  cuentas: CuentaUsuario[],
  email: string,
  contrasena: string,
): CuentaUsuario | "inactivo" | null => {
  if (validarCredenciales(email, contrasena)) return null;
  const cuenta = cuentas.find(
    (item) =>
      item.email.toLowerCase() === email.trim().toLowerCase() &&
      item.password === contrasena,
  );
  if (!cuenta) return null;
  return cuenta.activo === false ? "inactivo" : cuenta;
};

export const validarDatosTicket = (
  titulo: string,
  descripcion: string,
  categoria: CategoriaTicket | null | undefined,
  importancia: Importancia | null | undefined,
): ErrorValidacionTicket | null => {
  if (titulo.trim().length < 4) return "titulo";
  if (descripcion.trim().length < 10) return "descripcion";
  if (!categoria) return "categoria";
  if (!importancia || !IMPORTANCIAS.includes(importancia)) {
    return "importancia";
  }
  return null;
};

export const filtrarTicketsPorRol = (
  tickets: Ticket[],
  usuario: CuentaUsuario | null,
) => {
  if (!usuario) return [];
  if (usuario.rol === "Admin") return tickets;
  if (usuario.rol === "Tecnico") {
    return tickets.filter((ticket) => ticket.tecnico === usuario.nombre);
  }
  if (usuario.rol === "Cliente") {
    return tickets.filter(
      (ticket) =>
        ticket.creadorEmail?.toLowerCase() === usuario.email.toLowerCase(),
    );
  }
  return [];
};

export const registrarEventoHistorial = (
  ticket: Ticket,
  usuario: CuentaUsuario | null,
  accion: string,
  detalle: string,
  fecha = new Date(),
): Ticket => {
  const evento: EventoHistorial = {
    id: `${fecha.getTime()}-${Math.random().toString(36).slice(2)}`,
    usuarioNombre: usuario?.nombre ?? "Sistema",
    usuarioRol: usuario?.rol ?? "Admin",
    accion,
    detalle,
    fecha: fecha.toLocaleString(),
  };
  return { ...ticket, historial: [...(ticket.historial ?? []), evento] };
};

export interface DatosNuevoTicket {
  id: string;
  titulo: string;
  descripcion: string;
  importancia: Importancia;
  categoria: CategoriaTicket;
  tecnico: string;
  imagenUri?: string;
}

export const crearTicketConHistorial = (
  datos: DatosNuevoTicket,
  usuario: CuentaUsuario | null,
  fecha = new Date(),
): Ticket => {
  const ticket: Ticket = {
    ...datos,
    titulo: datos.titulo.trim(),
    descripcion: datos.descripcion.trim(),
    estado: "Abierto",
    fecha: fecha.toLocaleTimeString([], {
      hour: "2-digit",
      minute: "2-digit",
    }),
    creadorEmail: usuario?.email,
    creadorNombre: usuario?.nombre,
    comentarios: [],
  };
  let registrado = registrarEventoHistorial(
    ticket,
    usuario,
    "Creación del ticket",
    `Ticket creado: ${ticket.titulo}`,
    fecha,
  );
  if (datos.tecnico !== "Sin asignar") {
    registrado = registrarEventoHistorial(
      registrado,
      usuario,
      "Asignación de técnico",
      `Asignado a ${datos.tecnico}`,
      fecha,
    );
  }
  return registrado;
};

export const actualizarTicketConHistorial = (
  ticket: Ticket,
  cambios: Partial<Ticket>,
  usuario: CuentaUsuario | null,
  fecha = new Date(),
): Ticket | null => {
  if (cambios.tecnico !== undefined && usuario?.rol !== "Admin") return null;
  if (
    cambios.estado !== undefined &&
    usuario?.rol !== "Tecnico" &&
    usuario?.rol !== "Admin"
  ) {
    return null;
  }
  if (
    cambios.estado &&
    cambios.estado !== ticket.estado &&
    !esSiguienteEstado(ticket.estado, cambios.estado)
  ) {
    return null;
  }

  let actual: Ticket = { ...ticket, ...cambios, historial: ticket.historial };
  if (cambios.estado && cambios.estado !== ticket.estado) {
    actual = registrarEventoHistorial(
      actual,
      usuario,
      "Cambio de estado",
      `${ticket.estado} -> ${cambios.estado}`,
      fecha,
    );
  }
  if (
    cambios.tecnico !== undefined &&
    cambios.tecnico !== ticket.tecnico
  ) {
    actual = registrarEventoHistorial(
      actual,
      usuario,
      "Asignación de técnico",
      cambios.tecnico === "Sin asignar"
        ? "Técnico sin asignar"
        : `Asignado a ${cambios.tecnico}`,
      fecha,
    );
  }
  if (cambios.titulo !== undefined && cambios.titulo !== ticket.titulo) {
    actual = registrarEventoHistorial(
      actual,
      usuario,
      "Edición del título",
      "Título actualizado",
      fecha,
    );
  }
  if (
    cambios.descripcion !== undefined &&
    cambios.descripcion !== ticket.descripcion
  ) {
    actual = registrarEventoHistorial(
      actual,
      usuario,
      "Edición de la descripción",
      "Descripción actualizada",
      fecha,
    );
  }
  if (
    cambios.importancia !== undefined &&
    cambios.importancia !== ticket.importancia
  ) {
    actual = registrarEventoHistorial(
      actual,
      usuario,
      "Edición de prioridad/categoría",
      `Prioridad: ${ticket.importancia} -> ${cambios.importancia}`,
      fecha,
    );
  }
  if (
    cambios.categoria !== undefined &&
    cambios.categoria !== ticket.categoria
  ) {
    actual = registrarEventoHistorial(
      actual,
      usuario,
      "Edición de prioridad/categoría",
      `Categoría: ${ticket.categoria ?? "Otros"} -> ${cambios.categoria}`,
      fecha,
    );
  }
  return actual;
};

export const crearTicketsDemostracion = (): Ticket[] => {
  const usuarioDemo: CuentaUsuario = {
    email: "cliente@gmail.com",
    password: "",
    nombre: "Cliente Demo",
    rol: "Cliente",
    activo: true,
  };
  const ejemplos: DatosNuevoTicket[] = [
    {
      id: "demo-hardware-abierto",
      titulo: "Portátil no enciende",
      descripcion:
        "El portátil no inicia después de conectar el cargador; no muestra luces.",
      importancia: "Alta",
      categoria: "Hardware",
      tecnico: "Sin asignar",
    },
    {
      id: "demo-software-curso",
      titulo: "Aplicación de inventario se bloquea",
      descripcion:
        "La aplicación se cierra al exportar el informe mensual de inventario.",
      importancia: "Media",
      categoria: "Software",
      tecnico: "David Fenor",
    },
    {
      id: "demo-red-resuelto",
      titulo: "Conexión Wi-Fi inestable",
      descripcion:
        "La conexión se interrumpía varias veces durante las videollamadas.",
      importancia: "Crítica",
      categoria: "Red",
      tecnico: "David Fenor",
    },
    {
      id: "demo-correo-cerrado",
      titulo: "Configuración de correo actualizada",
      descripcion:
        "Se completó la configuración de la cuenta en el nuevo dispositivo.",
      importancia: "Baja",
      categoria: "Correo",
      tecnico: "Raúl Ros",
    },
  ];
  const estados: EstadoTicket[] = ["Abierto", "En curso", "Resuelto", "Cerrado"];
  const adminDemo: CuentaUsuario = {
    email: "antxnio@gmail.com",
    password: "",
    nombre: "Antonio José",
    rol: "Admin",
    activo: true,
  };
  const tecnicoDemo: CuentaUsuario = {
    email: "david@gmail.com",
    password: "",
    nombre: "David Fenor",
    rol: "Tecnico",
    activo: true,
  };

  return ejemplos.map((ejemplo, index) => {
    let ticket = crearTicketConHistorial(
      { ...ejemplo, tecnico: "Sin asignar" },
      usuarioDemo,
    );
    if (ejemplo.tecnico !== "Sin asignar") {
      ticket =
        actualizarTicketConHistorial(
          ticket,
          { tecnico: ejemplo.tecnico },
          adminDemo,
        ) ?? ticket;
    }
    for (let paso = 1; paso <= index; paso += 1) {
      ticket =
        actualizarTicketConHistorial(
          ticket,
          { estado: estados[paso] },
          tecnicoDemo,
        ) ?? ticket;
    }
    return ticket;
  });
};
