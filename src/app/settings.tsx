import { useRouter } from "expo-router";
import { useState } from "react";
import {
    Alert,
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

const OPCIONES_IDIOMA: { code: Idioma; label: string }[] = [
  { code: "es", label: "Español" },
  { code: "en", label: "English" },
  { code: "fr", label: "Français" },
];

export default function SettingsScreen() {
  const router = useRouter();
  const {
    usuarioActual,
    actualizarPerfil,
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

  const iniciales = (usuarioActual?.nombre || "U")
    .split(" ")
    .map((n) => n[0])
    .slice(0, 2)
    .join("")
    .toUpperCase();

  const totalEliminados = tickets.filter(
    (tk) => tk.estado === "Eliminada",
  ).length;

  const handleGuardarPerfil = () => {
    if (!nombre.trim()) {
      Alert.alert("Error", t.errorNombre);
      return;
    }
    actualizarPerfil(nombre, nuevaPassword);
    setNuevaPassword("");
    Alert.alert("Houston Tickets", t.perfilActualizado);
  };

  const handleVaciarEliminados = () => {
    vaciarEliminados();
    Alert.alert("Houston Tickets", t.eliminadosVaciados);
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
