import { useState } from "react";
import {
  ActivityIndicator,
  Alert,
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
import {
  CATEGORIAS_TICKET,
  ESTADOS,
  IMPORTANCIAS,
  esSiguienteEstado,
  CategoriaTicket,
  EstadoTicket,
  Importancia,
  RolUsuario,
  Ticket,
  UsuarioPublico,
} from "../types/ticket";

interface Props {
  ticket: Ticket | null;
  onClose: () => void;
  onUpdate: (id: string, cambios: Partial<Ticket>) => void;
  onAddComment: (ticketId: string, texto: string) => void;
  onOpenTicket: (id: string) => void;
}

export function TicketDetailModal({
  ticket,
  onClose,
  onUpdate,
  onAddComment,
  onOpenTicket,
}: Props) {
  const {
    theme,
    t,
    usuarioActual,
    usuarios,
    tickets,
    vincularTickets,
    desvincularTickets,
    eliminarTicket,
  } = useApp();
  const [nuevoComentario, setNuevoComentario] = useState("");
  const [analizando, setAnalizando] = useState(false);
  const [busquedaRelacionados, setBusquedaRelacionados] = useState("");
  const puedeAvanzarEstado =
    usuarioActual?.rol === "Tecnico" || usuarioActual?.rol === "Admin";
  const esAdmin = usuarioActual?.rol === "Admin";
  const usuariosAsignables = usuarios.filter(
    (
      usuario,
    ): usuario is UsuarioPublico & {
      rol: Extract<RolUsuario, "Tecnico" | "Admin">;
    } =>
      usuario.activo !== false &&
      (usuario.rol === "Tecnico" || usuario.rol === "Admin"),
  );
  const ticketsVisibles = tickets.filter(
    (item) =>
      !item.eliminado &&
      (usuarioActual?.rol === "Admin" ||
        (usuarioActual?.rol === "Tecnico"
          ? item.tecnico === usuarioActual.nombre
          : item.creadorEmail?.toLowerCase() ===
            usuarioActual?.email.toLowerCase())),
  );
  const idsRelacionados = ticket?.ticketsRelacionados ?? [];
  const ticketsRelacionados = idsRelacionados
    .map((id) => ticketsVisibles.find((item) => item.id === id))
    .filter((item): item is Ticket => item !== undefined);
  const ticketsParaVincular = ticketsVisibles.filter((item) => {
    const consulta = busquedaRelacionados.trim().toLowerCase();
    return (
      item.id !== ticket?.id &&
      !idsRelacionados.includes(item.id) &&
      `${item.id} ${item.titulo}`.toLowerCase().includes(consulta)
    );
  });
  const puedeEliminarTicket = Boolean(
    ticket &&
      (usuarioActual?.rol === "Admin" ||
        usuarioActual?.rol === "Tecnico" ||
        (usuarioActual?.rol === "Cliente" &&
          ticket.creadorEmail?.toLowerCase() ===
            usuarioActual.email.toLowerCase())),
  );
  const etiquetasEstado: Record<EstadoTicket, string> = {
    Abierto: t.estadoAbierto,
    "En curso": t.estadoEnCurso,
    Resuelto: t.estadoResuelto,
    Cerrado: t.estadoCerrado,
  };
  const etiquetasRol: Record<RolUsuario, string> = {
    Cliente: t.rolCliente,
    Tecnico: t.rolTecnico,
    Admin: t.rolAdmin,
  };
  const etiquetasCategoria: Record<CategoriaTicket, string> = {
    Hardware: t.categoriaHardware,
    Software: t.categoriaSoftware,
    Red: t.categoriaRed,
    Correo: t.categoriaCorreo,
    Otros: t.categoriaOtros,
  };
  const etiquetasImportancia: Record<Importancia, string> = {
    Baja: t.prioridadBaja,
    Media: t.prioridadMedia,
    Alta: t.prioridadAlta,
    Crítica: t.prioridadCritica,
  };
  const traducirAccionEvento = (accion: string) =>
    ({
      "Creación del ticket": t.historialAccionCreacion,
      "Cambio de estado": t.historialAccionEstado,
      "Asignación de técnico": t.historialAccionAsignacion,
      "Edición del título": t.historialAccionEditarTitulo,
      "Edición de la descripción": t.historialAccionEditarDescripcion,
      "Edición de prioridad/categoría":
        t.historialAccionEditarPrioridadCategoria,
      "Vinculación de ticket": t.historialAccionVincularTicket,
      "Desvinculación de ticket": t.historialAccionDesvincularTicket,
      "Nuevo comentario": t.historialAccionComentario,
      "Cierre y archivado": t.historialAccionCierreArchivado,
      "Eliminación lógica": t.historialAccionEliminacionTicket,
    })[accion] ?? accion;
  const traducirEstadoEvento = (estado: string) =>
    ESTADOS.includes(estado as EstadoTicket)
      ? etiquetasEstado[estado as EstadoTicket]
      : estado;
  const traducirCategoriaEvento = (categoria: string) =>
    CATEGORIAS_TICKET.includes(categoria as CategoriaTicket)
      ? etiquetasCategoria[categoria as CategoriaTicket]
      : categoria;
  const traducirImportanciaEvento = (importancia: string) =>
    IMPORTANCIAS.includes(importancia as Importancia)
      ? etiquetasImportancia[importancia as Importancia]
      : importancia;
  const traducirDetalleEvento = (accion: string, detalle: string) => {
    if (accion === "Cambio de estado") {
      const [anterior, siguiente] = detalle.split(" -> ");
      if (siguiente) {
        return `${traducirEstadoEvento(anterior)} -> ${traducirEstadoEvento(siguiente)}`;
      }
    }
    if (accion === "Asignación de técnico") {
      if (detalle === "Técnico sin asignar") return t.historialTecnicoSinAsignar;
      if (detalle.startsWith("Asignado a ")) {
        return `${t.historialAsignadoA} ${detalle.slice("Asignado a ".length)}`;
      }
    }
    if (accion === "Creación del ticket" && detalle.startsWith("Ticket creado: ")) {
      return `${t.historialTicketCreado}: ${detalle.slice("Ticket creado: ".length)}`;
    }
    if (detalle === "Título actualizado") return t.historialTituloActualizado;
    if (detalle === "Descripción actualizada") {
      return t.historialDescripcionActualizada;
    }
    if (detalle.startsWith("Ticket relacionado: ")) {
      return `${t.historialTicketRelacionado}: ${detalle.slice("Ticket relacionado: ".length)}`;
    }
    if (detalle.startsWith("Comentario añadido: ")) {
      return `${t.historialComentarioAnadido}: ${detalle.slice("Comentario añadido: ".length)}`;
    }
    if (detalle === "Ticket cerrado y movido a eliminados/archivados") {
      return t.historialDetalleCierreArchivado;
    }
    if (detalle === "Ticket movido a eliminados/archivados") {
      return t.historialDetalleEliminacionTicket;
    }
    if (accion === "Edición de prioridad/categoría") {
      const separador = detalle.indexOf(": ");
      if (separador >= 0) {
        const campo = detalle.slice(0, separador);
        const [anterior, siguiente] = detalle
          .slice(separador + 2)
          .split(" -> ");
        if (siguiente && campo === "Prioridad") {
          return `${t.importancia}: ${traducirImportanciaEvento(anterior)} -> ${traducirImportanciaEvento(siguiente)}`;
        }
        if (siguiente && campo === "Categoría") {
          return `${t.categoriaTicket}: ${traducirCategoriaEvento(anterior)} -> ${traducirCategoriaEvento(siguiente)}`;
        }
      }
    }
    return detalle;
  };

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

  const confirmarEliminarTicket = () => {
    if (!ticket) return;
    Alert.alert("Houston Tickets", t.confirmarEliminarTicket, [
      { text: t.cancelar, style: "cancel" },
      {
        text: t.eliminarTicket,
        style: "destructive",
        onPress: () => {
          void eliminarTicket(ticket.id)
            .then(onClose)
            .catch((error: unknown) => {
              console.error("Error eliminando ticket:", error);
              Alert.alert("Houston Tickets", t.errorEliminarTicket);
            });
        },
      },
    ]);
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

              <Text
                style={[
                  styles.label,
                  { color: theme.textSecondary, marginTop: 20 },
                ]}
              >
                {t.ticketsRelacionados}
              </Text>
              {ticketsRelacionados.length > 0 ? (
                ticketsRelacionados.map((relacionado) => (
                  <View
                    key={relacionado.id}
                    style={[
                      styles.relatedTicket,
                      {
                        backgroundColor: theme.inputBg,
                        borderColor: theme.border,
                      },
                    ]}
                  >
                    <TouchableOpacity
                      accessibilityRole="button"
                      style={styles.relatedTicketLink}
                      onPress={() => onOpenTicket(relacionado.id)}
                    >
                      <Text
                        style={[
                          styles.relatedTicketTitle,
                          { color: theme.accentText },
                        ]}
                      >
                        {relacionado.titulo}
                      </Text>
                      <Text
                        style={[
                          styles.relatedTicketId,
                          { color: theme.textMuted },
                        ]}
                      >
                        #{relacionado.id}
                      </Text>
                    </TouchableOpacity>
                    <TouchableOpacity
                      accessibilityRole="button"
                      onPress={() =>
                        desvincularTickets(ticket.id, relacionado.id)
                      }
                    >
                      <Text
                        style={[styles.unlinkText, { color: theme.danger }]}
                      >
                        {t.desvincular}
                      </Text>
                    </TouchableOpacity>
                  </View>
                ))
              ) : (
                <Text style={[styles.noComments, { color: theme.textMuted }]}>
                  {t.sinTicketsRelacionados}
                </Text>
              )}
              <TextInput
                accessibilityLabel={t.buscarTicketRelacionado}
                style={[
                  styles.relatedSearch,
                  {
                    backgroundColor: theme.inputBg,
                    borderColor: theme.border,
                    color: theme.text,
                  },
                ]}
                placeholder={t.buscarTicketRelacionado}
                placeholderTextColor={theme.textMuted}
                value={busquedaRelacionados}
                onChangeText={setBusquedaRelacionados}
              />
              {ticketsParaVincular.slice(0, 8).map((candidato) => (
                <TouchableOpacity
                  key={candidato.id}
                  accessibilityRole="button"
                  style={[
                    styles.relatedCandidate,
                    { borderBottomColor: theme.border },
                  ]}
                  onPress={() => {
                    vincularTickets(ticket.id, candidato.id);
                    setBusquedaRelacionados("");
                  }}
                >
                  <Text
                    style={[styles.relatedTicketTitle, { color: theme.text }]}
                  >
                    {candidato.titulo}
                  </Text>
                  <Text
                    style={[styles.relatedTicketId, { color: theme.textMuted }]}
                  >
                    #{candidato.id}
                  </Text>
                </TouchableOpacity>
              ))}
              {puedeEliminarTicket && (
                <TouchableOpacity
                  accessibilityRole="button"
                  style={[
                    styles.deleteTicketButton,
                    { backgroundColor: theme.dangerSoft },
                  ]}
                  onPress={confirmarEliminarTicket}
                >
                  <Text
                    style={[
                      styles.deleteTicketButtonText,
                      { color: theme.danger },
                    ]}
                  >
                    {t.eliminarTicket}
                  </Text>
                </TouchableOpacity>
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
              {puedeAvanzarEstado ? (
                <View style={styles.optionsRow}>
                  {ESTADOS.map((est) => {
                    const sel = ticket.estado === est;
                    const permitido =
                      sel || esSiguienteEstado(ticket.estado, est);
                    return (
                      <TouchableOpacity
                        key={est}
                        disabled={!permitido}
                        style={[
                          styles.chip,
                          {
                            backgroundColor: sel
                              ? theme.accent
                              : theme.inputBg,
                            borderColor: sel ? theme.accent : theme.border,
                            opacity: permitido ? 1 : 0.45,
                          },
                        ]}
                        onPress={() => {
                          if (permitido) onUpdate(ticket.id, { estado: est });
                        }}
                      >
                        <Text
                          style={[
                            styles.chipText,
                            {
                              color: sel ? "#FFFFFF" : theme.textSecondary,
                            },
                          ]}
                        >
                          {etiquetasEstado[est]}
                        </Text>
                      </TouchableOpacity>
                    );
                  })}
                </View>
              ) : (
                <View style={styles.optionsRow}>
                  <View
                    style={[
                      styles.chip,
                      {
                        backgroundColor: theme.cardSecondary,
                        borderColor: theme.border,
                      },
                    ]}
                  >
                    <Text style={[styles.chipText, { color: theme.text }]}>
                      {etiquetasEstado[ticket.estado]}
                    </Text>
                  </View>
                </View>
              )}

              {/* Técnico */}
              <Text
                style={[
                  styles.label,
                  { color: theme.textSecondary, marginTop: 16 },
                ]}
              >
                {t.asignarTecnico}
              </Text>
              {esAdmin ? (
                <View style={styles.optionsRow}>
                  <TouchableOpacity
                    style={[
                      styles.chip,
                      {
                        backgroundColor:
                          ticket.tecnico === "Sin asignar"
                            ? theme.accent
                            : theme.inputBg,
                        borderColor:
                          ticket.tecnico === "Sin asignar"
                            ? theme.accent
                            : theme.border,
                      },
                    ]}
                    onPress={() =>
                      onUpdate(ticket.id, { tecnico: "Sin asignar" })
                    }
                  >
                    <Text
                      style={[
                        styles.chipText,
                        {
                          color:
                            ticket.tecnico === "Sin asignar"
                              ? "#FFFFFF"
                              : theme.textSecondary,
                        },
                      ]}
                    >
                      {t.sinAsignarTecnico}
                    </Text>
                  </TouchableOpacity>
                  {usuariosAsignables.map((usuario) => {
                    const sel = ticket.tecnico === usuario.nombre;
                    return (
                      <TouchableOpacity
                        key={usuario.email}
                        style={[
                          styles.chip,
                          {
                            backgroundColor: sel ? theme.accent : theme.inputBg,
                            borderColor: sel ? theme.accent : theme.border,
                          },
                        ]}
                        onPress={() =>
                          onUpdate(ticket.id, { tecnico: usuario.nombre })
                        }
                      >
                        <Text
                          style={[
                            styles.chipText,
                            { color: sel ? "#FFFFFF" : theme.textSecondary },
                          ]}
                        >
                          {usuario.nombre} · {etiquetasRol[usuario.rol]}
                        </Text>
                      </TouchableOpacity>
                    );
                  })}
                </View>
              ) : (
                <View style={styles.optionsRow}>
                  <View
                    style={[
                      styles.chip,
                      {
                        backgroundColor: theme.cardSecondary,
                        borderColor: theme.border,
                      },
                    ]}
                  >
                    <Text style={[styles.chipText, { color: theme.text }]}>
                      {ticket.tecnico}
                    </Text>
                  </View>
                </View>
              )}

              <Text
                style={[
                  styles.label,
                  { color: theme.textSecondary, marginTop: 20 },
                ]}
              >
                {t.historialCambios}
              </Text>
              {ticket.historial && ticket.historial.length > 0 ? (
                ticket.historial.map((evento) => {
                  const rolEvento =
                    evento.usuarioRol === "Admin"
                      ? etiquetasRol.Admin
                      : evento.usuarioRol === "Tecnico"
                        ? etiquetasRol.Tecnico
                        : evento.usuarioRol === "Cliente"
                          ? etiquetasRol.Cliente
                          : evento.usuarioRol;
                  return (
                    <View
                      key={evento.id}
                      style={[
                        styles.historyEntry,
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
                          {evento.usuarioNombre} · {rolEvento}
                        </Text>
                        <Text
                          style={[
                            styles.commentDate,
                            { color: theme.textMuted },
                          ]}
                        >
                          {evento.fecha}
                        </Text>
                      </View>
                      <Text
                        style={[
                          styles.historyAction,
                          { color: theme.accentText },
                        ]}
                      >
                        {traducirAccionEvento(evento.accion)}
                      </Text>
                      <Text
                        style={[
                          styles.commentText,
                          { color: theme.textSecondary },
                        ]}
                      >
                        {traducirDetalleEvento(evento.accion, evento.detalle)}
                      </Text>
                    </View>
                  );
                })
              ) : (
                <Text style={[styles.noComments, { color: theme.textMuted }]}>
                  {t.sinHistorialCambios}
                </Text>
              )}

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
                ticket.comentarios.map((c) => {
                  const autorCuenta =
                    usuarios.find(
                      (usuario) =>
                        !!c.autorEmail &&
                        usuario.email.toLowerCase() ===
                          c.autorEmail.toLowerCase(),
                    ) ??
                    usuarios.find((usuario) => usuario.nombre === c.autor);
                  const rolAutor = c.rolAutor ?? autorCuenta?.rol;
                  return (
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
                          {c.autor} ·{" "}
                          {rolAutor
                            ? etiquetasRol[rolAutor]
                            : t.rolNoDisponible}
                        </Text>
                        <Text
                          style={[
                            styles.commentDate,
                            { color: theme.textMuted },
                          ]}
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
                  );
                })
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
  relatedTicket: {
    flexDirection: "row",
    alignItems: "center",
    borderWidth: 1,
    borderRadius: 12,
    padding: 12,
    marginBottom: 8,
    gap: 12,
  },
  relatedTicketLink: { flex: 1 },
  relatedTicketTitle: { fontSize: 13, fontWeight: "700" },
  relatedTicketId: { fontSize: 11, marginTop: 3 },
  unlinkText: { fontSize: 12, fontWeight: "700" },
  relatedSearch: {
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 14,
    marginTop: 8,
    marginBottom: 4,
  },
  relatedCandidate: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingVertical: 10,
    borderBottomWidth: 1,
  },
  deleteTicketButton: {
    alignItems: "center",
    borderRadius: 12,
    marginTop: 16,
    paddingVertical: 12,
  },
  deleteTicketButtonText: { fontSize: 14, fontWeight: "700" },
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
  historyEntry: {
    borderRadius: 12,
    padding: 12,
    marginBottom: 8,
    borderWidth: 1,
  },
  historyAction: { fontSize: 12, fontWeight: "700", marginBottom: 3 },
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
