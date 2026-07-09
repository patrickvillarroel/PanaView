import React, { useState, useEffect } from 'react';
import {
  View,
  StyleSheet,
  TextInput,
  TouchableOpacity,
  Text,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  Alert,
  Image,
} from 'react-native';
import * as Google from 'expo-auth-session/providers/google';
import * as WebBrowser from 'expo-web-browser';
import { useRouter } from 'expo-router';
import { useAuth } from '../hooks/useAuth';
import { COLORES, ESPACIADO, TAMAÑOS, BORDES, BASE_URL, GOOGLE_CLIENT_ID } from '../constants/config';
import LoadingOverlay from '../components/LoadingOverlay';

WebBrowser.maybeCompleteAuthSession();

export default function LoginScreen() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [cargando, setCargando] = useState(false);
  const [errores, setErrores] = useState<{ [key: string]: string }>({});

  const { login, loginWithGoogle } = useAuth();
  const router = useRouter();

  const [googleRequest, googleResponse, googlePromptAsync] = Google.useAuthRequest({
    clientId: GOOGLE_CLIENT_ID,
  });

  useEffect(() => {
    if (googleResponse?.type === 'success') {
      const { id_token } = googleResponse.params;
      if (id_token) {
        handleGoogleLogin(id_token);
      }
    }
  }, [googleResponse]);

  const handleGoogleLogin = async (idToken: string) => {
    try {
      setCargando(true);
      await loginWithGoogle(idToken);
      router.replace('/(tabs)/mapa');
    } catch (error: any) {
      Alert.alert('Error', error.message || 'Error al iniciar sesión con Google');
    } finally {
      setCargando(false);
    }
  };

  const validarEmail = (text: string) => {
    const regex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    return regex.test(text);
  };

  const validar = () => {
    const nuevosErrores: { [key: string]: string } = {};

    if (!email) {
      nuevosErrores.email = 'El email es requerido';
    } else if (!validarEmail(email)) {
      nuevosErrores.email = 'Email inválido';
    }

    if (!password) {
      nuevosErrores.password = 'La contraseña es requerida';
    }

    setErrores(nuevosErrores);
    return Object.keys(nuevosErrores).length === 0;
  };

  const handleLogin = async () => {
    if (!validar()) return;

    try {
      setCargando(true);
      await login(email, password);
      router.replace('/(tabs)/mapa');
    } catch (error: any) {
      Alert.alert('Error', error.message || 'Error al iniciar sesión');
    } finally {
      setCargando(false);
    }
  };

  return (
    <KeyboardAvoidingView
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      style={styles.contenedor}
    >
      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.header}>
          <Image source={{ uri: `${BASE_URL}/uploads/logo/Panaviewlogo.jpeg` }} style={styles.logo} />
          <Text style={styles.titulo}>PanaView</Text>
          <Text style={styles.subtitulo}>Descubre Panamá</Text>
        </View>

        <View style={styles.formulario}>
          <View style={styles.grupoInput}>
            <Text style={styles.label}>Email</Text>
            <TextInput
              style={[styles.input, errores.email && styles.inputError]}
              placeholder="tu@email.com"
              placeholderTextColor={COLORES.textoBorrado}
              value={email}
              onChangeText={setEmail}
              keyboardType="email-address"
              autoCapitalize="none"
              editable={!cargando}
            />
            {errores.email && (
              <Text style={styles.mensajeError}>{errores.email}</Text>
            )}
          </View>

          <View style={styles.grupoInput}>
            <Text style={styles.label}>Contraseña</Text>
            <TextInput
              style={[styles.input, errores.password && styles.inputError]}
              placeholder="••••••••"
              placeholderTextColor={COLORES.textoBorrado}
              value={password}
              onChangeText={setPassword}
              secureTextEntry
              editable={!cargando}
            />
            {errores.password && (
              <Text style={styles.mensajeError}>{errores.password}</Text>
            )}
          </View>

          <TouchableOpacity
            style={[styles.botonPrimario, cargando && styles.botonDisabled]}
            onPress={handleLogin}
            disabled={cargando}
          >
            <Text style={styles.botonTexto}>Iniciar Sesión</Text>
          </TouchableOpacity>

          <View style={styles.dividerConTexto}>
            <View style={styles.dividerLinea} />
            <Text style={styles.dividerTexto}>O</Text>
            <View style={styles.dividerLinea} />
          </View>

          <TouchableOpacity
            style={[styles.botonGoogle, cargando && styles.botonDisabled]}
            onPress={() => googlePromptAsync()}
            disabled={cargando || !googleRequest}
          >
            <Text style={styles.botonGoogleTexto}>Continuar con Google</Text>
          </TouchableOpacity>

          <View style={styles.divider} />

          <Text style={styles.textoRegistro}>¿No tienes cuenta?</Text>
          <TouchableOpacity
            onPress={() => router.push('/register')}
            disabled={cargando}
          >
            <Text style={styles.enlaceRegistro}>Crear cuenta</Text>
          </TouchableOpacity>
        </View>
      </ScrollView>

      <LoadingOverlay visible={cargando} mensaje="Iniciando sesión..." />
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  contenedor: {
    flex: 1,
    backgroundColor: COLORES.fondo,
  },
  scrollContent: {
    flexGrow: 1,
    justifyContent: 'center',
    padding: ESPACIADO.lg,
  },
  header: {
    marginBottom: ESPACIADO.xxl,
    alignItems: 'center',
  },
  titulo: {
    fontSize: 32,
    fontWeight: '700',
    color: COLORES.primario,
    marginBottom: ESPACIADO.sm,
  },
  logo: {
    width: 120,
    height: 120,
    resizeMode: 'contain',
    marginBottom: ESPACIADO.md,
  },
  subtitulo: {
    fontSize: TAMAÑOS.fontoMedio,
    color: COLORES.textoBorrado,
  },
  formulario: {
    gap: ESPACIADO.lg,
  },
  grupoInput: {
    gap: ESPACIADO.xs,
  },
  label: {
    fontSize: TAMAÑOS.fontoNormal,
    fontWeight: '600',
    color: COLORES.texto,
  },
  input: {
    borderWidth: 1,
    borderColor: COLORES.acento,
    borderRadius: BORDES.redondeado,
    paddingVertical: ESPACIADO.md,
    paddingHorizontal: ESPACIADO.md,
    fontSize: TAMAÑOS.fontoNormal,
    color: COLORES.texto,
    backgroundColor: COLORES.fondoGris,
  },
  inputError: {
    borderColor: COLORES.error,
  },
  mensajeError: {
    fontSize: TAMAÑOS.fontoPequeno,
    color: COLORES.error,
  },
  botonPrimario: {
    backgroundColor: COLORES.primario,
    paddingVertical: ESPACIADO.md,
    borderRadius: BORDES.redondeado,
    alignItems: 'center',
    marginTop: ESPACIADO.lg,
  },
  botonDisabled: {
    opacity: 0.6,
  },
  botonTexto: {
    color: COLORES.fondo,
    fontSize: TAMAÑOS.fontoMedio,
    fontWeight: '700',
  },
  divider: {
    height: 1,
    backgroundColor: COLORES.acento,
    marginVertical: ESPACIADO.lg,
  },
  dividerConTexto: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: ESPACIADO.md,
  },
  dividerLinea: {
    flex: 1,
    height: 1,
    backgroundColor: COLORES.acento,
  },
  dividerTexto: {
    color: COLORES.textoBorrado,
    fontSize: TAMAÑOS.fontoNormal,
  },
  botonGoogle: {
    backgroundColor: COLORES.fondo,
    borderWidth: 1.5,
    borderColor: COLORES.textoBorrado,
    paddingVertical: ESPACIADO.md,
    borderRadius: BORDES.redondeado,
    alignItems: 'center',
  },
  botonGoogleTexto: {
    color: COLORES.texto,
    fontSize: TAMAÑOS.fontoMedio,
    fontWeight: '600',
  },
  textoRegistro: {
    textAlign: 'center',
    color: COLORES.textoBorrado,
    fontSize: TAMAÑOS.fontoNormal,
  },
  enlaceRegistro: {
    textAlign: 'center',
    color: COLORES.primario,
    fontSize: TAMAÑOS.fontoNormal,
    fontWeight: '700',
    marginTop: ESPACIADO.sm,
  },
});
