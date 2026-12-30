// Binary STL Exporter (scaled to ~60mm max width, 5-8mm thickness, manifold Z-up)
// + Native Android Share via @capacitor/filesystem & @capacitor/share + Browser download fallback

import * as THREE from 'three';
import { STLExporter } from 'three/examples/jsm/exporters/STLExporter.js';
import { Capacitor, registerPlugin } from '@capacitor/core';
import { Filesystem, Directory } from '@capacitor/filesystem';
import { Share } from '@capacitor/share';
import { buildManifoldExtrudeGeometry } from './extrude3d.js';

const EmailStl = registerPlugin('EmailStl');

const TARGET_MAX_WIDTH_MM = 60;
const MIN_THICKNESS_MM = 5;
const MAX_THICKNESS_MM = 8;
const PARENT_EMAIL_STORAGE_KEY = 'ptp_parent_email';
const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/**
 * Generates a slicer-ready, Z-up, watertight binary STL ArrayBuffer/Uint8Array
 * scaled to ~60mm max XY dimension and 5mm-8mm thickness (resting flat at Z = 0).
 */
export function generateToySTL(grid, holes = [], leverValue = 1.0) {
  const clampedLever = Math.max(0, Math.min(1, leverValue));
  const thicknessMm = MIN_THICKNESS_MM + clampedLever * (MAX_THICKNESS_MM - MIN_THICKNESS_MM);

  // Build unit-depth manifold geometry in grid space [0..24]
  const built = buildManifoldExtrudeGeometry(grid, holes, 1.0, { useGridUV: false });
  if (!built) {
    throw new Error('Canvas is empty — paint something first!');
  }

  const geo = built.geometry;
  geo.computeBoundingBox();
  const bb = geo.boundingBox;
  const spanX = bb.max.x - bb.min.x;
  const spanY = bb.max.y - bb.min.y;
  const maxSpan = Math.max(spanX, spanY, 1);

  // Scale XY uniformly so widest dimension is 60mm (for tiny 1-2 cell doodles, cap cell size at 15mm)
  const mmPerCell = Math.min(TARGET_MAX_WIDTH_MM / maxSpan, 15);
  const cx = (bb.min.x + bb.max.x) * 0.5;
  const cy = (bb.min.y + bb.max.y) * 0.5;

  // Center XY around (0, 0), rest flat on Z = 0, scale to exact mm dimensions
  geo.translate(-cx, -cy, -bb.min.z);
  geo.scale(mmPerCell, mmPerCell, thicknessMm);
  geo.computeBoundingBox();

  const mesh = new THREE.Mesh(geo);
  mesh.updateMatrixWorld(true);

  const exporter = new STLExporter();
  const dataView = exporter.parse(mesh, { binary: true });
  const bytes = new Uint8Array(dataView.buffer, dataView.byteOffset, dataView.byteLength);

  const finalBox = geo.boundingBox;
  const dimensionsMm = {
    width: +(finalBox.max.x - finalBox.min.x).toFixed(2),
    depth: +(finalBox.max.y - finalBox.min.y).toFixed(2),
    height: +(finalBox.max.z - finalBox.min.z).toFixed(2),
  };

  geo.dispose();

  return {
    bytes,
    dimensionsMm,
    triangleCount: dataView.getUint32(80, true),
  };
}

function makeTimestamp() {
  const d = new Date();
  const pad = (n) => String(n).padStart(2, '0');
  return (
    `${d.getFullYear()}${pad(d.getMonth() + 1)}${pad(d.getDate())}_` +
    `${pad(d.getHours())}${pad(d.getMinutes())}${pad(d.getSeconds())}`
  );
}

function uint8ToBase64(bytes) {
  let binary = '';
  const chunkSize = 0x8000;
  for (let i = 0; i < bytes.length; i += chunkSize) {
    const chunk = bytes.subarray(i, i + chunkSize);
    binary += String.fromCharCode.apply(null, chunk);
  }
  return btoa(binary);
}

function getSavedParentEmail(explicitEmail) {
  if (typeof explicitEmail === 'string' && explicitEmail.trim()) {
    return explicitEmail.trim();
  }
  try {
    if (typeof localStorage !== 'undefined') {
      return (localStorage.getItem(PARENT_EMAIL_STORAGE_KEY) || '').trim();
    }
  } catch (_) {}
  return '';
}

/**
 * Exports the 3D toy STL and shares it via pre-filled Android Email intent (when Parent Email
 * is configured), falling back to native Android Share sheet or desktop browser download.
 */
export async function exportAndShareToy(grid, holes = [], leverValue = 1.0, options = {}) {
  const { bytes, dimensionsMm, triangleCount } = generateToySTL(grid, holes, leverValue);
  const filename = `paint2pop_${makeTimestamp()}.stl`;

  if (Capacitor.isNativePlatform()) {
    const base64Data = uint8ToBase64(bytes);
    const saved = await Filesystem.writeFile({
      path: filename,
      data: base64Data,
      directory: Directory.Cache,
    });

    const subject = 'Paint-to-Pop 3D Toy!';
    const body = `Here is a 3D toy (${dimensionsMm.width}mm \u00D7 ${dimensionsMm.depth}mm \u00D7 ${dimensionsMm.height}mm) ready to 3D print!`;
    const parentEmail = getSavedParentEmail(options.parentEmail);

    if (parentEmail && EMAIL_REGEX.test(parentEmail)) {
      try {
        await EmailStl.sendEmail({
          to: parentEmail,
          subject,
          body,
          filePath: filename,
        });

        return {
          mode: 'email-intent',
          filename,
          uri: saved.uri,
          dimensionsMm,
          triangleCount,
        };
      } catch (err) {
        console.warn('EmailStl plugin failed, falling back to Capacitor Share:', err);
      }
    }

    await Share.share({
      title: subject,
      text: body,
      files: [saved.uri],
      dialogTitle: options.dialogTitle || 'Send to Print!',
    });

    return {
      mode: 'capacitor-share',
      filename,
      uri: saved.uri,
      dimensionsMm,
      triangleCount,
    };
  }

  // Desktop / Browser fallback: standard .stl binary download
  const blob = new Blob([bytes], { type: 'application/octet-stream' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.style.display = 'none';
  document.body.appendChild(a);
  a.click();
  setTimeout(() => {
    URL.revokeObjectURL(url);
    a.remove();
  }, 1500);

  return {
    mode: 'browser-download',
    filename,
    dimensionsMm,
    triangleCount,
  };
}
