import { multiplyQuaternions, normalizeQuaternion, quaternionFromFaceNormalToDown, type Quaternion } from '../core/quaternion';
import type { FaceResult } from './bounds.worker';
import { scaleSuggestions } from '../core/geometry';
import {
  forwardRef,
  useCallback,
  useEffect,
  useImperativeHandle,
  useRef,
  useState,
  type DragEvent,
} from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import {
  AlertTriangle,
  Box,
  ChevronDown,
  ChevronUp,
  Compass,
  Loader2,
  RotateCcw,
  Scissors,
  Upload,
  X,
} from 'lucide-react';
import { BUILD_PLATE_MM, type GeometryMetrics } from '../core/geometry';
import { formatCurrency } from '../core/pricing';
import type { Currency } from '../core/schemas';
import type { ParsedStlMesh } from '../core/stl-parser';
import type { Messages } from '../i18n/messages';
import type { OrientationId } from './auto-orient';

export type CameraViewPreset = 'iso' | 'top' | 'front' | 'side';

export interface SnapshotCaptureOptions {
  maxWidth: number;
  maxHeight: number;
  quality: number;
  /** Optional clean isometric framing before capture (restored immediately afterwards). */
  cleanIso?: boolean;
}

export interface StlViewerHandle {
  /**
   * Synchronously renders a clean frame (Z-Slice and 3D dimension overlays temporarily disabled)
   * and returns a compact JPEG data URL (`data:image/jpeg;base64,...`), or null if WebGL is unavailable.
   */
  captureCleanSnapshot: (options?: SnapshotCaptureOptions) => string | null;
}

interface StlViewerProps {
  mesh: ParsedStlMesh | null;
  metrics: GeometryMetrics | null;
  scaleFactor: number;
  originalMesh: ParsedStlMesh | null;
  rotation: Quaternion;
  onFaceApplied: (result: Extract<FaceResult,{mesh:ParsedStlMesh}>) => void;
  onResetOrientation: () => void;
  plates: {id:string;name:string}[];
  plateIndex: number;
  onPlateChange: (index:number) => void;
  partTitle: string;
  sourceIndexLabel: string;
  isCustomUpload: boolean;
  customFileType?: 'stl' | '3mf';
  showOverhangs: boolean;
  onToggleOverhangs: () => void;
  supportFactorCents: number;
  currency: Currency;
  isLoading: boolean;
  errorMessage: string | null;
  onDismissError: () => void;
  onDropFile: (file: File) => void;
  onApplyScaleFactor: (factor: number) => void;
  // Auto-orientation toolbar integration
  activeOrientation: OrientationId | 'manual';
  hasAutoOrientSavings: boolean;
  isEvaluatingOrient: boolean;
  onRequestAutoOrient: () => void;
  onWebglAvailabilityChange?: (available: boolean) => void;
  messages: Messages;
}

const BASE_COLOR_RGB: readonly [number, number, number] = [36, 66, 102];
const OVERHANG_COLOR_RGB: readonly [number, number, number] = [234, 88, 12]; // #EA580C

const _camPosTarget = new THREE.Vector3();
const _orbitTarget = new THREE.Vector3();
const _projVec = new THREE.Vector3();

function detectSoftwareWebGL(): boolean {
  try {
    const probeCanvas = document.createElement('canvas');
    const gl = probeCanvas.getContext('webgl2') || probeCanvas.getContext('webgl');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param) ?? '');
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return true;
  }
}

function fillVertexColors(
  colors: Uint8Array,
  overhangMask: Uint8Array,
  triangleCount: number,
  showOverhangs: boolean,
): void {
  const [br, bg, bb] = BASE_COLOR_RGB;
  const [or, og, ob] = OVERHANG_COLOR_RGB;

  for (let t = 0; t < triangleCount; t++) {
    const isOverhang = showOverhangs && overhangMask[t] === 1;
    const r = isOverhang ? or : br;
    const g = isOverhang ? og : bg;
    const b = isOverhang ? ob : bb;
    const offset = t * 9;
    colors[offset] = r;
    colors[offset + 1] = g;
    colors[offset + 2] = b;
    colors[offset + 3] = r;
    colors[offset + 4] = g;
    colors[offset + 5] = b;
    colors[offset + 6] = r;
    colors[offset + 7] = g;
    colors[offset + 8] = b;
  }
}

function createBuildPlateGroup(): {
  group: THREE.Group;
  borderMaterial: THREE.LineBasicMaterial;
  dispose: () => void;
} {
  const group = new THREE.Group();
  const plateSize = BUILD_PLATE_MM.x; // 220 mm
  const half = plateSize / 2;

  const plateGeom = new THREE.PlaneGeometry(plateSize, plateSize);
  plateGeom.rotateX(-Math.PI / 2);
  const plateMat = new THREE.MeshStandardMaterial({
    color: 0xeaf0f6,
    roughness: 0.92,
    metalness: 0.0,
    polygonOffset: true,
    polygonOffsetFactor: 2,
    polygonOffsetUnits: 2,
  });
  const plateMesh = new THREE.Mesh(plateGeom, plateMat);
  plateMesh.receiveShadow = true;
  plateMesh.position.y = -0.05;
  group.add(plateMesh);

  // 220 x 220 mm technical grid (22 divisions => 10 mm squares)
  const gridHelper = new THREE.GridHelper(plateSize, 22, 0x94a3b8, 0xcbd5e1);
  gridHelper.position.y = 0;
  const gridMaterials = Array.isArray(gridHelper.material)
    ? gridHelper.material
    : [gridHelper.material];
  for (const mat of gridMaterials) {
    mat.transparent = true;
    mat.opacity = 0.72;
  }
  group.add(gridHelper);

  const borderPoints = [
    new THREE.Vector3(-half, 0.03, -half),
    new THREE.Vector3(half, 0.03, -half),
    new THREE.Vector3(half, 0.03, half),
    new THREE.Vector3(-half, 0.03, half),
    new THREE.Vector3(-half, 0.03, -half),
  ];
  const borderGeom = new THREE.BufferGeometry().setFromPoints(borderPoints);
  const borderMaterial = new THREE.LineBasicMaterial({ color: 0x94a3b8 });
  const borderLine = new THREE.Line(borderGeom, borderMaterial);
  group.add(borderLine);

  return {
    group,
    borderMaterial,
    dispose: () => {
      plateGeom.dispose();
      plateMat.dispose();
      gridHelper.geometry.dispose();
      for (const mat of gridMaterials) {
        mat.dispose();
      }
      borderGeom.dispose();
      borderMaterial.dispose();
    },
  };
}

interface DimensionAnchors {
  xAnchor: THREE.Vector3;
  yAnchor: THREE.Vector3;
  zAnchor: THREE.Vector3;
}

interface SceneHandles {
  renderer: THREE.WebGLRenderer;
  scene: THREE.Scene;
  camera: THREE.PerspectiveCamera;
  controls: OrbitControls;
  partRoot: THREE.Group;
  borderMaterial: THREE.LineBasicMaterial;
  clipPlane: THREE.Plane;
  currentMesh: THREE.Mesh<THREE.BufferGeometry, THREE.MeshStandardMaterial> | null;
  currentEdges: THREE.LineSegments<THREE.EdgesGeometry, THREE.LineBasicMaterial> | null;
  currentBBox: THREE.LineSegments<THREE.EdgesGeometry, THREE.LineBasicMaterial> | null;
  dimensionAnchors: DimensionAnchors | null;
  colorBuffer: Uint8Array | null;
  fitDistance: number;
  partHeightMm: number;
  defaultCamPos: THREE.Vector3;
  defaultTarget: THREE.Vector3;
  goalCamPos: THREE.Vector3;
  goalTarget: THREE.Vector3;
  transitioning: boolean;
  requestRender: () => void;
  setCameraPreset: (preset: CameraViewPreset, instant: boolean) => void;
  syncDimensionLabels: () => void;
  disposeCurrentPart: () => void;
}

export const StlViewer = forwardRef<StlViewerHandle, StlViewerProps>(function StlViewer(
  {
    mesh,
    metrics,
    scaleFactor,
    originalMesh, rotation, onFaceApplied, onResetOrientation,
    plates, plateIndex, onPlateChange,
    partTitle,
    sourceIndexLabel,
    isCustomUpload,
    customFileType = 'stl',
    showOverhangs,
    onToggleOverhangs,
    supportFactorCents,
    currency,
    isLoading,
    errorMessage,
    onDismissError,
    onDropFile,
    onApplyScaleFactor,
    activeOrientation,
    hasAutoOrientSavings,
    isEvaluatingOrient,
    onRequestAutoOrient,
    onWebglAvailabilityChange,
    messages,
  },
  ref,
) {
  const canvasHostRef = useRef<HTMLDivElement | null>(null);
  const handlesRef = useRef<SceneHandles | null>(null);
  const showOverhangsRef = useRef(showOverhangs);

  // CAD inspection controls (3D Dimensions OFF by default per V2.2 cleanliness audit)
  const [showDimensions, setShowDimensions] = useState(false);
  const [zSlicePercent, setZSlicePercent] = useState(100);
  const [activeView, setActiveView] = useState<CameraViewPreset>('iso');
  const [mobileInspectionOpen, setMobileInspectionOpen] = useState(false);

  const showDimensionsRef = useRef(showDimensions);
  const zSlicePercentRef = useRef(zSlicePercent);
  showOverhangsRef.current = showOverhangs;
  showDimensionsRef.current = showDimensions;
  zSlicePercentRef.current = zSlicePercent;

  // Direct DOM refs for 3D dimension labels (zero React re-renders during orbit)
  const dimXLabelRef = useRef<HTMLDivElement | null>(null);
  const dimYLabelRef = useRef<HTMLDivElement | null>(null);
  const dimZLabelRef = useRef<HTMLDivElement | null>(null);

  const [isDragging, setIsDragging] = useState(false);
  const [webglUnavailable, setWebglUnavailable] = useState(false);

  // Reset Z-Slice to 100% whenever a new part is loaded or re-oriented
  useEffect(() => {
    setZSlicePercent(100);
    setActiveView('iso');
  }, [mesh, scaleFactor]);

  // Apply clipping plane & DoubleSide ONLY while Z-Slice < 100%
  const applySliceToMaterials = useCallback((handles: SceneHandles, slicePct: number) => {
    const meshObj = handles.currentMesh;
    const edgesObj = handles.currentEdges;
    if (!meshObj) return;

    if (slicePct < 100) {
      const clampedPct = Math.max(5, Math.min(99.5, slicePct));
      const cutY = Math.max(0.2, (handles.partHeightMm * clampedPct) / 100) + 0.02;
      handles.clipPlane.constant = cutY;
      meshObj.material.clippingPlanes = [handles.clipPlane];
      if (meshObj.material.side !== THREE.DoubleSide) {
        meshObj.material.side = THREE.DoubleSide;
        meshObj.material.needsUpdate = true;
      }
      if (edgesObj) {
        edgesObj.material.clippingPlanes = [handles.clipPlane];
      }
    } else {
      meshObj.material.clippingPlanes = [];
      if (meshObj.material.side !== THREE.FrontSide) {
        meshObj.material.side = THREE.FrontSide;
        meshObj.material.needsUpdate = true;
      }
      if (edgesObj) {
        edgesObj.material.clippingPlanes = [];
      }
    }
  }, []);

  // Expose synchronous clean snapshot capture (Z-Slice & 3D Dimensions temporarily disabled)
  useImperativeHandle(
    ref,
    () => ({
      captureCleanSnapshot: (options?: SnapshotCaptureOptions) => {
        const handles = handlesRef.current;
        if (!handles || webglUnavailable || !handles.currentMesh) {
          return null;
        }
        const maxWidth = options?.maxWidth ?? 512;
        const maxHeight = options?.maxHeight ?? 384;
        const quality = options?.quality ?? 0.72;

        const { renderer, scene, camera, controls, currentMesh, currentEdges, currentBBox } =
          handles;

        // Save current inspection & camera state
        const prevMeshClips = currentMesh.material.clippingPlanes;
        const prevMeshSide = currentMesh.material.side;
        const prevEdgesClips = currentEdges?.material.clippingPlanes ?? null;
        const prevBBoxVisible = currentBBox?.visible ?? false;
        const prevCamPos = camera.position.clone();
        const prevTarget = controls.target.clone();

        try {
          // Disable Z-Slice and 3D dimension wireframe cleanly
          currentMesh.material.clippingPlanes = [];
          if (currentMesh.material.side !== THREE.FrontSide) {
            currentMesh.material.side = THREE.FrontSide;
            currentMesh.material.needsUpdate = true;
          }
          if (currentEdges) {
            currentEdges.material.clippingPlanes = [];
          }
          if (currentBBox) {
            currentBBox.visible = false;
          }
          if (options?.cleanIso) {
            camera.position.copy(handles.defaultCamPos);
            controls.target.copy(handles.defaultTarget);
            camera.lookAt(controls.target);
            camera.updateMatrixWorld();
          }

          // Synchronous render right before readback (no preserveDrawingBuffer overhead)
          renderer.render(scene, camera);

          const srcCanvas = renderer.domElement;
          const srcW = srcCanvas.width;
          const srcH = srcCanvas.height;
          if (srcW <= 0 || srcH <= 0) return null;

          const scale = Math.min(1, maxWidth / srcW, maxHeight / srcH);
          const outW = Math.max(1, Math.round(srcW * scale));
          const outH = Math.max(1, Math.round(srcH * scale));

          const offscreen = document.createElement('canvas');
          offscreen.width = outW;
          offscreen.height = outH;
          const ctx = offscreen.getContext('2d');
          if (!ctx) return null;

          ctx.fillStyle = '#F1F5F9';
          ctx.fillRect(0, 0, outW, outH);
          ctx.drawImage(srcCanvas, 0, 0, outW, outH);

          return offscreen.toDataURL('image/jpeg', quality);
        } catch {
          return null;
        } finally {
          // Immediately restore inspection state & re-render in the same tick
          currentMesh.material.clippingPlanes = prevMeshClips;
          if (currentMesh.material.side !== prevMeshSide) {
            currentMesh.material.side = prevMeshSide;
            currentMesh.material.needsUpdate = true;
          }
          if (currentEdges && prevEdgesClips !== null) {
            currentEdges.material.clippingPlanes = prevEdgesClips;
          }
          if (currentBBox) {
            currentBBox.visible = prevBBoxVisible;
          }
          if (options?.cleanIso) {
            camera.position.copy(prevCamPos);
            controls.target.copy(prevTarget);
            camera.lookAt(controls.target);
            camera.updateMatrixWorld();
          }
          renderer.render(scene, camera);
        }
      },
    }),
    [webglUnavailable],
  );

  // Initialize Three.js scene once in an isolated canvas container
  useEffect(() => {
    const container = canvasHostRef.current;
    if (!container) return;

    const isSoftwareGl = detectSoftwareWebGL();
    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: !isSoftwareGl,
        powerPreference: 'high-performance',
        alpha: false,
      });
    } catch {
      setWebglUnavailable(true);
      onWebglAvailabilityChange?.(false);
      return;
    }

    onWebglAvailabilityChange?.(true);

    const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const isCoarsePointer = window.matchMedia('(pointer: coarse)').matches;

    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.05;
    renderer.localClippingEnabled = true;
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2));
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    const initialWidth = Math.max(container.clientWidth, 280);
    const initialHeight = Math.max(container.clientHeight, 260);
    renderer.setSize(initialWidth, initialHeight);
    renderer.domElement.style.display = 'block';
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    renderer.domElement.style.touchAction = isCoarsePointer ? 'pan-y' : 'none';
    container.replaceChildren();
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0xf1f5f9);
    scene.fog = new THREE.Fog(0xf1f5f9, 460, 1400);

    const pmremGenerator = new THREE.PMREMGenerator(renderer);
    const envTarget = pmremGenerator.fromScene(new RoomEnvironment(), 0.04);
    scene.environment = envTarget.texture;
    pmremGenerator.dispose();

    const camera = new THREE.PerspectiveCamera(36, initialWidth / initialHeight, 0.5, 4000);
    camera.position.set(140, 115, 165);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = !isSoftwareGl && !prefersReducedMotion;
    controls.dampingFactor = 0.08;
    controls.enablePan = true;
    controls.maxPolarAngle = Math.PI * 0.495;
    controls.minDistance = 15;
    controls.maxDistance = 1600;
    if (isCoarsePointer) {
      controls.touches = {
        ONE: null as unknown as THREE.TOUCH,
        TWO: THREE.TOUCH.DOLLY_ROTATE,
      };
    }

    const hemiLight = new THREE.HemisphereLight(0xf8fafc, 0xcbd5e1, 0.9);
    scene.add(hemiLight);

    const keyLight = new THREE.DirectionalLight(0xfffbeb, 1.35);
    keyLight.position.set(160, 240, 140);
    if (!isSoftwareGl) {
      keyLight.castShadow = true;
      keyLight.shadow.mapSize.set(1024, 1024);
      keyLight.shadow.camera.near = 20;
      keyLight.shadow.camera.far = 700;
      keyLight.shadow.camera.left = -150;
      keyLight.shadow.camera.right = 150;
      keyLight.shadow.camera.top = 150;
      keyLight.shadow.camera.bottom = -150;
      keyLight.shadow.bias = -0.0005;
      keyLight.shadow.normalBias = 0.02;
    }
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(0xe0f2fe, 0.55);
    rimLight.position.set(-160, 110, -140);
    scene.add(rimLight);

    const buildPlate = createBuildPlateGroup();
    scene.add(buildPlate.group);

    const partRoot = new THREE.Group();
    scene.add(partRoot);

    const clipPlane = new THREE.Plane(new THREE.Vector3(0, -1, 0), 1000);

    let frameId = 0;
    let renderBusy = false;
    let renderDirty = false;
    let disposed = false;
    let lastTime = performance.now();

    const defaultCamPos = new THREE.Vector3(140, 115, 165);
    const defaultTarget = new THREE.Vector3(0, 18, 0);
    const goalCamPos = defaultCamPos.clone();
    const goalTarget = defaultTarget.clone();

    function projectAnchorToLabel(
      anchor: THREE.Vector3,
      el: HTMLDivElement | null,
      visible: boolean,
    ): void {
      if (!el) return;
      if (!visible) {
        el.style.display = 'none';
        return;
      }
      _projVec.copy(anchor).project(camera);
      // Hide points behind the camera or outside NDC depth frustum
      if (_projVec.z > 1 || _projVec.z < -1) {
        el.style.display = 'none';
        return;
      }
      const w = container?.clientWidth ?? 0;
      const h = container?.clientHeight ?? 0;
      if (w <= 0 || h <= 0) {
        el.style.display = 'none';
        return;
      }
      const px = (_projVec.x * 0.5 + 0.5) * w;
      const py = (-_projVec.y * 0.5 + 0.5) * h;
      if (px < -40 || px > w + 40 || py < -30 || py > h + 30) {
        el.style.display = 'none';
        return;
      }
      el.style.display = 'block';
      el.style.transform = `translate3d(${px.toFixed(1)}px, ${py.toFixed(1)}px, 0) translate(-50%, -50%)`;
    }

    function afterDraw(cb: () => void): void {
      const gl = renderer.getContext();
      if (typeof WebGL2RenderingContext !== 'undefined' && gl instanceof WebGL2RenderingContext) {
        const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
        gl.flush();
        const poll = () => {
          if (disposed) {
            if (sync) gl.deleteSync(sync);
            return;
          }
          const status = sync ? gl.getSyncParameter(sync, gl.SYNC_STATUS) : gl.SIGNALED;
          if (status === gl.UNSIGNALED) {
            frameId = window.setTimeout(poll, 5);
          } else {
            if (sync) gl.deleteSync(sync);
            frameId = window.setTimeout(cb, 80);
          }
        };
        frameId = window.setTimeout(poll, 5);
      } else {
        frameId = window.setTimeout(cb, 80);
      }
    }

    const handles: SceneHandles = {
      renderer,
      scene,
      camera,
      controls,
      partRoot,
      borderMaterial: buildPlate.borderMaterial,
      clipPlane,
      currentMesh: null,
      currentEdges: null,
      currentBBox: null,
      dimensionAnchors: null,
      colorBuffer: null,
      fitDistance: 180,
      partHeightMm: 40,
      defaultCamPos,
      defaultTarget,
      goalCamPos,
      goalTarget,
      transitioning: false,
      syncDimensionLabels: () => {
        const anchors = handles.dimensionAnchors;
        const visible = showDimensionsRef.current && anchors !== null;
        if (!anchors) {
          if (dimXLabelRef.current) dimXLabelRef.current.style.display = 'none';
          if (dimYLabelRef.current) dimYLabelRef.current.style.display = 'none';
          if (dimZLabelRef.current) dimZLabelRef.current.style.display = 'none';
          return;
        }
        projectAnchorToLabel(anchors.xAnchor, dimXLabelRef.current, visible);
        projectAnchorToLabel(anchors.yAnchor, dimYLabelRef.current, visible);
        projectAnchorToLabel(anchors.zAnchor, dimZLabelRef.current, visible);
      },
      requestRender: () => {
        if (disposed) return;
        if (renderBusy) {
          renderDirty = true;
          return;
        }
        renderBusy = true;
        frameId = window.requestAnimationFrame(() => {
          if (disposed) return;
          renderDirty = false;
          const now = performance.now();
          const dt = Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000));
          lastTime = now;

          let needsAnotherFrame = false;

          if (handles.transitioning) {
            if (isSoftwareGl || prefersReducedMotion) {
              camera.position.copy(handles.goalCamPos);
              controls.target.copy(handles.goalTarget);
              handles.transitioning = false;
            } else {
              const alpha = 1 - Math.exp(-9 * dt);
              camera.position.lerp(handles.goalCamPos, alpha);
              controls.target.lerp(handles.goalTarget, alpha);
              if (
                camera.position.distanceToSquared(handles.goalCamPos) < 0.08 &&
                controls.target.distanceToSquared(handles.goalTarget) < 0.08
              ) {
                camera.position.copy(handles.goalCamPos);
                controls.target.copy(handles.goalTarget);
                handles.transitioning = false;
              } else {
                needsAnotherFrame = true;
              }
            }
          }

          if (controls.update()) {
            needsAnotherFrame = true;
          }

          renderer.render(scene, camera);
          handles.syncDimensionLabels();

          const done = () => {
            renderBusy = false;
            if (!disposed && (renderDirty || needsAnotherFrame)) {
              handles.requestRender();
            }
          };

          if (isSoftwareGl) {
            afterDraw(done);
          } else {
            done();
          }
        });
      },
      setCameraPreset: (preset: CameraViewPreset, instant: boolean) => {
        const d = handles.fitDistance;
        const h = handles.partHeightMm;
        handles.goalTarget.copy(handles.defaultTarget);

        switch (preset) {
          case 'iso':
            handles.goalCamPos.copy(handles.defaultCamPos);
            break;
          case 'top':
            // Small Z offset avoids OrbitControls polar singularity at 0 rad
            handles.goalCamPos.set(0.01, Math.max(85, d * 1.32), 0.15);
            handles.goalTarget.set(0, Math.max(4, h * 0.25), 0);
            break;
          case 'front':
            handles.goalCamPos.set(0, Math.max(12, h * 0.5), d * 1.25);
            handles.goalTarget.set(0, Math.max(8, h * 0.45), 0);
            break;
          case 'side':
            handles.goalCamPos.set(d * 1.25, Math.max(12, h * 0.5), 0);
            handles.goalTarget.set(0, Math.max(8, h * 0.45), 0);
            break;
        }

        if (instant || isSoftwareGl || prefersReducedMotion) {
          handles.transitioning = false;
          camera.position.copy(handles.goalCamPos);
          controls.target.copy(handles.goalTarget);
          controls.update();
          handles.requestRender();
        } else {
          handles.transitioning = true;
          lastTime = performance.now();
          handles.requestRender();
        }
      },
      disposeCurrentPart: () => {
        if (handles.currentMesh) {
          partRoot.remove(handles.currentMesh);
          handles.currentMesh.geometry.dispose();
          handles.currentMesh.material.dispose();
          handles.currentMesh = null;
        }
        if (handles.currentEdges) {
          partRoot.remove(handles.currentEdges);
          handles.currentEdges.geometry.dispose();
          handles.currentEdges.material.dispose();
          handles.currentEdges = null;
        }
        if (handles.currentBBox) {
          partRoot.remove(handles.currentBBox);
          handles.currentBBox.geometry.dispose();
          handles.currentBBox.material.dispose();
          handles.currentBBox = null;
        }
        handles.dimensionAnchors = null;
        handles.colorBuffer = null;
      },
    };

    const onControlStart = () => {
      handles.transitioning = false;
    };
    const onControlChange = () => {
      handles.requestRender();
    };
    controls.addEventListener('start', onControlStart);
    controls.addEventListener('change', onControlChange);

    const onContextLost = (event: Event) => {
      event.preventDefault();
      setWebglUnavailable(true);
      onWebglAvailabilityChange?.(false);
    };
    const onContextRestored = () => {
      setWebglUnavailable(false);
      onWebglAvailabilityChange?.(true);
      handles.requestRender();
    };
    renderer.domElement.addEventListener('webglcontextlost', onContextLost);
    renderer.domElement.addEventListener('webglcontextrestored', onContextRestored);

    const resizeObserver = new ResizeObserver((entries) => {
      const entry = entries[0];
      if (!entry || disposed) return;
      const w = Math.max(Math.floor(entry.contentRect.width), 240);
      const h = Math.max(Math.floor(entry.contentRect.height), 220);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h, false);
      handles.requestRender();
    });
    resizeObserver.observe(container);

    handlesRef.current = handles;
    if (!isSoftwareGl) {
      renderer.compile(scene, camera);
    }
    handles.requestRender();

    return () => {
      disposed = true;
      window.cancelAnimationFrame(frameId);
      window.clearTimeout(frameId);
      resizeObserver.disconnect();
      controls.removeEventListener('start', onControlStart);
      controls.removeEventListener('change', onControlChange);
      controls.dispose();
      renderer.domElement.removeEventListener('webglcontextlost', onContextLost);
      renderer.domElement.removeEventListener('webglcontextrestored', onContextRestored);
      handles.disposeCurrentPart();
      buildPlate.dispose();
      envTarget.dispose();
      renderer.dispose();
      container.replaceChildren();
      handlesRef.current = null;
    };
    // Only initialize WebGL scene once on mount
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Build BufferGeometry directly from ParsedStlMesh whenever mesh or scale changes
  useEffect(() => {
    const handles = handlesRef.current;
    if (!handles || !mesh || !metrics) return;

    handles.disposeCurrentPart();

    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.BufferAttribute(mesh.positions, 3));
    geometry.setAttribute('normal', new THREE.BufferAttribute(mesh.normals, 3));

    const vertexCount = mesh.triangleCount * 3;
    const colorBuffer = new Uint8Array(vertexCount * 3);
    fillVertexColors(
      colorBuffer,
      metrics.overhangTriangleMask,
      mesh.triangleCount,
      showOverhangsRef.current,
    );
    geometry.setAttribute('color', new THREE.BufferAttribute(colorBuffer, 3, true));

    const material = new THREE.MeshStandardMaterial({
      vertexColors: true,
      roughness: 0.56,
      metalness: 0.08,
      side: THREE.FrontSide,
      polygonOffset: true,
      polygonOffsetFactor: 1,
      polygonOffsetUnits: 1,
    });

    const threeMesh = new THREE.Mesh(geometry, material);
    threeMesh.castShadow = true;
    threeMesh.receiveShadow = true;

    const [minX, minY, minZ] = metrics.boundingBoxMm.min;
    const [maxX, maxY, maxZ] = metrics.boundingBoxMm.max;
    const centerX = (minX + maxX) * 0.5;
    const centerY = (minY + maxY) * 0.5;

    // After rotating -90° around X: (x, y, z) -> (x, z, -y)
    threeMesh.rotation.x = -Math.PI / 2;
    threeMesh.scale.setScalar(scaleFactor);
    threeMesh.position.set(-centerX, -minZ + 0.02, centerY);

    handles.partRoot.add(threeMesh);
    handles.currentMesh = threeMesh;
    handles.colorBuffer = colorBuffer;

    if (mesh.triangleCount <= 120_000) {
      const edgesGeometry = new THREE.EdgesGeometry(geometry, 26);
      const edgesMaterial = new THREE.LineBasicMaterial({
        color: 0x475569,
        transparent: true,
        opacity: 0.42,
      });
      const edges = new THREE.LineSegments(edgesGeometry, edgesMaterial);
      edges.rotation.copy(threeMesh.rotation);
      edges.scale.copy(threeMesh.scale);
      edges.position.copy(threeMesh.position);
      handles.partRoot.add(edges);
      handles.currentEdges = edges;
    }

    // 3D technical bounding box wireframe (display space: X = dimX, Y = dimZ, Z = dimY)
    const dimX = Math.max(0.1, metrics.dimensionsMm.x);
    const dimY = Math.max(0.1, metrics.dimensionsMm.y);
    const dimZ = Math.max(0.1, maxZ - minZ);
    const boxGeom = new THREE.BoxGeometry(dimX, dimZ, dimY);
    const bboxEdges = new THREE.EdgesGeometry(boxGeom);
    boxGeom.dispose();
    const bboxMat = new THREE.LineBasicMaterial({
      color: 0x2563eb,
      transparent: true,
      opacity: 0.6,
    });
    const bboxLines = new THREE.LineSegments(bboxEdges, bboxMat);
    bboxLines.position.set(0, dimZ * 0.5 + 0.02, 0);
    bboxLines.visible = showDimensionsRef.current;
    handles.partRoot.add(bboxLines);
    handles.currentBBox = bboxLines;

    // Dimension callout anchor points in Three.js Y-up display space
    const labelOffset = Math.max(4, Math.max(dimX, dimY, dimZ) * 0.06);
    handles.dimensionAnchors = {
      xAnchor: new THREE.Vector3(0, 0.2, dimY * 0.5 + labelOffset),
      yAnchor: new THREE.Vector3(dimX * 0.5 + labelOffset, 0.2, 0),
      zAnchor: new THREE.Vector3(-dimX * 0.5 - labelOffset, dimZ * 0.5 + 0.02, dimY * 0.5),
    };

    handles.borderMaterial.color.setHex(metrics.exceedsBuildPlate ? 0xea580c : 0x94a3b8);

    const maxDim = Math.max(dimX, dimY, dimZ, 40);
    const fitDistance = Math.min(1100, Math.max(125, maxDim * (handles.camera.aspect > 1.25 ? 1.78 : 2.15)));
    handles.fitDistance = fitDistance;
    handles.partHeightMm = dimZ;

    _orbitTarget.set(0, Math.max(8, dimZ * 0.42), 0);
    _camPosTarget.set(
      fitDistance * 0.72,
      Math.max(55, fitDistance * 0.58 + dimZ * 0.25),
      fitDistance * 0.84,
    );

    handles.defaultTarget.copy(_orbitTarget);
    handles.defaultCamPos.copy(_camPosTarget);
    handles.camera.near = Math.max(0.2, fitDistance * 0.002);
    handles.camera.far = Math.max(2500, fitDistance * 12);
    handles.camera.updateProjectionMatrix();
    handles.controls.minDistance = Math.max(12, maxDim * 0.45);
    handles.controls.maxDistance = Math.max(800, fitDistance * 4.5);

    applySliceToMaterials(handles, zSlicePercentRef.current);
    handles.setCameraPreset('iso', true);
  }, [mesh, metrics, scaleFactor, applySliceToMaterials]);

  const [picking, setPicking] = useState(false);
  const [faceState, setFaceState] = useState<'busy' | 'ready' | 'error'>('busy');

  useEffect(() => {
    setPicking(false);
    setFaceState('busy');
  }, [mesh, scaleFactor, isLoading]);

  useEffect(() => {
    if (zSlicePercent < 100) setPicking(false);
  }, [zSlicePercent]);

  useEffect(() => {
    const handles = handlesRef.current;
    const part = handles?.currentMesh;
    if (!picking || !handles || !part || !mesh || !originalMesh || isLoading) return;
    const canvas = handles.renderer.domElement;
    const worker = new Worker(new URL('./bounds.worker.ts', import.meta.url), { type: 'module' });
    const previous = part.raycast;
    const raycaster = new THREE.Raycaster();
    raycaster.firstHitOnly = true;
    let dispose: (() => void) | undefined;
    let cancelled = false;
    let start: PointerEvent | null = null;

    function fail() {
      if (cancelled) return;
      setFaceState('error');
      setPicking(false);
    }
    function escape(event: KeyboardEvent) {
      if (event.key === 'Escape') setPicking(false);
    }
    function down(event: PointerEvent) {
      start = event.isPrimary && event.button === 0 ? event : null;
    }
    function pick(event: PointerEvent) {
      if (
        !handles ||
        !part ||
        !start ||
        event.pointerId !== start.pointerId ||
        Math.hypot(event.clientX - start.clientX, event.clientY - start.clientY) > 5
      )
        return;
      start = null;
      const rect = canvas.getBoundingClientRect();
      raycaster.setFromCamera(
        new THREE.Vector2(
          ((event.clientX - rect.left) * 2) / rect.width - 1,
          1 - ((event.clientY - rect.top) * 2) / rect.height,
        ),
        handles.camera,
      );
      const hit = raycaster.intersectObject(part, false)[0];
      if (!hit?.face) return;
      const normal = hit.face.normal.clone();
      if (!normal.lengthSq()) return;
      const world = normal.clone().transformDirection(part.matrixWorld);
      if (world.dot(raycaster.ray.direction) > 0) normal.negate();
      const delta = quaternionFromFaceNormalToDown([normal.x, normal.y, normal.z]);
      const next = normalizeQuaternion(multiplyQuaternions(delta, rotation));
      canvas.removeEventListener('pointerup', pick);
      setFaceState('busy');
      worker.postMessage({ original: originalMesh, rotation: next, scale: scaleFactor });
    }
    window.addEventListener('keydown', escape);
    worker.onerror = fail;
    worker.onmessage = async ({ data }: MessageEvent<FaceResult>) => {
      if (cancelled) return;
      if ('mesh' in data) {
        setPicking(false);
        onFaceApplied(data);
        return;
      }
      try {
        const { MeshBVH, acceleratedRaycast, disposeBoundsTree } = await import('three-mesh-bvh');
        if (cancelled) return;
        part.geometry.boundsTree = MeshBVH.deserialize(data.tree, part.geometry, {
          setIndex: false,
        });
        dispose = () => disposeBoundsTree.call(part.geometry);
        part.raycast = acceleratedRaycast;
        part.material.side = THREE.DoubleSide;
        part.material.needsUpdate = true;
        handles.requestRender();
        canvas.style.cursor = 'crosshair';
        canvas.addEventListener('pointerdown', down);
        canvas.addEventListener('pointerup', pick);
        setFaceState('ready');
      } catch {
        fail();
      }
    };
    const positions = mesh.positions.slice();
    worker.postMessage({ positions }, [positions.buffer]);
    return () => {
      cancelled = true;
      worker.terminate();
      window.removeEventListener('keydown', escape);
      canvas.removeEventListener('pointerdown', down);
      canvas.removeEventListener('pointerup', pick);
      canvas.style.cursor = '';
      part.raycast = previous;
      applySliceToMaterials(handles, zSlicePercentRef.current);
      handles.requestRender();
      dispose?.();
    };
  }, [
    picking,
    mesh,
    originalMesh,
    rotation,
    scaleFactor,
    isLoading,
    onFaceApplied,
    applySliceToMaterials,
  ]);

  // Update vertex colors in-place when toggling Overhang Map (>45°)
  useEffect(() => {
    const handles = handlesRef.current;
    if (!handles || !handles.currentMesh || !handles.colorBuffer || !metrics) return;

    fillVertexColors(
      handles.colorBuffer,
      metrics.overhangTriangleMask,
      metrics.triangleCount,
      showOverhangs,
    );
    const colorAttr = handles.currentMesh.geometry.getAttribute('color');
    if (colorAttr) {
      colorAttr.needsUpdate = true;
    }
    handles.requestRender();
  }, [showOverhangs, metrics]);

  // Update Z-Slice plane and DoubleSide state whenever slider moves
  useEffect(() => {
    const handles = handlesRef.current;
    if (!handles || !handles.currentMesh) return;
    applySliceToMaterials(handles, zSlicePercent);
    handles.requestRender();
  }, [zSlicePercent, applySliceToMaterials]);

  // Toggle 3D bounding box wireframe & projected dimension labels
  useEffect(() => {
    const handles = handlesRef.current;
    if (!handles) return;
    if (handles.currentBBox) {
      handles.currentBBox.visible = showDimensions;
    }
    handles.syncDimensionLabels();
    handles.requestRender();
  }, [showDimensions]);

  const handleSelectView = useCallback((preset: CameraViewPreset) => {
    setActiveView(preset);
    handlesRef.current?.setCameraPreset(preset, false);
  }, []);

  const handleResetView = useCallback(() => {
    setActiveView('iso');
    handlesRef.current?.setCameraPreset('iso', false);
  }, []);

  const handleDragOver = useCallback((event: DragEvent<HTMLDivElement>) => {
    event.preventDefault();
    event.dataTransfer.dropEffect = 'copy';
    setIsDragging(true);
  }, []);

  const handleDragLeave = useCallback((event: DragEvent<HTMLDivElement>) => {
    if (event.currentTarget.contains(event.relatedTarget as Node | null)) return;
    setIsDragging(false);
  }, []);

  const handleDrop = useCallback(
    (event: DragEvent<HTMLDivElement>) => {
      event.preventDefault();
      setIsDragging(false);
      const file = event.dataTransfer.files[0];
      if (file) {
        onDropFile(file);
      }
    },
    [onDropFile],
  );

  const overhangPct = metrics ? metrics.overhangAreaPercent.toFixed(1) : '0.0';
  const showSupportCallout = metrics !== null && metrics.overhangAreaPercent > 15;
  const formattedSupportDelta = formatCurrency(supportFactorCents, currency);
  const partHeightMm = metrics ? metrics.dimensionsMm.z : 0;
  const currentSliceMm = ((partHeightMm * zSlicePercent) / 100).toFixed(1);

  const viewPresets: readonly { id: CameraViewPreset; label: string }[] = [
    { id: 'iso', label: messages.viewer.viewIso },
    { id: 'top', label: messages.viewer.viewTop },
    { id: 'front', label: messages.viewer.viewFront },
    { id: 'side', label: messages.viewer.viewSide },
  ];

  return (
    <div className="flex flex-col gap-3">
      {plates.length > 1 && (
        <select
          aria-label={messages.viewer.plate}
          value={plateIndex}
          onChange={(e) => onPlateChange(Number(e.target.value))}
          className="max-w-full self-start min-h-10 rounded-md border border-[#8795A5] bg-white px-3 text-sm"
        >
          {plates.map(({ id, name }, i) => (
            <option key={i} value={i}>
              {messages.viewer.plate} {id}
              {name && ` · ${name}`}
            </option>
          ))}
        </select>
      )}
      {/* Clean V2.2 3D Viewport (ONLY Overhang Map & Reset View overlaid on canvas) */}
      <div
        onDragOver={handleDragOver}
        onDragLeave={handleDragLeave}
        onDrop={handleDrop}
        className={`relative h-[320px] sm:h-[380px] lg:h-[420px] xl:h-[460px] w-full overflow-hidden rounded-[8px] border bg-[#F1F5F9] transition-colors ${
          isDragging ? 'border-[#EA580C] ring-2 ring-[#EA580C]/25' : 'border-[#E2E8F0]'
        }`}
      >
        {/* Dedicated isolated WebGL canvas host */}
        <div
          ref={canvasHostRef}
          className="h-full w-full"
          aria-label={`${partTitle} 3D model viewport`}
        />

        {/* Projected 3D Dimension callout labels (OFF by default, pointer-events: none) */}
        <div
          ref={dimXLabelRef}
          style={{ display: 'none' }}
          className="pointer-events-none absolute left-0 top-0 z-10 rounded-[4px] border border-[#93C5FD] bg-white/95 px-1.5 py-0.5 text-[11px] font-semibold text-[#1D4ED8] shadow-2xs font-mono-num whitespace-nowrap"
          aria-hidden="true"
        >
          X {metrics ? metrics.dimensionsMm.x.toFixed(1) : '0.0'} mm
        </div>
        <div
          ref={dimYLabelRef}
          style={{ display: 'none' }}
          className="pointer-events-none absolute left-0 top-0 z-10 rounded-[4px] border border-[#93C5FD] bg-white/95 px-1.5 py-0.5 text-[11px] font-semibold text-[#1D4ED8] shadow-2xs font-mono-num whitespace-nowrap"
          aria-hidden="true"
        >
          Y {metrics ? metrics.dimensionsMm.y.toFixed(1) : '0.0'} mm
        </div>
        <div
          ref={dimZLabelRef}
          style={{ display: 'none' }}
          className="pointer-events-none absolute left-0 top-0 z-10 rounded-[4px] border border-[#93C5FD] bg-white/95 px-1.5 py-0.5 text-[11px] font-semibold text-[#1D4ED8] shadow-2xs font-mono-num whitespace-nowrap"
          aria-hidden="true"
        >
          Z {metrics ? metrics.dimensionsMm.z.toFixed(1) : '0.0'} mm
        </div>

        {/* WebGL unavailable fallback */}
        {webglUnavailable && (
          <div className="absolute inset-0 z-20 flex flex-col items-center justify-center bg-[#F1F5F9] p-6 text-center">
            <AlertTriangle className="h-7 w-7 text-[#B45309]" aria-hidden="true" />
            <p className="mt-2 text-sm font-semibold text-[#0F172A]">
              {messages.viewer.webglUnavailableTitle}
            </p>
            <p className="mt-1 max-w-sm text-xs text-[#475569]">
              {messages.viewer.webglUnavailableBody}
            </p>
          </div>
        )}

        {/* Loading overlay */}
        {isLoading && (
          <div
            className="absolute inset-0 z-20 flex items-center justify-center bg-[#F1F5F9]/85"
            role="status"
            aria-live="polite"
          >
            <div className="flex items-center gap-2.5 rounded-[6px] border border-[#E2E8F0] bg-white px-4 py-2.5 shadow-xs">
              <span
                className="h-4 w-4 animate-spin rounded-full border-2 border-[#E2E8F0] border-t-[#C2410C]"
                aria-hidden="true"
              />
              <span className="text-xs font-medium text-[#0F172A]">
                {messages.viewer.loadingMesh}
              </span>
            </div>
          </div>
        )}

        {/* Drag-and-drop overlay */}
        {isDragging && (
          <div className="pointer-events-none absolute inset-0 z-30 flex flex-col items-center justify-center bg-[#FFF7ED]/90 p-6 text-center">
            <Upload className="h-8 w-8 text-[#C2410C]" aria-hidden="true" />
            <p className="mt-2 text-sm font-semibold text-[#C2410C]">
              {messages.viewer.dropHintTitle}
            </p>
            <p className="mt-1 text-xs text-[#475569]">{messages.viewer.dropHintSub}</p>
          </div>
        )}

        {/* Top controls bar (ONLY Overhang Map and Reset View to protect V2.2 visual breathing room) */}
        <div className="pointer-events-none absolute inset-x-3 top-3 z-10 flex flex-wrap items-start justify-between gap-2">
          <div className="pointer-events-auto flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={onToggleOverhangs}
              aria-pressed={showOverhangs}
              className={`inline-flex min-h-[44px] lg:min-h-[36px] items-center gap-2 rounded-[6px] border px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                showOverhangs
                  ? 'border-[#EA580C] bg-[#FFF7ED] text-[#C2410C]'
                  : 'border-[#E2E8F0] bg-white text-[#475569] hover:text-[#0F172A]'
              }`}
            >
              <span
                className={`h-2.5 w-2.5 rounded-full ${
                  showOverhangs ? 'bg-[#EA580C]' : 'bg-[#CBD5E1]'
                }`}
                aria-hidden="true"
              />
              {messages.viewer.overhangMapToggle}
            </button>

            <button
              type="button"
              onClick={handleResetView}
              className="hidden lg:inline-flex min-h-[36px] items-center gap-1.5 rounded-[6px] border border-[#E2E8F0] bg-white px-3 py-1.5 text-xs font-medium text-[#0F172A] transition-colors hover:bg-[#F8FAFC] whitespace-nowrap shrink-0 cursor-pointer"
            >
              <RotateCcw className="h-3.5 w-3.5 text-[#475569]" aria-hidden="true" />
              {messages.viewer.resetView}
            </button>
          </div>

          {/* Mobile Reset View (pinned top-right, >=44x44px touch target) */}
          <button
            type="button"
            onClick={handleResetView}
            aria-label={messages.viewer.resetView}
            className="pointer-events-auto inline-flex lg:hidden min-h-[44px] min-w-[44px] items-center justify-center gap-1.5 rounded-[6px] border border-[#E2E8F0] bg-white px-2.5 sm:px-3 py-1.5 text-xs font-medium text-[#0F172A] transition-colors hover:bg-[#F8FAFC] whitespace-nowrap shrink-0 cursor-pointer"
          >
            <RotateCcw className="h-3.5 w-3.5 text-[#475569]" aria-hidden="true" />
            <span className="hidden min-[380px]:inline">{messages.viewer.resetView}</span>
          </button>

          {/* Desktop subtle sample / local STL or 3MF tag */}
          <div className="hidden lg:flex items-center gap-1.5 pt-1 text-[11px] font-medium tracking-wider text-[#475569] font-mono-num">
            <span>
              {isCustomUpload
                ? customFileType === '3mf'
                  ? messages.viewer.uploadedTag3mf
                  : messages.viewer.uploadedTagStl
                : `${sourceIndexLabel} / ${messages.viewer.sampleTag}`}
            </span>
          </div>
        </div>

        {(scaleFactor !== 1 || activeOrientation !== 'original') && (
          <div className="pointer-events-none absolute left-4 top-16 rounded bg-white px-2 py-1 text-xs font-semibold">
            {scaleFactor !== 1 && messages.viewer.scaleAppliedBadge(`×${scaleFactor}`)}
            {activeOrientation === 'manual'
              ? messages.autoOrient.orientationNames.manual
              : activeOrientation !== 'original' && ` ${messages.viewer.autoOrientAppliedBadge}`}
          </div>
        )}

        {/* Error banner inside viewport */}
        {errorMessage && (
          <div
            role="alert"
            className="absolute inset-x-3 top-16 lg:top-28 z-20 flex items-center justify-between gap-2 rounded-[6px] border border-[#FCA5A5] bg-[#FEF2F2] px-3 py-2 text-xs text-[#B91C1C]"
          >
            <div className="flex items-center gap-2 min-w-0">
              <AlertTriangle className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span className="truncate font-medium">{errorMessage}</span>
            </div>
            <button
              type="button"
              onClick={onDismissError}
              aria-label={messages.viewer.dismissError}
              className="rounded p-1 text-[#B91C1C] hover:bg-[#FEE2E2] cursor-pointer"
            >
              <X className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          </div>
        )}

        {/* Bottom HUD row: support surcharge callout + build plate label & axis triad */}
        <div className="pointer-events-none absolute inset-x-3 bottom-3 z-10 flex items-end justify-between gap-2">
          <div className="pointer-events-auto flex flex-col items-start gap-1.5 max-w-[78%]">
            {showSupportCallout && (
              <div className="inline-flex items-center gap-1.5 rounded-[6px] border border-[#F59E0B]/50 bg-[#FEF9E7] px-2.5 py-1.5 text-xs font-medium text-[#92400E]">
                <AlertTriangle className="h-3.5 w-3.5 shrink-0 text-[#B45309]" aria-hidden="true" />
                <span className="hidden sm:inline font-mono-num">
                  {messages.viewer.overhangSurcharge(overhangPct, formattedSupportDelta)}
                </span>
                <span className="sm:hidden font-mono-num">
                  {messages.viewer.overhangSurchargeShort(overhangPct, formattedSupportDelta)}
                </span>
              </div>
            )}

            {metrics && (metrics.isOpenMesh || metrics.invertedNormals) && (
              <div className="inline-flex items-center gap-1.5 rounded-[6px] border border-[#F59E0B]/50 bg-white px-2.5 py-1 text-[11px] font-medium text-[#B45309]">
                <AlertTriangle className="h-3 w-3 shrink-0" aria-hidden="true" />
                <span>
                  {[
                    metrics.isOpenMesh && messages.viewer.meshStatus(metrics.openEdges),
                    metrics.invertedNormals && messages.viewer.inverted,
                  ]
                    .filter(Boolean)
                    .join(' · ')}
                </span>
              </div>
            )}

            {metrics?.exceedsBuildPlate && (
              <div className="inline-flex items-center gap-1.5 rounded-[6px] border border-[#FCA5A5] bg-[#FEF2F2] px-2.5 py-1 text-[11px] font-medium text-[#B91C1C]">
                <AlertTriangle className="h-3 w-3 shrink-0" aria-hidden="true" />
                <span>{messages.viewer.exceedsBuildPlateWarning}</span>
              </div>
            )}
          </div>

          <div className="flex flex-col items-end gap-1.5 shrink-0">
            <svg
              viewBox="0 0 48 48"
              className="hidden lg:block h-11 w-11 text-[#475569]"
              aria-hidden="true"
            >
              <line x1="24" y1="30" x2="24" y2="9" stroke="currentColor" strokeWidth="1.4" />
              <line x1="24" y1="30" x2="40" y2="38" stroke="currentColor" strokeWidth="1.4" />
              <line x1="24" y1="30" x2="9" y2="38" stroke="currentColor" strokeWidth="1.4" />
              <text x="21" y="7" fontSize="8" fill="currentColor" className="font-mono-num">
                Z
              </text>
              <text x="41" y="42" fontSize="8" fill="currentColor" className="font-mono-num">
                X
              </text>
              <text x="2" y="42" fontSize="8" fill="currentColor" className="font-mono-num">
                Y
              </text>
            </svg>
            <span className="hidden sm:inline text-[11px] font-medium tracking-wide text-[#475569] font-mono-num">
              {messages.viewer.buildPlateLabel}
            </span>
            <span className="sm:hidden text-[11px] font-medium text-[#475569] font-mono-num">
              {messages.viewer.buildPlateShort}
            </span>
          </div>
        </div>
      </div>

      {/* Desktop CAD Inspection bar — OUTSIDE the canvas to preserve V2.2 breathing room */}
      <div className="hidden lg:flex flex-wrap items-center justify-center xl:justify-between gap-2.5 rounded-[8px] border border-[#E2E8F0] bg-white px-3 py-2">
        {/* Quick Camera Views */}
        <div className="flex items-center gap-1.5">
          <span className="text-[11px] font-medium text-[#475569]">
            {messages.viewer.viewsLabel}
          </span>
          <div
            role="group"
            aria-label={messages.viewer.viewsLabel}
            className="inline-flex items-center rounded-[6px] border border-[#E2E8F0] bg-[#F8F9FA] p-0.5"
          >
            {viewPresets.map((preset) => {
              const active = activeView === preset.id;
              return (
                <button
                  key={preset.id}
                  type="button"
                  onClick={() => handleSelectView(preset.id)}
                  aria-pressed={active}
                  disabled={!mesh || webglUnavailable}
                  className={`rounded-[4px] px-2 py-1 text-xs font-medium transition-colors whitespace-nowrap cursor-pointer disabled:opacity-40 ${
                    active
                      ? 'bg-white font-semibold text-[#0F172A] shadow-2xs'
                      : 'text-[#475569] hover:text-[#0F172A]'
                  }`}
                >
                  {preset.label}
                </button>
              );
            })}
          </div>
        </div>

        {/* Z-Slice slider */}
        <div className="flex flex-1 min-w-[175px] max-w-[260px] items-center gap-2">
          <Scissors className="h-3.5 w-3.5 shrink-0 text-[#475569]" aria-hidden="true" />
          <label
            htmlFor="desktop-z-slice"
            className="text-[11px] font-medium text-[#475569] whitespace-nowrap"
          >
            {messages.viewer.zSliceLabel}
          </label>
          <input
            id="desktop-z-slice"
            type="range"
            min={5}
            max={100}
            step={1}
            value={zSlicePercent}
            disabled={!mesh || webglUnavailable}
            onChange={(e) => setZSlicePercent(Number(e.target.value))}
            className="h-1.5 flex-1 accent-[#C2410C] cursor-pointer disabled:opacity-40"
          />
          <span className="w-[54px] text-right text-[11px] font-semibold text-[#0F172A] font-mono-num whitespace-nowrap">
            {currentSliceMm} mm
          </span>
          {zSlicePercent < 100 && (
            <button
              type="button"
              onClick={() => setZSlicePercent(100)}
              className="rounded-[4px] border border-[#E2E8F0] bg-[#F8F9FA] px-1.5 py-0.5 text-[11px] font-medium text-[#475569] hover:text-[#0F172A] cursor-pointer font-mono-num"
            >
              {messages.viewer.zSliceReset}
            </button>
          )}
        </div>

        {/* 3D Dimensions toggle + Auto-Orient action */}
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setShowDimensions((prev) => !prev)}
            aria-pressed={showDimensions}
            disabled={!mesh || webglUnavailable}
            className={`inline-flex h-[32px] items-center gap-1.5 rounded-[6px] border px-2.5 text-xs font-medium transition-colors whitespace-nowrap cursor-pointer disabled:opacity-40 ${
              showDimensions
                ? 'border-[#93C5FD] bg-[#EFF6FF] font-semibold text-[#1D4ED8]'
                : 'border-[#E2E8F0] bg-white text-[#475569] hover:text-[#0F172A]'
            }`}
          >
            <Box className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{messages.viewer.dimensionsToggle}</span>
          </button>

          <button
            type="button"
            onClick={onRequestAutoOrient}
            disabled={!mesh || isEvaluatingOrient}
            className={`inline-flex h-[32px] items-center gap-1.5 rounded-[6px] border px-2.5 text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer disabled:opacity-50 ${
              activeOrientation !== 'original' && activeOrientation !== 'manual'
                ? 'border-[#86EFAC] bg-[#F0FDF4] text-[#15803D]'
                : hasAutoOrientSavings
                  ? 'border-[#EA580C] bg-[#FFF7ED] text-[#C2410C] hover:bg-[#FFEDD5]'
                  : 'border-[#E2E8F0] bg-white text-[#0F172A] hover:bg-[#F8FAFC]'
            }`}
          >
            {isEvaluatingOrient ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
            ) : (
              <Compass className="h-3.5 w-3.5" aria-hidden="true" />
            )}
            <span>
              {isEvaluatingOrient
                ? messages.viewer.autoOrientEvaluating
                : activeOrientation !== 'original' && activeOrientation !== 'manual'
                  ? messages.viewer.autoOrientAppliedBadge
                  : messages.viewer.autoOrientButton}
            </span>
          </button>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-2 text-xs font-semibold text-[#334155]">
        <button
          type="button"
          aria-pressed={picking}
          disabled={!mesh || isLoading || webglUnavailable}
          className="min-h-10 rounded-md border border-[#8795A5] bg-white px-3 hover:bg-slate-50 aria-pressed:border-orange-700 aria-pressed:text-orange-800 cursor-pointer"
          onClick={() => {
            setZSlicePercent(100);
            setFaceState('busy');
            setPicking(!picking);
          }}
        >
          {picking ? messages.viewer.cancelFace : messages.viewer.layFace}
        </button>
        <span role="status">
          {picking
            ? faceState === 'ready'
              ? messages.viewer.selectFace
              : messages.viewer.faceBusy
            : faceState === 'error'
              ? messages.viewer.faceError
              : ''}
        </span>
        {!picking && activeOrientation !== 'original' && (
          <button
            type="button"
            onClick={onResetOrientation}
            className="min-h-10 px-2 underline cursor-pointer"
          >
            {messages.autoOrient.restoreButton}
          </button>
        )}
      </div>

      {/* Mobile touch hint matching V2 mobile reference */}
      <div className="lg:hidden rounded-[6px] border border-[#E2E8F0] bg-[#F1F5F9]/80 px-3 py-1.5 text-center text-xs font-medium text-[#475569]">
        {messages.viewer.mobileTouchHint}
      </div>

      {/* Mobile collapsible CAD Inspection drawer (CLOSED by default to protect 320-390px viewport) */}
      <div className="lg:hidden rounded-[8px] border border-[#E2E8F0] bg-white">
        <button
          type="button"
          onClick={() => setMobileInspectionOpen((prev) => !prev)}
          aria-expanded={mobileInspectionOpen}
          className="flex min-h-[44px] w-full items-center justify-between gap-2 px-3.5 py-2 text-xs font-semibold text-[#0F172A] cursor-pointer"
        >
          <div className="flex items-center gap-2">
            <Scissors className="h-3.5 w-3.5 text-[#475569]" aria-hidden="true" />
            <span>{messages.viewer.cadInspectionToggle}</span>
            {(zSlicePercent < 100 ||
              showDimensions ||
              (activeOrientation !== 'original' && activeOrientation !== 'manual')) && (
              <span className="rounded-[4px] border border-[#FED7AA] bg-[#FFF7ED] px-1.5 py-0.5 text-[10px] font-semibold text-[#C2410C] font-mono-num">
                {zSlicePercent < 100
                  ? `Z ${currentSliceMm}mm`
                  : messages.viewer.autoOrientAppliedBadge}
              </span>
            )}
          </div>
          {mobileInspectionOpen ? (
            <ChevronUp className="h-4 w-4 text-[#475569]" aria-hidden="true" />
          ) : (
            <ChevronDown className="h-4 w-4 text-[#475569]" aria-hidden="true" />
          )}
        </button>

        {mobileInspectionOpen && (
          <div className="space-y-3 border-t border-[#E2E8F0] px-3.5 py-3">
            {/* Quick views */}
            <div className="space-y-1.5">
              <span className="text-[11px] font-medium text-[#475569]">
                {messages.viewer.viewsLabel}
              </span>
              <div className="grid grid-cols-4 gap-1.5">
                {viewPresets.map((preset) => {
                  const active = activeView === preset.id;
                  return (
                    <button
                      key={preset.id}
                      type="button"
                      onClick={() => handleSelectView(preset.id)}
                      aria-pressed={active}
                      disabled={!mesh || webglUnavailable}
                      className={`min-h-[44px] rounded-[6px] border px-2 text-xs font-semibold transition-colors cursor-pointer disabled:opacity-40 ${
                        active
                          ? 'border-[#EA580C] bg-[#FFF7ED] text-[#C2410C]'
                          : 'border-[#E2E8F0] bg-white text-[#0F172A]'
                      }`}
                    >
                      {preset.label}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Z-Slice slider */}
            <div className="space-y-1.5">
              <div className="flex items-center justify-between text-xs">
                <label htmlFor="mobile-z-slice" className="font-medium text-[#475569]">
                  {messages.viewer.zSliceLabel}
                </label>
                <div className="flex items-center gap-2">
                  <span className="font-semibold text-[#0F172A] font-mono-num">
                    {currentSliceMm} / {partHeightMm.toFixed(1)} mm
                  </span>
                  {zSlicePercent < 100 && (
                    <button
                      type="button"
                      onClick={() => setZSlicePercent(100)}
                      className="rounded-[4px] border border-[#E2E8F0] bg-[#F8F9FA] px-2 py-0.5 text-[11px] font-medium text-[#0F172A] cursor-pointer font-mono-num"
                    >
                      {messages.viewer.zSliceReset}
                    </button>
                  )}
                </div>
              </div>
              <input
                id="mobile-z-slice"
                type="range"
                min={5}
                max={100}
                step={1}
                value={zSlicePercent}
                disabled={!mesh || webglUnavailable}
                onChange={(e) => setZSlicePercent(Number(e.target.value))}
                className="h-2 w-full accent-[#C2410C] cursor-pointer disabled:opacity-40"
              />
            </div>

            {/* 3D Dimensions & Auto-Orient */}
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setShowDimensions((prev) => !prev)}
                aria-pressed={showDimensions}
                disabled={!mesh || webglUnavailable}
                className={`inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-[6px] border px-3 text-xs font-semibold transition-colors cursor-pointer disabled:opacity-40 ${
                  showDimensions
                    ? 'border-[#93C5FD] bg-[#EFF6FF] text-[#1D4ED8]'
                    : 'border-[#E2E8F0] bg-white text-[#0F172A]'
                }`}
              >
                <Box className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{messages.viewer.dimensionsToggle}</span>
              </button>

              <button
                type="button"
                onClick={onRequestAutoOrient}
                disabled={!mesh || isEvaluatingOrient}
                className={`inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-[6px] border px-3 text-xs font-semibold transition-colors cursor-pointer disabled:opacity-50 ${
                  activeOrientation !== 'original' && activeOrientation !== 'manual'
                    ? 'border-[#86EFAC] bg-[#F0FDF4] text-[#15803D]'
                    : hasAutoOrientSavings
                      ? 'border-[#EA580C] bg-[#FFF7ED] text-[#C2410C]'
                      : 'border-[#E2E8F0] bg-white text-[#0F172A]'
                }`}
              >
                {isEvaluatingOrient ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                ) : (
                  <Compass className="h-3.5 w-3.5" aria-hidden="true" />
                )}
                <span>
                  {isEvaluatingOrient
                    ? messages.viewer.autoOrientEvaluating
                    : messages.viewer.autoOrientButton}
                </span>
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Suspicious scale alert banner (CA-05: < 12mm or > 1000mm) */}
      {(metrics?.scaleWarning !== null && metrics?.scaleWarning !== undefined) ||
      scaleFactor !== 1 ? (
        <div
          role="region"
          aria-label="Scale adjustment"
          className="flex flex-wrap items-center justify-between gap-2 rounded-[8px] border border-[#F59E0B]/50 bg-[#FFFBEB] px-3.5 py-2.5 text-xs text-[#92400E]"
        >
          <div className="flex items-center gap-2">
            <AlertTriangle className="h-4 w-4 shrink-0 text-[#B45309]" aria-hidden="true" />
            <span className="font-medium">
              {metrics?.scaleWarning === 'too_small'
                ? messages.viewer.scaleTooSmall
                : metrics?.scaleWarning === 'too_large'
                  ? messages.viewer.scaleTooLarge
                  : messages.viewer.scaleAppliedBadge(`×${scaleFactor}`)}
            </span>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {metrics &&
              scaleFactor === 1 &&
              scaleSuggestions(Math.max(...Object.values(metrics.dimensionsMm))).map((factor) => (
                <button
                  key={factor}
                  type="button"
                  onClick={() => onApplyScaleFactor(factor)}
                  className="min-h-[36px] rounded-[6px] border border-[#B45309]/40 bg-white px-2.5 py-1 text-xs font-semibold text-[#B45309] hover:bg-[#FEF3C7] font-mono-num cursor-pointer"
                >
                  {messages.viewer.conversion(factor)}
                </button>
              ))}
            {scaleFactor !== 1 && (
              <button
                type="button"
                onClick={() => onApplyScaleFactor(1)}
                className="min-h-[36px] rounded-[6px] border border-[#E2E8F0] bg-white px-2.5 py-1 text-xs font-medium text-[#0F172A] hover:bg-[#F8FAFC] font-mono-num cursor-pointer"
              >
                {messages.viewer.resetScale}
              </button>
            )}
          </div>
        </div>
      ) : null}
    </div>
  );
});
