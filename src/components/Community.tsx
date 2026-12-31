import { useEffect, useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { apiFetch } from '../api';
import { getErrorMessage } from '../utils/errors';
import type { User, FestivalEvent } from '../types';

type Product = { title: string; image: string };
type Profile = {
  id: number;
  business_name: string;
  city: string;
  category_focus: string;
  logo: string;
  website: string;
  bio: string;
  products: Product[];
  review_state: string;
  make_in_india_pledge: number;
};
type MakerData = {
  maker: Profile;
  following: boolean;
  qr: string;
  appearances: (FestivalEvent & { attended: number; stall_number: string })[];
  reviews: { rating: number; comment: string; title: string }[];
};
type ProfileData = {
  activity: { applications: number; approvals: number };
  maker: Profile;
  followers: number;
  views: number;
  enquiries: { full_name: string; email: string; message: string }[];
};
type Collection = {
  makers: Profile[];
  saved: FestivalEvent[];
  suggested: (FestivalEvent & { following: number })[];
};
type Toast = (msg: string, type?: 'success' | 'error') => void;
const field = 'w-full rounded-xl border border-stone-300 bg-white px-3 py-2 text-sm';
const action = 'rounded-full bg-[#0D6956] px-4 py-2 text-sm font-bold text-white';
const panel = 'space-y-4 rounded-3xl border border-[#D4A037]/25 bg-white p-5 text-sm text-[#171933] shadow-sm';

export function MakerPage({
  id,
  user,
  login,
  toast,
}: {
  id: string;
  user: User | null;
  login: () => void;
  toast: Toast;
}) {
  const [data, setData] = useState<MakerData>();
  const [error, setError] = useState('');
  const [version, update] = useState(0);
  useEffect(() => {
    const controller = new AbortController();
    apiFetch<MakerData>('/api/v1/makers/' + id, { signal: controller.signal })
      .then(setData)
      .catch((e: unknown) => {
        if (!controller.signal.aborted) setError(getErrorMessage(e));
      });
    return () => controller.abort();
  }, [id, user?.id, version]);
  if (!data)
    return (
      <p className="p-32">
        {error || 'Loading maker…'} <Link to="/events">Festivals</Link>
      </p>
    );
  const { maker: m, appearances, qr, following, reviews } = data;
  const attended = appearances.filter((a) => a.attended);
  async function submit(path: string, body: object, method = 'PUT') {
    try {
      const result = await apiFetch<{ following?: boolean }>('/api/v1/makers/' + id + '/' + path, {
        method,
        body: JSON.stringify(body),
      });
      if (path === 'follow' && result.following !== undefined) {
        setData((d) => d && { ...d, following: result.following as boolean });
      }
      if (path === 'review') update((n) => n + 1);
      toast(path === 'enquiries' ? 'Enquiry sent' : 'Saved');
    } catch (e: unknown) {
      toast(getErrorMessage(e), 'error');
    }
  }
  return (
    <section className="min-h-screen bg-jali px-4 pb-20 pt-32">
      <div className="mx-auto max-w-4xl space-y-5">
        <Link to="/events" className="font-bold text-emerald-800">
          ← Festival directory
        </Link>
        <div className="flex flex-wrap items-center gap-6 rounded-3xl bg-[#171933] p-7 text-white">
          {m.logo && <img className="h-24 w-24 rounded-2xl object-cover" src={m.logo} alt="" />}
          <div className="min-w-44 flex-1 space-y-3">
            <span className="text-xs font-bold uppercase tracking-widest text-[#F4D06F]">
              {m.city} · {m.category_focus}
            </span>
            <h1 className="break-words font-serif-editorial text-4xl">{m.business_name}</h1>
            {m.review_state === 'VERIFIED' && (
              <p className="text-xs text-emerald-200">Profile reviewed by MelaMitra</p>
            )}
            <p className="whitespace-pre-wrap break-words text-sm">{m.bio}</p>
            <div className="flex flex-wrap items-center gap-3 text-sm">
              {m.website && (
                <a target="_blank" rel="noreferrer" href={m.website}>
                  Website ↗
                </a>
              )}
              {!user && <button onClick={login}>Sign in to follow</button>}
              {user?.role === 'CUSTOMER' && (
                <button className={action} onClick={() => submit('follow', { follow: !following })}>
                  {following ? 'Following · Unfollow' : 'Follow this maker'}
                </button>
              )}
            </div>
          </div>
          <a className="text-center text-xs" href={qr} download={'maker-' + id + '.png'}>
            <img src={qr} alt="Maker profile QR" className="mb-2 w-28 rounded-xl" />
            Save visiting QR
          </a>
        </div>
        {!!m.products.length && (
          <div className="grid gap-4 sm:grid-cols-3">
            {m.products.map((p, i) => (
              <article key={p.title + '-' + i} className={panel}>
                {p.image && (
                  <img
                    src={p.image}
                    loading="lazy"
                    alt={p.title}
                    className="aspect-square w-full rounded-xl object-cover"
                  />
                )}
                <b>{p.title}</b>
              </article>
            ))}
          </div>
        )}
        <section className={panel}>
          <h2 className="font-serif-editorial text-2xl font-bold">Exhibition portfolio</h2>
          {appearances.length === 0 && <p>New appearances will be listed here.</p>}
          {appearances.map((e) => (
            <div key={e.id} className="border-t border-stone-200 pt-3">
              {e.visibility === 'PUBLIC' ? (
                <Link className="font-bold text-emerald-800" to={'/events/' + e.slug}>
                  {e.title} ↗
                </Link>
              ) : (
                <b>{e.title}</b>
              )}
              <p>
                {e.city} · {e.start_date} – {e.end_date} · Stall {e.stall_number}
              </p>
            </div>
          ))}
        </section>
        {user?.role === 'CUSTOMER' && (
          <form
            className={panel}
            onSubmit={(e) => {
              e.preventDefault();
              const f = new FormData(e.currentTarget);
              submit('enquiries', { message: f.get('message') }, 'POST');
            }}
          >
            <label>
              Ask the maker a question. They will receive your name and email for replies.
              <textarea name="message" required maxLength={600} className={field} />
            </label>
            <button className={action}>Send enquiry</button>
          </form>
        )}
        <section className={panel}>
          <h2 className="font-serif-editorial text-2xl font-bold">Visitor reviews</h2>
          {reviews.map((r, i) => (
            <p key={i}>
              <b>
                {r.rating}/5 · {r.title}
              </b>{' '}
              {r.comment}
            </p>
          ))}
          {!reviews.length && <p>Visitors can leave a review after check-in.</p>}
          {!!attended.length && (
            <form
              className="space-y-2"
              onSubmit={(e) => {
                e.preventDefault();
                const f = new FormData(e.currentTarget);
                submit('review', {
                  eventId: Number(f.get('event')),
                  rating: Number(f.get('rating')),
                  comment: f.get('comment'),
                });
              }}
            >
              <select name="event" className={field}>
                {attended.map((a) => (
                  <option value={a.id} key={a.id}>
                    {a.title}
                  </option>
                ))}
              </select>
              <select name="rating" className={field}>
                {[5, 4, 3, 2, 1].map((n) => (
                  <option key={n} value={n}>
                    {n} / 5
                  </option>
                ))}
              </select>
              <textarea name="comment" className={field} placeholder="What stood out?" maxLength={500} />
              <button className={action}>Save review</button>
            </form>
          )}
        </section>
      </div>
    </section>
  );
}

function VendorProfile({ toast }: { toast: Toast }) {
  const [data, setData] = useState<ProfileData>();
  const [items, setItems] = useState<Product[]>([]);
  useEffect(() => {
    apiFetch<ProfileData>('/api/v1/profile')
      .then((d) => {
        setData(d);
        setItems(d.maker.products);
      })
      .catch((e: unknown) => toast(getErrorMessage(e), 'error'));
  }, []);
  if (!data) return null;
  const { maker: m, followers, views, enquiries } = data;
  async function save(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    try {
      const form = Object.fromEntries(new FormData(e.currentTarget));
      await apiFetch('/api/v1/profile', { method: 'PUT', body: JSON.stringify({ ...form, products: items }) });
      toast('Storefront updated');
      window.dispatchEvent(new Event('mm-profile'));
    } catch (e: unknown) {
      toast(getErrorMessage(e), 'error');
    }
  }
  return (
    <section className={panel}>
      <div className="flex flex-wrap justify-between gap-2">
        <h2 className="font-serif-editorial text-2xl font-bold">My storefront</h2>
        <Link className="font-bold text-emerald-800" to={'/makers/' + m.id}>
          View profile &amp; QR ↗
        </Link>
      </div>
      <p>
        {views} page requests · {followers} followers · {enquiries.length} enquiries
      </p>
      <p>
        {data.activity.applications} stall applications · {data.activity.approvals} approved
      </p>
      <details>
        <summary className="cursor-pointer font-bold">Brand story and products</summary>
        <form onSubmit={save} className="mt-4 grid gap-3 sm:grid-cols-2">
          <label>
            Brand
            <input name="businessName" defaultValue={m.business_name} required className={field} />
          </label>
          <label>
            Category
            <input name="category" defaultValue={m.category_focus} className={field} />
          </label>
          <label>
            Logo URL
            <input name="logo" type="url" defaultValue={m.logo || ''} className={field} />
          </label>
          <label>
            Website or social link
            <input name="website" type="url" defaultValue={m.website || ''} className={field} />
          </label>
          <label className="sm:col-span-2">
            Our story
            <textarea name="bio" maxLength={2000} defaultValue={m.bio || ''} className={field} />
          </label>
          {items.map((p, i) => (
            <div key={i} className="flex flex-wrap gap-2 sm:col-span-2 sm:flex-nowrap">
              {(['title', 'image'] as const).map((k) => (
                <input
                  key={k}
                  type={k === 'image' ? 'url' : 'text'}
                  required={k === 'title'}
                  value={p[k]}
                  className={field}
                  placeholder={k === 'image' ? 'Photo URL (https)' : 'Product name'}
                  onChange={(e) => setItems(items.map((v, j) => (j === i ? { ...v, [k]: e.target.value } : v)))}
                />
              ))}
              <button type="button" onClick={() => setItems(items.filter((_, j) => i !== j))}>
                Remove
              </button>
            </div>
          ))}
          <button
            type="button"
            disabled={items.length >= 12}
            onClick={() => setItems([...items, { title: '', image: '' }])}
          >
            + Add product
          </button>
          <button className={action}>Save storefront</button>
        </form>
      </details>
      {enquiries.map((q, i) => (
        <p key={i} className="border-t pt-3">
          <a className="font-bold text-emerald-800" href={'mailto:' + q.email}>
            {q.full_name} · Reply
          </a>{' '}
          {q.message}
        </p>
      ))}
    </section>
  );
}

export function CollectionPanel({ user, toast }: { user: User; toast: Toast }) {
  const [data, setData] = useState<Collection>();
  useEffect(() => {
    if (['VENDOR', 'CUSTOMER'].includes(user.role))
      apiFetch<Collection>('/api/v1/collection')
        .then(setData)
        .catch((e: unknown) => toast(getErrorMessage(e), 'error'));
  }, [user.id]);
  if (!data) return null;
  return (
    <>
      {user.role === 'VENDOR' && <VendorProfile toast={toast} />}
      <section className={panel}>
        {!!data.makers.length && (
          <div className="flex flex-wrap gap-3">
            <b>Following</b>
            {data.makers.map((m) => (
              <Link key={m.id} className="underline" to={'/makers/' + m.id}>
                {m.business_name}
              </Link>
            ))}
          </div>
        )}
        {!!data.saved.length && (
          <div className="flex flex-wrap gap-3">
            <b>Saved festivals</b>
            {data.saved.map((e) => (
              <Link className="underline" key={e.id} to={'/events/' + e.slug}>
                {e.title} · {e.status}
              </Link>
            ))}
          </div>
        )}
        <h2 className="font-serif-editorial text-2xl font-bold">Recommended for you</h2>
        {!data.suggested.length && (
          <p>
            {user.role === 'VENDOR'
              ? 'No new festivals with open stalls right now.'
              : 'No upcoming festivals right now.'}
          </p>
        )}
        <div className="grid gap-3 sm:grid-cols-2">
          {data.suggested.map((e) => (
            <Link className="rounded-xl bg-[#FBF6EC] p-3" to={'/events/' + e.slug} key={e.slug}>
              <b>{e.title}</b>
              <p>
                {e.city} · {e.start_date}
              </p>
              <span className="text-xs text-emerald-800">
                {e.following
                  ? 'A maker you follow'
                  : e.city === user.city
                    ? 'In your city'
                    : e.category === user.category_focus
                      ? 'Matches your category'
                      : e.category}
              </span>
            </Link>
          ))}
        </div>
      </section>
    </>
  );
}
