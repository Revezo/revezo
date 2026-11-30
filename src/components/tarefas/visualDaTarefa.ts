import { IconName } from '@/components/ui/Icons';

export type TomDaTarefa = 'blue' | 'green' | 'violet';

/** Ícone e cor de uma tarefa, escolhidos pelo nome dela. */
export function visualDaTarefa(nome: string): { icon: IconName; tone: TomDaTarefa } {
  const n = nome.toLowerCase();
  if (n.includes('louça') || n.includes('lavar') || n.includes('água') || n.includes('agua')) {
    return { icon: 'droplet', tone: 'blue' };
  }
  if (n.includes('lixo') || n.includes('descarte') || n.includes('recicl')) {
    return { icon: 'trash', tone: 'green' };
  }
  if (
    n.includes('banheiro') ||
    n.includes('limp') ||
    n.includes('faxina') ||
    n.includes('quarto') ||
    n.includes('sala')
  ) {
    return { icon: 'sparkle', tone: 'violet' };
  }
  return { icon: 'check', tone: 'blue' };
}
