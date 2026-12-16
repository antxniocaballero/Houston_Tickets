import { useRouter } from "expo-router";
import { useEffect, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  KeyboardAvoidingView,
  Platform,
  SafeAreaView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import { useApp } from "../context/AppContext";
import {
  ErrorValidacionEntrada,
  validarCredenciales,
  validarDatosRegistro,
} from "../services/ticketFlow";

export default function AuthScreen() {
  const router = useRouter();
  const {
    usuarioActual,
    cargandoDatos,
    iniciarSesion,
    registrarCuenta,
    theme,
    t,
  } = useApp();

  const [esRegistro, setEsRegistro] = useState(false);
  const [nombre, setNombre] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");

  useEffect(() => {
    if (!cargandoDatos && usuarioActual) {
      router.replace("/dashboard");
    }
  }, [cargandoDatos, usuarioActual]);

  if (cargandoDatos) {
    return (
      <SafeAreaView
        style={[
          styles.container,
          {
            backgroundColor: theme.background,
            justifyContent: "center",
            alignItems: "center",
          },
        ]}
      >
        <ActivityIndicator size="large" color={theme.accent} />
      </SafeAreaView>
    );
  }

  const manejarAuth = async () => {
    if (!email.trim() || !password.trim()) {
      Alert.alert("Houston Tickets", t.errorCampos);
      return;
    }

    const mensajesError: Record<ErrorValidacionEntrada, string> = {
      nombre: t.errorNombreMinimo,
      correo: t.errorEmailInvalido,
      contrasena: t.errorContrasenaMinima,
    };
    const errorValidacion = esRegistro
      ? validarDatosRegistro(nombre, email, password)
      : validarCredenciales(email, password);
    if (errorValidacion) {
      Alert.alert("Houston Tickets", mensajesError[errorValidacion]);
      return;
    }

    if (esRegistro) {
      const res = await registrarCuenta(nombre, email, password);
      if (res.ok) {
        router.replace("/dashboard");
      } else {
        Alert.alert(
          "Error",
          res.error === "duplicado"
            ? t.errorCorreoRegistrado
            : res.error === "sincronizacion"
              ? t.errorSincronizacion
              : res.error
                ? mensajesError[res.error]
                : t.errorCredenciales,
        );
      }
    } else {
      manejarInicioSesion(email, password);
    }
  };

  const manejarInicioSesion = (emailAcceso: string, passwordAcceso: string) => {
    const resultado = iniciarSesion(emailAcceso, passwordAcceso);
    if (resultado === true) {
      router.replace("/dashboard");
    } else {
      Alert.alert(
        "Houston Tickets",
        resultado === "inactivo" ? t.errorUsuarioInactivo : t.errorCredenciales,
      );
    }
  };

  return (
    <SafeAreaView
      style={[styles.container, { backgroundColor: theme.background }]}
    >
      <KeyboardAvoidingView
        behavior={Platform.OS === "ios" ? "padding" : "height"}
        style={styles.inner}
      >
        <View
          style={[
            styles.card,
            { backgroundColor: theme.card, borderColor: theme.border },
          ]}
        >
          <Text style={[styles.badge, { color: theme.accent }]}>
            {t.sistemaSoporte}
          </Text>
          <Text style={[styles.title, { color: theme.text }]}>
            Houston Tickets
          </Text>
          <Text style={[styles.subtitle, { color: theme.textMuted }]}>
            {esRegistro ? t.registroSubtitulo : t.loginSubtitulo}
          </Text>

          {esRegistro && (
            <View style={styles.inputGroup}>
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
                placeholder="Antonio José Caballero"
                placeholderTextColor={theme.textMuted}
                value={nombre}
                onChangeText={setNombre}
              />
            </View>
          )}

          <View style={styles.inputGroup}>
            <Text style={[styles.label, { color: theme.textSecondary }]}>
              {t.correo}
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
              placeholder="antxnio@gmail.com"
              placeholderTextColor={theme.textMuted}
              keyboardType="email-address"
              autoCapitalize="none"
              value={email}
              onChangeText={setEmail}
            />
          </View>

          <View style={styles.inputGroup}>
            <Text style={[styles.label, { color: theme.textSecondary }]}>
              {t.contrasena}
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
              placeholder="••••"
              placeholderTextColor={theme.textMuted}
              secureTextEntry
              value={password}
              onChangeText={setPassword}
            />
          </View>

          <TouchableOpacity
            style={[styles.primaryBtn, { backgroundColor: theme.primary }]}
            onPress={manejarAuth}
          >
            <Text style={[styles.primaryBtnText, { color: theme.primaryText }]}>
              {esRegistro ? t.crearCuenta : t.entrar}
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.switchBtn}
            onPress={() => setEsRegistro(!esRegistro)}
          >
            <Text style={[styles.switchText, { color: theme.accent }]}>
              {esRegistro ? t.irALogin : t.irARegistro}
            </Text>
          </TouchableOpacity>
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  inner: { flex: 1, justifyContent: "center", padding: 24 },
  card: {
    borderRadius: 20,
    padding: 28,
    borderWidth: 1,
    shadowColor: "#0F172A",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.05,
    shadowRadius: 12,
    elevation: 3,
  },
  badge: {
    fontSize: 11,
    fontWeight: "700",
    letterSpacing: 1.2,
    textAlign: "center",
    marginBottom: 6,
  },
  title: { fontSize: 28, fontWeight: "800", textAlign: "center" },
  subtitle: {
    fontSize: 14,
    textAlign: "center",
    marginTop: 6,
    marginBottom: 24,
  },
  inputGroup: { marginBottom: 16 },
  label: { fontSize: 13, fontWeight: "600", marginBottom: 6 },
  input: {
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 12,
    fontSize: 15,
  },
  primaryBtn: {
    borderRadius: 12,
    paddingVertical: 14,
    alignItems: "center",
    marginTop: 8,
  },
  primaryBtnText: { fontSize: 15, fontWeight: "700" },
  switchBtn: { marginTop: 16, alignItems: "center" },
  switchText: { fontSize: 14, fontWeight: "600" },
});
