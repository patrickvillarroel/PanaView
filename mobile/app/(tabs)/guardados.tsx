import React, { useCallback, useEffect, useState } from 'react';
import { Alert, RefreshControl, ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { useRouter, useFocusEffect } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useAuth } from '../../context/AuthContext';
import { useIdioma } from '../../context/LanguageContext';
import { COLORES } from '../../constants/config';
import LoadingOverlay from '../../components/LoadingOverlay';
import FavoritoCard from '../../components/FavoritoCard';
import authService from '../../services/authService';
import { UsuarioPerfil } from '../../types';

function SinSesion() {
  const router = useRouter();
  const { t } = useIdioma();

  return (
    <View style={styles.estadoVacioContenedor}>
      <Ionicons name="heart-outline" size={70} color={COLORES.acento} />
      <Text style={styles.titulo}>{t.guardados.titulo}</Text>
      <Text style={styles.subtitulo}>{t.guardados.sinSesion}</Text>
      <TouchableOpacity style={styles.boton} onPress={() => router.push('/login')}>
        <Text style={styles.botonTexto}>{t.guardados.iniciarSesion}</Text>
      </TouchableOpacity>
    </View>
  );
}

export default function GuardadosScreen() {
  const { isAuthenticated, logout, setUsuario } = useAuth();
  const { t } = useIdioma();
  const router = useRouter();

  const [perfil, setPerfil] = useState<UsuarioPerfil | null>(null);
  const [cargando, setCargando] = useState(false);
  const [refrescando, setRefrescando] = useState(false);

  useEffect(() => {
    if (!isAuthenticated) {
      setPerfil(null);
    }
  }, [isAuthenticated]);

  useFocusEffect(
    useCallback(() => {
      if (!isAuthenticated) return;
      void cargarGuardados();
    }, [isAuthenticated])
  );

  const cargarGuardados = async (pullToRefresh = false) => {
    try {
      if (pullToRefresh) {
        setRefrescando(true);
      } else {
        setCargando(true);
      }

      const data = await authService.getMe();
      setPerfil(data);

      setUsuario({
        id: data.id,
        nombre: data.nombre,
        email: data.email,
        rol: data.rol,
        foto_url: data.foto_url,
      });
    } catch (error: any) {
      if (error.status === 401) {
        return;
      }

      const msg = error.message || '';
      if (msg === 'Usuario no encontrado') {
        await logout();
        return;
      }

      Alert.alert(t.comun.error, msg || t.guardados.errorCargar);
    } finally {
      setCargando(false);
      setRefrescando(false);
    }
  };

  if (!isAuthenticated) return <SinSesion />;

  if (cargando && !perfil) {
    return <LoadingOverlay visible mensaje={t.guardados.cargando} />;
  }

  const lugares = perfil?.favoritos ?? [];
  const negocios = perfil?.negociosFavoritos ?? [];
  const tieneGuardados = lugares.length > 0 || negocios.length > 0;

  return (
    <ScrollView
      style={styles.contenedor}
      contentContainerStyle={styles.contenido}
      showsVerticalScrollIndicator={false}
      refreshControl={<RefreshControl refreshing={refrescando} onRefresh={() => cargarGuardados(true)} />}
    >
      <View style={styles.header}>
        <Text style={styles.titulo}>{t.guardados.titulo}</Text>
        <Text style={styles.subtitulo}>{t.guardados.subtitulo}</Text>
      </View>

      {tieneGuardados ? (
        <>
          {lugares.length > 0 && (
            <View style={styles.seccion}>
              <View style={styles.seccionHeader}>
                <Ionicons name="location-outline" size={16} color="#1A1F36" />
                <Text style={styles.seccionTitulo}>{t.guardados.lugares}</Text>
              </View>
              {lugares.map((lugar) => (
                <FavoritoCard
                  key={`lugar-${lugar.id}`}
                  lugar={lugar}
                  onPress={() => router.push(`/lugar/${lugar.id}`)}
                />
              ))}
            </View>
          )}

          {negocios.length > 0 && (
            <View style={styles.seccion}>
              <View style={styles.seccionHeader}>
                <Ionicons name="business-outline" size={16} color="#1A1F36" />
                <Text style={styles.seccionTitulo}>{t.guardados.negocios}</Text>
              </View>
              {negocios.map((negocio) => (
                <FavoritoCard
                  key={`negocio-${negocio.id}`}
                  lugar={negocio}
                  onPress={() => router.push(`/negocio/detalleNegocio?id=${negocio.id}`)}
                />
              ))}
            </View>
          )}
        </>
      ) : (
        <View style={styles.estadoVacioContenedor}>
          <Ionicons name="bookmark-outline" size={70} color={COLORES.acento} />
          <Text style={styles.titulo}>{t.guardados.sinGuardados}</Text>
          <Text style={styles.subtitulo}>{t.guardados.sinGuardadosDesc}</Text>
          <TouchableOpacity style={styles.boton} onPress={() => router.push('/(tabs)/explorar')}>
            <Text style={styles.botonTexto}>{t.guardados.explorar}</Text>
          </TouchableOpacity>
        </View>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  contenedor: {
    flex: 1,
    backgroundColor: '#F4F6FB',
  },
  contenido: {
    padding: 16,
    paddingBottom: 24,
  },
  seccion: {
    marginBottom: 16,
  },
  seccionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginBottom: 10,
  },
  seccionTitulo: {
    fontSize: 17,
    fontWeight: '700',
    color: '#1A1F36',
  },
  header: {
    marginBottom: 12,
  },
  titulo: {
    fontSize: 24,
    fontWeight: '800',
    color: '#1A1F36',
    marginBottom: 4,
  },
  subtitulo: {
    fontSize: 13,
    color: COLORES.textoBorrado,
    lineHeight: 19,
  },
  estadoVacioContenedor: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
    paddingVertical: 44,
  },
  boton: {
    backgroundColor: COLORES.primario,
    paddingHorizontal: 18,
    paddingVertical: 11,
    borderRadius: 12,
    marginTop: 6,
  },
  botonTexto: {
    color: '#fff',
    fontSize: 14,
    fontWeight: '700',
  },
});