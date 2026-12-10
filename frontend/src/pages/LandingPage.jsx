import { useCallback, useEffect, useState } from 'react';
import { Search, SlidersHorizontal, RotateCcw, Sparkles } from 'lucide-react';
import EventCard from '../components/EventCard';
import Pagination from '../components/Pagination';
import LoadingSpinner from '../components/LoadingSpinner';
import EmptyState from '../components/EmptyState';
import { getUpcomingEvents, searchUpcomingEvents } from '../services/eventService';
import { EVENT_CATEGORIES, extractApiError } from '../utils/formatters';

const INITIAL_FILTERS = {
  name: '',
  venue: '',
  category: '',
  startDate: '',
  endDate: '',
  minPrice: '',
  maxPrice: '',
};

const hasActiveFilters = (filters) =>
  Object.values(filters).some((value) => String(value).trim() !== '');

export default function LandingPage() {
  const [events, setEvents] = useState([]);
  const [pagination, setPagination] = useState(null);
  const [page, setPage] = useState(1);
  const [draftFilters, setDraftFilters] = useState(INITIAL_FILTERS);
  const [appliedFilters, setAppliedFilters] = useState(INITIAL_FILTERS);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const fetchEvents = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const data = hasActiveFilters(appliedFilters)
        ? await searchUpcomingEvents({ ...appliedFilters, page, limit: 9 })
        : await getUpcomingEvents({ page, limit: 9 });
      setEvents(data.events || []);
      setPagination(data.pagination || null);
    } catch (err) {
      setError(extractApiError(err, 'Unable to load upcoming events.'));
      setEvents([]);
    } finally {
      setLoading(false);
    }
  }, [appliedFilters, page]);

  useEffect(() => {
    fetchEvents();
  }, [fetchEvents]);

  const handleFilterChange = (e) => {
    const { name, value } = e.target;
    setDraftFilters((prev) => ({ ...prev, [name]: value }));
  };

  const handleApplyFilters = (e) => {
    e.preventDefault();
    if (
      draftFilters.minPrice !== '' &&
      draftFilters.maxPrice !== '' &&
      Number(draftFilters.minPrice) > Number(draftFilters.maxPrice)
    ) {
      setError('Minimum price cannot be greater than maximum price.');
      return;
    }
    if (
      draftFilters.startDate &&
      draftFilters.endDate &&
      draftFilters.startDate > draftFilters.endDate
    ) {
      setError('Start date cannot be after end date.');
      return;
    }
    setPage(1);
    setAppliedFilters({ ...draftFilters });
  };

  const handleReset = () => {
    setDraftFilters(INITIAL_FILTERS);
    setAppliedFilters(INITIAL_FILTERS);
    setPage(1);
    setError('');
  };

  const handleQuickCategory = (category) => {
    const nextCategory = appliedFilters.category === category ? '' : category;
    const nextFilters = { ...draftFilters, category: nextCategory };
    setDraftFilters(nextFilters);
    setAppliedFilters(nextFilters);
    setPage(1);
  };

  return (
    <div className="space-y-8">
      <section className="rounded-3xl bg-gradient-to-br from-indigo-700 via-indigo-600 to-violet-700 text-white p-6 sm:p-10 shadow-lg">
        <div className="max-w-3xl">
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/15 text-indigo-50 text-xs font-semibold mb-4">
            <Sparkles className="w-3.5 h-3.5" />
            Live Experiences &amp; Instant Confirmation
          </span>
          <h1 className="text-3xl sm:text-4xl font-extrabold tracking-tight">
            Discover &amp; Book Unforgettable Events
          </h1>
          <p className="mt-3 text-indigo-100 text-sm sm:text-base max-w-2xl">
            Browse upcoming concerts, conferences, sports, and theatre shows with real-time seat
            availability and instant booking protection.
          </p>
        </div>

        <div className="mt-6 flex flex-wrap gap-2">
          {EVENT_CATEGORIES.map((cat) => {
            const active = appliedFilters.category === cat;
            return (
              <button
                key={cat}
                type="button"
                onClick={() => handleQuickCategory(cat)}
                className={`px-3.5 py-1.5 rounded-full text-xs font-semibold transition-colors ${
                  active
                    ? 'bg-white text-indigo-700 shadow-sm'
                    : 'bg-white/15 text-white hover:bg-white/25'
                }`}
              >
                {cat}
              </button>
            );
          })}
        </div>
      </section>

      <section className="bg-white rounded-2xl border border-slate-200 shadow-sm p-5 sm:p-6">
        <div className="flex items-center gap-2 mb-4 text-slate-900 font-semibold">
          <SlidersHorizontal className="w-4 h-4 text-indigo-600" />
          <h2>Search &amp; Filter Events</h2>
        </div>

        <form onSubmit={handleApplyFilters} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div>
              <label htmlFor="filter-name" className="block text-xs font-medium text-slate-600 mb-1">
                Event Name
              </label>
              <div className="relative">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
                <input
                  id="filter-name"
                  name="name"
                  type="text"
                  value={draftFilters.name}
                  onChange={handleFilterChange}
                  placeholder="Search event name..."
                  className="w-full pl-9 pr-3 py-2 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
                />
              </div>
            </div>

            <div>
              <label htmlFor="filter-venue" className="block text-xs font-medium text-slate-600 mb-1">
                Venue
              </label>
              <input
                id="filter-venue"
                name="venue"
                type="text"
                value={draftFilters.venue}
                onChange={handleFilterChange}
                placeholder="City, arena, or hall..."
                className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
              />
            </div>

            <div>
              <label
                htmlFor="filter-category"
                className="block text-xs font-medium text-slate-600 mb-1"
              >
                Category
              </label>
              <select
                id="filter-category"
                name="category"
                value={draftFilters.category}
                onChange={handleFilterChange}
                className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
              >
                <option value="">All Categories</option>
                {EVENT_CATEGORIES.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </select>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <div>
                <label
                  htmlFor="filter-min-price"
                  className="block text-xs font-medium text-slate-600 mb-1"
                >
                  Min Price (₹)
                </label>
                <input
                  id="filter-min-price"
                  name="minPrice"
                  type="number"
                  min="0"
                  step="0.01"
                  value={draftFilters.minPrice}
                  onChange={handleFilterChange}
                  placeholder="0"
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
                />
              </div>
              <div>
                <label
                  htmlFor="filter-max-price"
                  className="block text-xs font-medium text-slate-600 mb-1"
                >
                  Max Price (₹)
                </label>
                <input
                  id="filter-max-price"
                  name="maxPrice"
                  type="number"
                  min="0"
                  step="0.01"
                  value={draftFilters.maxPrice}
                  onChange={handleFilterChange}
                  placeholder="500"
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
                />
              </div>
            </div>
          </div>

          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 sm:max-w-md w-full">
              <div>
                <label
                  htmlFor="filter-start-date"
                  className="block text-xs font-medium text-slate-600 mb-1"
                >
                  Start Date
                </label>
                <input
                  id="filter-start-date"
                  name="startDate"
                  type="date"
                  value={draftFilters.startDate}
                  onChange={handleFilterChange}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
                />
              </div>
              <div>
                <label
                  htmlFor="filter-end-date"
                  className="block text-xs font-medium text-slate-600 mb-1"
                >
                  End Date
                </label>
                <input
                  id="filter-end-date"
                  name="endDate"
                  type="date"
                  value={draftFilters.endDate}
                  onChange={handleFilterChange}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
                />
              </div>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handleReset}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-sm font-medium border border-slate-300 text-slate-700 hover:bg-slate-50"
              >
                <RotateCcw className="w-4 h-4" />
                Reset
              </button>
              <button
                type="submit"
                className="inline-flex items-center gap-1.5 px-5 py-2 rounded-xl text-sm font-semibold bg-indigo-600 text-white hover:bg-indigo-700 shadow-sm"
              >
                Apply Filters
              </button>
            </div>
          </div>
        </form>
      </section>

      {error && (
        <div
          role="alert"
          className="rounded-xl bg-rose-50 border border-rose-200 px-4 py-3 text-sm text-rose-800"
        >
          {error}
        </div>
      )}

      <section className="space-y-5">
        <div className="flex items-center justify-between">
          <h2 className="text-xl font-bold text-slate-900">Upcoming Events</h2>
          {pagination && (
            <span className="text-sm text-slate-500">
              {pagination.total} event{pagination.total === 1 ? '' : 's'} available
            </span>
          )}
        </div>

        {loading ? (
          <LoadingSpinner label="Loading upcoming events..." />
        ) : events.length === 0 ? (
          <EmptyState
            title="No upcoming events match your criteria"
            description="Try clearing some filters or check back soon for newly announced events."
            action={
              hasActiveFilters(appliedFilters) ? (
                <button
                  type="button"
                  onClick={handleReset}
                  className="px-4 py-2 rounded-xl text-sm font-semibold bg-indigo-600 text-white hover:bg-indigo-700"
                >
                  Show All Upcoming Events
                </button>
              ) : null
            }
          />
        ) : (
          <>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {events.map((event) => (
                <EventCard key={event.id} event={event} />
              ))}
            </div>
            <Pagination pagination={pagination} onPageChange={setPage} />
          </>
        )}
      </section>
    </div>
  );
}
