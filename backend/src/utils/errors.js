function mapSupabaseError(error) {
  if (!error) return "Unknown Supabase error";
  return error.message || JSON.stringify(error);
}

module.exports = { mapSupabaseError };
