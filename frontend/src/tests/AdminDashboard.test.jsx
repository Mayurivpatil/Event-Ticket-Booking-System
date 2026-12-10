import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Route, Routes } from 'react-router-dom';
import { vi } from 'vitest';
import Navbar from '../components/Navbar';
import ProtectedRoute from '../components/ProtectedRoute';
import AdminDashboardPage from '../pages/AdminDashboardPage';
import * as eventService from '../services/eventService';
import { createMockAuth, renderWithProviders } from './testUtils';

vi.mock('../services/eventService');

const futureIso = (days = 7) => new Date(Date.now() + days * 86400000).toISOString();

describe('Admin Access Control & AdminDashboardPage', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('hides Admin Dashboard link from Navbar and blocks USER from /admin route', async () => {
    const authValue = createMockAuth({
      isAuthenticated: true,
      isAdmin: false,
      user: { id: 5, name: 'Regular User', role: 'USER' },
      token: 'user-jwt',
    });

    renderWithProviders(
      <>
        <Navbar />
        <Routes>
          <Route path="/" element={<div>Public Home</div>} />
          <Route
            path="/admin"
            element={
              <ProtectedRoute requireAdmin>
                <AdminDashboardPage />
              </ProtectedRoute>
            }
          />
        </Routes>
      </>,
      { route: '/admin', authValue }
    );

    expect(screen.queryByRole('link', { name: /admin/i })).not.toBeInTheDocument();
    expect(await screen.findByText(/public home/i)).toBeInTheDocument();
  });

  it('allows ADMIN to create, edit, add seats, and handle delete errors on events', async () => {
    const user = userEvent.setup();
    const initialEvent = {
      id: 1,
      eventCode: 'EVT-ADMIN-1',
      name: 'Dev Summit',
      venue: 'Convention Hub',
      category: 'Conference',
      dateTime: futureIso(12),
      ticketPrice: 99,
      availableSeats: 50,
    };

    eventService.getUpcomingEvents
      .mockResolvedValueOnce({
        events: [initialEvent],
        pagination: { page: 1, limit: 50, total: 1, totalPages: 1 },
      })
      .mockResolvedValue({
        events: [
          {
            ...initialEvent,
            name: 'Dev Summit Updated',
            availableSeats: 75,
          },
        ],
        pagination: { page: 1, limit: 50, total: 1, totalPages: 1 },
      });

    eventService.createEvent.mockResolvedValue({
      id: 2,
      eventCode: 'EVT-NEW-2',
      name: 'New Concert',
      venue: 'Arena',
      category: 'Concert',
      dateTime: futureIso(20),
      ticketPrice: 70,
      availableSeats: 100,
    });
    eventService.updateEvent.mockResolvedValue({ ...initialEvent, name: 'Dev Summit Updated' });
    eventService.addEventSeats.mockResolvedValue({ ...initialEvent, availableSeats: 75 });
    eventService.deleteEvent.mockRejectedValue({
      response: { data: { message: 'Cannot delete event because bookings already exist for it' } },
    });

    const adminAuth = createMockAuth({
      isAuthenticated: true,
      isAdmin: true,
      user: { id: 1, name: 'System Admin', role: 'ADMIN' },
      token: 'admin-jwt',
    });

    renderWithProviders(<AdminDashboardPage />, { authValue: adminAuth });

    expect(await screen.findByText('Dev Summit')).toBeInTheDocument();

    // Create new event
    await user.type(screen.getByLabelText(/event code/i), 'EVT-NEW-2');
    await user.type(screen.getByLabelText(/event name/i), 'New Concert');
    await user.type(screen.getByLabelText(/venue/i), 'Arena');
    await user.selectOptions(screen.getByLabelText(/category/i), 'Concert');
    await user.type(screen.getByLabelText(/date & time/i), '2027-06-15T19:00');
    await user.type(screen.getByLabelText(/ticket price/i), '70');
    await user.type(screen.getByLabelText(/available seats/i), '100');
    await user.click(screen.getByRole('button', { name: /create event/i }));

    await waitFor(() => {
      expect(eventService.createEvent).toHaveBeenCalled();
    });

    // Add seats
    await user.click(screen.getByRole('button', { name: /add seats/i }));
    const seatsInput = screen.getByLabelText(/seats to add/i);
    await user.clear(seatsInput);
    await user.type(seatsInput, '25');
    await user.click(screen.getByRole('button', { name: /confirm add seats/i }));

    await waitFor(() => {
      expect(eventService.addEventSeats).toHaveBeenCalledWith(1, 25);
    });

    // Delete event error handling
    await user.click(screen.getByRole('button', { name: /delete/i }));
    await user.click(screen.getByRole('button', { name: /confirm delete/i }));

    expect(
      await screen.findByText(/cannot delete event because bookings already exist/i)
    ).toBeInTheDocument();

    // Edit existing event
    await user.click(screen.getByRole('button', { name: /edit/i }));
    const nameInput = screen.getByLabelText(/event name/i);
    await user.clear(nameInput);
    await user.type(nameInput, 'Dev Summit Updated');
    await user.click(screen.getByRole('button', { name: /update event/i }));

    await waitFor(() => {
      expect(eventService.updateEvent).toHaveBeenCalledWith(
        1,
        expect.objectContaining({ name: 'Dev Summit Updated' })
      );
    });
  });
});
