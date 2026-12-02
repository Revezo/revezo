import React from 'react';

import { DocumentoLegalView } from '@/components/sobre/DocumentoLegalView';
import { TelaSecundaria } from '@/components/ui/TelaSecundaria';
import { TERMOS_DE_USO } from '@/constants/documentosLegais';

export default function TermosDeUsoScreen() {
  return (
    <TelaSecundaria titulo={TERMOS_DE_USO.titulo}>
      <DocumentoLegalView documento={TERMOS_DE_USO} />
    </TelaSecundaria>
  );
}
