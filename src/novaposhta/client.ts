import axios, { AxiosInstance, AxiosError } from 'axios';
import type { PrismaClient, Prisma } from '@prisma/client';
import { logger } from '../utils/logger';
import { NetworkError, NovaPoshtaApiError, explainNpError } from '../errors';
import type { NpResponse } from './types';

export interface NpClientOptions {
  apiKey: string;
  apiUrl: string;
  prisma?: PrismaClient;
  timeoutMs?: number;
}

/**
 * Low-level Nova Poshta API client.
 * Sends POST to /v2.0/json/, persists every call to NpRequestLog (without the apiKey).
 */
export class NovaPoshtaClient {
  private readonly http: AxiosInstance;
  private readonly apiKey: string;
  private readonly prisma?: PrismaClient;

  constructor(opts: NpClientOptions) {
    this.apiKey = opts.apiKey;
    this.prisma = opts.prisma;
    this.http = axios.create({
      baseURL: opts.apiUrl,
      timeout: opts.timeoutMs ?? 20_000,
      headers: { 'Content-Type': 'application/json' },
    });
  }

  async call<T>(
    modelName: string,
    calledMethod: string,
    methodProperties: Record<string, unknown> = {},
  ): Promise<T[]> {
    const body = {
      apiKey: this.apiKey,
      modelName,
      calledMethod,
      methodProperties,
    };

    const sanitizedBody: Record<string, unknown> = {
      modelName,
      calledMethod,
      methodProperties,
    };

    const started = Date.now();
    let response: NpResponse<T> | undefined;
    let networkErrorMessage: string | undefined;

    try {
      const resp = await this.http.post<NpResponse<T>>('', body);
      response = resp.data;
    } catch (e) {
      const err = e as AxiosError;
      networkErrorMessage =
        err.code ?? err.message ?? 'Unknown network error';
      logger.error(
        {
          modelName,
          calledMethod,
          err: networkErrorMessage,
          status: err.response?.status,
        },
        'Nova Poshta request failed (network)',
      );
    }

    const durationMs = Date.now() - started;
    const success = response?.success === true;

    if (this.prisma) {
      try {
        const responseJson: Prisma.InputJsonValue =
          response !== undefined
            ? (JSON.parse(JSON.stringify(response)) as Prisma.InputJsonValue)
            : { networkError: networkErrorMessage ?? 'unknown' };
        const errorsJson: Prisma.InputJsonValue | undefined =
          response?.errors?.length
            ? (JSON.parse(JSON.stringify(response.errors)) as Prisma.InputJsonValue)
            : undefined;

        await this.prisma.npRequestLog.create({
          data: {
            method: 'POST',
            modelName,
            calledMethod,
            requestBody: sanitizedBody as Prisma.InputJsonValue,
            responseBody: responseJson,
            success,
            errors: errorsJson,
            durationMs,
          },
        });
      } catch (logErr) {
        logger.warn({ err: (logErr as Error).message }, 'Failed to persist NP request log');
      }
    }

    if (!response) {
      throw new NetworkError({
        reason: 'Сервіс Нової Пошти зараз недоступний.',
        suggestion:
          'Спробуй за 1-2 хвилини. Якщо помилка повторюється — перевір інтернет на сервері та статус https://novaposhta.ua/.',
      });
    }

    if (!response.success) {
      const explained = explainNpError(response.errors ?? []);
      throw new NovaPoshtaApiError({
        ...explained,
        rawErrors: response.errors,
        modelMethod: `${modelName}.${calledMethod}`,
      });
    }

    logger.debug(
      { modelName, calledMethod, durationMs, count: response.data?.length ?? 0 },
      'NP call ok',
    );

    return response.data ?? [];
  }
}
