const API = (process.env.NEXT_PUBLIC_API_URL || '').replace(/\/$/, '');

export const revalidate = 600;

export const GET = async () => {
  const res = await fetch(`${API}/api/seo/sitemap.xml`, { next: { revalidate } });
  if (!res.ok) throw new Error(`Backend answered ${res.status} for sitemap.xml`);
  return new Response(await res.text(), { headers: { 'Content-Type': 'application/xml; charset=utf-8' } });
};
