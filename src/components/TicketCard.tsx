import { StyleSheet, Text, TouchableOpacity, View } from "react-native";
import { useApp } from "../context/AppContext";
import {
  CategoriaTicket,
  EstadoTicket,
  Importancia,
  Ticket,
} from "../types/ticket";

interface Props {
  ticket: Ticket;
  onPress: () => void;
}

export function TicketCard({ ticket, onPress }: Props) {
  const { theme, t } = useApp();

  const colorImportancia = (imp: Importancia) => {
    switch (imp) {
      case "Crítica":
        return { bg: "#FEE2E2", text: "#B91C1C" };
      case "Alta":
        return { bg: "#FFEDD5", text: "#C2410C" };
      case "Media":
        return { bg: "#FEF3C7", text: "#B45309" };
      case "Baja":
        return { bg: "#E0F2FE", text: "#0369A1" };
    }
  };

  const colorEstado = (est: EstadoTicket) => {
    switch (est) {
      case "Abierto":
        return { bg: "#EFF6FF", text: "#1D4ED8" };
      case "En curso":
        return { bg: "#F3E8FF", text: "#7E22CE" };
      case "Resuelto":
        return { bg: "#DCFCE7", text: "#15803D" };
      case "Cerrado":
        return { bg: "#F3F4F6", text: "#4B5563" };
    }
  };

  const etiquetasEstado: Record<EstadoTicket, string> = {
    Abierto: t.estadoAbierto,
    "En curso": t.estadoEnCurso,
    Resuelto: t.estadoResuelto,
    Cerrado: t.estadoCerrado,
  };
  const etiquetasCategoria: Record<CategoriaTicket, string> = {
    Hardware: t.categoriaHardware,
    Software: t.categoriaSoftware,
    Red: t.categoriaRed,
    Correo: t.categoriaCorreo,
    Otros: t.categoriaOtros,
  };
  const impStyle = colorImportancia(ticket.importancia);
  const estStyle = colorEstado(ticket.estado);
  const numComentarios = ticket.comentarios?.length || 0;
  const categoria = ticket.categoria ?? "Otros";

  return (
    <TouchableOpacity
      style={[
        styles.card,
        { backgroundColor: theme.card, borderColor: theme.border },
      ]}
      onPress={onPress}
    >
      <View style={styles.topRow}>
        <View style={[styles.badge, { backgroundColor: estStyle.bg }]}>
          <Text style={[styles.badgeText, { color: estStyle.text }]}>
            {etiquetasEstado[ticket.estado]}
          </Text>
        </View>
        <View style={styles.rightBadges}>
          {ticket.imagenUri && (
            <View
              style={[
                styles.metaBadge,
                { backgroundColor: theme.cardSecondary },
              ]}
            >
              <Text style={[styles.metaText, { color: theme.textSecondary }]}>
                {t.foto}
              </Text>
            </View>
          )}
          {ticket.diagnosticoIA && (
            <View
              style={[styles.metaBadge, { backgroundColor: theme.accentSoft }]}
            >
              <Text style={[styles.metaText, { color: theme.accentText }]}>
                IA
              </Text>
            </View>
          )}
          <View style={[styles.badge, { backgroundColor: impStyle.bg }]}>
            <Text style={[styles.badgeText, { color: impStyle.text }]}>
              {ticket.importancia}
            </Text>
          </View>
        </View>
      </View>

      <Text style={[styles.title, { color: theme.text }]}>{ticket.titulo}</Text>
      <Text style={[styles.desc, { color: theme.textMuted }]} numberOfLines={2}>
        {ticket.descripcion}
      </Text>
      <View
        style={[
          styles.metaBadge,
          {
            alignSelf: "flex-start",
            backgroundColor: theme.cardSecondary,
            marginBottom: 10,
          },
        ]}
      >
        <Text style={[styles.metaText, { color: theme.textSecondary }]}>
          {etiquetasCategoria[categoria]}
        </Text>
      </View>

      <View style={[styles.footer, { borderTopColor: theme.border }]}>
        <Text style={[styles.tecnico, { color: theme.textSecondary }]}>
          {t.tecnico}: {ticket.tecnico}
        </Text>
        <Text style={[styles.fecha, { color: theme.textMuted }]}>
          {numComentarios > 0 ? `${numComentarios} ${t.notas} • ` : ""}
          {ticket.fecha}
        </Text>
      </View>
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  card: { borderRadius: 16, padding: 16, marginBottom: 12, borderWidth: 1 },
  topRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 10,
  },
  rightBadges: { flexDirection: "row", gap: 6, alignItems: "center" },
  badge: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: 8 },
  badgeText: { fontSize: 12, fontWeight: "700" },
  metaBadge: { paddingHorizontal: 8, paddingVertical: 4, borderRadius: 8 },
  metaText: { fontSize: 11, fontWeight: "700" },
  title: { fontSize: 16, fontWeight: "700", marginBottom: 4 },
  desc: { fontSize: 14, lineHeight: 20, marginBottom: 12 },
  footer: {
    flexDirection: "row",
    justifyContent: "space-between",
    borderTopWidth: 1,
    paddingTop: 10,
  },
  tecnico: { fontSize: 12, fontWeight: "600" },
  fecha: { fontSize: 12 },
});
