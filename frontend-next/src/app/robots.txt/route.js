const API = (process.env.NEXT_PUBLIC_API_URL || '').replace(/\/$/, '');

export const revalidate = 600;

export const GET = async () => {
  const res = await fetch(`${API}/api/seo/robots.txt`, { next: { revalidate } });
  if (!res.ok) throw new Error(`Backend answered ${res.status} for robots.txt`);
  return new Response(await res.text(), { headers: { 'Content-Type': 'text/plain; charset=utf-8' } });
};
