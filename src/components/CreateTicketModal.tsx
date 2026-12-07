import * as ImagePicker from "expo-image-picker";
import { useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Image,
  Modal,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import { useApp } from "../context/AppContext";
import { sugerirClasificacionIA } from "../services/aiService";
import {
  ErrorValidacionTicket,
  validarDatosTicket,
} from "../services/ticketFlow";
import {
  CATEGORIAS_TICKET,
  IMPORTANCIAS,
  CategoriaTicket,
  Importancia,
  TECNICOS_DISPONIBLES,
} from "../types/ticket";

interface Props {
  visible: boolean;
  onClose: () => void;
  onCreate: (
    titulo: string,
    desc: string,
    imp: Importancia,
    categoria: CategoriaTicket,
    tecnico: string,
    imagenUri?: string,
  ) => void;
}

export function CreateTicketModal({ visible, onClose, onCreate }: Props) {
  const { theme, t } = useApp();

  const [titulo, setTitulo] = useState("");
  const [descripcion, setDescripcion] = useState("");
  const [importancia, setImportancia] = useState<Importancia | null>(null);
  const [categoria, setCategoria] = useState<CategoriaTicket | null>(null);
  const [tecnico, setTecnico] = useState("Sin asignar");
  const [imagenUri, setImagenUri] = useState<string | undefined>(undefined);
  const [cargandoIA, setCargandoIA] = useState(false);

  const seleccionarImagen = async (usarCamara: boolean) => {
    const permiso = usarCamara
      ? await ImagePicker.requestCameraPermissionsAsync()
      : await ImagePicker.requestMediaLibraryPermissionsAsync();

    if (!permiso.granted) {
      Alert.alert("Houston Tickets", "Permiso denegado.");
      return;
    }

    const resultado = usarCamara
      ? await ImagePicker.launchCameraAsync({ quality: 0.7 })
      : await ImagePicker.launchImageLibraryAsync({ quality: 0.7 });

    if (!resultado.canceled && resultado.assets[0]) {
      setImagenUri(resultado.assets[0].uri);
    }
  };

  const autocompletarConIA = async () => {
    if (!titulo.trim() && !descripcion.trim()) return;
    setCargandoIA(true);
    try {
      const sugerencia = await sugerirClasificacionIA(titulo, descripcion);
      if (IMPORTANCIAS.includes(sugerencia.importancia))
        setImportancia(sugerencia.importancia);
      if (TECNICOS_DISPONIBLES.includes(sugerencia.tecnico))
        setTecnico(sugerencia.tecnico);
    } finally {
      setCargandoIA(false);
    }
  };

  const handleGuardar = () => {
    const error = validarDatosTicket(
      titulo,
      descripcion,
      categoria,
      importancia,
    );
    if (error) {
      const mensajesError: Record<ErrorValidacionTicket, string> = {
        titulo: t.errorTituloMinimo,
        descripcion: t.errorDescripcionMinima,
        categoria: t.errorCategoriaRequerida,
        importancia: t.errorImportanciaRequerida,
      };
      Alert.alert("Houston Tickets", mensajesError[error]);
      return;
    }
    if (!categoria || !importancia) return;
    onCreate(titulo, descripcion, importancia, categoria, tecnico, imagenUri);
    setTitulo("");
    setDescripcion("");
    setImportancia(null);
    setCategoria(null);
    setTecnico("Sin asignar");
    setImagenUri(undefined);
    onClose();
  };

  const etiquetasCategoria: Record<CategoriaTicket, string> = {
    Hardware: t.categoriaHardware,
    Software: t.categoriaSoftware,
    Red: t.categoriaRed,
    Correo: t.categoriaCorreo,
    Otros: t.categoriaOtros,
  };

  return (
    <Modal visible={visible} animationType="slide" transparent>
      <View style={styles.overlay}>
        <View style={[styles.content, { backgroundColor: theme.card }]}>
          <Text style={[styles.title, { color: theme.text }]}>
            {t.nuevaIncidenciaTitulo}
          </Text>

          <ScrollView showsVerticalScrollIndicator={false}>
            <Text style={[styles.label, { color: theme.textSecondary }]}>
              {t.nombreIncidencia}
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
              placeholder="..."
              placeholderTextColor={theme.textMuted}
              value={titulo}
              onChangeText={setTitulo}
            />

            <Text
              style={[
                styles.label,
                { color: theme.textSecondary, marginTop: 12 },
              ]}
            >
              {t.descripcion}
            </Text>
            <TextInput
              style={[
                styles.input,
                {
                  height: 80,
                  textAlignVertical: "top",
                  backgroundColor: theme.inputBg,
                  borderColor: theme.border,
                  color: theme.text,
                },
              ]}
              placeholder="..."
              placeholderTextColor={theme.textMuted}
              multiline
              value={descripcion}
              onChangeText={setDescripcion}
            />

            <TouchableOpacity
              style={[
                styles.aiButton,
                {
                  backgroundColor: theme.accentSoft,
                  borderColor: theme.accent,
                },
              ]}
              onPress={autocompletarConIA}
              disabled={cargandoIA}
            >
              {cargandoIA ? (
                <ActivityIndicator size="small" color={theme.accentText} />
              ) : (
                <Text
                  style={[styles.aiButtonText, { color: theme.accentText }]}
                >
                  {t.clasificarIA}
                </Text>
              )}
            </TouchableOpacity>

            <Text
              style={[
                styles.label,
                { color: theme.textSecondary, marginTop: 12 },
              ]}
            >
              {t.evidenciaVisual}
            </Text>
            <View style={styles.photoRow}>
              <TouchableOpacity
                style={[
                  styles.photoBtn,
                  {
                    backgroundColor: theme.cardSecondary,
                    borderColor: theme.border,
                  },
                ]}
                onPress={() => seleccionarImagen(true)}
              >
                <Text
                  style={[styles.photoBtnText, { color: theme.textSecondary }]}
                >
                  {t.hacerFoto}
                </Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[
                  styles.photoBtn,
                  {
                    backgroundColor: theme.cardSecondary,
                    borderColor: theme.border,
                  },
                ]}
                onPress={() => seleccionarImagen(false)}
              >
                <Text
                  style={[styles.photoBtnText, { color: theme.textSecondary }]}
                >
                  {t.galeria}
                </Text>
              </TouchableOpacity>
            </View>

            {imagenUri && (
              <View style={styles.previewBox}>
                <Image source={{ uri: imagenUri }} style={styles.previewImg} />
                <TouchableOpacity onPress={() => setImagenUri(undefined)}>
                  <Text style={[styles.removeImgText, { color: theme.danger }]}>
                    {t.quitarFoto}
                  </Text>
                </TouchableOpacity>
              </View>
            )}

            <Text
              style={[
                styles.label,
                { color: theme.textSecondary, marginTop: 12 },
              ]}
            >
              {t.importancia}
            </Text>
            <View style={styles.optionsRow}>
              {IMPORTANCIAS.map((imp) => {
                const sel = importancia === imp;
                return (
                  <TouchableOpacity
                    key={imp}
                    style={[
                      styles.chip,
                      {
                        backgroundColor: sel ? theme.accent : theme.inputBg,
                        borderColor: sel ? theme.accent : theme.border,
                      },
                    ]}
                    onPress={() => setImportancia(imp)}
                  >
                    <Text
                      style={[
                        styles.chipText,
                        { color: sel ? "#FFFFFF" : theme.textSecondary },
                      ]}
                    >
                      {imp}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>

            <Text
              style={[
                styles.label,
                { color: theme.textSecondary, marginTop: 12 },
              ]}
            >
              {t.categoriaTicket}
            </Text>
            <View style={styles.optionsRow}>
              {CATEGORIAS_TICKET.map((cat) => {
                const sel = categoria === cat;
                return (
                  <TouchableOpacity
                    key={cat}
                    style={[
                      styles.chip,
                      {
                        backgroundColor: sel ? theme.accent : theme.inputBg,
                        borderColor: sel ? theme.accent : theme.border,
                      },
                    ]}
                    onPress={() => setCategoria(cat)}
                  >
                    <Text
                      style={[
                        styles.chipText,
                        { color: sel ? "#FFFFFF" : theme.textSecondary },
                      ]}
                    >
                      {etiquetasCategoria[cat]}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>

            <Text
              style={[
                styles.label,
                { color: theme.textSecondary, marginTop: 12 },
              ]}
            >
              {t.asignarTecnico}
            </Text>
            <View style={styles.optionsRow}>
              {TECNICOS_DISPONIBLES.map((tec) => {
                const sel = tecnico === tec;
                return (
                  <TouchableOpacity
                    key={tec}
                    style={[
                      styles.chip,
                      {
                        backgroundColor: sel ? theme.accent : theme.inputBg,
                        borderColor: sel ? theme.accent : theme.border,
                      },
                    ]}
                    onPress={() => setTecnico(tec)}
                  >
                    <Text
                      style={[
                        styles.chipText,
                        { color: sel ? "#FFFFFF" : theme.textSecondary },
                      ]}
                    >
                      {tec}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>
          </ScrollView>

          <View style={styles.actions}>
            <TouchableOpacity
              style={[
                styles.cancelBtn,
                { backgroundColor: theme.cardSecondary },
              ]}
              onPress={onClose}
            >
              <Text style={[styles.cancelText, { color: theme.textSecondary }]}>
                {t.cancelar}
              </Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.saveBtn, { backgroundColor: theme.accent }]}
              onPress={handleGuardar}
            >
              <Text style={styles.saveText}>{t.guardarTicket}</Text>
            </TouchableOpacity>
          </View>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: "rgba(15, 23, 42, 0.55)",
    justifyContent: "flex-end",
  },
  content: {
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    padding: 24,
    maxHeight: "90%",
  },
  title: { fontSize: 20, fontWeight: "800", marginBottom: 12 },
  label: { fontSize: 13, fontWeight: "600", marginBottom: 6 },
  input: {
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 12,
    fontSize: 15,
  },
  aiButton: {
    marginTop: 12,
    borderWidth: 1,
    borderRadius: 12,
    paddingVertical: 11,
    alignItems: "center",
  },
  aiButtonText: { fontWeight: "700", fontSize: 13 },
  photoRow: { flexDirection: "row", gap: 10 },
  photoBtn: {
    flex: 1,
    borderRadius: 10,
    paddingVertical: 10,
    alignItems: "center",
    borderWidth: 1,
  },
  photoBtnText: { fontSize: 13, fontWeight: "600" },
  previewBox: { marginTop: 10, alignItems: "center" },
  previewImg: { width: "100%", height: 140, borderRadius: 12 },
  removeImgText: { fontSize: 12, fontWeight: "600", marginTop: 6 },
  optionsRow: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  chip: {
    borderWidth: 1,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  chipText: { fontSize: 13, fontWeight: "600" },
  actions: { flexDirection: "row", gap: 12, marginTop: 18 },
  cancelBtn: {
    flex: 1,
    borderRadius: 12,
    paddingVertical: 14,
    alignItems: "center",
  },
  cancelText: { fontWeight: "700", fontSize: 15 },
  saveBtn: {
    flex: 2,
    borderRadius: 12,
    paddingVertical: 14,
    alignItems: "center",
  },
  saveText: { color: "#FFFFFF", fontSize: 15, fontWeight: "700" },
});
