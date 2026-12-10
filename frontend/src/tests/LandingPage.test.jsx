import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { vi } from 'vitest';
import LandingPage from '../pages/LandingPage';
import * as eventService from '../services/eventService';
import { renderWithProviders } from './testUtils';

vi.mock('../services/eventService');

const futureIso = (days = 5) => new Date(Date.now() + days * 86400000).toISOString();

describe('LandingPage (Events Dashboard)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('renders upcoming events and supports pagination', async () => {
    const user = userEvent.setup();
    eventService.getUpcomingEvents
      .mockResolvedValueOnce({
        events: [
          {
            id: 1,
            eventCode: 'EVT-101',
            name: 'Indie Rock Live',
            venue: 'Arena One',
            category: 'Concert',
            dateTime: futureIso(4),
            ticketPrice: 65,
            availableSeats: 40,
          },
        ],
        pagination: { page: 1, limit: 9, total: 12, totalPages: 2 },
      })
      .mockResolvedValueOnce({
        events: [
          {
            id: 2,
            eventCode: 'EVT-102',
            name: 'AI Builders Summit',
            venue: 'Tech Center',
            category: 'Conference',
            dateTime: futureIso(8),
            ticketPrice: 120,
            availableSeats: 0,
          },
        ],
        pagination: { page: 2, limit: 9, total: 12, totalPages: 2 },
      });

    renderWithProviders(<LandingPage />);

    expect(await screen.findByText('Indie Rock Live')).toBeInTheDocument();
    expect(screen.getByText(/arena one/i)).toBeInTheDocument();
    expect(screen.getByText(/40 seats left/i)).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /next/i }));

    expect(await screen.findByText('AI Builders Summit')).toBeInTheDocument();
    expect(screen.getByText(/sold out/i)).toBeInTheDocument();
  });

  it('filters events by name, category, and price range and resets cleanly', async () => {
    const user = userEvent.setup();
    eventService.getUpcomingEvents.mockResolvedValue({
      events: [],
      pagination: { page: 1, limit: 9, total: 0, totalPages: 1 },
    });
    eventService.searchUpcomingEvents.mockResolvedValue({
      events: [
        {
          id: 3,
          eventCode: 'EVT-201',
          name: 'Jazz Symphony',
          venue: 'Blue Hall',
          category: 'Concert',
          dateTime: futureIso(6),
          ticketPrice: 80,
          availableSeats: 15,
        },
      ],
      pagination: { page: 1, limit: 9, total: 1, totalPages: 1 },
    });

    renderWithProviders(<LandingPage />);
    await waitFor(() => expect(eventService.getUpcomingEvents).toHaveBeenCalled());

    await user.type(screen.getByPlaceholderText(/search event name/i), 'Jazz');
    await user.selectOptions(screen.getByLabelText(/category/i), 'Concert');
    await user.type(screen.getByLabelText(/min price/i), '50');
    await user.click(screen.getByRole('button', { name: /apply filters/i }));

    expect(await screen.findByText('Jazz Symphony')).toBeInTheDocument();
    expect(eventService.searchUpcomingEvents).toHaveBeenCalledWith(
      expect.objectContaining({
        name: 'Jazz',
        category: 'Concert',
        minPrice: '50',
        page: 1,
      })
    );

    await user.click(screen.getByRole('button', { name: /reset/i }));
    await waitFor(() => expect(eventService.getUpcomingEvents).toHaveBeenCalledTimes(2));
  });

  it('displays API error state when fetching events fails', async () => {
    eventService.getUpcomingEvents.mockRejectedValue({
      response: { data: { message: 'Unable to load events right now' } },
    });

    renderWithProviders(<LandingPage />);

    expect(await screen.findByText(/unable to load events right now/i)).toBeInTheDocument();
  });
});
