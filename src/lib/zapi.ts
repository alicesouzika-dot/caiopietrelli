/**
 * Integração com a API oficial do Z-API e Edge Functions de envio
 */

import { supabase, isSupabaseConfigured } from './supabase';
import { listarConfiguracoes } from './storageEngine';

export interface ZApiStatusResponse {
  connected: boolean;
  smartphoneConnected: boolean;
  session: 'CONNECTED' | 'DISCONNECTED' | 'PAIRING' | 'WAITING_QR_CODE' | 'ERROR';
  error?: string;
  source?: 'edge_function' | 'direct' | 'simulation';
}

export interface ZApiSendResult {
  ok: boolean;
  messageId?: string;
  erro?: string;
  httpStatus?: number;
}

/**
 * Consulta o status da conexão da instância Z-API
 */
export async function checarStatusZApi(
  overrideConfigs?: Record<string, string>
): Promise<ZApiStatusResponse> {
  const configs = overrideConfigs ? { ...listarConfiguracoes(), ...overrideConfigs } : listarConfiguracoes();
  const instanceId = configs['zapi_instance_id']?.trim();
  const token = configs['zapi_token']?.trim();
  const clientToken = configs['zapi_client_token']?.trim();
  const baseUrl = (configs['zapi_base_url'] || 'https://api.z-api.io').replace(/\/$/, '');

  // Se o usuário não preencheu instância e token
  if (!instanceId || !token) {
    return {
      connected: false,
      smartphoneConnected: false,
      session: 'DISCONNECTED',
      error: 'ID da Instância ou Token não informados na aba Configurações.',
    };
  }

  // 1. Tenta chamar a Edge Function se Supabase estiver ativo e não houver override local em edição
  if (!overrideConfigs && isSupabaseConfigured && supabase) {
    try {
      const { data, error } = await supabase.functions.invoke('zapi-status');
      if (!error && data) {
        return {
          connected: Boolean(data.connected),
          smartphoneConnected: Boolean(data.smartphoneConnected),
          session: data.session || (data.connected ? 'CONNECTED' : 'DISCONNECTED'),
          error: data.error,
          source: 'edge_function',
        };
      }
    } catch (e) {
      console.warn('Edge function zapi-status indisponível, tentando chamada direta:', e);
    }
  }

  // 2. Chamada direta ao endpoint da Z-API
  try {
    const url = `${baseUrl}/instances/${instanceId}/token/${token}/status`;
    const res = await fetch(url, {
      method: 'GET',
      headers: {
        'Content-Type': 'application/json',
        ...(clientToken ? { 'Client-Token': clientToken } : {}),
      },
    });

    const data = await res.json().catch(() => null);

    if (res.ok) {
      return {
        connected: Boolean(data?.connected),
        smartphoneConnected: Boolean(data?.smartphoneConnected),
        session: data?.connected ? 'CONNECTED' : 'DISCONNECTED',
        error: data?.connected ? undefined : (data?.error || data?.message || 'Instância aguardando leitura do QR Code no painel do Z-API.'),
        source: 'direct',
      };
    }

    const rawErro = data?.error || data?.message || `HTTP ${res.status} ao consultar Z-API`;
    const erroAmigavel = String(rawErro).toLowerCase().includes('client-token')
      ? 'Token de segurança da conta (Client-Token) obrigatório! No painel da Z-API, vá em Segurança → Token de segurança da conta, ative/copie o token e cole no 3º campo acima.'
      : rawErro;

    return {
      connected: false,
      smartphoneConnected: false,
      session: 'ERROR',
      error: erroAmigavel,
      source: 'direct',
    };
  } catch (err: any) {
    return {
      connected: false,
      smartphoneConnected: false,
      session: 'ERROR',
      error: 'Instância inacessível ou erro de rede ao consultar a Z-API.',
      source: 'direct',
    };
  }
}

/**
 * Dispara uma mensagem via Z-API (Edge Function com fallback automático para chamada direta à Z-API)
 */
export async function dispararMensagemZApi(
  telefone: string,
  mensagem: string,
  delayTyping: number = 2
): Promise<ZApiSendResult> {
  const configs = listarConfiguracoes();
  const instanceId = configs['zapi_instance_id']?.trim();
  const token = configs['zapi_token']?.trim();
  const clientToken = configs['zapi_client_token']?.trim();
  const baseUrl = (configs['zapi_base_url'] || 'https://api.z-api.io').replace(/\/$/, '');

  if (!instanceId || !token) {
    return {
      ok: false,
      erro: 'ID da Instância ou Token Z-API não configurados. Preencha na aba Configurações.',
    };
  }

  // 1. Tenta chamar a Edge Function oficial se estiver implantada no Supabase
  if (isSupabaseConfigured && supabase) {
    try {
      const { data, error } = await supabase.functions.invoke('enviar-whatsapp', {
        body: { telefone, mensagem, delayTyping },
      });

      if (!error && data && typeof data.ok === 'boolean') {
        return {
          ok: Boolean(data.ok),
          messageId: data.messageId,
          erro: data.erro,
          httpStatus: data.httpStatus,
        };
      }
      if (error) {
        console.warn('Edge function enviar-whatsapp indisponível, usando chamada direta Z-API:', error.message);
      }
    } catch (err: any) {
      console.warn('Falha ao invocar Edge Function enviar-whatsapp, usando chamada direta Z-API:', err);
    }
  }

  // 2. Chamada direta à API oficial da Z-API
  try {
    const url = `${baseUrl}/instances/${instanceId}/token/${token}/send-text`;
    const res = await fetch(url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...(clientToken ? { 'Client-Token': clientToken } : {}),
      },
      body: JSON.stringify({
        phone: telefone.replace(/\D/g, ''),
        message: mensagem,
        delayTyping,
      }),
    });

    const data = await res.json().catch(() => null);
    if (res.ok) {
      return {
        ok: true,
        messageId: data?.zaapId || data?.id || data?.messageId || `zaap-${Date.now()}`,
      };
    }
    return {
      ok: false,
      erro: data?.message || data?.error || `Erro HTTP ${res.status} na Z-API`,
      httpStatus: res.status,
    };
  } catch (err: any) {
    return {
      ok: false,
      erro: err?.message || 'Falha de rede ao conectar à Z-API. Verifique sua conexão e credenciais.',
    };
  }
}
