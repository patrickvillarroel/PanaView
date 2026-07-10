import React from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  Image,
  StyleSheet,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { useAuth } from '../context/AuthContext';
import { useIdioma } from '../context/LanguageContext';

const IMAGEN_ROL: Record<string, ReturnType<typeof require>> = {
  turista: require('../assets/turista.png'),
  negocio: require('../assets/propetario.png'),
  admin:   require('../assets/admin.png'),
};

export default function AppHeader() {
  const { usuario } = useAuth();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { idioma, cambiarIdioma } = useIdioma();

  const rolImagen = IMAGEN_ROL[usuario?.rol ?? 'turista'] ?? IMAGEN_ROL.turista;

  return (
    <View style={[styles.contenedor, { paddingTop: insets.top + 8 }]}>
      {/* Selector de idioma (turistas) */}
      <View style={[styles.lado, styles.ladoIzquierdo]}>
        <View style={styles.idiomaToggle}>
          <TouchableOpacity
            style={[styles.idiomaOpcion, idioma === 'es' && styles.idiomaOpcionActiva]}
            onPress={() => cambiarIdioma('es')}
            activeOpacity={0.8}
            hitSlop={{ top: 6, bottom: 6, left: 4, right: 4 }}
          >
            <Text style={[styles.idiomaTexto, idioma === 'es' && styles.idiomaTextoActivo]}>ES</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[styles.idiomaOpcion, idioma === 'en' && styles.idiomaOpcionActiva]}
            onPress={() => cambiarIdioma('en')}
            activeOpacity={0.8}
            hitSlop={{ top: 6, bottom: 6, left: 4, right: 4 }}
          >
            <Text style={[styles.idiomaTexto, idioma === 'en' && styles.idiomaTextoActivo]}>EN</Text>
          </TouchableOpacity>
        </View>
      </View>

      {/* Título centrado */}
      <View style={styles.tituloFila}>
        <View style={styles.logoBadge}>
          <Image source={require('../assets/icon.png')} style={styles.logoIcono} resizeMode="cover" />
        </View>
        <Text style={styles.titulo}>
          <Text style={styles.tituloPana}>Pana</Text>
          <Text style={styles.tituloView}>View</Text>
        </Text>
      </View>

      {/* Avatar → navega al perfil */}
      <View style={styles.lado}>
        <TouchableOpacity
          onPress={() => router.push('/(tabs)/perfil')}
          activeOpacity={0.8}
          hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
        >
          {usuario?.foto_url ? (
            <Image source={{ uri: usuario.foto_url }} style={styles.avatarImg} />
          ) : (
            <Image source={rolImagen} style={styles.avatarImg} />
          )}
        </TouchableOpacity>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  contenedor: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    paddingHorizontal: 16,
    paddingBottom: 12,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: '#E8EAED',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.07,
    shadowRadius: 4,
    elevation: 3,
  },
  lado: {
    width: 62,
    alignItems: 'flex-end',
  },
  ladoIzquierdo: {
    alignItems: 'flex-start',
  },
  idiomaToggle: {
    flexDirection: 'row',
    backgroundColor: '#F2F2F2',
    borderRadius: 9999,
    padding: 2,
  },
  idiomaOpcion: {
    paddingHorizontal: 9,
    paddingVertical: 3,
    borderRadius: 9999,
  },
  idiomaOpcionActiva: {
    backgroundColor: '#1F4E79',
  },
  idiomaTexto: {
    fontSize: 12,
    fontWeight: '800',
    color: '#999999',
    letterSpacing: 0.3,
  },
  idiomaTextoActivo: {
    color: '#FFFFFF',
  },
  tituloFila: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  logoBadge: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: '#E8F0FE',
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  logoIcono: {
    width: 42,
    height: 42,
  },
  titulo: {
    fontSize: 20,
    fontWeight: '800',
    letterSpacing: -0.2,
  },
  tituloPana: {
    color: '#16294A',
  },
  tituloView: {
    color: '#1A73E8',
  },
  avatarImg: {
    width: 36,
    height: 36,
    borderRadius: 18,
    borderWidth: 2,
    borderColor: '#D6E4F0',
  },
});
