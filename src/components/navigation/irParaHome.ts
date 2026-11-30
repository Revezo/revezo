import { router } from 'expo-router';

/**
 * Vai para a Home descartando as telas empilhadas (criar, entrar, convite...),
 * para o "voltar" não cair de novo nelas.
 */
export function irParaHome() {
  if (router.canDismiss()) router.dismissAll();
  router.replace('/');
}
