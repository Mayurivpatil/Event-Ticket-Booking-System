import api from './api';

export const bookEventTickets = async (eventId, tickets) => {
  const response = await api.post(`/events/${eventId}/book`, { tickets });
  return response.data.data.booking;
};

export const getMyBookings = async (params = {}) => {
  const response = await api.get('/bookings/me', { params });
  return response.data.data;
};

export const cancelBooking = async (bookingId) => {
  const response = await api.post(`/bookings/${bookingId}/cancel`);
  return response.data.data.booking;
};
