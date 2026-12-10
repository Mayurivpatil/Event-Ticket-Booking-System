import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Calendar, MapPin, Ticket, XCircle } from 'lucide-react';
import LoadingSpinner from '../components/LoadingSpinner';
import EmptyState from '../components/EmptyState';
import StatusBadge from '../components/StatusBadge';
import Pagination from '../components/Pagination';
import ConfirmDialog from '../components/ConfirmDialog';
import { cancelBooking, getMyBookings } from '../services/bookingService';
import { extractApiError, formatCurrency, formatDateTime, isEventPast } from '../utils/formatters';
import { useToast } from '../hooks/useToast';

export default function MyBookingsPage() {
  const [bookings, setBookings] = useState([]);
  const [pagination, setPagination] = useState(null);
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [cancelTarget, setCancelTarget] = useState(null);
  const [cancelling, setCancelling] = useState(false);

  const { showToast } = useToast();

  const fetchBookings = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const data = await getMyBookings({ page, limit: 10 });
      setBookings(data.bookings || []);
      setPagination(data.pagination || null);
    } catch (err) {
      setError(extractApiError(err, 'Failed to load your bookings.'));
    } finally {
      setLoading(false);
    }
  }, [page]);

  useEffect(() => {
    fetchBookings();
  }, [fetchBookings]);

  const handleConfirmCancel = async () => {
    if (!cancelTarget) return;
    setCancelling(true);
    setError('');
    try {
      await cancelBooking(cancelTarget.id);
      showToast('Booking cancelled and seats restored.', 'success');
      setCancelTarget(null);
      await fetchBookings();
    } catch (err) {
      setError(extractApiError(err, 'Failed to cancel booking.'));
      setCancelTarget(null);
    } finally {
      setCancelling(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">My Bookings</h1>
          <p className="text-sm text-slate-500">
            Track your confirmed tickets and manage cancellations before an event starts.
          </p>
        </div>
        <Link
          to="/"
          className="inline-flex items-center justify-center px-4 py-2 rounded-xl text-sm font-semibold bg-indigo-600 text-white hover:bg-indigo-700 shadow-sm"
        >
          Browse More Events
        </Link>
      </div>

      {error && (
        <div
          role="alert"
          className="rounded-xl bg-rose-50 border border-rose-200 px-4 py-3 text-sm text-rose-800"
        >
          {error}
        </div>
      )}

      {loading ? (
        <LoadingSpinner label="Loading your bookings..." />
      ) : bookings.length === 0 ? (
        <EmptyState
          title="No bookings yet"
          description="You haven't booked any tickets yet. Explore upcoming events to reserve your seats."
          action={
            <Link
              to="/"
              className="inline-block px-4 py-2 rounded-xl text-sm font-semibold bg-indigo-600 text-white hover:bg-indigo-700"
            >
              Explore Events
            </Link>
          }
        />
      ) : (
        <>
          <div className="space-y-4">
            {bookings.map((booking) => {
              const event = booking.event || {};
              const canCancel =
                booking.status === 'CONFIRMED' && !isEventPast(event.dateTime);

              return (
                <article
                  key={booking.id}
                  className="bg-white rounded-2xl border border-slate-200 shadow-sm p-5 sm:p-6 flex flex-col md:flex-row md:items-center justify-between gap-5"
                >
                  <div className="space-y-2.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <StatusBadge label={booking.status} variant={booking.status} />
                      {event.eventCode && (
                        <span className="text-xs font-mono text-slate-500 bg-slate-100 px-2 py-0.5 rounded">
                          {event.eventCode}
                        </span>
                      )}
                      <span className="text-xs text-slate-400">
                        Booked {formatDateTime(booking.bookedAt)}
                      </span>
                    </div>

                    <h2 className="text-lg font-bold text-slate-900">
                      <Link to={`/events/${event.id}`} className="hover:text-indigo-600">
                        {event.name || `Event #${booking.eventId}`}
                      </Link>
                    </h2>

                    <div className="flex flex-wrap gap-x-5 gap-y-1.5 text-sm text-slate-600">
                      <span className="inline-flex items-center gap-1.5">
                        <Calendar className="w-4 h-4 text-indigo-500" />
                        {formatDateTime(event.dateTime)}
                      </span>
                      {event.venue && (
                        <span className="inline-flex items-center gap-1.5">
                          <MapPin className="w-4 h-4 text-indigo-500" />
                          {event.venue}
                        </span>
                      )}
                      <span className="inline-flex items-center gap-1.5">
                        <Ticket className="w-4 h-4 text-indigo-500" />
                        {booking.tickets} ticket{booking.tickets === 1 ? '' : 's'}
                      </span>
                    </div>
                  </div>

                  <div className="flex flex-row md:flex-col items-center md:items-end justify-between gap-3 pt-3 md:pt-0 border-t md:border-t-0 border-slate-100 shrink-0">
                    <div className="text-left md:text-right">
                      <span className="block text-xs text-slate-500">Total Paid</span>
                      <span className="text-xl font-bold text-slate-900">
                        {formatCurrency(booking.totalPrice)}
                      </span>
                    </div>

                    {canCancel ? (
                      <button
                        type="button"
                        onClick={() => setCancelTarget(booking)}
                        className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-sm font-semibold border border-rose-200 text-rose-700 bg-rose-50 hover:bg-rose-100"
                      >
                        <XCircle className="w-4 h-4" />
                        Cancel Booking
                      </button>
                    ) : (
                      <span className="text-xs font-medium text-slate-400">
                        {booking.status === 'CANCELLED'
                          ? 'Cancelled'
                          : 'Event already started'}
                      </span>
                    )}
                  </div>
                </article>
              );
            })}
          </div>

          <Pagination pagination={pagination} onPageChange={setPage} />
        </>
      )}

      <ConfirmDialog
        open={Boolean(cancelTarget)}
        title="Cancel Booking"
        message={`Are you sure you want to cancel your ${cancelTarget?.tickets || ''} ticket(s) for "${
          cancelTarget?.event?.name || 'this event'
        }"? Seats will be released immediately.`}
        confirmLabel="Confirm Cancellation"
        cancelLabel="Keep Booking"
        loading={cancelling}
        onConfirm={handleConfirmCancel}
        onCancel={() => setCancelTarget(null)}
      />
    </div>
  );
}
