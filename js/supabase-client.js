let capsApiBytes = 0;

function capsMeasuredFetch(input, init) {
  return fetch(input, init).then((res) => {
    const length = Number(res.headers.get('content-length'));
    if (length > 0) {
      capsApiBytes += length;
    } else {
      res.clone().blob().then((blob) => { capsApiBytes += blob.size; }).catch(() => {});
    }
    return res;
  });
}

const supabaseClient = window.supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
  global: { fetch: capsMeasuredFetch },
});
