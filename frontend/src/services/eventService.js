import api from './api';

export const getUpcomingEvents = async (params = {}) => {
  const response = await api.get('/events', { params });
  return response.data.data;
};

export const searchUpcomingEvents = async (filters = {}) => {
  const cleaned = Object.fromEntries(
    Object.entries(filters).filter(([, v]) => v !== '' && v !== undefined && v !== null)
  );
  const response = await api.get('/events/search', { params: cleaned });
  return response.data.data;
};

export const getEventById = async (eventId) => {
  const response = await api.get(`/events/${eventId}`);
  return response.data.data.event;
};

export const createEvent = async (payload) => {
  const response = await api.post('/events', payload);
  return response.data.data.event;
};

export const updateEvent = async (eventId, payload) => {
  const response = await api.put(`/events/${eventId}`, payload);
  return response.data.data.event;
};

export const deleteEvent = async (eventId) => {
  const response = await api.delete(`/events/${eventId}`);
  return response.data;
};

export const addEventSeats = async (eventId, seats) => {
  const response = await api.post(`/events/${eventId}/add-seats`, { seats });
  return response.data.data.event;
};
