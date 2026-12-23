// Helpers that keep every school's data separate.

export function sameId(a, b) {
  if (!a || !b) return false;
  return String(a._id || a) === String(b._id || b);
}

/** Mongo filter fragment limiting a query to the signed-in user's school. */
export function tenantFilter(user) {
  return { institution: user.institution };
}
