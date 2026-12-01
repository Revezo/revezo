import { User } from 'firebase/auth';

/** Primeiro nome da conta, para quem ainda não tem perfil numa moradia. */
export function primeiroNomeDaConta(usuario: User): string {
  const nome = usuario.displayName?.trim() || usuario.email?.split('@')[0] || 'Morador';
  return nome.split(' ')[0];
}
