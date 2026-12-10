import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Route, Routes } from 'react-router-dom';
import { vi } from 'vitest';
import RegisterPage from '../pages/RegisterPage';
import LoginPage from '../pages/LoginPage';
import * as authService from '../services/authService';
import { createMockAuth, renderWithProviders } from './testUtils';

vi.mock('../services/authService');

describe('RegisterPage & LoginPage', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('validates registration form inputs and password confirmation', async () => {
    const user = userEvent.setup();
    renderWithProviders(<RegisterPage />);

    await user.click(screen.getByRole('button', { name: /create account/i }));
    expect(screen.getByText(/name is required/i)).toBeInTheDocument();

    await user.type(screen.getByLabelText(/full name/i), 'Alice');
    await user.type(screen.getByLabelText(/email address/i), 'alice@example.com');
    await user.type(screen.getByLabelText(/^password$/i), 'Secret123');
    await user.type(screen.getByLabelText(/confirm password/i), 'Mismatch123');
    await user.click(screen.getByRole('button', { name: /create account/i }));

    expect(screen.getByText(/passwords do not match/i)).toBeInTheDocument();
    expect(authService.registerUser).not.toHaveBeenCalled();
  });

  it('registers user via API and redirects to /login on success', async () => {
    const user = userEvent.setup();
    authService.registerUser.mockResolvedValue({
      user: { id: 1, name: 'Alice', email: 'alice@example.com', role: 'USER' },
      token: 'jwt-token',
    });

    renderWithProviders(
      <Routes>
        <Route path="/register" element={<RegisterPage />} />
        <Route path="/login" element={<LoginPage />} />
      </Routes>,
      { route: '/register' }
    );

    await user.type(screen.getByLabelText(/full name/i), 'Alice');
    await user.type(screen.getByLabelText(/email address/i), 'alice@example.com');
    await user.type(screen.getByLabelText(/^password$/i), 'Secret123');
    await user.type(screen.getByLabelText(/confirm password/i), 'Secret123');
    await user.click(screen.getByRole('button', { name: /create account/i }));

    await waitFor(() => {
      expect(authService.registerUser).toHaveBeenCalledWith({
        name: 'Alice',
        email: 'alice@example.com',
        password: 'Secret123',
      });
    });

    expect(await screen.findByRole('heading', { name: /sign in/i })).toBeInTheDocument();
  });

  it('displays backend registration errors cleanly', async () => {
    const user = userEvent.setup();
    authService.registerUser.mockRejectedValue({
      response: { data: { message: 'An account with this email already exists' } },
    });

    renderWithProviders(<RegisterPage />);

    await user.type(screen.getByLabelText(/full name/i), 'Alice');
    await user.type(screen.getByLabelText(/email address/i), 'alice@example.com');
    await user.type(screen.getByLabelText(/^password$/i), 'Secret123');
    await user.type(screen.getByLabelText(/confirm password/i), 'Secret123');
    await user.click(screen.getByRole('button', { name: /create account/i }));

    expect(await screen.findByText(/already exists/i)).toBeInTheDocument();
  });

  it('validates login inputs, handles invalid credentials, and redirects on login success', async () => {
    const user = userEvent.setup();
    const mockLogin = vi
      .fn()
      .mockRejectedValueOnce({
        response: { data: { message: 'Invalid email or password' } },
      })
      .mockResolvedValueOnce({ id: 2, name: 'Bob', email: 'bob@example.com', role: 'USER' });

    const authValue = createMockAuth({ login: mockLogin });

    renderWithProviders(
      <Routes>
        <Route path="/login" element={<LoginPage />} />
        <Route path="/" element={<div>Home Dashboard</div>} />
      </Routes>,
      { route: '/login', authValue }
    );

    await user.click(screen.getByRole('button', { name: /sign in/i }));
    expect(screen.getByText(/valid email/i)).toBeInTheDocument();

    await user.type(screen.getByLabelText(/email address/i), 'bob@example.com');
    await user.type(screen.getByLabelText(/password/i), 'WrongPass');
    await user.click(screen.getByRole('button', { name: /sign in/i }));

    expect(await screen.findByText(/invalid email or password/i)).toBeInTheDocument();

    await user.clear(screen.getByLabelText(/password/i));
    await user.type(screen.getByLabelText(/password/i), 'RightPass123');
    await user.click(screen.getByRole('button', { name: /sign in/i }));

    expect(await screen.findByText(/home dashboard/i)).toBeInTheDocument();
  });
});
