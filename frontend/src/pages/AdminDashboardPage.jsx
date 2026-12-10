import { useCallback, useEffect, useState } from 'react';
import { Plus, Pencil, Trash2, Armchair, Calendar, MapPin } from 'lucide-react';
import LoadingSpinner from '../components/LoadingSpinner';
import EmptyState from '../components/EmptyState';
import StatusBadge from '../components/StatusBadge';
import ConfirmDialog from '../components/ConfirmDialog';
import {
  addEventSeats,
  createEvent,
  deleteEvent,
  getUpcomingEvents,
  updateEvent,
} from '../services/eventService';
import {
  EVENT_CATEGORIES,
  extractApiError,
  formatCurrency,
  formatDateTime,
  toDateTimeLocalValue,
} from '../utils/formatters';
import { useToast } from '../hooks/useToast';

const EMPTY_FORM = {
  eventCode: '',
  name: '',
  venue: '',
  category: 'Concert',
  dateTime: '',
  ticketPrice: '',
  availableSeats: '',
};

export default function AdminDashboardPage() {
  const [events, setEvents] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [form, setForm] = useState(EMPTY_FORM);
  const [editingId, setEditingId] = useState(null);
  const [formErrors, setFormErrors] = useState({});
  const [saving, setSaving] = useState(false);

  const [seatsTarget, setSeatsTarget] = useState(null);
  const [seatsToAdd, setSeatsToAdd] = useState('25');
  const [addingSeats, setAddingSeats] = useState(false);

  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const { showToast } = useToast();

  const loadEvents = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const data = await getUpcomingEvents({ page: 1, limit: 50 });
      setEvents(data.events || []);
    } catch (err) {
      setError(extractApiError(err, 'Failed to load events.'));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadEvents();
  }, [loadEvents]);

  const handleChange = (e) => {
    const { name, value } = e.target;
    setForm((prev) => ({ ...prev, [name]: value }));
    setFormErrors((prev) => ({ ...prev, [name]: '' }));
    setError('');
  };

  const validateEventForm = () => {
    const errors = {};
    if (!form.eventCode.trim()) errors.eventCode = 'Event code is required';
    if (!form.name.trim()) errors.name = 'Event name is required';
    if (!form.venue.trim()) errors.venue = 'Venue is required';
    if (!form.category.trim()) errors.category = 'Category is required';

    if (!form.dateTime) {
      errors.dateTime = 'Date & time is required';
    } else if (new Date(form.dateTime).getTime() <= Date.now()) {
      errors.dateTime = 'Event date & time must be in the future';
    }

    const price = Number(form.ticketPrice);
    if (form.ticketPrice === '' || !Number.isFinite(price) || price < 0) {
      errors.ticketPrice = 'Ticket price must be a non-negative number';
    }

    const seats = Number(form.availableSeats);
    if (form.availableSeats === '' || !Number.isInteger(seats) || seats < 0) {
      errors.availableSeats = 'Available seats must be a whole number >= 0';
    }

    return errors;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    const errors = validateEventForm();
    if (Object.keys(errors).length > 0) {
      setFormErrors(errors);
      return;
    }

    setSaving(true);
    setError('');
    const payload = {
      eventCode: form.eventCode.trim(),
      name: form.name.trim(),
      venue: form.venue.trim(),
      category: form.category.trim(),
      dateTime: new Date(form.dateTime).toISOString(),
      ticketPrice: Number(form.ticketPrice),
      availableSeats: Number(form.availableSeats),
    };

    try {
      if (editingId) {
        await updateEvent(editingId, payload);
        showToast('Event updated successfully.', 'success');
      } else {
        await createEvent(payload);
        showToast('Event created successfully.', 'success');
      }
      setForm(EMPTY_FORM);
      setEditingId(null);
      await loadEvents();
    } catch (err) {
      setError(extractApiError(err, 'Failed to save event.'));
    } finally {
      setSaving(false);
    }
  };

  const handleStartEdit = (ev) => {
    setEditingId(ev.id);
    setForm({
      eventCode: ev.eventCode,
      name: ev.name,
      venue: ev.venue,
      category: ev.category,
      dateTime: toDateTimeLocalValue(ev.dateTime),
      ticketPrice: String(ev.ticketPrice),
      availableSeats: String(ev.availableSeats),
    });
    setFormErrors({});
    setError('');
  };

  const handleCancelEdit = () => {
    setEditingId(null);
    setForm(EMPTY_FORM);
    setFormErrors({});
  };

  const handleConfirmAddSeats = async (e) => {
    e.preventDefault();
    const qty = Number(seatsToAdd);
    if (!Number.isInteger(qty) || qty < 1) {
      setError('Seats to add must be a positive whole number.');
      return;
    }

    setAddingSeats(true);
    setError('');
    try {
      await addEventSeats(seatsTarget.id, qty);
      showToast(`Added ${qty} seats to ${seatsTarget.name}.`, 'success');
      setSeatsTarget(null);
      setSeatsToAdd('25');
      await loadEvents();
    } catch (err) {
      setError(extractApiError(err, 'Failed to add seats.'));
    } finally {
      setAddingSeats(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    setError('');
    try {
      await deleteEvent(deleteTarget.id);
      showToast('Event deleted successfully.', 'success');
      setDeleteTarget(null);
      await loadEvents();
    } catch (err) {
      setError(extractApiError(err, 'Unable to delete event.'));
      setDeleteTarget(null);
    } finally {
      setDeleting(false);
    }
  };

  const totalSeats = events.reduce((sum, ev) => sum + Number(ev.availableSeats || 0), 0);
  const soldOutCount = events.filter((ev) => ev.availableSeats === 0).length;

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Admin Dashboard</h1>
        <p className="text-sm text-slate-500">
          Create, update, and manage upcoming events and seat inventory.
        </p>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm">
          <p className="text-xs font-medium text-slate-500 uppercase">Upcoming Events</p>
          <p className="mt-1 text-2xl font-extrabold text-slate-900">{events.length}</p>
        </div>
        <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm">
          <p className="text-xs font-medium text-slate-500 uppercase">Total Available Seats</p>
          <p className="mt-1 text-2xl font-extrabold text-indigo-600">{totalSeats}</p>
        </div>
        <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm">
          <p className="text-xs font-medium text-slate-500 uppercase">Sold-Out Events</p>
          <p className="mt-1 text-2xl font-extrabold text-rose-600">{soldOutCount}</p>
        </div>
      </div>

      {error && (
        <div
          role="alert"
          className="rounded-xl bg-rose-50 border border-rose-200 px-4 py-3 text-sm text-rose-800"
        >
          {error}
        </div>
      )}

      <section className="bg-white rounded-2xl border border-slate-200 shadow-sm p-6">
        <div className="flex items-center justify-between mb-5">
          <h2 className="text-lg font-bold text-slate-900 flex items-center gap-2">
            <Plus className="w-5 h-5 text-indigo-600" />
            {editingId ? 'Edit Event' : 'Create New Event'}
          </h2>
          {editingId && (
            <button
              type="button"
              onClick={handleCancelEdit}
              className="text-sm font-medium text-slate-600 hover:text-slate-900"
            >
              Cancel Edit
            </button>
          )}
        </div>

        <form onSubmit={handleSubmit} noValidate className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            <div>
              <label htmlFor="ev-code" className="block text-sm font-medium text-slate-700 mb-1">
                Event Code
              </label>
              <input
                id="ev-code"
                name="eventCode"
                type="text"
                value={form.eventCode}
                onChange={handleChange}
                placeholder="EVT-2027-01"
                className="w-full px-3.5 py-2 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
              />
              {formErrors.eventCode && (
                <p className="mt-1 text-xs text-rose-600">{formErrors.eventCode}</p>
              )}
            </div>

            <div>
              <label htmlFor="ev-name" className="block text-sm font-medium text-slate-700 mb-1">
                Event Name
              </label>
              <input
                id="ev-name"
                name="name"
                type="text"
                value={form.name}
                onChange={handleChange}
                placeholder="Summer Music Festival"
                className="w-full px-3.5 py-2 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
              />
              {formErrors.name && <p className="mt-1 text-xs text-rose-600">{formErrors.name}</p>}
            </div>

            <div>
              <label htmlFor="ev-venue" className="block text-sm font-medium text-slate-700 mb-1">
                Venue
              </label>
              <input
                id="ev-venue"
                name="venue"
                type="text"
                value={form.venue}
                onChange={handleChange}
                placeholder="City Arena"
                className="w-full px-3.5 py-2 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
              />
              {formErrors.venue && (
                <p className="mt-1 text-xs text-rose-600">{formErrors.venue}</p>
              )}
            </div>

            <div>
              <label
                htmlFor="ev-category"
                className="block text-sm font-medium text-slate-700 mb-1"
              >
                Category
              </label>
              <select
                id="ev-category"
                name="category"
                value={form.category}
                onChange={handleChange}
                className="w-full px-3.5 py-2 rounded-xl border border-slate-300 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
              >
                {EVENT_CATEGORIES.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </select>
              {formErrors.category && (
                <p className="mt-1 text-xs text-rose-600">{formErrors.category}</p>
              )}
            </div>

            <div>
              <label
                htmlFor="ev-datetime"
                className="block text-sm font-medium text-slate-700 mb-1"
              >
                Date &amp; Time
              </label>
              <input
                id="ev-datetime"
                name="dateTime"
                type="datetime-local"
                value={form.dateTime}
                onChange={handleChange}
                className="w-full px-3.5 py-2 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
              />
              {formErrors.dateTime && (
                <p className="mt-1 text-xs text-rose-600">{formErrors.dateTime}</p>
              )}
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label htmlFor="ev-price" className="block text-sm font-medium text-slate-700 mb-1">
                  Ticket Price ($)
                </label>
                <input
                  id="ev-price"
                  name="ticketPrice"
                  type="number"
                  min="0"
                  step="0.01"
                  value={form.ticketPrice}
                  onChange={handleChange}
                  placeholder="49.99"
                  className="w-full px-3.5 py-2 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
                />
                {formErrors.ticketPrice && (
                  <p className="mt-1 text-xs text-rose-600">{formErrors.ticketPrice}</p>
                )}
              </div>

              <div>
                <label htmlFor="ev-seats" className="block text-sm font-medium text-slate-700 mb-1">
                  Available Seats
                </label>
                <input
                  id="ev-seats"
                  name="availableSeats"
                  type="number"
                  min="0"
                  step="1"
                  value={form.availableSeats}
                  onChange={handleChange}
                  placeholder="100"
                  className="w-full px-3.5 py-2 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
                />
                {formErrors.availableSeats && (
                  <p className="mt-1 text-xs text-rose-600">{formErrors.availableSeats}</p>
                )}
              </div>
            </div>
          </div>

          <div className="flex justify-end">
            <button
              type="submit"
              disabled={saving}
              className="px-5 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-semibold text-sm shadow-sm disabled:opacity-50"
            >
              {saving ? 'Saving...' : editingId ? 'Update Event' : 'Create Event'}
            </button>
          </div>
        </form>
      </section>

      <section className="space-y-4">
        <h2 className="text-lg font-bold text-slate-900">Manage Upcoming Events</h2>

        {loading ? (
          <LoadingSpinner label="Loading managed events..." />
        ) : events.length === 0 ? (
          <EmptyState
            title="No upcoming events"
            description="Create your first event using the form above."
          />
        ) : (
          <div className="space-y-3">
            {events.map((ev) => (
              <div
                key={ev.id}
                className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm flex flex-col lg:flex-row lg:items-center justify-between gap-4"
              >
                <div className="space-y-1.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <StatusBadge label={ev.category} variant="CATEGORY" />
                    <span className="text-xs font-mono text-slate-500 bg-slate-100 px-2 py-0.5 rounded">
                      {ev.eventCode}
                    </span>
                    <StatusBadge
                      label={ev.availableSeats === 0 ? 'Sold Out' : `${ev.availableSeats} seats`}
                      variant={ev.availableSeats === 0 ? 'SOLD_OUT' : 'AVAILABLE'}
                    />
                  </div>
                  <h3 className="text-base font-bold text-slate-900">{ev.name}</h3>
                  <div className="flex flex-wrap gap-4 text-xs text-slate-600">
                    <span className="inline-flex items-center gap-1">
                      <Calendar className="w-3.5 h-3.5 text-indigo-500" />
                      {formatDateTime(ev.dateTime)}
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <MapPin className="w-3.5 h-3.5 text-indigo-500" />
                      {ev.venue}
                    </span>
                    <span className="font-semibold text-slate-900">
                      {formatCurrency(ev.ticketPrice)}
                    </span>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setSeatsTarget(ev);
                      setSeatsToAdd('25');
                    }}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold border border-emerald-200 bg-emerald-50 text-emerald-700 hover:bg-emerald-100"
                  >
                    <Armchair className="w-3.5 h-3.5" />
                    Add Seats
                  </button>
                  <button
                    type="button"
                    onClick={() => handleStartEdit(ev)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold border border-slate-300 text-slate-700 hover:bg-slate-50"
                  >
                    <Pencil className="w-3.5 h-3.5" />
                    Edit
                  </button>
                  <button
                    type="button"
                    onClick={() => setDeleteTarget(ev)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold border border-rose-200 bg-rose-50 text-rose-700 hover:bg-rose-100"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    Delete
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {seatsTarget && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4"
          role="dialog"
          aria-modal="true"
        >
          <form
            onSubmit={handleConfirmAddSeats}
            className="bg-white rounded-2xl border border-slate-200 shadow-xl max-w-sm w-full p-6 space-y-4"
          >
            <h3 className="text-lg font-bold text-slate-900">Add Seats — {seatsTarget.name}</h3>
            <p className="text-sm text-slate-600">
              Current availability: <span className="font-semibold">{seatsTarget.availableSeats}</span>
            </p>
            <div>
              <label htmlFor="seats-to-add" className="block text-sm font-medium text-slate-700 mb-1">
                Seats to Add
              </label>
              <input
                id="seats-to-add"
                type="number"
                min="1"
                step="1"
                value={seatsToAdd}
                onChange={(e) => setSeatsToAdd(e.target.value)}
                className="w-full px-3.5 py-2 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
              />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setSeatsTarget(null)}
                className="px-4 py-2 rounded-lg text-sm font-medium border border-slate-300 text-slate-700 hover:bg-slate-50"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={addingSeats}
                className="px-4 py-2 rounded-lg text-sm font-semibold bg-indigo-600 text-white hover:bg-indigo-700 disabled:opacity-50"
              >
                {addingSeats ? 'Adding...' : 'Confirm Add Seats'}
              </button>
            </div>
          </form>
        </div>
      )}

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Delete Event"
        message={`Are you sure you want to delete "${deleteTarget?.name || ''}"? Events with existing bookings cannot be deleted.`}
        confirmLabel="Confirm Delete"
        cancelLabel="Cancel"
        loading={deleting}
        onConfirm={handleConfirmDelete}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
}
