import { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useLocation, useParams } from 'react-router-dom';
import { Calendar, MapPin, Ticket, ArrowLeft, CheckCircle2, Minus, Plus } from 'lucide-react';
import LoadingSpinner from '../components/LoadingSpinner';
import StatusBadge from '../components/StatusBadge';
import { getEventById } from '../services/eventService';
import { bookEventTickets } from '../services/bookingService';
import { extractApiError, formatCurrency, formatDateTime, isEventPast } from '../utils/formatters';
import { useAuth } from '../hooks/useAuth';
import { useToast } from '../hooks/useToast';

export default function EventDetailsPage() {
  const { id } = useParams();
  const location = useLocation();
  const { isAuthenticated } = useAuth();
  const { showToast } = useToast();

  const [event, setEvent] = useState(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');

  const [tickets, setTickets] = useState('1');
  const [bookingLoading, setBookingLoading] = useState(false);
  const [bookingError, setBookingError] = useState('');
  const [refreshError, setRefreshError] = useState('');
  const [confirmedBooking, setConfirmedBooking] = useState(null);
  const bookingInProgress = useRef(false);

  const loadEvent = useCallback(async () => {
    setLoading(true);
    setLoadError('');
    try {
      const fetched = await getEventById(id);
      setEvent(fetched);
    } catch (err) {
      setLoadError(extractApiError(err, 'Unable to load event details.'));
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    loadEvent();
  }, [loadEvent]);

  if (loading) {
    return <LoadingSpinner label="Loading event details..." />;
  }

  if (loadError || !event) {
    return (
      <div className="max-w-2xl mx-auto space-y-4">
        <div
          role="alert"
          className="rounded-2xl bg-rose-50 border border-rose-200 p-6 text-rose-800 text-sm"
        >
          {loadError || 'Event not found.'}
        </div>
        <Link
          to="/"
          className="inline-flex items-center gap-1.5 text-sm font-semibold text-indigo-600 hover:text-indigo-700"
        >
          <ArrowLeft className="w-4 h-4" />
          Back to Upcoming Events
        </Link>
      </div>
    );
  }

  const soldOut = event.availableSeats <= 0;
  const started = isEventPast(event.dateTime);
  const bookingDisabled = soldOut || started;

  const parsedTickets = Number(tickets);
  const isValidQty =
    Number.isInteger(parsedTickets) &&
    parsedTickets >= 1 &&
    parsedTickets <= Math.max(1, event.availableSeats);
  const totalPrice = isValidQty ? parsedTickets * Number(event.ticketPrice) : 0;

  const adjustQuantity = (delta) => {
    const current = Number.isInteger(parsedTickets) && parsedTickets >= 1 ? parsedTickets : 1;
    const next = Math.min(Math.max(1, current + delta), Math.max(1, event.availableSeats));
    setTickets(String(next));
    setBookingError('');
  };

  const handleBook = async (e) => {
    e.preventDefault();
    if (bookingInProgress.current || refreshError) return;
    setBookingError('');

    if (!Number.isInteger(parsedTickets) || parsedTickets < 1) {
      setBookingError('Please enter a whole number of tickets (at least 1).');
      return;
    }

    if (parsedTickets > event.availableSeats) {
      setBookingError(`Only ${event.availableSeats} seat(s) available.`);
      return;
    }

    bookingInProgress.current = true;
    setBookingLoading(true);
    try {
      let booking;
      try {
        booking = await bookEventTickets(id, parsedTickets);
      } catch (err) {
        setBookingError(extractApiError(err, 'Unable to complete booking.'));
        return;
      }

      setConfirmedBooking(booking);
      showToast('Tickets booked successfully!', 'success');
      setTickets('1');
      setRefreshError('');

      try {
        const refreshed = await getEventById(id);
        setEvent(refreshed);
      } catch {
        setRefreshError(
          'Booking confirmed, but seat availability could not be refreshed. Reload the page before booking again.'
        );
      }
    } finally {
      bookingInProgress.current = false;
      setBookingLoading(false);
    }
  };

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      <Link
        to="/"
        className="inline-flex items-center gap-1.5 text-sm font-semibold text-slate-600 hover:text-indigo-600"
      >
        <ArrowLeft className="w-4 h-4" />
        Back to Events
      </Link>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 bg-white rounded-2xl border border-slate-200 shadow-sm p-6 sm:p-8 space-y-6">
          <div className="flex flex-wrap items-center gap-2">
            <StatusBadge label={event.category} variant="CATEGORY" />
            <span className="text-xs font-mono text-slate-600 bg-slate-100 px-2.5 py-0.5 rounded">
              {event.eventCode}
            </span>
            {soldOut && <StatusBadge label="Sold Out" variant="SOLD_OUT" />}
            {started && <StatusBadge label="Event Started" variant="CANCELLED" />}
          </div>

          <div>
            <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900">{event.name}</h1>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2 border-t border-slate-100">
            <div className="flex items-start gap-3">
              <div className="w-10 h-10 rounded-xl bg-indigo-50 text-indigo-600 flex items-center justify-center shrink-0">
                <Calendar className="w-5 h-5" />
              </div>
              <div>
                <p className="text-xs font-medium text-slate-500">Date &amp; Time</p>
                <p className="text-sm font-semibold text-slate-900">
                  {formatDateTime(event.dateTime)}
                </p>
              </div>
            </div>

            <div className="flex items-start gap-3">
              <div className="w-10 h-10 rounded-xl bg-indigo-50 text-indigo-600 flex items-center justify-center shrink-0">
                <MapPin className="w-5 h-5" />
              </div>
              <div>
                <p className="text-xs font-medium text-slate-500">Venue</p>
                <p className="text-sm font-semibold text-slate-900">{event.venue}</p>
              </div>
            </div>

            <div className="flex items-start gap-3">
              <div className="w-10 h-10 rounded-xl bg-indigo-50 text-indigo-600 flex items-center justify-center shrink-0">
                <Ticket className="w-5 h-5" />
              </div>
              <div>
                <p className="text-xs font-medium text-slate-500">Availability</p>
                <p className="text-sm font-semibold text-slate-900">
                  {event.availableSeats} seats available
                </p>
              </div>
            </div>

            <div className="flex items-start gap-3">
              <div className="w-10 h-10 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center shrink-0 font-bold">
                ₹
              </div>
              <div>
                <p className="text-xs font-medium text-slate-500">Price per Ticket</p>
                <p className="text-sm font-semibold text-slate-900">
                  {formatCurrency(event.ticketPrice)}
                </p>
              </div>
            </div>
          </div>

          {confirmedBooking && (
            <div
              role="status"
              className="rounded-2xl bg-emerald-50 border border-emerald-200 p-5 flex items-start gap-3"
            >
              <CheckCircle2 className="w-6 h-6 text-emerald-600 shrink-0 mt-0.5" />
              <div className="space-y-1 text-sm text-emerald-900">
                <p className="font-bold">Booking Confirmed!</p>
                <p>
                  Reserved {confirmedBooking.tickets} ticket(s) for{' '}
                  <span className="font-semibold">
                    {formatCurrency(confirmedBooking.totalPrice)}
                  </span>
                  .
                </p>
                <Link
                  to="/bookings"
                  className="inline-block font-semibold text-emerald-700 underline mt-1"
                >
                  View in My Bookings
                </Link>
              </div>
            </div>
          )}

          {refreshError && (
            <div
              role="alert"
              className="rounded-xl bg-amber-50 border border-amber-200 px-4 py-3 text-sm text-amber-900"
            >
              {refreshError}
            </div>
          )}
        </div>

        <aside className="bg-white rounded-2xl border border-slate-200 shadow-sm p-6 h-fit space-y-5">
          <h2 className="text-lg font-bold text-slate-900">Reserve Your Seats</h2>

          {bookingError && (
            <div
              role="alert"
              className="rounded-xl bg-rose-50 border border-rose-200 px-3.5 py-2.5 text-sm text-rose-800"
            >
              {bookingError}
            </div>
          )}

          {!isAuthenticated ? (
            <div className="space-y-4">
              <p className="text-sm text-slate-600">
                Sign in to your EventHub account to book tickets for this event.
              </p>
              <Link
                to="/login"
                state={{ from: location }}
                className="block w-full text-center py-2.5 px-4 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-semibold text-sm shadow-sm"
              >
                Sign In to Book
              </Link>
            </div>
          ) : (
            <form onSubmit={handleBook} noValidate className="space-y-4">
              <div>
                <label
                  htmlFor="ticket-qty"
                  className="block text-sm font-medium text-slate-700 mb-1.5"
                >
                  Ticket Quantity
                </label>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    aria-label="Decrease tickets"
                    disabled={bookingDisabled || parsedTickets <= 1}
                    onClick={() => adjustQuantity(-1)}
                    className="p-2.5 rounded-xl border border-slate-300 text-slate-700 hover:bg-slate-50 disabled:opacity-40"
                  >
                    <Minus className="w-4 h-4" />
                  </button>
                  <input
                    id="ticket-qty"
                    type="number"
                    min="1"
                    max={Math.max(1, event.availableSeats)}
                    step="1"
                    disabled={bookingDisabled}
                    value={tickets}
                    onChange={(e) => {
                      setTickets(e.target.value);
                      setBookingError('');
                    }}
                    className="w-full text-center px-3 py-2 rounded-xl border border-slate-300 text-sm font-semibold focus:outline-none focus:ring-2 focus:ring-indigo-500 disabled:bg-slate-100"
                  />
                  <button
                    type="button"
                    aria-label="Increase tickets"
                    disabled={bookingDisabled || parsedTickets >= event.availableSeats}
                    onClick={() => adjustQuantity(1)}
                    className="p-2.5 rounded-xl border border-slate-300 text-slate-700 hover:bg-slate-50 disabled:opacity-40"
                  >
                    <Plus className="w-4 h-4" />
                  </button>
                </div>
              </div>

              <div className="rounded-xl bg-slate-50 border border-slate-200 p-4 space-y-2 text-sm">
                <div className="flex items-center justify-between text-slate-600">
                  <span>Price per ticket</span>
                  <span>{formatCurrency(event.ticketPrice)}</span>
                </div>
                <div className="flex items-center justify-between font-bold text-slate-900 text-base pt-2 border-t border-slate-200">
                  <span>Total Price</span>
                  <span data-testid="total-price">{formatCurrency(totalPrice)}</span>
                </div>
              </div>

              <button
                type="submit"
                disabled={bookingDisabled || bookingLoading || Boolean(refreshError)}
                className="w-full py-3 px-4 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-semibold text-sm shadow-sm disabled:bg-slate-300 disabled:text-slate-600 disabled:cursor-not-allowed"
              >
                {soldOut
                  ? 'Sold Out'
                  : started
                    ? 'Event Started'
                    : bookingLoading
                      ? 'Booking...'
                      : 'Book Tickets'}
              </button>
            </form>
          )}
        </aside>
      </div>
    </div>
  );
}
