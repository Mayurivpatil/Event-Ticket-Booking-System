import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { vi } from 'vitest';
import MyBookingsPage from '../pages/MyBookingsPage';
import * as bookingService from '../services/bookingService';
import { createMockAuth, renderWithProviders } from './testUtils';

vi.mock('../services/bookingService');

const futureIso = (days = 5) => new Date(Date.now() + days * 86400000).toISOString();
const pastIso = (days = 2) => new Date(Date.now() - days * 86400000).toISOString();

describe('MyBookingsPage & Cancellation', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('displays CONFIRMED and CANCELLED bookings and handles eligible cancellation with confirmation', async () => {
    const user = userEvent.setup();
    bookingService.getMyBookings
      .mockResolvedValueOnce({
        bookings: [
          {
            id: 11,
            tickets: 2,
            totalPrice: 120,
            bookedAt: new Date().toISOString(),
            status: 'CONFIRMED',
            event: {
              id: 1,
              eventCode: 'EVT-UP',
              name: 'Upcoming Symphony',
              venue: 'Grand Opera',
              category: 'Theatre',
              dateTime: futureIso(5),
              availableSeats: 20,
            },
          },
          {
            id: 12,
            tickets: 1,
            totalPrice: 45,
            bookedAt: new Date().toISOString(),
            status: 'CANCELLED',
            event: {
              id: 2,
              eventCode: 'EVT-CANC',
              name: 'Cancelled Comedy',
              venue: 'Laugh Club',
              category: 'Comedy',
              dateTime: futureIso(8),
              availableSeats: 50,
            },
          },
          {
            id: 13,
            tickets: 3,
            totalPrice: 90,
            bookedAt: pastIso(5),
            status: 'CONFIRMED',
            event: {
              id: 3,
              eventCode: 'EVT-OLD',
              name: 'Past Concert',
              venue: 'Old Arena',
              category: 'Concert',
              dateTime: pastIso(1),
              availableSeats: 0,
            },
          },
        ],
        pagination: { page: 1, limit: 10, total: 3, totalPages: 1 },
      })
      .mockResolvedValueOnce({
        bookings: [
          {
            id: 11,
            tickets: 2,
            totalPrice: 120,
            bookedAt: new Date().toISOString(),
            status: 'CANCELLED',
            event: {
              id: 1,
              eventCode: 'EVT-UP',
              name: 'Upcoming Symphony',
              venue: 'Grand Opera',
              category: 'Theatre',
              dateTime: futureIso(5),
              availableSeats: 22,
            },
          },
        ],
        pagination: { page: 1, limit: 10, total: 1, totalPages: 1 },
      });

    bookingService.cancelBooking.mockResolvedValue({ id: 11, status: 'CANCELLED' });

    renderWithProviders(<MyBookingsPage />, {
      authValue: createMockAuth({
        isAuthenticated: true,
        user: { id: 1, name: 'Maya', role: 'USER' },
        token: 'jwt',
      }),
    });

    expect(await screen.findByText('Upcoming Symphony')).toBeInTheDocument();
    expect(screen.getByText('Cancelled Comedy')).toBeInTheDocument();
    expect(screen.getByText('Past Concert')).toBeInTheDocument();

    // Only 1 booking (Upcoming Symphony) is eligible for cancellation
    const cancelButtons = screen.getAllByRole('button', { name: /cancel booking/i });
    expect(cancelButtons).toHaveLength(1);

    await user.click(cancelButtons[0]);
    expect(screen.getByText(/are you sure you want to cancel/i)).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /confirm cancellation/i }));

    await waitFor(() => {
      expect(bookingService.cancelBooking).toHaveBeenCalledWith(11);
    });
    await waitFor(() => {
      expect(bookingService.getMyBookings).toHaveBeenCalledTimes(2);
    });
  });
});
