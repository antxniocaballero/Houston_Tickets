import AsyncStorage from "@react-native-async-storage/async-storage";
import React, { createContext, useContext, useEffect, useState } from "react";
import { Idioma, TRADUCCIONES } from "../constants/i18n";
import { darkTheme, lightTheme, ThemeColors } from "../constants/theme";
import {
  Comentario,
  CuentaUsuario,
  Importancia,
  Ticket,
} from "../types/ticket";

interface AppContextType {
  usuarioActual: CuentaUsuario | null;
  cargandoDatos: boolean;
  iniciarSesion: (email: string, password: string) => boolean;
  registrarCuenta: (
    nombre: string,
    email: string,
    password: string,
  ) => { ok: boolean; error?: string };
  actualizarPerfil: (nuevoNombre: string, nuevaPassword?: string) => void;
  cerrarSesion: () => void;
  tickets: Ticket[];
  crearTicket: (
    titulo: string,
    descripcion: string,
    importancia: Importancia,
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
  DARK_MODE: "@houston_dark_mode",
  IDIOMA: "@houston_idioma",
};

const CUENTAS_INICIALES: CuentaUsuario[] = [
  {
    email: "antxniocaballero@gmail.com",
    password: "1975",
    nombre: "Antonio José Caballero",
  },
];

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
          darkGuardado,
          idiomaGuardado,
        ] = await Promise.all([
          AsyncStorage.getItem(KEYS.CUENTAS),
          AsyncStorage.getItem(KEYS.SESION_EMAIL),
          AsyncStorage.getItem(KEYS.TICKETS),
          AsyncStorage.getItem(KEYS.DARK_MODE),
          AsyncStorage.getItem(KEYS.IDIOMA),
        ]);

        if (cuentasGuardadas) setCuentas(JSON.parse(cuentasGuardadas));
        if (emailGuardado) setSesionEmail(emailGuardado);
        if (ticketsGuardados) setTickets(JSON.parse(ticketsGuardados));
        if (darkGuardado) setIsDarkMode(JSON.parse(darkGuardado));
        if (idiomaGuardado) setIdioma(idiomaGuardado as Idioma);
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

  const guardarCuentas = async (nuevasCuentas: CuentaUsuario[]) => {
    setCuentas(nuevasCuentas);
    await AsyncStorage.setItem(KEYS.CUENTAS, JSON.stringify(nuevasCuentas));
  };

  const guardarTickets = async (nuevosTickets: Ticket[]) => {
    setTickets(nuevosTickets);
    await AsyncStorage.setItem(KEYS.TICKETS, JSON.stringify(nuevosTickets));
  };

  const iniciarSesion = (email: string, password: string) => {
    const cuenta = cuentas.find(
      (c) =>
        c.email.toLowerCase() === email.toLowerCase() &&
        c.password === password,
    );
    if (cuenta) {
      setSesionEmail(cuenta.email);
      AsyncStorage.setItem(KEYS.SESION_EMAIL, cuenta.email);
      return true;
    }
    return false;
  };

  const registrarCuenta = (nombre: string, email: string, password: string) => {
    const existe = cuentas.some(
      (c) => c.email.toLowerCase() === email.toLowerCase(),
    );
    if (existe) {
      return { ok: false, error: "Ese correo ya está registrado." };
    }
    const actualizadas = [...cuentas, { nombre, email, password }];
    guardarCuentas(actualizadas);
    setSesionEmail(email);
    AsyncStorage.setItem(KEYS.SESION_EMAIL, email);
    return { ok: true };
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
    tecnico: string,
    imagenUri?: string,
  ) => {
    const nuevo: Ticket = {
      id: Date.now().toString(),
      titulo: titulo.trim(),
      descripcion: descripcion.trim(),
      importancia,
      estado: "Nueva",
      tecnico,
      fecha: new Date().toLocaleTimeString([], {
        hour: "2-digit",
        minute: "2-digit",
      }),
      imagenUri,
      comentarios: [],
    };
    guardarTickets([nuevo, ...tickets]);
  };

  const actualizarTicket = (id: string, cambios: Partial<Ticket>) => {
    const actualizados = tickets.map((t) =>
      t.id === id ? { ...t, ...cambios } : t,
    );
    guardarTickets(actualizados);
  };

  const agregarComentario = (ticketId: string, texto: string) => {
    if (!texto.trim()) return;
    const nuevoComentario: Comentario = {
      id: Date.now().toString(),
      autor: usuarioActual?.nombre || "Técnico",
      texto: texto.trim(),
      fecha: new Date().toLocaleTimeString([], {
        hour: "2-digit",
        minute: "2-digit",
      }),
    };

    const actualizados = tickets.map((t) =>
      t.id === ticketId
        ? { ...t, comentarios: [...(t.comentarios || []), nuevoComentario] }
        : t,
    );
    guardarTickets(actualizados);
  };

  const vaciarEliminados = () => {
    const filtrados = tickets.filter((t) => t.estado !== "Eliminada");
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
        cargandoDatos,
        iniciarSesion,
        registrarCuenta,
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
