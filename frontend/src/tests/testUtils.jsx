import { render } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { vi } from 'vitest';
import { AuthContext } from '../context/contextInstances';
import { ToastProvider } from '../context/ToastContext';

export const createMockAuth = (overrides = {}) => ({
  user: null,
  token: null,
  loading: false,
  sessionMessage: '',
  clearSessionMessage: vi.fn(),
  isAuthenticated: false,
  isAdmin: false,
  login: vi.fn(),
  logout: vi.fn(),
  ...overrides,
});

export function renderWithProviders(
  ui,
  { route = '/', authValue = createMockAuth() } = {}
) {
  return {
    authValue,
    ...render(
      <MemoryRouter initialEntries={[route]}>
        <ToastProvider>
          <AuthContext.Provider value={authValue}>{ui}</AuthContext.Provider>
        </ToastProvider>
      </MemoryRouter>
    ),
  };
}
