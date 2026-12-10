import { Link } from 'react-router-dom';
import { Calendar, MapPin, Ticket, ArrowRight } from 'lucide-react';
import StatusBadge from './StatusBadge';
import { formatCurrency, formatDateTime, isEventPast } from '../utils/formatters';

export default function EventCard({ event }) {
  const soldOut = event.availableSeats <= 0;
  const started = isEventPast(event.dateTime);

  const seatVariant = soldOut ? 'SOLD_OUT' : event.availableSeats <= 10 ? 'LOW' : 'AVAILABLE';
  const seatLabel = soldOut ? 'Sold Out' : `${event.availableSeats} seats left`;

  return (
    <article className="bg-white rounded-2xl border border-slate-200 shadow-sm hover:shadow-md transition-shadow flex flex-col justify-between overflow-hidden">
      <div className="p-5 sm:p-6">
        <div className="flex items-center justify-between gap-2 mb-3">
          <StatusBadge label={event.category} variant="CATEGORY" />
          <span className="text-xs font-mono text-slate-500 bg-slate-100 px-2 py-0.5 rounded">
            {event.eventCode}
          </span>
        </div>

        <h3 className="text-lg font-bold text-slate-900 line-clamp-2">{event.name}</h3>

        <div className="mt-4 space-y-2 text-sm text-slate-600">
          <div className="flex items-center gap-2">
            <Calendar className="w-4 h-4 text-indigo-500 shrink-0" />
            <span>{formatDateTime(event.dateTime)}</span>
          </div>
          <div className="flex items-center gap-2">
            <MapPin className="w-4 h-4 text-indigo-500 shrink-0" />
            <span className="truncate">{event.venue}</span>
          </div>
          <div className="flex items-center gap-2">
            <Ticket className="w-4 h-4 text-indigo-500 shrink-0" />
            <StatusBadge label={seatLabel} variant={seatVariant} />
          </div>
        </div>
      </div>

      <div className="px-5 sm:px-6 py-4 bg-slate-50 border-t border-slate-100 flex items-center justify-between gap-3">
        <div>
          <span className="block text-xs text-slate-500">Ticket Price</span>
          <span className="text-lg font-bold text-slate-900">
            {formatCurrency(event.ticketPrice)}
          </span>
        </div>

        <Link
          to={`/events/${event.id}`}
          className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-sm font-semibold transition-colors ${
            soldOut || started
              ? 'bg-slate-200 text-slate-700 hover:bg-slate-300'
              : 'bg-indigo-600 text-white hover:bg-indigo-700 shadow-sm'
          }`}
        >
          {soldOut ? 'View Details' : started ? 'Ended' : 'Book Tickets'}
          <ArrowRight className="w-4 h-4" />
        </Link>
      </div>
    </article>
  );
}
