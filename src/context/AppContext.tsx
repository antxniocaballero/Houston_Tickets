import AsyncStorage from "@react-native-async-storage/async-storage";
import React, { createContext, useContext, useEffect, useState } from "react";
import { Idioma, TRADUCCIONES } from "../constants/i18n";
import { darkTheme, lightTheme, ThemeColors } from "../constants/theme";
import {
  Comentario,
  CategoriaTicket,
  CATEGORIAS_TICKET,
  CuentaUsuario,
  EstadoTicket,
  ESTADOS,
  Importancia,
  RolUsuario,
  Ticket,
  UsuarioPublico,
} from "../types/ticket";
import {
  autenticarCuenta,
  actualizarTicketConHistorial,
  crearTicketConHistorial,
  crearTicketsDemostracion,
  ErrorRegistro,
  validarDatosRegistro,
  validarDatosTicket,
} from "../services/ticketFlow";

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
    categoria: CATEGORIAS_TICKET.includes(
      categoriaGuardada as CategoriaTicket,
    )
      ? categoriaGuardada
      : "Otros",
    estado: estadoMigrado,
    ...(estadoGuardado === "Eliminada" ? { eliminado: true } : {}),
  };
};

const AppContext = createContext<AppContextType | undefined>(undefined);

export function AppProvider({ children }: { children: React.ReactNode }) {
  const [cargandoDatos, setCargandoDatos] = useState(true);
  const [cuentas, setCuentas] = useState<CuentaUsuario[]>(CUENTAS_INICIALES);
  const [sesionEmail, setSesionEmail] = useState<string | null>(null);
  const [tickets, setTickets] = useState<Ticket[]>([]);
  const [isDarkMode, setIsDarkMode] = useState(false);
  const [idioma, setIdioma] = useState<Idioma>("es");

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
            await AsyncStorage.setItem(
              KEYS.SESION_EMAIL,
              correoSesion ?? "",
            );
          }
        }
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
        if (darkGuardado) setIsDarkMode(JSON.parse(darkGuardado));
        if (idiomaGuardado) setIdioma(idiomaGuardado as Idioma);
        await AsyncStorage.setItem(
          KEYS.TICKETS,
          JSON.stringify(ticketsActualizados),
        );
        if (demoTicketsInicializados !== "true") {
          await AsyncStorage.setItem(KEYS.DEMO_TICKETS_INICIALIZADOS, "true");
        }
        await AsyncStorage.setItem(
          KEYS.CUENTAS,
          JSON.stringify(cuentasActualizadas),
        );
      } catch (error) {
        console.error("Error cargando datos locales:", error);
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
    guardarTickets([nuevo, ...tickets]);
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
    guardarTickets(actualizados);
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
    guardarTickets(actualizados);
  };

  const vaciarEliminados = () => {
    const filtrados = tickets.filter((t) => !t.eliminado);
    guardarTickets(filtrados);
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
