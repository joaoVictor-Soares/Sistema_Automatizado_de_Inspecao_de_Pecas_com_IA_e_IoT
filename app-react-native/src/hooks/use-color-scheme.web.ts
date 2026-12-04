
import { useColorScheme as useRNColorScheme } from 'react-native';

/**
 * Retorna o tema atual do dispositivo no ambiente web.
 */
export function useColorScheme() {
  return useRNColorScheme() ?? 'light';
}
