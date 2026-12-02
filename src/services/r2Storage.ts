import * as FileSystem from 'expo-file-system/legacy';
import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';
import CryptoJS from 'crypto-js';
import { Platform } from 'react-native';

/**
 * Configurações da API S3 do Cloudflare R2
 */
export const R2_CONFIG = {
  endpoint: 'https://5c130e1182d48ffe8c128e9e0403afe1.r2.cloudflarestorage.com',
  accessKeyId: 'cb950c2956a4b46ed9befcc57808fb6e',
  secretAccessKey: '2bfd3891635504cbd307c769fefd70a621896619d99f97f68173558c8dc42cc5',
  bucket: 'comprovacoes',
  region: 'auto',
  service: 's3',
  /** Se você configurar um domínio público ou r2.dev no Cloudflare R2, insira aqui (opcional). */
  publicDomain: '',
};

function hmacSHA256(key: any, message: string) {
  return CryptoJS.HmacSHA256(message, key);
}

function sha256Hex(message: string): string {
  return CryptoJS.SHA256(message).toString(CryptoJS.enc.Hex);
}

function getSigningKey(secretKey: string, dateStamp: string, region: string, service: string) {
  const kDate = hmacSHA256('AWS4' + secretKey, dateStamp);
  const kRegion = hmacSHA256(kDate, region);
  const kService = hmacSHA256(kRegion, service);
  return hmacSHA256(kService, 'aws4_request');
}

/**
 * Gera uma URL pré-assinada para upload (PUT) no bucket R2 usando AWS SigV4.
 */
export function gerarUrlPresignadaPut(
  key: string,
  _contentType: string = 'image/jpeg',
  expiraSegundos: number = 3600,
): string {
  return assinarUrl('PUT', key, expiraSegundos);
}

/** Gera uma URL pré-assinada para apagar (DELETE) um objeto do bucket R2. */
export function gerarUrlPresignadaDelete(key: string, expiraSegundos: number = 300): string {
  return assinarUrl('DELETE', key, expiraSegundos);
}

/** Assina com AWS SigV4 (só o header host) uma URL para o método e a chave informados. */
function assinarUrl(metodo: 'PUT' | 'DELETE', key: string, expiraSegundos: number): string {
  const urlObj = new URL(R2_CONFIG.endpoint);
  const host = urlObj.host;
  const now = new Date();
  const amzDate = now.toISOString().replace(/[:-]|\.\d{3}/g, '');
  const dateStamp = amzDate.substring(0, 8);
  const credentialScope = `${dateStamp}/${R2_CONFIG.region}/${R2_CONFIG.service}/aws4_request`;

  const queryParams: [string, string][] = [
    ['X-Amz-Algorithm', 'AWS4-HMAC-SHA256'],
    ['X-Amz-Credential', `${R2_CONFIG.accessKeyId}/${credentialScope}`],
    ['X-Amz-Date', amzDate],
    ['X-Amz-Expires', expiraSegundos.toString()],
    ['X-Amz-SignedHeaders', 'host'],
  ];

  const canonicalQuerystring = queryParams
    .map(([k, v]) => `${encodeURIComponent(k)}=${encodeURIComponent(v)}`)
    .sort()
    .join('&');

  const canonicalUri = `/${R2_CONFIG.bucket}/${key.split('/').map(encodeURIComponent).join('/')}`;
  const canonicalHeaders = `host:${host}\n`;
  const signedHeaders = 'host';
  const payloadHash = 'UNSIGNED-PAYLOAD';

  const canonicalRequest =
    `${metodo}\n${canonicalUri}\n${canonicalQuerystring}\n` +
    `${canonicalHeaders}\n${signedHeaders}\n${payloadHash}`;
  const stringToSign = `AWS4-HMAC-SHA256\n${amzDate}\n${credentialScope}\n${sha256Hex(canonicalRequest)}`;

  const signingKey = getSigningKey(
    R2_CONFIG.secretAccessKey,
    dateStamp,
    R2_CONFIG.region,
    R2_CONFIG.service,
  );
  const signature = CryptoJS.HmacSHA256(stringToSign, signingKey).toString(CryptoJS.enc.Hex);

  return `${R2_CONFIG.endpoint}${canonicalUri}?${canonicalQuerystring}&X-Amz-Signature=${signature}`;
}

/**
 * Gera uma URL pré-assinada para download/leitura (GET) de uma imagem privada no bucket R2.
 * Por padrão expira em 7 dias (máximo permitido pelo protocolo AWS SigV4).
 */
export function gerarUrlPresignadaGet(
  key: string,
  expiraSegundos: number = 604800, // 7 dias
): string {
  const urlObj = new URL(R2_CONFIG.endpoint);
  const host = urlObj.host;
  const now = new Date();
  const amzDate = now.toISOString().replace(/[:-]|\.\d{3}/g, '');
  const dateStamp = amzDate.substring(0, 8);
  const credentialScope = `${dateStamp}/${R2_CONFIG.region}/${R2_CONFIG.service}/aws4_request`;

  const queryParams: [string, string][] = [
    ['X-Amz-Algorithm', 'AWS4-HMAC-SHA256'],
    ['X-Amz-Credential', `${R2_CONFIG.accessKeyId}/${credentialScope}`],
    ['X-Amz-Date', amzDate],
    ['X-Amz-Expires', expiraSegundos.toString()],
    ['X-Amz-SignedHeaders', 'host'],
  ];

  const canonicalQuerystring = queryParams
    .map(([k, v]) => `${encodeURIComponent(k)}=${encodeURIComponent(v)}`)
    .sort()
    .join('&');

  const canonicalUri = `/${R2_CONFIG.bucket}/${key.split('/').map(encodeURIComponent).join('/')}`;
  const canonicalHeaders = `host:${host}\n`;
  const signedHeaders = 'host';
  const payloadHash = 'UNSIGNED-PAYLOAD';

  const canonicalRequest =
    `GET\n${canonicalUri}\n${canonicalQuerystring}\n` +
    `${canonicalHeaders}\n${signedHeaders}\n${payloadHash}`;
  const stringToSign = `AWS4-HMAC-SHA256\n${amzDate}\n${credentialScope}\n${sha256Hex(canonicalRequest)}`;

  const signingKey = getSigningKey(
    R2_CONFIG.secretAccessKey,
    dateStamp,
    R2_CONFIG.region,
    R2_CONFIG.service,
  );
  const signature = CryptoJS.HmacSHA256(stringToSign, signingKey).toString(CryptoJS.enc.Hex);

  return `${R2_CONFIG.endpoint}${canonicalUri}?${canonicalQuerystring}&X-Amz-Signature=${signature}`;
}

const cacheUrlsAssinadas = new Map<string, { url: string; expiraEm: number }>();

/**
 * Retorna uma URL válida para carregar no componente <Image source={{ uri }} />.
 * Caso seja um identificador de chave do R2 (ex: 'tarefas/123/foto_0.jpg'), gera a URL assinada e cacheia.
 */
export function obterUrlVisualizacaoFoto(keyOuUrl: string): string {
  if (!keyOuUrl) return '';

  // Se já for URI local ou data URI
  if (
    keyOuUrl.startsWith('file://') ||
    keyOuUrl.startsWith('content://') ||
    keyOuUrl.startsWith('data:')
  ) {
    return keyOuUrl;
  }

  // Se já tiver domínio público configurado
  if (R2_CONFIG.publicDomain && !keyOuUrl.startsWith('http')) {
    const limpo = keyOuUrl.startsWith('/') ? keyOuUrl.substring(1) : keyOuUrl;
    return `${R2_CONFIG.publicDomain.replace(/\/$/, '')}/${limpo}`;
  }

  // Se for chave interna ou caminho do bucket
  if (!keyOuUrl.startsWith('http://') && !keyOuUrl.startsWith('https://')) {
    const agora = Date.now();
    const cache = cacheUrlsAssinadas.get(keyOuUrl);
    // Reutiliza a URL enquanto ainda for válida (com margem de segurança de 1 hora)
    if (cache && cache.expiraEm > agora + 3600 * 1000) {
      return cache.url;
    }

    const novaUrl = gerarUrlPresignadaGet(keyOuUrl, 604800); // 7 dias
    cacheUrlsAssinadas.set(keyOuUrl, {
      url: novaUrl,
      expiraEm: agora + 604800 * 1000,
    });
    return novaUrl;
  }

  return keyOuUrl;
}

export interface UploadFotoParametros {
  moradiaId?: string;
  tarefaId: string;
  instanciaId?: string;
  indice: number; // 0, 1 ou 2
}

interface OpcoesCompressao {
  maxDimensao: number;
  qualidadeInicial: number;
  tamanhoAlvoBytes: number;
}

const COMPRESSAO_COMPROVACAO: OpcoesCompressao = {
  maxDimensao: 1600,
  qualidadeInicial: 0.72,
  tamanhoAlvoBytes: 500 * 1024, // 500 KB
};

const COMPRESSAO_PERFIL: OpcoesCompressao = {
  maxDimensao: 800,
  qualidadeInicial: 0.75,
  tamanhoAlvoBytes: 250 * 1024, // 250 KB
};

async function medirTamanhoArquivoBytes(uri: string): Promise<number | null> {
  try {
    if (Platform.OS !== 'web') {
      const info = await FileSystem.getInfoAsync(uri);
      return info.exists ? info.size : null;
    }
    const resposta = await fetch(uri);
    const blob = await resposta.blob();
    return blob.size;
  } catch {
    return null;
  }
}

async function gerarJpegComprimido(
  uri: string,
  maxDimensao: number,
  qualidade: number,
): Promise<string> {
  const contexto = ImageManipulator.manipulate(uri, {
    maxWidth: maxDimensao,
    maxHeight: maxDimensao,
  });
  let imagem: Awaited<ReturnType<typeof contexto.renderAsync>> | null = null;
  try {
    imagem = await contexto.renderAsync();
    const salva = await imagem.saveAsync({
      format: SaveFormat.JPEG,
      compress: qualidade,
    });
    return salva.uri;
  } finally {
    imagem?.release();
    contexto.release();
  }
}

/**
 * Redimensiona e comprime a imagem em JPEG antes do envio para o R2.
 * Se após a primeira passada o arquivo ainda exceder o limite-alvo, aplica uma segunda passada mais leve.
 */
async function comprimirImagemParaEnvio(
  localUri: string,
  opcoes: OpcoesCompressao,
): Promise<{ uri: string; ehTemporaria: boolean }> {
  try {
    const primeiraUri = await gerarJpegComprimido(
      localUri,
      opcoes.maxDimensao,
      opcoes.qualidadeInicial,
    );
    const tamanhoBytes = await medirTamanhoArquivoBytes(primeiraUri);

    if (tamanhoBytes === null || tamanhoBytes <= opcoes.tamanhoAlvoBytes) {
      return { uri: primeiraUri, ehTemporaria: true };
    }

    const dimensaoReduzida = Math.round(opcoes.maxDimensao * 0.75);
    const qualidadeReduzida = Math.max(0.45, opcoes.qualidadeInicial - 0.22);
    const segundaUri = await gerarJpegComprimido(primeiraUri, dimensaoReduzida, qualidadeReduzida);

    if (Platform.OS !== 'web' && primeiraUri !== localUri && primeiraUri !== segundaUri) {
      FileSystem.deleteAsync(primeiraUri, { idempotent: true }).catch(() => {});
    }

    return { uri: segundaUri, ehTemporaria: true };
  } catch (erro) {
    console.warn('Falha ao comprimir imagem antes do envio, usando arquivo original:', erro);
    return { uri: localUri, ehTemporaria: false };
  }
}

/**
 * Faz o upload nativo de uma foto local para o Cloudflare R2 usando URL pré-assinada S3.
 * Comprime/redimensiona a imagem antes do envio; usa FileSystem.uploadAsync no Android/iOS e fetch no Web.
 */
export async function uploadFotoComprovacao(
  localUri: string,
  params: UploadFotoParametros,
): Promise<{ key: string; url: string }> {
  const idIdentificador = params.instanciaId || params.tarefaId || 'geral';
  const timestamp = Date.now();
  const key = `tarefas/${idIdentificador}/foto_${params.indice}_${timestamp}.jpg`;
  return enviarImagemParaR2(localUri, key, COMPRESSAO_COMPROVACAO);
}

/**
 * Envia a foto de perfil do usuário para o R2 e devolve a chave salva.
 * Cada envio usa uma chave nova, para que nenhum cache mostre a foto antiga.
 */
export async function uploadFotoPerfil(
  uid: string,
  localUri: string,
): Promise<{ key: string; url: string }> {
  const key = `perfis/${uid}/foto_${Date.now()}.jpg`;
  return enviarImagemParaR2(localUri, key, COMPRESSAO_PERFIL);
}

/**
 * Apaga um objeto do R2. Aceita só chaves internas (não URLs); o R2 responde 204
 * também quando o objeto já não existe.
 */
export async function apagarObjetoR2(key: string): Promise<void> {
  if (!key || key.startsWith('http://') || key.startsWith('https://')) return;
  const resposta = await fetch(gerarUrlPresignadaDelete(key), { method: 'DELETE' });
  if (!resposta.ok && resposta.status !== 404) {
    throw new Error(`Falha ao apagar do Cloudflare R2: status ${resposta.status}.`);
  }
  cacheUrlsAssinadas.delete(key);
}

/** Comprime e sobe uma imagem JPEG local para a chave informada, já deixando a URL de leitura no cache. */
async function enviarImagemParaR2(
  localUri: string,
  key: string,
  opcoesCompressao: OpcoesCompressao,
): Promise<{ key: string; url: string }> {
  const contentType = 'image/jpeg';
  const { uri: uriParaEnviar, ehTemporaria } = await comprimirImagemParaEnvio(
    localUri,
    opcoesCompressao,
  );

  // 1. Gera URL pré-assinada de PUT
  const presignedPutUrl = gerarUrlPresignadaPut(key, contentType, 3600);

  try {
    // 2. Upload nativo via FileSystem no iOS e Android (stream direto de arquivo binário)
    if (Platform.OS !== 'web' && FileSystem && typeof FileSystem.uploadAsync === 'function') {
      const uploadResult = await FileSystem.uploadAsync(presignedPutUrl, uriParaEnviar, {
        httpMethod: 'PUT',
        uploadType: FileSystem.FileSystemUploadType.BINARY_CONTENT,
        headers: {
          'Content-Type': contentType,
        },
      });

      if (uploadResult.status < 200 || uploadResult.status >= 300) {
        throw new Error(
          `Falha no upload para o Cloudflare R2: status ${uploadResult.status}. ${uploadResult.body}`,
        );
      }
    } else {
      // Fallback para Web
      const localFileResponse = await fetch(uriParaEnviar);
      const blob = await localFileResponse.blob();

      const uploadResponse = await fetch(presignedPutUrl, {
        method: 'PUT',
        headers: {
          'Content-Type': contentType,
        },
        body: blob,
      });

      if (!uploadResponse.ok) {
        const errorText = await uploadResponse.text().catch(() => '');
        throw new Error(
          `Falha no upload para o Cloudflare R2: status ${uploadResponse.status} ` +
            `${uploadResponse.statusText}. ${errorText}`,
        );
      }
    }
  } finally {
    if (ehTemporaria && Platform.OS !== 'web' && uriParaEnviar !== localUri) {
      FileSystem.deleteAsync(uriParaEnviar, { idempotent: true }).catch(() => {});
    }
  }

  // 3. Gera URL de visualização (GET) e insere no cache
  const viewUrl = gerarUrlPresignadaGet(key);
  cacheUrlsAssinadas.set(key, {
    url: viewUrl,
    expiraEm: Date.now() + 604800 * 1000,
  });

  return {
    key,
    url: viewUrl,
  };
}
