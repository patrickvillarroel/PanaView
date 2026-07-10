import React from 'react';
import { View, Text, TextInput, TouchableOpacity, StyleSheet } from 'react-native';
import { COLORES } from '../constants/config';

// Días de la semana en orden, empezando por lunes.
export const DIAS_SEMANA = ['Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb', 'Dom'];

const normalizar = (v: string) =>
  v.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();

// Índice del día (0=Lun) al que corresponde un token como "lunes", "Lun", "mié".
function indiceDia(token: string): number {
  const t = normalizar(token).slice(0, 3);
  return DIAS_SEMANA.findIndex((d) => normalizar(d).startsWith(t));
}

/** Convierte el texto de días ("Lun - Vie", "Lun, Mié") a un arreglo de días. */
function diasToArray(dias: string): string[] {
  const s = (dias ?? '').trim();
  if (!s) return [];

  // Rango "A - B" → expandir de forma inclusiva en orden semanal.
  const rango = s.match(/^(.+?)\s*[-–]\s*(.+)$/);
  if (rango) {
    const a = indiceDia(rango[1]);
    const b = indiceDia(rango[2]);
    if (a >= 0 && b >= 0) {
      const res: string[] = [];
      let i = a;
      for (let n = 0; n < 7; n++) {
        res.push(DIAS_SEMANA[i]);
        if (i === b) break;
        i = (i + 1) % 7;
      }
      return res;
    }
  }

  return s
    .split(/[,/y&]+/i)
    .map((t) => t.trim())
    .filter(Boolean)
    .map((t) => {
      const j = indiceDia(t);
      return j >= 0 ? DIAS_SEMANA[j] : null;
    })
    .filter((d): d is string => d !== null);
}

/**
 * Separa un horario guardado ("Lun, Mar: 11:00 - 22:00" o "Lun-Dom 11:00-22:00")
 * en los días seleccionados y el texto de horas.
 */
export function parseHorario(value: string): { dias: string[]; horas: string } {
  const s = (value ?? '').trim();
  if (!s) return { dias: [], horas: '' };

  // Rango de horas: 11:00 - 22:00 / 9:00 AM - 5:00 PM
  const timeRe = /\d{1,2}:\d{2}\s*(?:[AaPp]\.?[Mm]\.?)?\s*[-–a]\s*\d{1,2}:\d{2}\s*(?:[AaPp]\.?[Mm]\.?)?/;
  const m = s.match(timeRe);
  const horas = m ? m[0].trim() : '';
  let diasPart = s;
  if (m && m.index !== undefined) {
    diasPart = s.slice(0, m.index).replace(/[:·\-–\s]+$/, '').trim();
  }
  return { dias: diasToArray(diasPart), horas };
}

/** Combina días + horas en el texto que se guarda como `horario`. */
export function construirHorario(dias: string[], horas: string): string | undefined {
  const d = dias.join(', ');
  const h = (horas ?? '').trim();
  if (d && h) return `${d}: ${h}`;
  return d || h || undefined;
}

interface Props {
  dias: string[];
  horas: string;
  onChangeDias: (dias: string[]) => void;
  onChangeHoras: (horas: string) => void;
}

export default function SelectorHorario({ dias, horas, onChangeDias, onChangeHoras }: Props) {
  const toggle = (dia: string) => {
    const activo = dias.includes(dia);
    const next = activo ? dias.filter((d) => d !== dia) : [...dias, dia];
    next.sort((a, b) => DIAS_SEMANA.indexOf(a) - DIAS_SEMANA.indexOf(b));
    onChangeDias(next);
  };

  return (
    <View>
      <Text style={styles.subLabel}>Días que abre</Text>
      <View style={styles.diasRow}>
        {DIAS_SEMANA.map((dia) => {
          const activo = dias.includes(dia);
          return (
            <TouchableOpacity
              key={dia}
              onPress={() => toggle(dia)}
              style={[styles.diaPill, activo && styles.diaPillActivo]}
              activeOpacity={0.7}
            >
              <Text style={[styles.diaTexto, activo && styles.diaTextoActivo]}>{dia}</Text>
            </TouchableOpacity>
          );
        })}
      </View>

      <Text style={styles.subLabel}>Horario (opcional)</Text>
      <TextInput
        style={styles.input}
        placeholder="Ej. 11:00 - 22:00"
        placeholderTextColor={COLORES.textoBorrado}
        value={horas}
        onChangeText={onChangeHoras}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  subLabel: {
    fontSize: 12,
    color: COLORES.textoBorrado,
    marginBottom: 6,
    marginTop: 4,
  },
  diasRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginBottom: 12,
  },
  diaPill: {
    minWidth: 44,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 9999,
    borderWidth: 1,
    borderColor: COLORES.acento,
    backgroundColor: COLORES.fondo,
    alignItems: 'center',
  },
  diaPillActivo: {
    backgroundColor: COLORES.primario,
    borderColor: COLORES.primario,
  },
  diaTexto: {
    fontSize: 13,
    fontWeight: '700',
    color: COLORES.texto,
  },
  diaTextoActivo: {
    color: '#fff',
  },
  input: {
    borderWidth: 1,
    borderColor: COLORES.acento,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 14,
    color: COLORES.texto,
    backgroundColor: COLORES.fondo,
    marginBottom: 8,
  },
});
