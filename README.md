# Paint-to-Pop

A lightweight, **100% offline** Android tablet pre-CAD game built for kids using HTML5, CSS, vanilla ES-module JavaScript, locally bundled **Three.js + STLExporter**, **Vite**, and **Capacitor**.

- **Download Latest Android APK:** [GitHub Releases (`Paint-to-Pop-v1.0.0.apk`)](https://github.com/Tombeam/paint2pop/releases/latest)
- **Privacy Policy:** https://tombeam.github.io/paint-to-pop-privacy/

## 5 Progressive Pre-Lessons
1. **Paint**: Smooth single-finger painting on a chunky 24×24 grid with 1×1 / 2×2 brush, eraser, 6 bright color swatches, undo, and clear.
2. **Stamps**: Tap to stamp chunky Squares, Circles, and Triangles, plus a red **Bite** eraser stamp.
3. **Stars**: Tap glowing star dots in order to close a 2D loop; closing the loop fills the shape with a celebration chime and confetti.
4. **Pop It!**: Drag the giant vertical lever on the right to tilt the canvas into Three.js 3D and extrude the toy upward in real time. Single-finger drag orbits the 3D toy.
5. **Hole Punch**: Tap anywhere on the 3D toy to punch a clean circular through-hole for a keychain or tag.

## 3D Printing & "Send to Dad" Flow
- Uses Three.js `STLExporter` (binary STL) scaled to **~60mm max width** and **5mm–8mm thickness**, centered in XY and flat on `Z = 0`.
- Guaranteed **100% watertight, strictly 2-manifold** geometry from any 24×24 scribble (resolves diagonal checkerboard corners with a printable 45° bridge and validates punched holes via boundary clearance).
- **On Android (Capacitor)**: Writes `paint2pop_<timestamp>.stl` to `Directory.Cache` via `@capacitor/filesystem` and opens a pre-filled Android email intent (or native Android Share sheet via `@capacitor/share`).
- **On Desktop / Browser**: Automatically downloads the `.stl` file.

## Commands

```bash
# Development server (desktop/tablet testing)
npm run dev

# Verify STL manifoldness & dimensions across edge cases
npm run verify:stl

# Build 100% offline bundle into dist/
npm run build

# Sync web bundle into Capacitor Android project
npm run cap:sync

# Open Android project in Android Studio to build APK
npm run cap:open
```

To build a debug APK directly from the command line (requires Android SDK + JDK 17+):
```bash
npm run cap:sync
cd android
./gradlew assembleDebug
# Output APK: android/app/build/outputs/apk/debug/app-debug.apk
```
