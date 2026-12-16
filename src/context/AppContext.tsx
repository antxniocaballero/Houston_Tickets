import AsyncStorage from "@react-native-async-storage/async-storage";
import React, { createContext, useContext, useEffect, useState } from "react";
import { Idioma, TRADUCCIONES } from "../constants/i18n";
import { darkTheme, lightTheme, ThemeColors } from "../constants/theme";
import { supabase } from "../lib/supabase";
import {
  actualizarTicketConHistorial,
  autenticarCuenta,
  crearTicketConHistorial,
  crearTicketsDemostracion,
  ErrorRegistro,
  registrarEventoHistorial,
  validarDatosRegistro,
  validarDatosTicket,
} from "../services/ticketFlow";
import {
  CATEGORIAS_TICKET,
  CategoriaTicket,
  Comentario,
  CuentaUsuario,
  ESTADOS,
  EstadoTicket,
  EventoHistorial,
  Importancia,
  RolUsuario,
  Ticket,
  UsuarioPublico,
} from "../types/ticket";

interface AppContextType {
  usuarioActual: CuentaUsuario | null;
  usuarios: UsuarioPublico[];
  cargandoDatos: boolean;
  iniciarSesion: (email: string, password: string) => boolean | "inactivo";
  registrarCuenta: (
    nombre: string,
    email: string,
    password: string,
  ) => Promise<{ ok: boolean; error?: ErrorRegistro | "sincronizacion" }>;
  actualizarRolUsuario: (email: string, nuevoRol: RolUsuario) => Promise<void>;
  alternarEstadoUsuario: (email: string) => Promise<void>;
  actualizarPerfil: (
    nuevoNombre: string,
    nuevaPassword?: string,
  ) => Promise<void>;
  eliminarUsuario: (email: string) => Promise<void>;
  cerrarSesion: () => void;
  tickets: Ticket[];
  crearTicket: (
    titulo: string,
    descripcion: string,
    importancia: Importancia,
    categoria: CategoriaTicket,
    tecnico: string,
    imagenUri?: string,
  ) => void;
  actualizarTicket: (id: string, cambios: Partial<Ticket>) => void;
  eliminarTicket: (ticketId: string) => Promise<void>;
  agregarComentario: (ticketId: string, texto: string) => void;
  vincularTickets: (ticketId: string, ticketRelacionadoId: string) => void;
  desvincularTickets: (ticketId: string, ticketRelacionadoId: string) => void;
  vaciarEliminados: () => Promise<void>;
  recargarDatosDesdeNube: () => Promise<void>;
  recargarTicketsDesdeNube: () => Promise<void>;
  isDarkMode: boolean;
  toggleDarkMode: () => void;
  theme: ThemeColors;
  idioma: Idioma;
  cambiarIdioma: (nuevoIdioma: Idioma) => void;
  t: (typeof TRADUCCIONES)["es"];
}

const KEYS = {
  CUENTAS: "@houston_cuentas",
  SESION_EMAIL: "@houston_sesion_email",
  TICKETS: "@houston_tickets",
  DEMO_TICKETS_INICIALIZADOS: "@houston_demo_tickets_inicializados",
  DARK_MODE: "@houston_dark_mode",
  IDIOMA: "@houston_idioma",
  USUARIOS_LIMPIEZA_COMPLETADA: "@houston_usuarios_limpieza_completada",
};

const CUENTAS_INICIALES: CuentaUsuario[] = [
  {
    email: "antxnio@gmail.com",
    password: "1234",
    nombre: "Antonio José",
    rol: "Admin",
    activo: true,
  },
  {
    email: "david@gmail.com",
    password: "1234",
    nombre: "David Fenor",
    rol: "Tecnico",
    activo: true,
  },
  {
    email: "raul@gmail.com",
    password: "1234",
    nombre: "Raúl Ros",
    rol: "Tecnico",
    activo: true,
  },
  {
    email: "cliente@gmail.com",
    password: "1234",
    nombre: "Cliente Demo",
    rol: "Cliente",
    activo: true,
  },
];

const CORREOS_DEMO_ANTIGUOS: Record<string, string> = {
  "david@houston.com": "david@gmail.com",
  "raul@houston.com": "raul@gmail.com",
  "cliente@houston.com": "cliente@gmail.com",
};

const normalizarCorreoDemo = (email?: string) => {
  if (!email) return email;
  const correoNormalizado = email.trim();
  return (
    CORREOS_DEMO_ANTIGUOS[correoNormalizado.toLowerCase()] ?? correoNormalizado
  );
};

const combinarCuentasGuardadas = (
  guardadas: CuentaUsuario[],
  incluirIniciales = true,
) => {
  const combinadas = new Map<string, CuentaUsuario>();

  if (incluirIniciales) {
    CUENTAS_INICIALES.forEach((cuentaInicial) => {
      combinadas.set(cuentaInicial.email.toLowerCase(), cuentaInicial);
    });
  }

  guardadas.forEach((cuenta) => {
    const email = normalizarCorreoDemo(cuenta.email);
    if (!email) return;
    const emailNormalizado = email.toLowerCase();
    const existente = combinadas.get(emailNormalizado);
    combinadas.set(emailNormalizado, {
      ...existente,
      ...cuenta,
      email,
      password: cuenta.password?.trim() ?? existente?.password ?? "",
      rol: cuenta.rol ?? existente?.rol ?? "Cliente",
      activo: cuenta.activo ?? existente?.activo ?? true,
    });
  });

  return Array.from(combinadas.values());
};

const ESTADOS_ANTIGUOS: Record<string, EstadoTicket> = {
  Nueva: "Abierto",
  "En proceso": "En curso",
  Terminada: "Resuelto",
  Eliminada: "Cerrado",
};

const normalizarTicketGuardado = (ticket: Ticket): Ticket => {
  const estadoGuardado = ticket.estado as string;
  const categoriaGuardada = ticket.categoria;
  const estadoMigrado =
    ESTADOS_ANTIGUOS[estadoGuardado] ??
    (ESTADOS.includes(estadoGuardado as EstadoTicket)
      ? (estadoGuardado as EstadoTicket)
      : "Abierto");

  return {
    ...ticket,
    creadorEmail: normalizarCorreoDemo(ticket.creadorEmail),
    comentarios: (ticket.comentarios ?? []).map((comentario) => ({
      ...comentario,
      autorEmail: normalizarCorreoDemo(comentario.autorEmail),
    })),
    historial: ticket.historial ?? [],
    categoria: CATEGORIAS_TICKET.includes(categoriaGuardada as CategoriaTicket)
      ? categoriaGuardada
      : "Otros",
    estado: estadoMigrado,
    ...(estadoGuardado === "Eliminada" ? { eliminado: true } : {}),
  };
};

interface FilaTicketSupabase {
  id: string;
  titulo: string;
  descripcion: string;
  estado: string;
  importancia: string;
  categoria: string;
  tecnico: string;
  creador_email: string | null;
  imagen_uri: string | null;
  diagnostico_ia: string | null;
  eliminado: boolean;
  fecha: string;
  tickets_relacionados: string[] | null;
  created_at?: string;
}

interface FilaUsuarioSupabase {
  email: string;
  password: string;
  nombre: string;
  rol: RolUsuario | null;
  activo: boolean | null;
}

interface FilaComentarioSupabase {
  id: string;
  ticket_id: string;
  autor: string;
  autor_email: string | null;
  rol_autor: RolUsuario | null;
  texto: string;
  fecha: string;
}

interface FilaHistorialSupabase {
  id: string;
  ticket_id: string;
  usuario_nombre: string;
  usuario_rol: string;
  accion: string;
  detalle: string;
  fecha: string;
}

const ticketToSupabaseRow = (ticket: Ticket) => ({
  id: ticket.id,
  titulo: ticket.titulo,
  descripcion: ticket.descripcion,
  estado: ticket.estado,
  importancia: ticket.importancia,
  categoria: ticket.categoria ?? "Otros",
  tecnico: ticket.tecnico,
  creador_email: ticket.creadorEmail ?? null,
  imagen_uri: ticket.imagenUri ?? null,
  diagnostico_ia: ticket.diagnosticoIA ?? null,
  eliminado: Boolean(ticket.eliminado),
  fecha: ticket.fecha,
  tickets_relacionados: ticket.ticketsRelacionados ?? [],
});

const usuarioToSupabaseRow = (usuario: CuentaUsuario) => ({
  email: usuario.email,
  password: usuario.password,
  nombre: usuario.nombre,
  rol: usuario.rol ?? "Cliente",
  activo: usuario.activo ?? true,
});

const comentarioToSupabaseRow = (ticketId: string, c: Comentario) => ({
  id: c.id,
  ticket_id: ticketId,
  autor: c.autor,
  autor_email: c.autorEmail ?? null,
  rol_autor: c.rolAutor ?? null,
  texto: c.texto,
  fecha: c.fecha,
});

const historialToSupabaseRow = (ticketId: string, h: EventoHistorial) => ({
  id: h.id,
  ticket_id: ticketId,
  usuario_nombre: h.usuarioNombre,
  usuario_rol: h.usuarioRol,
  accion: h.accion,
  detalle: h.detalle,
  fecha: h.fecha,
});

const AppContext = createContext<AppContextType | undefined>(undefined);

export function AppProvider({ children }: { children: React.ReactNode }) {
  const [cargandoDatos, setCargandoDatos] = useState(true);
  const [cuentas, setCuentas] = useState<CuentaUsuario[]>(CUENTAS_INICIALES);
  const [sesionEmail, setSesionEmail] = useState<string | null>(null);
  const [tickets, setTickets] = useState<Ticket[]>([]);
  const [isDarkMode, setIsDarkMode] = useState(false);
  const [idioma, setIdioma] = useState<Idioma>("es");

  const sincronizarTicketsCompletosASupabase = async (
    listaTickets: Ticket[],
  ) => {
    try {
      if (listaTickets.length === 0) return;

      const filasTickets = listaTickets.map(ticketToSupabaseRow);
      const { error: errTickets } = await supabase
        .from("tickets")
        .upsert(filasTickets, { onConflict: "id" });

      if (errTickets) {
        console.error("Error subiendo tickets a Supabase:", errTickets.message);
        return;
      }

      const filasComentarios = listaTickets.flatMap((tk) =>
        (tk.comentarios ?? []).map((c) => comentarioToSupabaseRow(tk.id, c)),
      );
      if (filasComentarios.length > 0) {
        const { error: errComentarios } = await supabase
          .from("ticket_comentarios")
          .upsert(filasComentarios, { onConflict: "id" });
        if (errComentarios) {
          console.error(
            "Error subiendo comentarios a Supabase:",
            errComentarios.message,
          );
        }
      }

      const filasHistorial = listaTickets.flatMap((tk) =>
        (tk.historial ?? []).map((h) => historialToSupabaseRow(tk.id, h)),
      );
      if (filasHistorial.length > 0) {
        const { error: errHistorial } = await supabase
          .from("ticket_historial")
          .upsert(filasHistorial, { onConflict: "id" });
        if (errHistorial) {
          console.error(
            "Error subiendo historial a Supabase:",
            errHistorial.message,
          );
        }
      }
    } catch (error) {
      console.error("Error inesperado sincronizando con Supabase:", error);
    }
  };

  const sincronizarCuentasASupabase = async (
    listaCuentas: CuentaUsuario[],
  ): Promise<boolean> => {
    if (listaCuentas.length === 0) return true;
    try {
      const { error } = await supabase
        .from("usuarios")
        .upsert(listaCuentas.map(usuarioToSupabaseRow), { onConflict: "email" });
      if (error) {
        console.error(
          "Error sincronizando usuarios con Supabase:",
          error.message,
        );
        return false;
      }
      return true;
    } catch (error) {
      console.error("Error de red sincronizando usuarios con Supabase:", error);
      return false;
    }
  };

  const obtenerUsuariosDesdeSupabase = async (): Promise<
    CuentaUsuario[] | null
  > => {
    try {
      const { data, error } = await supabase.from("usuarios").select("*");
      if (error) {
        console.error("Error leyendo usuarios desde Supabase:", error.message);
        return null;
      }
      return ((data ?? []) as FilaUsuarioSupabase[]).map((fila) => ({
        email: fila.email,
        password: fila.password,
        nombre: fila.nombre,
        rol: fila.rol ?? "Cliente",
        activo: fila.activo ?? true,
      }));
    } catch (error) {
      console.error("Error de red leyendo usuarios desde Supabase:", error);
      return null;
    }
  };

  const obtenerTicketsDesdeSupabase = async (): Promise<Ticket[] | null> => {
    try {
      const [resTickets, resComentarios, resHistorial] = await Promise.all([
        supabase
          .from("tickets")
          .select("*")
          .order("fecha", { ascending: false }),
        supabase
          .from("ticket_comentarios")
          .select("*")
          .order("fecha", { ascending: true }),
        supabase
          .from("ticket_historial")
          .select("*")
          .order("fecha", { ascending: true }),
      ]);

      if (resTickets.error || resComentarios.error || resHistorial.error) {
        console.error(
          "Error leyendo los tickets o su actividad desde Supabase:",
          resTickets.error?.message ??
            resComentarios.error?.message ??
            resHistorial.error?.message,
        );
        return null;
      }

      const filasTickets = (resTickets.data ?? []) as FilaTicketSupabase[];
      const filasComentarios = (resComentarios.data ??
        []) as FilaComentarioSupabase[];
      const filasHistorial = (resHistorial.data ??
        []) as FilaHistorialSupabase[];

      const comentariosPorTicket = new Map<string, Comentario[]>();
      filasComentarios.forEach((c) => {
        const lista = comentariosPorTicket.get(c.ticket_id) ?? [];
        lista.push({
          id: c.id,
          autor: c.autor,
          autorEmail: c.autor_email ?? undefined,
          rolAutor: c.rol_autor ?? undefined,
          texto: c.texto,
          fecha: c.fecha,
        });
        comentariosPorTicket.set(c.ticket_id, lista);
      });

      const historialPorTicket = new Map<string, EventoHistorial[]>();
      filasHistorial.forEach((h) => {
        const lista = historialPorTicket.get(h.ticket_id) ?? [];
        lista.push({
          id: h.id,
          usuarioNombre: h.usuario_nombre,
          usuarioRol: h.usuario_rol,
          accion: h.accion,
          detalle: h.detalle,
          fecha: h.fecha,
        });
        historialPorTicket.set(h.ticket_id, lista);
      });

      return filasTickets.map((fila) =>
        normalizarTicketGuardado({
          id: fila.id,
          titulo: fila.titulo,
          descripcion: fila.descripcion,
          estado: fila.estado as EstadoTicket,
          importancia: fila.importancia as Importancia,
          categoria: fila.categoria as CategoriaTicket,
          tecnico: fila.tecnico,
          creadorEmail: fila.creador_email ?? undefined,
          imagenUri: fila.imagen_uri ?? undefined,
          diagnosticoIA: fila.diagnostico_ia ?? undefined,
          eliminado: fila.eliminado,
          fecha: fila.fecha,
          ticketsRelacionados: Array.isArray(fila.tickets_relacionados)
            ? fila.tickets_relacionados
            : [],
          comentarios: comentariosPorTicket.get(fila.id) ?? [],
          historial: historialPorTicket.get(fila.id) ?? [],
        }),
      );
    } catch (error) {
      console.error("Error de red consultando Supabase:", error);
      return null;
    }
  };

  const recargarTicketsDesdeNube = async () => {
    const nube = await obtenerTicketsDesdeSupabase();
    if (nube !== null) {
      setTickets(nube);
      await AsyncStorage.setItem(KEYS.TICKETS, JSON.stringify(nube));
    }
  };

  const recargarDatosDesdeNube = async () => {
    const [usuariosNube, ticketsNube] = await Promise.all([
      obtenerUsuariosDesdeSupabase(),
      obtenerTicketsDesdeSupabase(),
    ]);
    if (usuariosNube !== null) {
      const limpiezaPendiente =
        (await AsyncStorage.getItem(KEYS.USUARIOS_LIMPIEZA_COMPLETADA)) !==
        "true";
      let usuariosActualizados = usuariosNube;
      if (limpiezaPendiente) {
        const correosBase = CUENTAS_INICIALES.map(
          (cuenta) => `"${cuenta.email}"`,
        ).join(",");
        let errorLimpieza: string | null = null;
        try {
          const { error } = await supabase
            .from("usuarios")
            .delete()
            .not("email", "in", `(${correosBase})`);
          errorLimpieza = error?.message ?? null;
        } catch (error) {
          console.error("Error de red limpiando usuarios antiguos:", error);
          errorLimpieza = "Error de red";
        }
        if (errorLimpieza) {
          console.error("Error limpiando usuarios antiguos:", errorLimpieza);
          usuariosActualizados = cuentas;
        } else {
          usuariosActualizados = combinarCuentasGuardadas(
            [
              ...cuentas.filter((cuenta) =>
                CUENTAS_INICIALES.some(
                  (base) =>
                    base.email.toLowerCase() === cuenta.email.toLowerCase(),
                ),
              ),
              ...usuariosNube.filter((cuenta) =>
                CUENTAS_INICIALES.some(
                  (base) =>
                    base.email.toLowerCase() === cuenta.email.toLowerCase(),
                ),
              ),
            ],
            true,
          );
          if (await sincronizarCuentasASupabase(usuariosActualizados)) {
            await AsyncStorage.setItem(
              KEYS.USUARIOS_LIMPIEZA_COMPLETADA,
              "true",
            );
          }
        }
      }
      setCuentas(usuariosActualizados);
      await AsyncStorage.setItem(
        KEYS.CUENTAS,
        JSON.stringify(usuariosActualizados),
      );
    }
    if (ticketsNube !== null) {
      setTickets(ticketsNube);
      await AsyncStorage.setItem(KEYS.TICKETS, JSON.stringify(ticketsNube));
    }
  };

  useEffect(() => {
    const cargarEstado = async () => {
      try {
        const [
          cuentasGuardadas,
          limpiezaUsuariosCompletada,
          emailGuardado,
          ticketsGuardados,
          demoTicketsInicializados,
          darkGuardado,
          idiomaGuardado,
        ] = await Promise.all([
          AsyncStorage.getItem(KEYS.CUENTAS),
          AsyncStorage.getItem(KEYS.USUARIOS_LIMPIEZA_COMPLETADA),
          AsyncStorage.getItem(KEYS.SESION_EMAIL),
          AsyncStorage.getItem(KEYS.TICKETS),
          AsyncStorage.getItem(KEYS.DEMO_TICKETS_INICIALIZADOS),
          AsyncStorage.getItem(KEYS.DARK_MODE),
          AsyncStorage.getItem(KEYS.IDIOMA),
        ]);

        const cuentasParseadas: unknown = cuentasGuardadas
          ? JSON.parse(cuentasGuardadas)
          : [];
        const cuentasGuardadasArray = Array.isArray(cuentasParseadas)
          ? (cuentasParseadas as CuentaUsuario[])
          : [];
        const cuentasNormalizadas = cuentasGuardadasArray.map((cuenta) => ({
          ...cuenta,
          email: normalizarCorreoDemo(cuenta.email) ?? cuenta.email,
        }));
        const limpiezaPendiente = limpiezaUsuariosCompletada !== "true";
        const cuentasLocales = limpiezaPendiente
          ? cuentasNormalizadas.filter((cuenta) =>
              CUENTAS_INICIALES.some(
                (base) =>
                  base.email.toLowerCase() === cuenta.email.toLowerCase(),
              ),
            )
          : cuentasNormalizadas;
        const usuariosRemotos = await obtenerUsuariosDesdeSupabase();
        let cuentasActualizadas: CuentaUsuario[];

        if (limpiezaPendiente) {
          cuentasActualizadas = combinarCuentasGuardadas(
            [
              ...cuentasLocales,
              ...(usuariosRemotos ?? []).filter((cuenta) =>
                CUENTAS_INICIALES.some(
                  (base) =>
                    base.email.toLowerCase() === cuenta.email.toLowerCase(),
                ),
              ),
            ],
            true,
          );
          if (usuariosRemotos !== null) {
            const correosBase = CUENTAS_INICIALES.map(
              (cuenta) => `"${cuenta.email}"`,
            ).join(",");
            const { error: errorLimpieza } = await supabase
              .from("usuarios")
              .delete()
              .not("email", "in", `(${correosBase})`);
            if (errorLimpieza) {
              console.error(
                "Error limpiando usuarios antiguos en Supabase:",
                errorLimpieza.message,
              );
            } else if (await sincronizarCuentasASupabase(cuentasActualizadas)) {
              await AsyncStorage.setItem(
                KEYS.USUARIOS_LIMPIEZA_COMPLETADA,
                "true",
              );
            }
          }
        } else if (usuariosRemotos !== null && usuariosRemotos.length > 0) {
          cuentasActualizadas = combinarCuentasGuardadas(
            usuariosRemotos,
            false,
          );
        } else {
          cuentasActualizadas = combinarCuentasGuardadas(cuentasLocales, false);
          if (usuariosRemotos !== null && cuentasActualizadas.length > 0) {
            await sincronizarCuentasASupabase(cuentasActualizadas);
          }
        }
        setCuentas(cuentasActualizadas);
        if (emailGuardado) {
          const correoSesion = normalizarCorreoDemo(emailGuardado);
          setSesionEmail(correoSesion ?? null);
          if (correoSesion !== emailGuardado) {
            await AsyncStorage.setItem(KEYS.SESION_EMAIL, correoSesion ?? "");
          }
        }

        if (darkGuardado) setIsDarkMode(JSON.parse(darkGuardado));
        if (idiomaGuardado) setIdioma(idiomaGuardado as Idioma);

        const ticketsRemotos = await obtenerTicketsDesdeSupabase();
        if (ticketsRemotos && ticketsRemotos.length > 0) {
          setTickets(ticketsRemotos);
          await AsyncStorage.setItem(
            KEYS.TICKETS,
            JSON.stringify(ticketsRemotos),
          );
        } else {
          const ticketsGuardadosArray = ticketsGuardados
            ? (JSON.parse(ticketsGuardados) as Ticket[])
            : [];
          const ticketsActualizados =
            ticketsGuardadosArray.length > 0
              ? ticketsGuardadosArray.map(normalizarTicketGuardado)
              : demoTicketsInicializados === "true"
                ? []
                : crearTicketsDemostracion();

          setTickets(ticketsActualizados);
          await AsyncStorage.setItem(
            KEYS.TICKETS,
            JSON.stringify(ticketsActualizados),
          );

          if (ticketsRemotos && ticketsActualizados.length > 0) {
            await sincronizarTicketsCompletosASupabase(ticketsActualizados);
          }
        }

        if (demoTicketsInicializados !== "true") {
          await AsyncStorage.setItem(KEYS.DEMO_TICKETS_INICIALIZADOS, "true");
        }
        await AsyncStorage.setItem(
          KEYS.CUENTAS,
          JSON.stringify(cuentasActualizadas),
        );
      } catch (error) {
        console.error("Error cargando datos:", error);
      } finally {
        setCargandoDatos(false);
      }
    };

    cargarEstado();
  }, []);

  const usuarioActual =
    cuentas.find((c) => c.email.toLowerCase() === sesionEmail?.toLowerCase()) ||
    null;
  const usuarios: UsuarioPublico[] = cuentas.map(
    ({ email, nombre, rol, activo }) => ({ email, nombre, rol, activo }),
  );

  const guardarCuentas = async (nuevasCuentas: CuentaUsuario[]) => {
    setCuentas(nuevasCuentas);
    await AsyncStorage.setItem(KEYS.CUENTAS, JSON.stringify(nuevasCuentas));
  };

  const guardarTickets = async (nuevosTickets: Ticket[]) => {
    setTickets(nuevosTickets);
    await AsyncStorage.setItem(KEYS.TICKETS, JSON.stringify(nuevosTickets));
    await sincronizarTicketsCompletosASupabase(nuevosTickets);
  };

  const iniciarSesion = (email: string, password: string) => {
    const cuenta = autenticarCuenta(cuentas, email.trim(), password.trim());
    if (cuenta === "inactivo") return "inactivo";
    if (!cuenta) return false;
    setSesionEmail(cuenta.email);
    AsyncStorage.setItem(KEYS.SESION_EMAIL, cuenta.email);
    return true;
  };

  const registrarCuenta = (
    nombre: string,
    email: string,
    password: string,
  ): Promise<{ ok: boolean; error?: ErrorRegistro | "sincronizacion" }> => {
    const errorValidacion = validarDatosRegistro(nombre, email, password);
    if (errorValidacion) {
      return Promise.resolve({ ok: false, error: errorValidacion });
    }
    const nombreNormalizado = nombre.trim();
    const emailNormalizado = email.trim();
    const existe = cuentas.some(
      (c) => c.email.toLowerCase() === emailNormalizado.toLowerCase(),
    );
    if (existe) {
      return Promise.resolve({ ok: false, error: "duplicado" });
    }
    return (async () => {
      const nuevaCuenta: CuentaUsuario = {
        nombre: nombreNormalizado,
        email: emailNormalizado,
        password,
        rol: "Cliente",
        activo: true,
      };
      const { error } = await supabase
        .from("usuarios")
        .insert(usuarioToSupabaseRow(nuevaCuenta));
      if (error) {
        console.error("Error registrando usuario en Supabase:", error.message);
        return {
          ok: false,
          error: error.code === "23505" ? "duplicado" : "sincronizacion",
        };
      }
      await guardarCuentas([...cuentas, nuevaCuenta]);
      setSesionEmail(emailNormalizado);
      await AsyncStorage.setItem(KEYS.SESION_EMAIL, emailNormalizado);
      return { ok: true };
    })();
  };

  const actualizarRolUsuario = async (
    email: string,
    nuevoRol: RolUsuario,
  ) => {
    if (usuarioActual?.rol !== "Admin") {
      throw new Error("Solo un administrador puede cambiar roles.");
    }
    const actualizadas = cuentas.map((cuenta) =>
      cuenta.email.toLowerCase() === email.toLowerCase()
        ? { ...cuenta, rol: nuevoRol }
        : cuenta,
    );
    await guardarCuentas(actualizadas);
    const { error } = await supabase
      .from("usuarios")
      .update({ rol: nuevoRol })
      .eq("email", email);
    if (error) {
      console.error("Error actualizando el rol en Supabase:", error.message);
      throw error;
    }
  };

  const alternarEstadoUsuario = async (email: string) => {
    if (usuarioActual?.rol !== "Admin") {
      throw new Error("Solo un administrador puede cambiar el estado.");
    }
    const cuentaObjetivo = cuentas.find(
      (cuenta) => cuenta.email.toLowerCase() === email.toLowerCase(),
    );
    if (!cuentaObjetivo) return;
    if (
      cuentaObjetivo.email.toLowerCase() ===
        usuarioActual.email.toLowerCase() &&
      cuentaObjetivo.activo !== false
    ) {
      return;
    }
    const nuevoEstado = !(cuentaObjetivo.activo ?? true);
    const actualizadas = cuentas.map((cuenta) =>
      cuenta.email.toLowerCase() === email.toLowerCase()
        ? { ...cuenta, activo: nuevoEstado }
        : cuenta,
    );
    await guardarCuentas(actualizadas);
    const { error } = await supabase
      .from("usuarios")
      .update({ activo: nuevoEstado })
      .eq("email", email);
    if (error) {
      console.error("Error actualizando el estado en Supabase:", error.message);
      throw error;
    }
  };

  const actualizarPerfil = async (
    nuevoNombre: string,
    nuevaPassword?: string,
  ) => {
    if (!usuarioActual) return;
    const cambios: { nombre: string; password?: string } = {
      nombre: nuevoNombre.trim() || usuarioActual.nombre,
    };
    if (nuevaPassword?.trim()) cambios.password = nuevaPassword.trim();
    const actualizadas = cuentas.map((c) =>
      c.email.toLowerCase() === usuarioActual.email.toLowerCase()
        ? {
            ...c,
            nombre: cambios.nombre,
            password: cambios.password ?? c.password,
          }
        : c,
    );
    await guardarCuentas(actualizadas);
    const { error } = await supabase
      .from("usuarios")
      .update(cambios)
      .eq("email", usuarioActual.email);
    if (error) {
      console.error("Error actualizando el perfil en Supabase:", error.message);
      throw error;
    }
  };

  const eliminarUsuario = async (email: string) => {
    if (usuarioActual?.rol !== "Admin") {
      throw new Error("Solo un administrador puede eliminar usuarios.");
    }
    if (usuarioActual.email.toLowerCase() === email.toLowerCase()) {
      throw new Error("No puedes eliminar tu propia cuenta.");
    }
    const { error } = await supabase
      .from("usuarios")
      .delete()
      .eq("email", email);
    if (error) {
      console.error("Error eliminando el usuario en Supabase:", error.message);
      throw error;
    }
    await guardarCuentas(
      cuentas.filter(
        (cuenta) => cuenta.email.toLowerCase() !== email.toLowerCase(),
      ),
    );
  };

  const cerrarSesion = async () => {
    setSesionEmail(null);
    await AsyncStorage.removeItem(KEYS.SESION_EMAIL);
  };

  const crearTicket = (
    titulo: string,
    descripcion: string,
    importancia: Importancia,
    categoria: CategoriaTicket,
    tecnico: string,
    imagenUri?: string,
  ) => {
    if (validarDatosTicket(titulo, descripcion, categoria, importancia)) return;
    const nuevo = crearTicketConHistorial(
      {
        id: Date.now().toString(),
        titulo,
        descripcion,
        importancia,
        categoria,
        tecnico,
        imagenUri,
      },
      usuarioActual,
    );
    void guardarTickets([nuevo, ...tickets]);
  };

  const actualizarTicket = (id: string, cambios: Partial<Ticket>) => {
    const ticketActual = tickets.find((ticket) => ticket.id === id);
    if (!ticketActual) return;
    if (
      cambios.tecnico !== undefined &&
      cambios.tecnico !== "Sin asignar" &&
      !cuentas.some(
        (cuenta) =>
          cuenta.nombre === cambios.tecnico &&
          cuenta.activo !== false &&
          (cuenta.rol === "Tecnico" || cuenta.rol === "Admin"),
      )
    ) {
      return;
    }

    const ticketActualizado = actualizarTicketConHistorial(
      ticketActual,
      cambios,
      usuarioActual,
    );
    if (!ticketActualizado) return;
    const cerrarYArchivar =
      cambios.estado === "Cerrado" &&
      ticketActual.estado !== "Cerrado" &&
      !ticketActual.eliminado;
    const ticketGuardado = cerrarYArchivar
      ? {
          ...registrarEventoHistorial(
            ticketActualizado,
            usuarioActual,
            "Cierre y archivado",
            "Ticket cerrado y movido a eliminados/archivados",
          ),
          eliminado: true,
          ticketsRelacionados: [],
        }
      : ticketActualizado;
    const actualizados = tickets.map((t) => {
      if (t.id === id) return ticketGuardado;
      if (cerrarYArchivar && (t.ticketsRelacionados ?? []).includes(id)) {
        return {
          ...t,
          ticketsRelacionados: (t.ticketsRelacionados ?? []).filter(
            (ticketId) => ticketId !== id,
          ),
        };
      }
      return t;
    });
    void guardarTickets(actualizados);
    if (cerrarYArchivar) {
      void supabase
        .from("tickets")
        .update({
          estado: "Cerrado",
          eliminado: true,
          tickets_relacionados: [],
        })
        .eq("id", String(id))
        .then(({ error }) => {
          if (error) {
            console.error(
              "Error cerrando y archivando el ticket en Supabase:",
              error.message,
            );
          }
        }, (error: unknown) => {
          console.error(
            "Error de red cerrando y archivando el ticket en Supabase:",
            error,
          );
        });
    }
  };

  const eliminarTicket = async (ticketId: string) => {
    const ticket = tickets.find((item) => item.id === ticketId);
    if (!ticket || ticket.eliminado) return;
    const puedeEliminar =
      usuarioActual?.rol === "Admin" ||
      usuarioActual?.rol === "Tecnico" ||
      (usuarioActual?.rol === "Cliente" &&
        ticket.creadorEmail?.toLowerCase() ===
          usuarioActual.email.toLowerCase());
    if (!puedeEliminar) {
      throw new Error("No tienes permiso para eliminar este ticket.");
    }

    const ticketConHistorial = registrarEventoHistorial(
      ticket,
      usuarioActual,
      "Eliminación lógica",
      "Ticket movido a eliminados/archivados",
    );
    const ticketEliminado: Ticket = {
      ...ticketConHistorial,
      eliminado: true,
      ticketsRelacionados: [],
    };
    const actualizados = tickets.map((item) => {
      if (item.id === ticketId) return ticketEliminado;
      if ((item.ticketsRelacionados ?? []).includes(ticketId)) {
        return {
          ...item,
          ticketsRelacionados: (item.ticketsRelacionados ?? []).filter(
            (id) => id !== ticketId,
          ),
        };
      }
      return item;
    });
    await guardarTickets(actualizados);
    const { error } = await supabase
      .from("tickets")
      .update({ eliminado: true, tickets_relacionados: [] })
      .eq("id", String(ticketId));
    if (error) {
      console.error(
        "Error marcando el ticket como eliminado en Supabase:",
        error.message,
      );
      throw error;
    }
  };

  const agregarComentario = (ticketId: string, texto: string) => {
    if (!texto.trim()) return;
    const ticketActual = tickets.find((ticket) => ticket.id === ticketId);
    if (!ticketActual) return;
    const nuevoComentario: Comentario = {
      id: Date.now().toString(),
      autor: usuarioActual?.nombre || "Técnico",
      autorEmail: usuarioActual?.email,
      rolAutor: usuarioActual?.rol ?? "Tecnico",
      texto: texto.trim(),
      fecha: new Date().toLocaleString(),
    };
    const eventoHistorial: EventoHistorial = {
      id: `${Date.now()}-${ticketId}`,
      usuarioNombre: usuarioActual?.nombre || "Técnico",
      usuarioRol: usuarioActual?.rol ?? "Tecnico",
      accion: "Nuevo comentario",
      detalle: `Comentario añadido: ${texto.trim()}`,
      fecha: new Date().toLocaleString(),
    };

    const actualizados = tickets.map((t) =>
      t.id === ticketId
        ? {
            ...t,
            comentarios: [...(t.comentarios || []), nuevoComentario],
            historial: [...(t.historial ?? []), eventoHistorial],
          }
        : t,
    );
    void guardarTickets(actualizados);
  };

  const cambiarRelacionTickets = (
    ticketId: string,
    ticketRelacionadoId: string,
    vincular: boolean,
  ) => {
    if (ticketId === ticketRelacionadoId) return;
    const ticket = tickets.find(
      (item) => item.id === ticketId && !item.eliminado,
    );
    const relacionado = tickets.find(
      (item) => item.id === ticketRelacionadoId && !item.eliminado,
    );
    if (!ticket || !relacionado) return;

    const yaRelacionado =
      (ticket.ticketsRelacionados ?? []).includes(ticketRelacionadoId) &&
      (relacionado.ticketsRelacionados ?? []).includes(ticketId);
    const noRelacionado =
      !(ticket.ticketsRelacionados ?? []).includes(ticketRelacionadoId) &&
      !(relacionado.ticketsRelacionados ?? []).includes(ticketId);
    if ((vincular && yaRelacionado) || (!vincular && noRelacionado)) return;

    const accion = vincular
      ? "Vinculación de ticket"
      : "Desvinculación de ticket";
    const fecha = new Date().toLocaleString();
    const evento = (id: string, otroId: string): EventoHistorial => ({
      id: `${Date.now()}-${id}`,
      usuarioNombre: usuarioActual?.nombre || "Sistema",
      usuarioRol: usuarioActual?.rol ?? "Cliente",
      accion,
      detalle: `Ticket relacionado: ${otroId}`,
      fecha,
    });
    const actualizados = tickets.map((item) => {
      if (item.id !== ticketId && item.id !== ticketRelacionadoId) return item;
      const otroId = item.id === ticketId ? ticketRelacionadoId : ticketId;
      const ids = new Set(item.ticketsRelacionados ?? []);
      if (vincular) ids.add(otroId);
      else ids.delete(otroId);
      return {
        ...item,
        ticketsRelacionados: Array.from(ids),
        historial: [
          ...(item.historial ?? []),
          evento(item.id, otroId),
        ],
      };
    });
    void guardarTickets(actualizados);
  };

  const vincularTickets = (ticketId: string, ticketRelacionadoId: string) =>
    cambiarRelacionTickets(ticketId, ticketRelacionadoId, true);

  const desvincularTickets = (ticketId: string, ticketRelacionadoId: string) =>
    cambiarRelacionTickets(ticketId, ticketRelacionadoId, false);

  const vaciarEliminados = async () => {
    const eliminadosIds = tickets.filter((t) => t.eliminado).map((t) => t.id);
    const idsEliminados = new Set(eliminadosIds);
    const idsEliminadosLista = Array.from(idsEliminados);
    const filtrados = tickets
      .filter((ticket) => !ticket.eliminado)
      .map((ticket) => ({
        ...ticket,
        ticketsRelacionados: (ticket.ticketsRelacionados ?? []).filter(
          (id) => !idsEliminados.has(id),
        ),
      }));
    const ticketsConRelacionActualizada = filtrados.filter((ticket) =>
      (tickets.find((anterior) => anterior.id === ticket.id)
        ?.ticketsRelacionados ?? []).some((id) => idsEliminados.has(id)),
    );

    for (const ticket of ticketsConRelacionActualizada) {
      const { error } = await supabase
        .from("tickets")
        .update({ tickets_relacionados: ticket.ticketsRelacionados ?? [] })
        .eq("id", ticket.id);
      if (error) {
        console.error(
          "Error limpiando relaciones de tickets en Supabase:",
          error.message,
        );
        throw error;
      }
    }

    if (idsEliminadosLista.length > 0) {
      const { error: errorMarcado } = await supabase
        .from("tickets")
        .update({ eliminado: true })
        .in("id", idsEliminadosLista);
      if (errorMarcado) {
        console.error(
          "Error sincronizando tickets eliminados con Supabase:",
          errorMarcado.message,
        );
        throw errorMarcado;
      }

      for (const tabla of ["ticket_comentarios", "ticket_historial"] as const) {
        const { error } = await supabase
          .from(tabla)
          .delete()
          .in("ticket_id", idsEliminadosLista);
        if (error) {
          console.error(`Error limpiando ${tabla} en Supabase:`, error.message);
          throw error;
        }
      }
    }

    const { error } = await supabase
      .from("tickets")
      .delete()
      .eq("eliminado", true);
    if (error) {
      console.error("Error eliminando tickets en Supabase:", error.message);
      throw error;
    }

    setTickets(filtrados);
    await AsyncStorage.setItem(KEYS.TICKETS, JSON.stringify(filtrados));
  };

  const toggleDarkMode = async () => {
    const nuevoValor = !isDarkMode;
    setIsDarkMode(nuevoValor);
    await AsyncStorage.setItem(KEYS.DARK_MODE, JSON.stringify(nuevoValor));
  };

  const cambiarIdioma = async (nuevoIdioma: Idioma) => {
    setIdioma(nuevoIdioma);
    await AsyncStorage.setItem(KEYS.IDIOMA, nuevoIdioma);
  };

  const theme = isDarkMode ? darkTheme : lightTheme;
  const t = TRADUCCIONES[idioma];

  return (
    <AppContext.Provider
      value={{
        usuarioActual,
        usuarios,
        cargandoDatos,
        iniciarSesion,
        registrarCuenta,
        actualizarRolUsuario,
        alternarEstadoUsuario,
        actualizarPerfil,
        eliminarUsuario,
        cerrarSesion,
        tickets,
        crearTicket,
        actualizarTicket,
        eliminarTicket,
        agregarComentario,
        vincularTickets,
        desvincularTickets,
        vaciarEliminados,
        recargarDatosDesdeNube,
        recargarTicketsDesdeNube,
        isDarkMode,
        toggleDarkMode,
        theme,
        idioma,
        cambiarIdioma,
        t,
      }}
    >
      {children}
    </AppContext.Provider>
  );
}

export function useApp() {
  const context = useContext(AppContext);
  if (!context) throw new Error("useApp debe usarse dentro de AppProvider");
  return context;
}
