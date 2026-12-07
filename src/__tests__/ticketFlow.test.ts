import {
  autenticarCuenta,
  actualizarTicketConHistorial,
  crearTicketConHistorial,
  crearTicketsDemostracion,
  filtrarTicketsPorRol,
  validarCredenciales,
  validarDatosRegistro,
  validarDatosTicket,
} from "../services/ticketFlow";
import { CuentaUsuario, EstadoTicket, Ticket } from "../types/ticket";

const admin: CuentaUsuario = {
  email: "admin@gmail.com",
  password: "admin1",
  nombre: "Admin Demo",
  rol: "Admin",
  activo: true,
};
const tecnico: CuentaUsuario = {
  email: "tecnico@gmail.com",
  password: "tec1",
  nombre: "Técnico Demo",
  rol: "Tecnico",
  activo: true,
};
const cliente: CuentaUsuario = {
  email: "cliente@gmail.com",
  password: "cli1",
  nombre: "Cliente Demo",
  rol: "Cliente",
  activo: true,
};

const crearTicket = (
  id: string,
  creador: CuentaUsuario = cliente,
  asignado = "Sin asignar",
) =>
  crearTicketConHistorial(
    {
      id,
      titulo: "Fallo del equipo",
      descripcion: "El equipo muestra un error al iniciar la sesión.",
      importancia: "Alta",
      categoria: "Hardware",
      tecnico: asignado,
    },
    creador,
    new Date("2026-01-15T10:00:00.000Z"),
  );

describe("flujo de tickets", () => {
  it("valida registro e inicio de sesión y respeta el estado de la cuenta", () => {
    expect(validarDatosRegistro("  ", "user@gmail.com", "1234")).toBe(
      "nombre",
    );
    expect(
      validarDatosRegistro("Ana", "correo-invalido", "1234"),
    ).toBe("correo");
    expect(
      validarDatosRegistro("Ana", "ana@gmail.com", "123"),
    ).toBe("contrasena");
    expect(
      validarDatosRegistro("Ana Demo", "ana@gmail.com", "1234"),
    ).toBeNull();
    expect(validarCredenciales("no-es-email", "1234")).toBe("correo");
    expect(validarCredenciales("ana@gmail.com", "123")).toBe("contrasena");

    const cuentas = [
      admin,
      tecnico,
      cliente,
      { ...cliente, email: "inactivo@gmail.com", activo: false },
    ];
    expect(autenticarCuenta(cuentas, admin.email, admin.password)).toEqual(
      admin,
    );
    expect(
      autenticarCuenta(cuentas, tecnico.email, tecnico.password),
    ).toEqual(tecnico);
    expect(
      autenticarCuenta(cuentas, cliente.email, cliente.password),
    ).toEqual(cliente);
    expect(
      autenticarCuenta(cuentas, "inactivo@gmail.com", cliente.password),
    ).toBe("inactivo");
    expect(autenticarCuenta(cuentas, cliente.email, "incorrecta")).toBeNull();
  });

  it("limita cada rol a sus tickets y deja al administrador ver todos", () => {
    const ticketCliente = crearTicket("cliente-1");
    const ticketTecnico: Ticket = {
      ...crearTicket("tecnico-1", { ...cliente, email: "otra@gmail.com" }),
      tecnico: tecnico.nombre,
    };
    const tickets = [ticketCliente, ticketTecnico];

    expect(filtrarTicketsPorRol(tickets, cliente)).toEqual([ticketCliente]);
    expect(filtrarTicketsPorRol(tickets, tecnico)).toEqual([ticketTecnico]);
    expect(filtrarTicketsPorRol(tickets, admin)).toEqual(tickets);
    expect(filtrarTicketsPorRol(tickets, null)).toEqual([]);
  });

  it("exige título, descripción, categoría e importancia válidos", () => {
    expect(validarDatosTicket("   ", "Descripción suficientemente larga", "Red", "Alta")).toBe(
      "titulo",
    );
    expect(validarDatosTicket("Título válido", "corto", "Red", "Alta")).toBe(
      "descripcion",
    );
    expect(
      validarDatosTicket("Título válido", "Descripción suficientemente larga", null, "Alta"),
    ).toBe("categoria");
    expect(
      validarDatosTicket("Título válido", "Descripción suficientemente larga", "Red", null),
    ).toBe("importancia");
    expect(
      validarDatosTicket(
        "Título válido",
        "Descripción suficientemente larga",
        "Red",
        "Alta",
      ),
    ).toBeNull();
  });

  it("registra creación, asignación y cada paso del ciclo sin saltos", () => {
    let ticket = crearTicket("ciclo-1");
    expect(ticket.estado).toBe("Abierto");
    expect(ticket.historial).toHaveLength(1);

    expect(
      actualizarTicketConHistorial(
        ticket,
        { estado: "Resuelto" },
        tecnico,
        new Date("2026-01-15T10:01:00.000Z"),
      ),
    ).toBeNull();
    expect(
      actualizarTicketConHistorial(
        ticket,
        { estado: "En curso" },
        cliente,
        new Date("2026-01-15T10:01:00.000Z"),
      ),
    ).toBeNull();

    const asignado = actualizarTicketConHistorial(
      ticket,
      { tecnico: tecnico.nombre },
      admin,
      new Date("2026-01-15T10:01:00.000Z"),
    );
    if (!asignado) throw new Error("No se pudo asignar el técnico.");
    ticket = asignado;

    const estados: EstadoTicket[] = ["En curso", "Resuelto", "Cerrado"];
    estados.forEach((estado, index) => {
      const actualizado = actualizarTicketConHistorial(
        ticket,
        { estado },
        tecnico,
        new Date(`2026-01-15T10:0${index + 2}:00.000Z`),
      );
      if (!actualizado) throw new Error(`No se pudo avanzar a ${estado}.`);
      ticket = actualizado;
    });

    expect(ticket.estado).toBe("Cerrado");
    expect(ticket.historial).toHaveLength(5);
    expect(ticket.historial?.map((evento) => evento.accion)).toEqual([
      "Creación del ticket",
      "Asignación de técnico",
      "Cambio de estado",
      "Cambio de estado",
      "Cambio de estado",
    ]);
    expect(ticket.historial?.slice(2).map((evento) => evento.detalle)).toEqual([
      "Abierto -> En curso",
      "En curso -> Resuelto",
      "Resuelto -> Cerrado",
    ]);
    expect(ticket.historial?.every((evento) => evento.fecha.length > 0)).toBe(
      true,
    );
  });

  it("proporciona cuatro tickets demo en estados diferentes", () => {
    const tickets = crearTicketsDemostracion();
    expect(tickets).toHaveLength(4);
    expect(tickets.map((ticket) => ticket.estado)).toEqual([
      "Abierto",
      "En curso",
      "Resuelto",
      "Cerrado",
    ]);
    expect(tickets.every((ticket) => ticket.historial?.length)).toBe(true);
  });
});
