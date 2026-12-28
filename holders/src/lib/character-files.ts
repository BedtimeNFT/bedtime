import * as THREE from "three";
import { GLTFExporter } from "three/addons/exporters/GLTFExporter.js";
import { GLTFLoader, type GLTF } from "three/addons/loaders/GLTFLoader.js";

import { rebindSkinnedTree } from "@/lib/assemble";

export async function loadGlb(url: string, signal: AbortSignal): Promise<GLTF> {
  const response = await fetch(url, { signal });
  if (!response.ok) {
    throw new Error(`HTTP ${response.status}`);
  }
  const buffer = await response.arrayBuffer();
  return new GLTFLoader().parseAsync(buffer, "");
}

export async function exportCharacterGlb(root: THREE.Object3D, clips: THREE.AnimationClip[]) {
  const clone = root.clone(true);
  rebindSkinnedTree(clone);
  const scene = new THREE.Scene();
  scene.name = "UltraKingdomsCharacter";
  scene.add(clone);
  const exporter = new GLTFExporter();
  const result = await exporter.parseAsync(scene, {
    binary: true,
    animations: clips,
    onlyVisible: true,
  });
  return toArrayBuffer(result);
}

function toArrayBuffer(result: unknown) {
  if (result instanceof ArrayBuffer) {
    const copy = new ArrayBuffer(result.byteLength);
    new Uint8Array(copy).set(new Uint8Array(result));
    return copy;
  }
  if (ArrayBuffer.isView(result)) {
    const view = new Uint8Array(result.buffer, result.byteOffset, result.byteLength);
    const copy = new ArrayBuffer(view.byteLength);
    new Uint8Array(copy).set(view);
    return copy;
  }
  throw new Error("The model export did not return a GLB.");
}

export async function captureTransparentPng(
  gl: THREE.WebGLRenderer,
  scene: THREE.Scene,
  camera: THREE.Camera,
) {
  const sourceWidth = gl.domElement.width;
  const sourceHeight = gl.domElement.height;
  const scale = Math.min(1, 1600 / Math.max(sourceWidth, sourceHeight, 1));
  const width = Math.max(1, Math.round(sourceWidth * scale));
  const height = Math.max(1, Math.round(sourceHeight * scale));
  const previousTarget = gl.getRenderTarget();
  const previousBackground = scene.background;
  const previousAlpha = gl.getClearAlpha();
  const previousColor = gl.getClearColor(new THREE.Color());
  const previousAutoClear = gl.autoClear;
  const target = new THREE.WebGLRenderTarget(width, height, {
    format: THREE.RGBAFormat,
    type: THREE.UnsignedByteType,
    colorSpace: THREE.SRGBColorSpace,
    depthBuffer: true,
  });

  try {
    scene.background = null;
    gl.setRenderTarget(target);
    gl.setClearColor(0x000000, 0);
    gl.autoClear = true;
    gl.clear(true, true, true);
    gl.render(scene, camera);
    const pixels = new Uint8Array(width * height * 4);
    gl.readRenderTargetPixels(target, 0, 0, width, height, pixels);
    return await pixelsToPng(pixels, width, height);
  } finally {
    scene.background = previousBackground;
    gl.setRenderTarget(previousTarget);
    gl.setClearColor(previousColor, previousAlpha);
    gl.autoClear = previousAutoClear;
    target.dispose();
  }
}

function pixelsToPng(pixels: Uint8Array, width: number, height: number) {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const context = canvas.getContext("2d");
  if (!context) throw new Error("Could not open a canvas to save the picture.");
  const image = context.createImageData(width, height);
  const row = width * 4;
  for (let y = 0; y < height; y += 1) {
    const source = (height - 1 - y) * row;
    image.data.set(pixels.subarray(source, source + row), y * row);
  }
  context.putImageData(image, 0, 0);
  return new Promise<Blob>((resolve, reject) => {
    canvas.toBlob((blob) => {
      if (blob) resolve(blob);
      else reject(new Error("Could not save the picture."));
    }, "image/png");
  });
}

