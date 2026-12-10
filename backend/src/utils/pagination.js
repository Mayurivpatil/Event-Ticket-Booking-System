/**
 * Builds standardized pagination metadata for list responses.
 * @param {number} page
 * @param {number} limit
 * @param {number} total
 */
const buildPaginationMeta = (page, limit, total) => ({
  page,
  limit,
  total,
  totalPages: Math.max(1, Math.ceil(total / limit)),
});

module.exports = { buildPaginationMeta };
