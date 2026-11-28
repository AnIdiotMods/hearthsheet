// Pictures stored in IndexedDB (campaign maps, tokens, art, the cookie), shown through object URLs.
import { useEffect, useState } from 'react';
import * as db from '../store/db';
import type { StoredImage } from '../model/campaign';

const urls = new Map<string, Promise<string | null>>();

export function imageUrl(id: string): Promise<string | null> {
  let p = urls.get(id);
  if (!p) {
    p = db.getImage(id).then((img) => (img ? URL.createObjectURL(new Blob([img.data], { type: img.type })) : null)).catch(() => null);
    urls.set(id, p);
  }
  return p;
}

/** Forget a cached picture (after it is replaced or deleted). */
export function forgetImage(id: string) {
  const p = urls.get(id);
  urls.delete(id);
  void p?.then((u) => { if (u) URL.revokeObjectURL(u); });
}

export function useImageUrl(id?: string): string | null {
  const [url, setUrl] = useState<string | null>(null);
  useEffect(() => {
    let live = true;
    setUrl(null);
    if (id) void imageUrl(id).then((u) => { if (live) setUrl(u); });
    return () => { live = false; };
  }, [id]);
  return url;
}

export function Img({ id, alt, className, style }: { id?: string; alt: string; className?: string; style?: React.CSSProperties }) {
  const url = useImageUrl(id);
  return url ? <img src={url} alt={alt} className={className} style={style} draggable={false} /> : null;
}

/** Ask for pictures, save them, and return them. */
export async function addImages(multiple = true): Promise<StoredImage[]> {
  const imgs = await db.readImages(multiple);
  for (const img of imgs) await db.putImage(img);
  return imgs;
}

/** Natural size of a stored picture. */
export async function imageSize(id: string): Promise<{ w: number; h: number } | null> {
  const url = await imageUrl(id);
  if (!url) return null;
  return new Promise((resolve) => {
    const i = new Image();
    i.onload = () => resolve({ w: i.naturalWidth, h: i.naturalHeight });
    i.onerror = () => resolve(null);
    i.src = url;
  });
}
