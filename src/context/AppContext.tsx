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
  ) => { ok: boolean; error?: ErrorRegistro };
  actualizarRolUsuario: (email: string, nuevoRol: RolUsuario) => void;
  alternarEstadoUsuario: (email: string) => void;
  actualizarPerfil: (nuevoNombre: string, nuevaPassword?: string) => void;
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
  agregarComentario: (ticketId: string, texto: string) => void;
  vaciarEliminados: () => void;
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

const combinarCuentasGuardadas = (guardadas: CuentaUsuario[]) => {
  const combinadas = new Map<string, CuentaUsuario>();

  guardadas.forEach((cuenta) => {
    const email = normalizarCorreoDemo(cuenta.email);
    if (!email) return;
    const emailNormalizado = email.toLowerCase();
    if (!combinadas.has(emailNormalizado)) {
      combinadas.set(emailNormalizado, {
        ...cuenta,
        email,
        password: cuenta.password?.trim() ?? "",
        rol: cuenta.rol ?? "Cliente",
        activo: cuenta.activo ?? true,
      });
    }
  });

  CUENTAS_INICIALES.forEach((cuentaInicial) => {
    combinadas.set(cuentaInicial.email.toLowerCase(), {
      ...combinadas.get(cuentaInicial.email.toLowerCase()),
      ...cuentaInicial,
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
  created_at?: string;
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

  const obtenerTicketsDesdeSupabase = async (): Promise<Ticket[] | null> => {
    try {
      const [resTickets, resComentarios, resHistorial] = await Promise.all([
        supabase
          .from("tickets")
          .select("*")
          .order("created_at", { ascending: false }),
        supabase
          .from("ticket_comentarios")
          .select("*")
          .order("created_at", { ascending: true }),
        supabase
          .from("ticket_historial")
          .select("*")
          .order("created_at", { ascending: true }),
      ]);

      if (resTickets.error) {
        console.error(
          "Error leyendo tickets desde Supabase:",
          resTickets.error.message,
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
    if (nube) {
      setTickets(nube);
      await AsyncStorage.setItem(KEYS.TICKETS, JSON.stringify(nube));
    }
  };

  useEffect(() => {
    const cargarEstado = async () => {
      try {
        const [
          cuentasGuardadas,
          emailGuardado,
          ticketsGuardados,
          demoTicketsInicializados,
          darkGuardado,
          idiomaGuardado,
        ] = await Promise.all([
          AsyncStorage.getItem(KEYS.CUENTAS),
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
        const cuentasActualizadas = combinarCuentasGuardadas(
          cuentasGuardadasArray,
        );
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
  ): { ok: boolean; error?: ErrorRegistro } => {
    const errorValidacion = validarDatosRegistro(nombre, email, password);
    if (errorValidacion) return { ok: false, error: errorValidacion };
    const nombreNormalizado = nombre.trim();
    const emailNormalizado = email.trim();
    const existe = cuentas.some(
      (c) => c.email.toLowerCase() === emailNormalizado.toLowerCase(),
    );
    if (existe) {
      return { ok: false, error: "duplicado" };
    }
    const actualizadas = [
      ...cuentas,
      {
        nombre: nombreNormalizado,
        email: emailNormalizado,
        password,
        rol: "Cliente" as const,
        activo: true,
      },
    ];
    guardarCuentas(actualizadas);
    setSesionEmail(emailNormalizado);
    AsyncStorage.setItem(KEYS.SESION_EMAIL, emailNormalizado);
    return { ok: true };
  };

  const actualizarRolUsuario = (email: string, nuevoRol: RolUsuario) => {
    if (usuarioActual?.rol !== "Admin") return;
    const actualizadas = cuentas.map((cuenta) =>
      cuenta.email.toLowerCase() === email.toLowerCase()
        ? { ...cuenta, rol: nuevoRol }
        : cuenta,
    );
    guardarCuentas(actualizadas);
  };

  const alternarEstadoUsuario = (email: string) => {
    if (usuarioActual?.rol !== "Admin") return;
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
    const actualizadas = cuentas.map((cuenta) =>
      cuenta.email.toLowerCase() === email.toLowerCase()
        ? { ...cuenta, activo: !(cuenta.activo ?? true) }
        : cuenta,
    );
    guardarCuentas(actualizadas);
  };

  const actualizarPerfil = (nuevoNombre: string, nuevaPassword?: string) => {
    if (!usuarioActual) return;
    const actualizadas = cuentas.map((c) =>
      c.email.toLowerCase() === usuarioActual.email.toLowerCase()
        ? {
            ...c,
            nombre: nuevoNombre.trim() || c.nombre,
            password: nuevaPassword?.trim() ? nuevaPassword.trim() : c.password,
          }
        : c,
    );
    guardarCuentas(actualizadas);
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
    const actualizados = tickets.map((t) =>
      t.id === id ? ticketActualizado : t,
    );
    void guardarTickets(actualizados);
  };

  const agregarComentario = (ticketId: string, texto: string) => {
    if (!texto.trim()) return;
    const nuevoComentario: Comentario = {
      id: Date.now().toString(),
      autor: usuarioActual?.nombre || "Técnico",
      autorEmail: usuarioActual?.email,
      rolAutor: usuarioActual?.rol ?? "Tecnico",
      texto: texto.trim(),
      fecha: new Date().toLocaleString(),
    };

    const actualizados = tickets.map((t) =>
      t.id === ticketId
        ? { ...t, comentarios: [...(t.comentarios || []), nuevoComentario] }
        : t,
    );
    void guardarTickets(actualizados);
  };

  const vaciarEliminados = () => {
    const eliminadosIds = tickets.filter((t) => t.eliminado).map((t) => t.id);
    const filtrados = tickets.filter((t) => !t.eliminado);
    setTickets(filtrados);
    void AsyncStorage.setItem(KEYS.TICKETS, JSON.stringify(filtrados));

    if (eliminadosIds.length > 0) {
      void supabase
        .from("tickets")
        .delete()
        .in("id", eliminadosIds)
        .then(({ error }) => {
          if (error) {
            console.error(
              "Error eliminando tickets en Supabase:",
              error.message,
            );
          }
        });
    }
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
        cerrarSesion,
        tickets,
        crearTicket,
        actualizarTicket,
        agregarComentario,
        vaciarEliminados,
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
