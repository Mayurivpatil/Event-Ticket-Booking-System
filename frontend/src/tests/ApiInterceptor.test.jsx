import { vi } from 'vitest';
import api, { TOKEN_STORAGE_KEY, setUnauthorizedHandler } from '../services/api';

describe('Axios API Interceptors', () => {
  it('attaches Bearer token from localStorage to outgoing requests', () => {
    localStorage.setItem(TOKEN_STORAGE_KEY, 'my-jwt-token');
    const requestHandler = api.interceptors.request.handlers[0].fulfilled;
    const config = requestHandler({ headers: {} });
    expect(config.headers.Authorization).toBe('Bearer my-jwt-token');
  });

  it('clears stored token and invokes unauthorized handler on 401 response', async () => {
    localStorage.setItem(TOKEN_STORAGE_KEY, 'expired-token');
    const onUnauthorized = vi.fn();
    setUnauthorizedHandler(onUnauthorized);

    const errorHandler = api.interceptors.response.handlers[0].rejected;
    await expect(
      errorHandler({
        response: { status: 401 },
        config: { url: '/bookings/me' },
      })
    ).rejects.toBeDefined();

    expect(localStorage.getItem(TOKEN_STORAGE_KEY)).toBeNull();
    expect(onUnauthorized).toHaveBeenCalledTimes(1);
    setUnauthorizedHandler(null);
  });
});
