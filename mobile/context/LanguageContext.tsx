import React, { createContext, useContext, useEffect, useState, ReactNode } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { traducciones, TextosApp } from '../constants/i18n';

export type Idioma = 'es' | 'en';

const STORAGE_KEY = 'idioma-app';

interface LanguageContextType {
  idioma: Idioma;
  cambiarIdioma: (idioma: Idioma) => void;
  alternarIdioma: () => void;
  /** Diccionario de textos ya resuelto para el idioma activo. */
  t: TextosApp;
}

const LanguageContext = createContext<LanguageContextType | undefined>(undefined);

export function LanguageProvider({ children }: { children: ReactNode }) {
  const [idioma, setIdioma] = useState<Idioma>('es');

  // Restaurar el idioma guardado al iniciar la app.
  useEffect(() => {
    void (async () => {
      try {
        const guardado = await AsyncStorage.getItem(STORAGE_KEY);
        if (guardado === 'es' || guardado === 'en') {
          setIdioma(guardado);
        }
      } catch {
        // Silenciar: se mantiene el idioma por defecto.
      }
    })();
  }, []);

  const cambiarIdioma = (nuevoIdioma: Idioma) => {
    setIdioma(nuevoIdioma);
    void AsyncStorage.setItem(STORAGE_KEY, nuevoIdioma).catch(() => {});
  };

  const alternarIdioma = () => cambiarIdioma(idioma === 'es' ? 'en' : 'es');

  const value: LanguageContextType = {
    idioma,
    cambiarIdioma,
    alternarIdioma,
    t: traducciones[idioma],
  };

  return <LanguageContext.Provider value={value}>{children}</LanguageContext.Provider>;
}

/**
 * Hook para acceder al idioma activo y sus textos.
 * Uso: `const { t, idioma, alternarIdioma } = useIdioma();`
 */
export function useIdioma() {
  const context = useContext(LanguageContext);
  if (!context) {
    throw new Error('useIdioma debe usarse dentro de LanguageProvider');
  }
  return context;
}
