import {
  AmbientLight,
  BoxGeometry,
  DirectionalLight,
  Mesh,
  MeshStandardMaterial,
  OrthographicCamera,
  Raycaster,
  Scene,
  Vector2,
  WebGLRenderer,
} from "three";
import { getContext, start, Synth } from "tone";

const idleColor = "#2563eb";
const soundOffMessage = "立方体をタップ。音を鳴らす場合はサウンドをオンに。";

const markup = `
  <style>
    [data-cube-demo] { display: grid; gap: 8px; color: #334155; font: 14px/1.5 system-ui, sans-serif; }
    [data-cube-demo] .cube-stage { position: relative; width: 100%; height: 184px; overflow: hidden; border-radius: 12px; background: #e2e8f0; }
    [data-cube-demo] .cube-stage canvas { display: block; width: 100%; height: 100%; }
    [data-cube-demo] button { font: inherit; cursor: pointer; }
    [data-cube-demo] button:focus-visible { outline: 3px solid #2563eb; outline-offset: -3px; }
    [data-cube-demo] .cube-target { position: absolute; inset: 0; width: 100%; border: 0; background: transparent; touch-action: pan-y; -webkit-tap-highlight-color: transparent; }
    [data-cube-demo] .cube-sound { display: flex; align-items: center; gap: 8px; border: 1px solid #cbd5e1; border-radius: 8px; padding: 8px 12px; background: white; color: #0f172a; font-weight: 600; justify-self: start; }
    [data-cube-demo] .cube-sound-state { min-width: 3em; border-radius: 999px; background: #e2e8f0; text-align: center; }
    [data-cube-demo] .cube-sound[aria-checked="true"] .cube-sound-state { background: ${idleColor}; color: white; }
    [data-cube-demo] p { margin: 0; }
  </style>
  <div class="cube-stage">
    <button class="cube-target" type="button" aria-label="立方体を動かす"></button>
  </div>
  <button class="cube-sound" type="button" role="switch" aria-checked="false" aria-label="サウンド">
    サウンド <span class="cube-sound-state" aria-hidden="true">オフ</span>
  </button>
  <p role="status">${soundOffMessage}</p>
`;

export function mountCubeDemo(root: HTMLElement) {
  root.dataset.cubeDemo = "";
  root.innerHTML = markup;
  const stage = root.querySelector(".cube-stage")!;
  const target = root.querySelector<HTMLButtonElement>(".cube-target")!;
  const sound = root.querySelector<HTMLButtonElement>(".cube-sound")!;
  const soundState = sound.querySelector(".cube-sound-state")!;
  const status = root.querySelector('[role="status"]')!;

  const clear = () => {
    root.replaceChildren();
    delete root.dataset.cubeDemo;
  };

  let renderer: WebGLRenderer;
  try {
    renderer = new WebGLRenderer({ antialias: true, alpha: true });
  } catch {
    stage.remove();
    sound.remove();
    status.textContent = "この環境では WebGL 2 を利用できません。";
    return clear;
  }

  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  stage.prepend(renderer.domElement);
  const scene = new Scene();
  const camera = new OrthographicCamera(-2, 2, 2, -2, 0.1, 50);
  camera.position.set(4, 3, 5);
  camera.lookAt(0, 0, 0);
  const geometry = new BoxGeometry(1.7, 1.7, 1.7);
  const material = new MeshStandardMaterial({ color: idleColor });
  const cube = new Mesh(geometry, material);
  scene.add(cube, new AmbientLight(0xffffff, 1.5));
  const light = new DirectionalLight(0xffffff, 2.5);
  light.position.set(3, 5, 2);
  scene.add(light);

  function resize() {
    const { clientWidth: width, clientHeight: height } = stage;
    if (!width || !height) return;
    const aspect = width / height;
    camera.left = -2 * aspect;
    camera.right = 2 * aspect;
    camera.updateProjectionMatrix();
    renderer.setSize(width, height, false);
    renderer.render(scene, camera);
  }

  const observer = new ResizeObserver(resize);
  observer.observe(stage);
  resize();

  const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
  let visible = false;
  let lastFrame: number | undefined;
  let wobbleStart = -Infinity;

  function draw(now: number) {
    if (lastFrame !== undefined) {
      // 18 秒で一周。タブに戻ったときに回転角が飛ばないようにする。
      cube.rotation.y += (Math.min(now - lastFrame, 50) * 2 * Math.PI) / 18_000;
    }
    lastFrame = now;
    const progress = Math.min((now - wobbleStart) / 420, 1);
    cube.rotation.z = Math.sin(progress * Math.PI * 3) * (1 - progress) * 0.25;
    renderer.render(scene, camera);
  }

  function syncMotion() {
    lastFrame = undefined;
    renderer.setAnimationLoop(visible && !motion.matches ? draw : null);
    if (motion.matches) {
      cube.rotation.z = 0;
      renderer.render(scene, camera);
    }
  }

  const visibility = new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    syncMotion();
  });
  visibility.observe(stage);
  motion.addEventListener("change", syncMotion);

  let synth: Synth | undefined;
  let soundOn = false;
  let disposed = false;
  function setSound(on: boolean) {
    soundOn = on;
    sound.setAttribute("aria-checked", String(on));
    soundState.textContent = on ? "オン" : "オフ";
  }

  async function toggleSound() {
    if (soundOn) {
      setSound(false);
      synth?.triggerRelease();
      status.textContent = soundOffMessage;
      return;
    }

    sound.disabled = true;
    try {
      await start();
      if (disposed) return;
      if (getContext().state !== "running")
        throw new Error("Audio is suspended");
      synth ??= new Synth({
        oscillator: { type: "sine" },
        envelope: { attack: 0.005, decay: 0.18, sustain: 0, release: 0.24 },
        volume: -9,
      }).toDestination();
      setSound(true);
      status.textContent =
        "サウンドをオンにしました。立方体をタップしてください。";
    } catch {
      status.textContent =
        "サウンドを開始できませんでした。もう一度お試しください。";
    } finally {
      sound.disabled = false;
    }
  }

  const raycaster = new Raycaster();
  const pointer = new Vector2();
  let taps = 0;

  function hitsCube(event: MouseEvent) {
    const bounds = target.getBoundingClientRect();
    pointer.set(
      ((event.clientX - bounds.left) / bounds.width) * 2 - 1,
      -((event.clientY - bounds.top) / bounds.height) * 2 + 1,
    );
    raycaster.setFromCamera(pointer, camera);
    return raycaster.intersectObject(cube).length > 0;
  }

  function reactToCube() {
    taps += 1;
    status.textContent = `立方体が反応しました（${taps} 回）。`;
    wobbleStart = performance.now();
    if (soundOn && synth) {
      synth.triggerAttackRelease("C5", 0.22, undefined, 0.8);
    }
  }

  function pressCube(event: PointerEvent) {
    if (event.isPrimary && event.button === 0 && hitsCube(event)) reactToCube();
  }

  function activateCube(event: MouseEvent) {
    // ポインターは押した時点で処理済み。キーボードなどの操作は click で受ける。
    if (event.detail === 0 && !("pointerType" in event && event.pointerType)) {
      reactToCube();
    }
  }

  target.addEventListener("pointerdown", pressCube);
  target.addEventListener("click", activateCube);
  sound.addEventListener("click", toggleSound);

  return () => {
    disposed = true;
    target.removeEventListener("pointerdown", pressCube);
    target.removeEventListener("click", activateCube);
    sound.removeEventListener("click", toggleSound);
    observer.disconnect();
    visibility.disconnect();
    motion.removeEventListener("change", syncMotion);
    renderer.setAnimationLoop(null);
    synth?.dispose();
    geometry.dispose();
    material.dispose();
    renderer.dispose();
    clear();
  };
}
