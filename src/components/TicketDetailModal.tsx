import { useState } from "react";
import {
  ActivityIndicator,
  Image,
  KeyboardAvoidingView,
  Modal,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import { useApp } from "../context/AppContext";
import { analizarIncidenciaIA } from "../services/aiService";
import { ESTADOS, TECNICOS_DISPONIBLES, Ticket } from "../types/ticket";

interface Props {
  ticket: Ticket | null;
  onClose: () => void;
  onUpdate: (id: string, cambios: Partial<Ticket>) => void;
  onAddComment: (ticketId: string, texto: string) => void;
}

export function TicketDetailModal({
  ticket,
  onClose,
  onUpdate,
  onAddComment,
}: Props) {
  const { theme, t } = useApp();
  const [nuevoComentario, setNuevoComentario] = useState("");
  const [analizando, setAnalizando] = useState(false);

  const generarDiagnostico = async () => {
    if (!ticket) return;
    setAnalizando(true);
    try {
      const resultado = await analizarIncidenciaIA(
        ticket.titulo,
        ticket.descripcion,
        ticket.importancia,
      );
      onUpdate(ticket.id, { diagnosticoIA: resultado });
    } finally {
      setAnalizando(false);
    }
  };

  const enviarComentario = () => {
    if (!ticket || !nuevoComentario.trim()) return;
    onAddComment(ticket.id, nuevoComentario);
    setNuevoComentario("");
  };

  return (
    <Modal visible={!!ticket} animationType="slide" transparent>
      <KeyboardAvoidingView
        behavior={Platform.OS === "ios" ? "padding" : "height"}
        style={styles.overlay}
      >
        {ticket && (
          <View style={[styles.content, { backgroundColor: theme.card }]}>
            <View style={styles.headerRow}>
              <Text style={[styles.title, { color: theme.text }]}>
                {ticket.titulo}
              </Text>
              <TouchableOpacity
                onPress={onClose}
                style={[
                  styles.closeBadge,
                  { backgroundColor: theme.cardSecondary },
                ]}
              >
                <Text
                  style={[
                    styles.closeBadgeText,
                    { color: theme.textSecondary },
                  ]}
                >
                  {t.cerrar}
                </Text>
              </TouchableOpacity>
            </View>

            <ScrollView showsVerticalScrollIndicator={false}>
              <Text style={[styles.desc, { color: theme.textMuted }]}>
                {ticket.descripcion}
              </Text>

              {ticket.imagenUri && (
                <Image
                  source={{ uri: ticket.imagenUri }}
                  style={styles.attachedImage}
                />
              )}

              {/* Copiloto IA */}
              <View
                style={[
                  styles.aiSection,
                  {
                    backgroundColor: theme.accentSoft,
                    borderColor: theme.accent,
                  },
                ]}
              >
                <View style={styles.aiHeader}>
                  <Text style={[styles.aiTitle, { color: theme.accentText }]}>
                    {t.copilotoIA}
                  </Text>
                  <TouchableOpacity
                    style={[
                      styles.aiActionBtn,
                      { backgroundColor: theme.accent },
                    ]}
                    onPress={generarDiagnostico}
                    disabled={analizando}
                  >
                    {analizando ? (
                      <ActivityIndicator size="small" color="#FFFFFF" />
                    ) : (
                      <Text style={styles.aiActionText}>
                        {ticket.diagnosticoIA ? t.regenerar : t.analizar}
                      </Text>
                    )}
                  </TouchableOpacity>
                </View>

                {ticket.diagnosticoIA ? (
                  <Text style={[styles.aiResultText, { color: theme.text }]}>
                    {ticket.diagnosticoIA}
                  </Text>
                ) : (
                  <Text
                    style={[styles.aiPlaceholder, { color: theme.accentText }]}
                  >
                    {t.placeholderIA}
                  </Text>
                )}
              </View>

              {/* Estado */}
              <Text
                style={[
                  styles.label,
                  { color: theme.textSecondary, marginTop: 16 },
                ]}
              >
                {t.estadoActual}
              </Text>
              <View style={styles.optionsRow}>
                {ESTADOS.map((est) => {
                  const sel = ticket.estado === est;
                  return (
                    <TouchableOpacity
                      key={est}
                      style={[
                        styles.chip,
                        {
                          backgroundColor: sel ? theme.accent : theme.inputBg,
                          borderColor: sel ? theme.accent : theme.border,
                        },
                      ]}
                      onPress={() => onUpdate(ticket.id, { estado: est })}
                    >
                      <Text
                        style={[
                          styles.chipText,
                          { color: sel ? "#FFFFFF" : theme.textSecondary },
                        ]}
                      >
                        {est}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </View>

              {/* Técnico */}
              <Text
                style={[
                  styles.label,
                  { color: theme.textSecondary, marginTop: 16 },
                ]}
              >
                {t.asignarTecnico}
              </Text>
              <View style={styles.optionsRow}>
                {TECNICOS_DISPONIBLES.map((tec) => {
                  const sel = ticket.tecnico === tec;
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
                      onPress={() => onUpdate(ticket.id, { tecnico: tec })}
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

              {/* Bitácora */}
              <Text
                style={[
                  styles.label,
                  { color: theme.textSecondary, marginTop: 20 },
                ]}
              >
                {t.bitacora} ({ticket.comentarios?.length || 0})
              </Text>

              {ticket.comentarios && ticket.comentarios.length > 0 ? (
                ticket.comentarios.map((c) => (
                  <View
                    key={c.id}
                    style={[
                      styles.commentBox,
                      {
                        backgroundColor: theme.inputBg,
                        borderColor: theme.border,
                      },
                    ]}
                  >
                    <View style={styles.commentHeader}>
                      <Text
                        style={[styles.commentAuthor, { color: theme.text }]}
                      >
                        {c.autor}
                      </Text>
                      <Text
                        style={[styles.commentDate, { color: theme.textMuted }]}
                      >
                        {c.fecha}
                      </Text>
                    </View>
                    <Text
                      style={[
                        styles.commentText,
                        { color: theme.textSecondary },
                      ]}
                    >
                      {c.texto}
                    </Text>
                  </View>
                ))
              ) : (
                <Text style={[styles.noComments, { color: theme.textMuted }]}>
                  {t.sinNotas}
                </Text>
              )}
            </ScrollView>

            {/* Input nota */}
            <View
              style={[styles.commentInputRow, { borderTopColor: theme.border }]}
            >
              <TextInput
                style={[
                  styles.commentInput,
                  {
                    backgroundColor: theme.inputBg,
                    borderColor: theme.border,
                    color: theme.text,
                  },
                ]}
                placeholder={t.anadirNotaPlaceholder}
                placeholderTextColor={theme.textMuted}
                value={nuevoComentario}
                onChangeText={setNuevoComentario}
              />
              <TouchableOpacity
                style={[styles.sendBtn, { backgroundColor: theme.primary }]}
                onPress={enviarComentario}
              >
                <Text
                  style={[styles.sendBtnText, { color: theme.primaryText }]}
                >
                  {t.enviar}
                </Text>
              </TouchableOpacity>
            </View>
          </View>
        )}
      </KeyboardAvoidingView>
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
  headerRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "flex-start",
    marginBottom: 8,
    gap: 12,
  },
  title: { flex: 1, fontSize: 20, fontWeight: "800" },
  closeBadge: { paddingHorizontal: 12, paddingVertical: 6, borderRadius: 10 },
  closeBadgeText: { fontSize: 13, fontWeight: "700" },
  desc: { fontSize: 14, lineHeight: 20 },
  attachedImage: {
    width: "100%",
    height: 170,
    borderRadius: 12,
    marginTop: 12,
  },
  aiSection: { marginTop: 16, borderRadius: 14, padding: 14, borderWidth: 1 },
  aiHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 8,
  },
  aiTitle: { fontSize: 14, fontWeight: "800" },
  aiActionBtn: { paddingHorizontal: 12, paddingVertical: 6, borderRadius: 8 },
  aiActionText: { color: "#FFFFFF", fontSize: 12, fontWeight: "700" },
  aiResultText: { fontSize: 13, lineHeight: 19 },
  aiPlaceholder: { fontSize: 12 },
  label: { fontSize: 13, fontWeight: "700", marginBottom: 8 },
  optionsRow: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  chip: {
    borderWidth: 1,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  chipText: { fontSize: 13, fontWeight: "600" },
  commentBox: {
    borderRadius: 12,
    padding: 12,
    marginBottom: 8,
    borderWidth: 1,
  },
  commentHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    marginBottom: 4,
  },
  commentAuthor: { fontSize: 12, fontWeight: "700" },
  commentDate: { fontSize: 11 },
  commentText: { fontSize: 13 },
  noComments: { fontSize: 13, fontStyle: "italic", marginBottom: 10 },
  commentInputRow: {
    flexDirection: "row",
    gap: 8,
    marginTop: 12,
    paddingTop: 12,
    borderTopWidth: 1,
  },
  commentInput: {
    flex: 1,
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 10,
    fontSize: 14,
  },
  sendBtn: {
    borderRadius: 12,
    paddingHorizontal: 16,
    justifyContent: "center",
  },
  sendBtnText: { fontWeight: "700", fontSize: 14 },
});
