// Placeholder for service-manual page images.
// The production system shows real Xerox service-manual pages here. They are copyrighted by Xerox,
// so the public demo serves a generated placeholder with the same URL shape instead.
export function GET(_req: Request, { params }: { params: { series: string; page: string } }) {
  const series = params.series.replace(/[^A-Za-z0-9]/g, '').slice(0, 12);
  const page = params.page.replace(/\.[a-z]+$/i, '').replace(/[^0-9]/g, '').slice(0, 5);
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="850" height="1100" viewBox="0 0 850 1100">
  <rect width="850" height="1100" fill="#f6f4ee"/>
  <rect x="40" y="40" width="770" height="1020" fill="none" stroke="#c9c4b5" stroke-width="2" stroke-dasharray="10 8"/>
  <text x="425" y="470" font-family="sans-serif" font-size="38" font-weight="700" fill="#555" text-anchor="middle">Service manual ${series}</text>
  <text x="425" y="530" font-family="sans-serif" font-size="30" fill="#555" text-anchor="middle">Page ${page}</text>
  <text x="425" y="610" font-family="sans-serif" font-size="20" fill="#888" text-anchor="middle">Not included in the public demo (Xerox copyright).</text>
  <text x="425" y="642" font-family="sans-serif" font-size="20" fill="#888" text-anchor="middle">The production system shows the real page here.</text>
</svg>`;
  return new Response(svg, { headers: { 'Content-Type': 'image/svg+xml', 'Cache-Control': 'public, max-age=86400' } });
}
