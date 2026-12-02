import React from 'react';

import { DocumentoLegalView } from '@/components/sobre/DocumentoLegalView';
import { TelaSecundaria } from '@/components/ui/TelaSecundaria';
import { POLITICA_DE_PRIVACIDADE } from '@/constants/documentosLegais';

export default function PoliticaDePrivacidadeScreen() {
  return (
    <TelaSecundaria titulo={POLITICA_DE_PRIVACIDADE.titulo}>
      <DocumentoLegalView documento={POLITICA_DE_PRIVACIDADE} />
    </TelaSecundaria>
  );
}
