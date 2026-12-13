import { act, fireEvent, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Route, Routes } from 'react-router-dom';
import { vi } from 'vitest';
import EventDetailsPage from '../pages/EventDetailsPage';
import * as eventService from '../services/eventService';
import * as bookingService from '../services/bookingService';
import { createMockAuth, renderWithProviders } from './testUtils';

vi.mock('../services/eventService');
vi.mock('../services/bookingService');

const futureIso = (days = 5) => new Date(Date.now() + days * 86400000).toISOString();
const pastIso = (days = 2) => new Date(Date.now() - days * 86400000).toISOString();

describe('EventDetailsPage & Ticket Booking', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  const renderDetails = (authOverrides = {}) =>
    renderWithProviders(
      <Routes>
        <Route path="/events/:id" element={<EventDetailsPage />} />
      </Routes>,
      {
        route: '/events/1',
        authValue: createMockAuth({
          isAuthenticated: true,
          user: { id: 10, name: 'Maya', email: 'maya@test.com', role: 'USER' },
          token: 'jwt',
          ...authOverrides,
        }),
      }
    );

  it('renders event details, calculates live total price, and refreshes seats on booking success', async () => {
    const user = userEvent.setup();
    eventService.getEventById
      .mockResolvedValueOnce({
        id: 1,
        eventCode: 'EVT-CONF',
        name: 'Cloud Native Conf',
        venue: 'Expo Center',
        category: 'Conference',
        dateTime: futureIso(10),
        ticketPrice: 50,
        availableSeats: 8,
      })
      .mockResolvedValueOnce({
        id: 1,
        eventCode: 'EVT-CONF',
        name: 'Cloud Native Conf',
        venue: 'Expo Center',
        category: 'Conference',
        dateTime: futureIso(10),
        ticketPrice: 50,
        availableSeats: 5,
      });

    bookingService.bookEventTickets.mockResolvedValue({
      id: 99,
      tickets: 3,
      totalPrice: 150,
      status: 'CONFIRMED',
    });

    renderDetails();

    expect(await screen.findByRole('heading', { name: 'Cloud Native Conf' })).toBeInTheDocument();
    expect(screen.getAllByText(/₹50\.00/).length).toBeGreaterThan(0);

    const qtyInput = screen.getByLabelText(/ticket quantity/i);
    await user.clear(qtyInput);
    await user.type(qtyInput, '3');

    expect(screen.getByTestId('total-price')).toHaveTextContent('₹150.00');

    await user.click(screen.getByRole('button', { name: /book tickets/i }));

    await waitFor(() => {
      expect(bookingService.bookEventTickets).toHaveBeenCalledWith('1', 3);
    });

    expect(await screen.findByText('Booking Confirmed!')).toBeInTheDocument();
    expect(await screen.findByText(/5 seats available/i)).toBeInTheDocument();
  });

  it('keeps the booking success confirmation when refreshing event details fails', async () => {
    const user = userEvent.setup();
    eventService.getEventById
      .mockResolvedValueOnce({
        id: 1,
        eventCode: 'EVT-REFRESH',
        name: 'Refresh Test Concert',
        venue: 'Main Hall',
        category: 'Concert',
        dateTime: futureIso(5),
        ticketPrice: 40,
        availableSeats: 8,
      })
      .mockRejectedValueOnce(new Error('Network unavailable'));
    bookingService.bookEventTickets.mockResolvedValueOnce({
      id: 100,
      tickets: 1,
      totalPrice: 40,
      status: 'CONFIRMED',
    });

    renderDetails();
    await screen.findByText('Refresh Test Concert');
    await user.click(screen.getByRole('button', { name: /book tickets/i }));

    expect(await screen.findByText('Booking Confirmed!')).toBeInTheDocument();
    expect(await screen.findByRole('alert')).toHaveTextContent(
      /booking confirmed, but seat availability could not be refreshed/i
    );
    expect(screen.queryByText(/unable to complete booking/i)).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: /book tickets/i })).toBeDisabled();
    expect(bookingService.bookEventTickets).toHaveBeenCalledTimes(1);
    expect(eventService.getEventById).toHaveBeenCalledTimes(2);
  });

  it('does not send a second booking while the first request is still in progress', async () => {
    const event = {
      id: 1,
      eventCode: 'EVT-LOCK',
      name: 'Duplicate Guard Concert',
      venue: 'Main Hall',
      category: 'Concert',
      dateTime: futureIso(5),
      ticketPrice: 40,
      availableSeats: 8,
    };
    eventService.getEventById.mockResolvedValue(event);

    let resolveBooking;
    bookingService.bookEventTickets.mockImplementation(
      () =>
        new Promise((resolve) => {
          resolveBooking = resolve;
        })
    );

    const { container } = renderDetails();
    await screen.findByText('Duplicate Guard Concert');
    const form = container.querySelector('form');

    await act(async () => {
      fireEvent.submit(form);
      fireEvent.submit(form);
    });

    expect(bookingService.bookEventTickets).toHaveBeenCalledTimes(1);
    expect(screen.getByRole('button', { name: /booking/i })).toBeDisabled();

    await act(async () => {
      resolveBooking({
        id: 101,
        tickets: 1,
        totalPrice: 40,
        status: 'CONFIRMED',
      });
    });

    expect(await screen.findByText(/booking confirmed/i)).toBeInTheDocument();
  });

  it('disables booking button for sold-out events', async () => {
    eventService.getEventById.mockResolvedValueOnce({
      id: 1,
      eventCode: 'EVT-SOLD',
      name: 'Sold Out Show',
      venue: 'Hall A',
      category: 'Concert',
      dateTime: futureIso(5),
      ticketPrice: 40,
      availableSeats: 0,
    });

    renderDetails();
    expect(await screen.findByText('Sold Out Show')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /sold out/i })).toBeDisabled();
  });

  it('disables booking button for already-started events', async () => {
    eventService.getEventById.mockResolvedValueOnce({
      id: 1,
      eventCode: 'EVT-PAST',
      name: 'Past Gala',
      venue: 'Hall B',
      category: 'Theatre',
      dateTime: pastIso(1),
      ticketPrice: 40,
      availableSeats: 12,
    });

    renderDetails();
    expect(await screen.findByText('Past Gala')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /event started/i })).toBeDisabled();
  });

  it('displays API error message when booking fails', async () => {
    const user = userEvent.setup();
    eventService.getEventById.mockResolvedValueOnce({
      id: 1,
      eventCode: 'EVT-ERR',
      name: 'Limited Gig',
      venue: 'Club',
      category: 'Concert',
      dateTime: futureIso(4),
      ticketPrice: 30,
      availableSeats: 5,
    });
    bookingService.bookEventTickets.mockRejectedValueOnce({
      response: { data: { message: 'Not enough seats available for this booking' } },
    });

    renderDetails();
    await screen.findByText('Limited Gig');
    await user.click(screen.getByRole('button', { name: /book tickets/i }));

    expect(await screen.findByText(/not enough seats available/i)).toBeInTheDocument();
  });

  it('prevents invalid or excessive ticket quantities client-side', async () => {
    const user = userEvent.setup();
    eventService.getEventById.mockResolvedValueOnce({
      id: 1,
      eventCode: 'EVT-VAL',
      name: 'Validation Show',
      venue: 'Hall C',
      category: 'Theatre',
      dateTime: futureIso(4),
      ticketPrice: 25,
      availableSeats: 3,
    });

    renderDetails();
    await screen.findByText('Validation Show');

    const qtyInput = screen.getByLabelText(/ticket quantity/i);
    await user.clear(qtyInput);
    await user.type(qtyInput, '5');
    await user.click(screen.getByRole('button', { name: /book tickets/i }));

    expect(await screen.findByText(/only 3 seat\(s\) available/i)).toBeInTheDocument();
    expect(bookingService.bookEventTickets).not.toHaveBeenCalled();
  });
});
