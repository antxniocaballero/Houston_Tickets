import { useRouter } from "expo-router";
import { useEffect, useState } from "react";
import * as ImagePicker from "expo-image-picker";
import {
  AppState,
  Alert,
  Linking,
  SafeAreaView,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import { Idioma } from "../constants/i18n";
import { useApp } from "../context/AppContext";
import { RolUsuario } from "../types/ticket";

interface EstadoPermiso {
  granted: boolean;
  canAskAgain: boolean;
}

const OPCIONES_IDIOMA: { code: Idioma; label: string }[] = [
  { code: "es", label: "Español" },
  { code: "en", label: "English" },
  { code: "fr", label: "Français" },
];

const ROLES_USUARIO: RolUsuario[] = ["Cliente", "Tecnico", "Admin"];

export default function SettingsScreen() {
  const router = useRouter();
  const {
    usuarioActual,
    usuarios,
    actualizarPerfil,
    actualizarRolUsuario,
    alternarEstadoUsuario,
    eliminarUsuario,
    cerrarSesion,
    isDarkMode,
    toggleDarkMode,
    theme,
    idioma,
    cambiarIdioma,
    vaciarEliminados,
    tickets,
    t,
  } = useApp();

  const [nombre, setNombre] = useState(usuarioActual?.nombre || "");
  const [nuevaPassword, setNuevaPassword] = useState("");
  const [permisoCamara, setPermisoCamara] =
    useState<EstadoPermiso | null>(null);
  const [permisoGaleria, setPermisoGaleria] =
    useState<EstadoPermiso | null>(null);

  const iniciales = (usuarioActual?.nombre || "U")
    .split(" ")
    .map((n) => n[0])
    .slice(0, 2)
    .join("")
    .toUpperCase();
  const etiquetasRol: Record<RolUsuario, string> = {
    Cliente: t.rolCliente,
    Tecnico: t.rolTecnico,
    Admin: t.rolAdmin,
  };

  const totalEliminados = tickets.filter((tk) => tk.eliminado).length;

  useEffect(() => {
    let activo = true;
    const revisarPermisos = async () => {
      try {
        const [camara, galeria] = await Promise.all([
          ImagePicker.getCameraPermissionsAsync(),
          ImagePicker.getMediaLibraryPermissionsAsync(),
        ]);
        if (activo) {
          setPermisoCamara(camara);
          setPermisoGaleria(galeria);
        }
      } catch (error) {
        console.error("Error consultando permisos de la aplicación:", error);
        if (activo) Alert.alert("Houston Tickets", t.errorPermisos);
      }
    };

    void revisarPermisos();
    const subscription = AppState.addEventListener("change", (estado) => {
      if (estado === "active") void revisarPermisos();
    });
    return () => {
      activo = false;
      subscription.remove();
    };
  }, [t]);

  const abrirAjustesSistema = async () => {
    try {
      await Linking.openSettings();
    } catch (error) {
      console.error("Error abriendo los ajustes del sistema:", error);
      Alert.alert("Houston Tickets", t.errorAbrirAjustes);
    }
  };

  const gestionarPermiso = async (
    permisoActual: EstadoPermiso | null,
    obtener: () => Promise<EstadoPermiso>,
    solicitar: () => Promise<EstadoPermiso>,
    actualizar: (permiso: EstadoPermiso) => void,
  ) => {
    try {
      const actual = permisoActual ?? (await obtener());
      if (actual.granted || !actual.canAskAgain) {
        await abrirAjustesSistema();
        return;
      }
      actualizar(await solicitar());
    } catch (error) {
      console.error("Error solicitando un permiso de la aplicación:", error);
      Alert.alert("Houston Tickets", t.errorPermisos);
    }
  };

  const mostrarErrorSincronizacion = () => {
    Alert.alert("Houston Tickets", t.errorSincronizacion);
  };

  const handleGuardarPerfil = async () => {
    if (!nombre.trim()) {
      Alert.alert("Error", t.errorNombre);
      return;
    }
    try {
      await actualizarPerfil(nombre, nuevaPassword);
      setNuevaPassword("");
      Alert.alert("Houston Tickets", t.perfilActualizado);
    } catch {
      mostrarErrorSincronizacion();
    }
  };

  const handleVaciarEliminados = async () => {
    try {
      await vaciarEliminados();
      Alert.alert("Houston Tickets", t.eliminadosVaciados);
    } catch {
      mostrarErrorSincronizacion();
    }
  };

  const confirmarEliminarUsuario = (email: string) => {
    Alert.alert("Houston Tickets", t.confirmarEliminarCuenta, [
      { text: t.cancelar, style: "cancel" },
      {
        text: t.eliminarCuenta,
        style: "destructive",
        onPress: () => {
          void eliminarUsuario(email).catch(mostrarErrorSincronizacion);
        },
      },
    ]);
  };

  const ejecutarCambioUsuario = async (accion: () => Promise<void>) => {
    try {
      await accion();
    } catch {
      mostrarErrorSincronizacion();
    }
  };

  const handleLogout = () => {
    cerrarSesion();
    router.replace("/");
  };

  return (
    <SafeAreaView
      style={[styles.container, { backgroundColor: theme.background }]}
    >
      {/* Cabecera */}
      <View
        style={[
          styles.header,
          { backgroundColor: theme.card, borderBottomColor: theme.border },
        ]}
      >
        <TouchableOpacity
          style={[styles.backBtn, { backgroundColor: theme.cardSecondary }]}
          onPress={() => router.back()}
        >
          <Text style={[styles.backText, { color: theme.textSecondary }]}>
            ← {t.volver}
          </Text>
        </TouchableOpacity>
        <Text style={[styles.headerTitle, { color: theme.text }]}>
          {t.cuentaYAjustes}
        </Text>
        <View style={{ width: 70 }} />
      </View>

      <ScrollView contentContainerStyle={styles.scrollContent}>
        {/* Tarjeta de Avatar y Correo */}
        <View
          style={[
            styles.profileHeaderCard,
            { backgroundColor: theme.card, borderColor: theme.border },
          ]}
        >
          <View style={[styles.avatar, { backgroundColor: theme.accent }]}>
            <Text style={styles.avatarText}>{iniciales}</Text>
          </View>
          <View style={{ flex: 1 }}>
            <Text style={[styles.profileName, { color: theme.text }]}>
              {usuarioActual?.nombre}
            </Text>
            <Text style={[styles.profileEmail, { color: theme.textMuted }]}>
              {usuarioActual?.email}
            </Text>
          </View>
        </View>

        {/* Edición de Perfil */}
        <Text style={[styles.sectionTitle, { color: theme.textMuted }]}>
          {t.perfilUsuario}
        </Text>
        <View
          style={[
            styles.card,
            { backgroundColor: theme.card, borderColor: theme.border },
          ]}
        >
          <Text style={[styles.label, { color: theme.textSecondary }]}>
            {t.nombreCompleto}
          </Text>
          <TextInput
            style={[
              styles.input,
              {
                backgroundColor: theme.inputBg,
                borderColor: theme.border,
                color: theme.text,
              },
            ]}
            value={nombre}
            onChangeText={setNombre}
          />

          <Text
            style={[
              styles.label,
              { color: theme.textSecondary, marginTop: 12 },
            ]}
          >
            {t.contrasena} (opcional)
          </Text>
          <TextInput
            style={[
              styles.input,
              {
                backgroundColor: theme.inputBg,
                borderColor: theme.border,
                color: theme.text,
              },
            ]}
            placeholder="••••••••"
            placeholderTextColor={theme.textMuted}
            secureTextEntry
            value={nuevaPassword}
            onChangeText={setNuevaPassword}
          />

          <TouchableOpacity
            style={[styles.primaryBtn, { backgroundColor: theme.primary }]}
            onPress={handleGuardarPerfil}
          >
            <Text style={[styles.primaryBtnText, { color: theme.primaryText }]}>
              {t.guardarCambios}
            </Text>
          </TouchableOpacity>
        </View>

        {usuarioActual?.rol === "Admin" && (
          <>
            <Text style={[styles.sectionTitle, { color: theme.textMuted }]}>
              {t.gestionUsuarios}
            </Text>
            <View
              style={[
                styles.card,
                { backgroundColor: theme.card, borderColor: theme.border },
              ]}
            >
              {usuarios.map((cuenta, index) => {
                const rolActual =
                  cuenta.rol ??
                  (cuenta.email.toLowerCase() ===
                  "antxnio@gmail.com"
                    ? "Admin"
                    : "Cliente");
                const estaActivo = cuenta.activo !== false;
                const esCuentaAdminActual =
                  usuarioActual.rol === "Admin" &&
                  cuenta.email.toLowerCase() ===
                    usuarioActual.email.toLowerCase();
                const puedeDesactivar =
                  !(esCuentaAdminActual && estaActivo);

                return (
                  <View
                    key={cuenta.email}
                    style={[
                      styles.userEntry,
                      {
                        borderBottomColor: theme.border,
                        borderBottomWidth:
                          index < usuarios.length - 1 ? 1 : 0,
                      },
                    ]}
                  >
                    <View style={styles.userHeading}>
                      <View style={styles.userIdentity}>
                        <Text style={[styles.userName, { color: theme.text }]}>
                          {cuenta.nombre}
                        </Text>
                        <Text
                          style={[
                            styles.userEmail,
                            { color: theme.textMuted },
                          ]}
                        >
                          {cuenta.email}
                        </Text>
                      </View>
                      <View
                        style={[
                          styles.accountStatus,
                          {
                            backgroundColor: estaActivo
                              ? theme.accentSoft
                              : theme.dangerSoft,
                          },
                        ]}
                      >
                        <Text
                          style={[
                            styles.accountStatusText,
                            {
                              color: estaActivo
                                ? theme.accentText
                                : theme.danger,
                            },
                          ]}
                        >
                          {estaActivo ? t.usuarioActivo : t.usuarioInactivo}
                        </Text>
                      </View>
                    </View>

                    <Text
                      style={[styles.userRoleLabel, { color: theme.textMuted }]}
                    >
                      {t.rolUsuario}: {etiquetasRol[rolActual]}
                    </Text>
                    <View style={styles.rolesRow}>
                      {ROLES_USUARIO.map((rol) => {
                        const seleccionado = rolActual === rol;
                        return (
                          <TouchableOpacity
                            key={rol}
                            accessibilityRole="button"
                            style={[
                              styles.roleChip,
                              {
                                backgroundColor: seleccionado
                                  ? theme.accent
                                  : theme.inputBg,
                                borderColor: seleccionado
                                  ? theme.accent
                                  : theme.border,
                              },
                            ]}
                            onPress={() =>
                              void ejecutarCambioUsuario(() =>
                                actualizarRolUsuario(cuenta.email, rol),
                              )
                            }
                          >
                            <Text
                              style={[
                                styles.roleChipText,
                                {
                                  color: seleccionado
                                    ? "#FFFFFF"
                                    : theme.textSecondary,
                                },
                              ]}
                            >
                              {etiquetasRol[rol]}
                            </Text>
                          </TouchableOpacity>
                        );
                      })}
                    </View>

                    <TouchableOpacity
                      accessibilityRole="button"
                      disabled={!puedeDesactivar}
                      style={[
                        styles.accountAction,
                        {
                          backgroundColor: puedeDesactivar
                            ? estaActivo
                              ? theme.dangerSoft
                              : theme.accentSoft
                            : theme.cardSecondary,
                          opacity: puedeDesactivar ? 1 : 0.55,
                        },
                      ]}
                      onPress={() =>
                        void ejecutarCambioUsuario(() =>
                          alternarEstadoUsuario(cuenta.email),
                        )
                      }
                    >
                      <Text
                        style={[
                          styles.accountActionText,
                          {
                            color: puedeDesactivar
                              ? estaActivo
                                ? theme.danger
                                : theme.accentText
                              : theme.textMuted,
                          },
                        ]}
                      >
                        {estaActivo ? t.desactivarCuenta : t.activarCuenta}
                      </Text>
                    </TouchableOpacity>
                    {!puedeDesactivar && (
                      <Text
                        style={[
                          styles.ownAccountNote,
                          { color: theme.textMuted },
                        ]}
                      >
                        {t.noDesactivarAdminActual}
                      </Text>
                    )}
                    <TouchableOpacity
                      accessibilityRole="button"
                      disabled={esCuentaAdminActual}
                      style={[
                        styles.accountAction,
                        {
                          backgroundColor: esCuentaAdminActual
                            ? theme.cardSecondary
                            : theme.dangerSoft,
                          opacity: esCuentaAdminActual ? 0.55 : 1,
                        },
                      ]}
                      onPress={() => confirmarEliminarUsuario(cuenta.email)}
                    >
                      <Text
                        style={[
                          styles.accountActionText,
                          {
                            color: esCuentaAdminActual
                              ? theme.textMuted
                              : theme.danger,
                          },
                        ]}
                      >
                        {t.eliminarCuenta}
                      </Text>
                    </TouchableOpacity>
                    {esCuentaAdminActual && (
                      <Text
                        style={[
                          styles.ownAccountNote,
                          { color: theme.textMuted },
                        ]}
                      >
                        {t.noEliminarAdminActual}
                      </Text>
                    )}
                  </View>
                );
              })}
            </View>
          </>
        )}

        {/* Apariencia (Modo Oscuro) */}
        <Text style={[styles.sectionTitle, { color: theme.textMuted }]}>
          {t.apariencia}
        </Text>
        <View
          style={[
            styles.card,
            { backgroundColor: theme.card, borderColor: theme.border },
          ]}
        >
          <View style={styles.rowBetween}>
            <Text style={[styles.rowLabel, { color: theme.text }]}>
              {t.modoOscuro}
            </Text>
            <Switch
              value={isDarkMode}
              onValueChange={toggleDarkMode}
              trackColor={{ false: "#CBD5E1", true: "#2563EB" }}
              thumbColor="#FFFFFF"
            />
          </View>
        </View>

        {/* Idioma */}
        <Text style={[styles.sectionTitle, { color: theme.textMuted }]}>
          {t.idiomaApp}
        </Text>
        <View
          style={[
            styles.card,
            { backgroundColor: theme.card, borderColor: theme.border },
          ]}
        >
          <View style={styles.langRow}>
            {OPCIONES_IDIOMA.map((item) => {
              const seleccionado = idioma === item.code;
              return (
                <TouchableOpacity
                  key={item.code}
                  style={[
                    styles.langChip,
                    {
                      backgroundColor: seleccionado
                        ? theme.accent
                        : theme.cardSecondary,
                      borderColor: seleccionado ? theme.accent : theme.border,
                    },
                  ]}
                  onPress={() => cambiarIdioma(item.code)}
                >
                  <Text
                    style={[
                      styles.langText,
                      { color: seleccionado ? "#FFFFFF" : theme.textSecondary },
                    ]}
                  >
                    {item.label}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>
        </View>

        <Text style={[styles.sectionTitle, { color: theme.textMuted }]}>
          {t.permisosAplicacion}
        </Text>
        <View
          style={[
            styles.card,
            { backgroundColor: theme.card, borderColor: theme.border },
          ]}
        >
          <TouchableOpacity
            accessibilityRole="button"
            style={[styles.permissionRow, { borderBottomColor: theme.border }]}
            onPress={() =>
              gestionarPermiso(
                permisoCamara,
                ImagePicker.getCameraPermissionsAsync,
                ImagePicker.requestCameraPermissionsAsync,
                setPermisoCamara,
              )
            }
          >
            <View style={styles.permissionIdentity}>
              <Text style={[styles.permissionName, { color: theme.text }]}>
                {t.camara}
              </Text>
              <Text
                style={[
                  styles.permissionStatus,
                  {
                    color:
                      permisoCamara === null
                        ? theme.textMuted
                        : permisoCamara.granted
                          ? theme.accentText
                          : theme.danger,
                  },
                ]}
              >
                {permisoCamara === null
                  ? t.permisoConsultando
                  : permisoCamara.granted
                    ? t.permisoConcedido
                    : t.permisoDenegado}
              </Text>
            </View>
            <Text style={[styles.permissionAction, { color: theme.accent }]}>
              {t.gestionarPermiso} ›
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            accessibilityRole="button"
            style={[styles.permissionRow, { borderBottomColor: theme.border }]}
            onPress={() =>
              gestionarPermiso(
                permisoGaleria,
                ImagePicker.getMediaLibraryPermissionsAsync,
                ImagePicker.requestMediaLibraryPermissionsAsync,
                setPermisoGaleria,
              )
            }
          >
            <View style={styles.permissionIdentity}>
              <Text style={[styles.permissionName, { color: theme.text }]}>
                {t.galeriaFotos}
              </Text>
              <Text
                style={[
                  styles.permissionStatus,
                  {
                    color:
                      permisoGaleria === null
                        ? theme.textMuted
                        : permisoGaleria.granted
                          ? theme.accentText
                          : theme.danger,
                  },
                ]}
              >
                {permisoGaleria === null
                  ? t.permisoConsultando
                  : permisoGaleria.granted
                    ? t.permisoConcedido
                    : t.permisoDenegado}
              </Text>
            </View>
            <Text style={[styles.permissionAction, { color: theme.accent }]}>
              {t.gestionarPermiso} ›
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            accessibilityRole="button"
            style={styles.permissionRow}
            onPress={abrirAjustesSistema}
          >
            <View style={styles.permissionIdentity}>
              <Text style={[styles.permissionName, { color: theme.text }]}>
                {t.notificaciones}
              </Text>
              <Text
                style={[styles.permissionStatus, { color: theme.textMuted }]}
              >
                {t.permisoNoDisponible}
              </Text>
            </View>
            <Text style={[styles.permissionAction, { color: theme.accent }]}>
              {t.gestionarPermiso} ›
            </Text>
          </TouchableOpacity>
        </View>

        {/* Mantenimiento */}
        <Text style={[styles.sectionTitle, { color: theme.textMuted }]}>
          {t.mantenimiento}
        </Text>
        <View
          style={[
            styles.card,
            { backgroundColor: theme.card, borderColor: theme.border },
          ]}
        >
          <TouchableOpacity
            style={[
              styles.secondaryBtn,
              { backgroundColor: theme.cardSecondary },
            ]}
            onPress={handleVaciarEliminados}
          >
            <Text
              style={[styles.secondaryBtnText, { color: theme.textSecondary }]}
            >
              {t.vaciarEliminados} ({totalEliminados})
            </Text>
          </TouchableOpacity>
        </View>

        {/* Cerrar sesión */}
        <TouchableOpacity
          style={[styles.logoutBtn, { backgroundColor: theme.dangerSoft }]}
          onPress={handleLogout}
        >
          <Text style={[styles.logoutBtnText, { color: theme.danger }]}>
            {t.cerrarSesion}
          </Text>
        </TouchableOpacity>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  header: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingHorizontal: 16,
    paddingVertical: 14,
    borderBottomWidth: 1,
  },
  backBtn: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 10,
  },
  backText: { fontSize: 13, fontWeight: "700" },
  headerTitle: { fontSize: 18, fontWeight: "800" },
  scrollContent: { padding: 20, paddingBottom: 40 },
  profileHeaderCard: {
    flexDirection: "row",
    alignItems: "center",
    padding: 16,
    borderRadius: 16,
    borderWidth: 1,
    gap: 14,
    marginBottom: 8,
  },
  avatar: {
    width: 52,
    height: 52,
    borderRadius: 26,
    justifyContent: "center",
    alignItems: "center",
  },
  avatarText: { color: "#FFFFFF", fontSize: 18, fontWeight: "800" },
  profileName: { fontSize: 17, fontWeight: "800" },
  profileEmail: { fontSize: 13, marginTop: 2 },
  sectionTitle: {
    fontSize: 12,
    fontWeight: "700",
    textTransform: "uppercase",
    letterSpacing: 0.8,
    marginTop: 18,
    marginBottom: 8,
    marginLeft: 4,
  },
  card: {
    borderRadius: 16,
    padding: 16,
    borderWidth: 1,
  },
  userEntry: { paddingBottom: 16, marginBottom: 16 },
  userHeading: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "flex-start",
    gap: 8,
  },
  userIdentity: { flex: 1 },
  userName: { fontSize: 15, fontWeight: "700" },
  userEmail: { fontSize: 12, marginTop: 3 },
  accountStatus: { paddingHorizontal: 9, paddingVertical: 5, borderRadius: 10 },
  accountStatusText: { fontSize: 11, fontWeight: "700" },
  userRoleLabel: { fontSize: 12, fontWeight: "600", marginTop: 12 },
  rolesRow: { flexDirection: "row", flexWrap: "wrap", gap: 6, marginTop: 8 },
  roleChip: {
    borderWidth: 1,
    borderRadius: 10,
    paddingHorizontal: 10,
    paddingVertical: 7,
  },
  roleChipText: { fontSize: 12, fontWeight: "700" },
  accountAction: {
    alignSelf: "flex-start",
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 8,
    marginTop: 12,
  },
  accountActionText: { fontSize: 12, fontWeight: "700" },
  ownAccountNote: { fontSize: 11, marginTop: 6 },
  label: { fontSize: 13, fontWeight: "600", marginBottom: 6 },
  input: {
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 11,
    fontSize: 15,
  },
  primaryBtn: {
    borderRadius: 12,
    paddingVertical: 13,
    alignItems: "center",
    marginTop: 16,
  },
  primaryBtnText: { fontSize: 14, fontWeight: "700" },
  rowBetween: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  rowLabel: { fontSize: 15, fontWeight: "600" },
  permissionRow: {
    minHeight: 54,
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    borderBottomWidth: 1,
    paddingVertical: 8,
    gap: 12,
  },
  permissionIdentity: { flex: 1 },
  permissionName: { fontSize: 14, fontWeight: "700" },
  permissionStatus: { fontSize: 12, marginTop: 3 },
  permissionAction: { fontSize: 12, fontWeight: "700" },
  langRow: { flexDirection: "row", gap: 8 },
  langChip: {
    flex: 1,
    paddingVertical: 11,
    borderRadius: 12,
    borderWidth: 1,
    alignItems: "center",
  },
  langText: { fontSize: 14, fontWeight: "700" },
  secondaryBtn: {
    paddingVertical: 12,
    borderRadius: 12,
    alignItems: "center",
  },
  secondaryBtnText: { fontSize: 14, fontWeight: "700" },
  logoutBtn: {
    marginTop: 24,
    paddingVertical: 15,
    borderRadius: 14,
    alignItems: "center",
  },
  logoutBtnText: { fontSize: 15, fontWeight: "800" },
});
