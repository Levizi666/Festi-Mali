import { useEffect, useRef } from 'react';
import L from 'leaflet';
import { BAMAKO_CENTER } from '../types/app';

export interface MapMarkerItem {
  id: string;
  lat: number;
  lng: number;
  title: string;
  subtitle?: string;
  kind: 'espace' | 'client' | 'demande';
  onSelect?: () => void;
}

interface BamakoMapProps {
  markers: MapMarkerItem[];
  center?: { lat: number; lng: number };
  zoom?: number;
  heightClass?: string;
  interactivePicker?: boolean;
  pickedCoords?: { lat: number; lng: number };
  onPickCoords?: (coords: { lat: number; lng: number }) => void;
}

function createPinIcon(kind: MapMarkerItem['kind'], label?: string) {
  const bg =
    kind === 'espace'
      ? '#7A1C33'
      : kind === 'demande'
      ? '#B45309'
      : '#1D4ED8';

  const html = label
    ? `<div style="background:${bg};color:#fff;font-weight:700;font-size:11px;padding:4px 8px;border-radius:999px;border:2px solid #fff;box-shadow:0 2px 6px rgba(0,0,0,.28);white-space:nowrap;">${escapeHtml(
        label
      )}</div>`
    : `<div style="width:16px;height:16px;background:${bg};border:3px solid #fff;border-radius:999px;box-shadow:0 2px 6px rgba(0,0,0,.35);"></div>`;

  return L.divIcon({
    className: '',
    html,
    iconSize: label ? [100, 26] : [16, 16],
    iconAnchor: label ? [50, 13] : [8, 8],
  });
}

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export function BamakoMap({
  markers,
  center = BAMAKO_CENTER,
  zoom = 12,
  heightClass = 'h-72',
  interactivePicker = false,
  pickedCoords,
  onPickCoords,
}: BamakoMapProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const layerGroupRef = useRef<L.LayerGroup | null>(null);
  const onPickRef = useRef(onPickCoords);
  onPickRef.current = onPickCoords;

  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;

    const map = L.map(containerRef.current, {
      center: [center.lat, center.lng],
      zoom,
      zoomControl: true,
    });

    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '&copy; OpenStreetMap',
      maxZoom: 19,
    }).addTo(map);

    const group = L.layerGroup().addTo(map);
    mapRef.current = map;
    layerGroupRef.current = group;

    if (interactivePicker) {
      map.on('click', (e: L.LeafletMouseEvent) => {
        onPickRef.current?.({
          lat: Number(e.latlng.lat.toFixed(6)),
          lng: Number(e.latlng.lng.toFixed(6)),
        });
      });
    }

    return () => {
      map.remove();
      mapRef.current = null;
      layerGroupRef.current = null;
    };
  }, [interactivePicker]);

  useEffect(() => {
    const map = mapRef.current;
    const group = layerGroupRef.current;
    if (!map || !group) return;

    group.clearLayers();

    for (const item of markers) {
      if (!Number.isFinite(item.lat) || !Number.isFinite(item.lng)) continue;
      const marker = L.marker([item.lat, item.lng], {
        icon: createPinIcon(item.kind, item.kind === 'espace' ? item.title : undefined),
      });

      const popupNode = document.createElement('div');
      popupNode.style.minWidth = '150px';
      popupNode.innerHTML = `<div style="font-weight:700;font-size:13px;color:#111827;">${escapeHtml(
        item.title
      )}</div>${
        item.subtitle
          ? `<div style="font-size:12px;color:#4B5563;margin-top:2px;">${escapeHtml(
              item.subtitle
            )}</div>`
          : ''
      }`;

      if (item.onSelect) {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.textContent = 'Ouvrir';
        btn.style.marginTop = '6px';
        btn.style.padding = '4px 10px';
        btn.style.background = '#7A1C33';
        btn.style.color = '#fff';
        btn.style.borderRadius = '6px';
        btn.style.fontSize = '12px';
        btn.style.fontWeight = '600';
        btn.style.cursor = 'pointer';
        btn.onclick = () => item.onSelect?.();
        popupNode.appendChild(btn);
      }

      marker.bindPopup(popupNode);
      marker.addTo(group);
    }

    if (pickedCoords) {
      L.marker([pickedCoords.lat, pickedCoords.lng], {
        icon: createPinIcon('espace'),
      }).addTo(group);
    }
  }, [markers, pickedCoords]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    if (pickedCoords) {
      map.setView([pickedCoords.lat, pickedCoords.lng], Math.max(map.getZoom(), 14));
    }
  }, [pickedCoords?.lat, pickedCoords?.lng]);

  return (
    <div
      ref={containerRef}
      className={`w-full ${heightClass} rounded-xl overflow-hidden border border-gray-200 bg-gray-100`}
    />
  );
}
