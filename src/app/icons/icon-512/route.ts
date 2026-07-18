import { NextResponse } from "next/server";

export function GET() {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512">
  <rect width="512" height="512" rx="96" fill="#1a2332"/>
  <rect x="96" y="140" width="320" height="232" rx="24" fill="#0f1419" stroke="#3d9e6f" stroke-width="16"/>
  <circle cx="256" cy="256" r="56" fill="none" stroke="#3d9e6f" stroke-width="14"/>
  <text x="256" y="420" text-anchor="middle" fill="#e8eef7" font-family="Arial" font-size="48" font-weight="700">CBEP</text>
</svg>`;
  return new NextResponse(svg, {
    headers: { "Content-Type": "image/svg+xml", "Cache-Control": "public, max-age=86400" },
  });
}
