
import { BottomNavTab } from './BottomNavBar';
import { Dialogo } from '@/components/ui/Dialogo';

/** Abas que já possuem tela própria dentro do grupo `(tabs)`. */
export const ROTA_DA_ABA: Partial<
  Record<BottomNavTab, '/' | '/ciclo' | '/trocas' | '/ranking' | '/perfil'>
> = {
  home: '/',
  ciclo: '/ciclo',
  trocas: '/trocas',
  ranking: '/ranking',
  perfil: '/perfil',
};

/** Aviso para as abas que ainda não foram desenvolvidas. */
export function avisarAbaIndisponivel(tab: BottomNavTab) {
  Dialogo.alert(
    tab.charAt(0).toUpperCase() + tab.slice(1),
    'Esta funcionalidade será disponibilizada na próxima etapa.',
  );
}
