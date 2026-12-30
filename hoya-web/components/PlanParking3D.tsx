"use client";

import { useEffect, useRef, useState } from "react";
import * as THREE from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";

export type PlaceParking = { id: number; numero: number; pmr: boolean; etat: "LIBRE" | "OCCUPEE" | "DEPASSEE" };
export const COULEURS = { libre: "#2f9e5b", pmr: "#2563eb", occupee: "#6b7280", depassee: "#dc2626" };

const L = 3, P = 5.4, ALLEE = 6.5;
const CARROSSERIES = ["#2563eb", "#f3f4f6", "#374151", "#b91c1c", "#0f766e"];

// Couleur de marque du thème, traduite en RVB (three.js ne lit pas oklch)
function primaire() {
  const c = document.createElement("canvas").getContext("2d", { willReadFrequently: true })!;
  c.fillStyle = "#4f46e5";
  c.fillStyle = getComputedStyle(document.documentElement).getPropertyValue("--color-primary").trim() || "#4f46e5";
  c.fillRect(0, 0, 1, 1);
  const [r, v, b] = c.getImageData(0, 0, 1, 1).data;
  return `rgb(${r},${v},${b})`;
}

export default function PlanParking3D({ places, choisie, onChoisir, type }: {
  places: PlaceParking[]; choisie: number | null; onChoisir: (id: number) => void;
  type?: string; // "VOIRIE" : places en créneau le long de la route
}) {
  const voirie = type === "VOIRIE";
  const boite = useRef<HTMLDivElement>(null);
  const action = useRef(onChoisir);
  // La vue de l'usager survit aux rafraîchissements des places
  const vue = useRef<{ position: THREE.Vector3; zoom: number; portrait: boolean; voirie: boolean } | null>(null);
  useEffect(() => { action.current = onChoisir; }, [onChoisir]);
  const recentrer = useRef<() => void>(() => {});
  const [panne, setPanne] = useState(false);

  useEffect(() => {
    const el = boite.current;
    if (!el) return;
    const scene = new THREE.Scene();
    let rendu: THREE.WebGLRenderer;
    try { rendu = new THREE.WebGLRenderer({ antialias: true, alpha: true }); }
    catch { setPanne(true); return; }
    rendu.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    rendu.shadowMap.enabled = true;
    // Hors du flux : sa taille en pixels ne doit pas élargir la page sur petit écran
    rendu.domElement.style.position = "absolute";
    el.appendChild(rendu.domElement);

    // Voirie : une rue par tranche de 12 places, avec des créneaux des deux côtés
    const rues = Math.max(1, Math.ceil(places.length / 12));
    const colonnes = voirie
      ? Math.max(3, Math.ceil(places.length / (2 * rues)))
      : Math.max(3, Math.min(12, Math.ceil(places.length / 2)));
    const blocs = voirie ? rues : Math.max(1, Math.ceil(places.length / (colonnes * 2)));
    const bloc = 2 * P + ALLEE;
    const LONG = 5.8, LARGE = 2.7, CHAUSSEE = 7, TROTTOIR = 2.4; // mesures de la rue
    const RUE = CHAUSSEE + 2 * (LARGE + TROTTOIR);
    const W = voirie ? colonnes * LONG + 6 : colonnes * L + 8;
    const D = voirie ? blocs * RUE : blocs * bloc + 3;

    const ajouter = (forme: THREE.BufferGeometry, couleur: string, x: number, y: number, z: number) => {
      const m = new THREE.Mesh(forme, new THREE.MeshStandardMaterial({ color: couleur, roughness: 0.75 }));
      m.position.set(x, y, z);
      m.castShadow = y > 0.2;
      m.receiveShadow = true;
      scene.add(m);
      return m;
    };
    const bloc3 = (w: number, h: number, d: number, c: string, x: number, y: number, z: number) =>
      ajouter(new THREE.BoxGeometry(w, h, d), c, x, y, z);
    const texte = (t: string, fond: string | null, encre: string, w: number, h: number) => {
      const toile = document.createElement("canvas");
      toile.width = 256;
      toile.height = Math.round((256 * h) / w);
      const c = toile.getContext("2d")!;
      if (fond) { c.fillStyle = fond; c.fillRect(0, 0, toile.width, toile.height); }
      c.fillStyle = encre;
      c.font = `900 ${Math.round(toile.height * 0.6)}px sans-serif`;
      c.textAlign = "center";
      c.textBaseline = "middle";
      c.fillText(t, 128, toile.height / 2);
      const carte = new THREE.CanvasTexture(toile);
      carte.colorSpace = THREE.SRGBColorSpace;
      const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: carte, transparent: true, side: THREE.DoubleSide }));
      scene.add(m);
      return m;
    };
    const cone = (x: number, z: number) => {
      ajouter(new THREE.ConeGeometry(0.28, 0.8, 16), "#ea580c", x, 0.45, z);
      ajouter(new THREE.CylinderGeometry(0.16, 0.19, 0.14, 16), "#ffffff", x, 0.45, z);
    };

    const arbre = (x: number, z: number) => {
      ajouter(new THREE.CylinderGeometry(0.13, 0.18, 1.1, 8), "#78350f", x, 0.65, z);
      ajouter(new THREE.SphereGeometry(0.85, 14, 12), "#3f8f4f", x, 1.8, z);
    };
    const decorRue = () => {
      for (let r = 0; r < blocs; r++) {
        const milieu = -D / 2 + r * RUE + RUE / 2;
        bloc3(W, 0.2, CHAUSSEE + 2 * LARGE, "#3f444b", 0, -0.05, milieu);
        for (const cote of [-1, 1]) {
          const z = milieu + cote * (CHAUSSEE / 2 + LARGE + TROTTOIR / 2);
          bloc3(W, 0.4, TROTTOIR, "#d6d3d1", 0, 0.05, z);
          bloc3(W, 0.42, 0.18, "#a8a29e", 0, 0.05, z - (cote * TROTTOIR) / 2); // bordure
        }
        // Axe en pointillés et passage piéton
        for (let x = -W / 2 + 4.5; x < W / 2 - 1; x += 3) bloc3(1.5, 0.03, 0.16, "#f9fafb", x, 0.07, milieu);
        for (let z = -CHAUSSEE / 2 + 0.6; z < CHAUSSEE / 2; z += 1.1) bloc3(2, 0.03, 0.55, "#f9fafb", -W / 2 + 1.6, 0.07, milieu + z);
        // Arbres, lampadaire et panneau sur le trottoir du fond
        const fond = milieu - CHAUSSEE / 2 - LARGE - TROTTOIR / 2 - 0.3;
        for (let x = -W / 2 + 3; x < W / 2 - 1; x += 9) arbre(x, fond);
        ajouter(new THREE.CylinderGeometry(0.08, 0.11, 4.5, 10), "#6b7280", W / 2 - 1, 2.3, fond);
        ajouter(new THREE.CylinderGeometry(0.07, 0.07, 2.4, 8), "#4b5563", -W / 2 + 1, 1.3, fond + 0.4);
        texte("P  HOYA", "#facc15", "#111111", 2.8, 1.1).position.set(-W / 2 + 1.4, 2.9, fond + 0.4);
      }
    };

    if (voirie) decorRue();
    else {
    // Dalle, bordure et clôture
      bloc3(W + 2, 0.4, D + 2, "#d1d5db", 0, -0.3, 0);
      bloc3(W, 0.2, D, "#3f444b", 0, -0.05, 0);
      const cloture = (x1: number, z1: number, x2: number, z2: number) => {
        const long = Math.hypot(x2 - x1, z2 - z1), n = Math.ceil(long / 2);
        for (let i = 0; i <= n; i++) bloc3(0.1, 1.3, 0.1, "#9ca3af", x1 + ((x2 - x1) * i) / n, 0.7, z1 + ((z2 - z1) * i) / n);
        for (const y of [0.55, 0.95, 1.3])
          bloc3(Math.abs(x2 - x1) || 0.05, 0.05, Math.abs(z2 - z1) || 0.05, "#cbd5e1", (x1 + x2) / 2, y, (z1 + z2) / 2);
      };
      cloture(-W / 2, -D / 2, W / 2, -D / 2);
      cloture(-W / 2, -D / 2, -W / 2, D / 2);
      cloture(W / 2, -D / 2, W / 2, D / 2);

      // Lampadaires
      for (const x of [-W / 2 + 0.5, W / 2 - 0.5]) {
        ajouter(new THREE.CylinderGeometry(0.09, 0.13, 6, 10), "#6b7280", x, 3, -D / 2 + 0.5);
        bloc3(0.9, 0.2, 0.4, "#4b5563", x + (x < 0 ? 0.4 : -0.4), 6, -D / 2 + 0.5);
      }

      // Guérite du gardien et panneau Hoya
      const gx = -W / 2 + 1.6, gz = D / 2 - 1.8;
      bloc3(2.2, 1.9, 2, "#ffffff", gx, 1, gz);
      bloc3(2.7, 0.3, 2.5, "#facc15", gx, 2.1, gz);
      bloc3(0.05, 0.9, 1.1, "#1f2937", gx + 1.11, 1.2, gz);
      ajouter(new THREE.CylinderGeometry(0.08, 0.08, 2.6, 8), "#4b5563", W / 2 - 2, 1.3, D / 2 - 0.6);
      texte("P  HOYA", "#facc15", "#111111", 2.8, 1.1).position.set(W / 2 - 2, 3, D / 2 - 0.6);
    }

    const marque = primaire();
    const cliquables: THREE.Mesh[] = [];
    const numeros: THREE.Mesh[] = [];
    // Voiture tournée vers +z, puis orientée par « angle »
    const voiture = (x: number, z: number, angle: number, teinte: string) => {
      const groupe = new THREE.Group();
      const piece = (forme: THREE.BufferGeometry, c: string, px: number, py: number, pz: number) => {
        const m = ajouter(forme, c, px, py, pz);
        groupe.add(m);
        return m;
      };
      const pave = (w: number, h: number, d: number, c: string, px: number, py: number, pz: number) =>
        piece(new THREE.BoxGeometry(w, h, d), c, px, py, pz);
      pave(1.9, 0.55, 3.6, teinte, 0, 0.72, 0);
      pave(1.7, 0.55, 1.9, teinte, 0, 1.25, -0.2);
      pave(1.74, 0.34, 1.6, "#0f172a", 0, 1.27, -0.2);
      for (const dx of [-0.95, 0.95]) for (const dz of [-1.15, 1.15])
        piece(new THREE.CylinderGeometry(0.42, 0.42, 0.3, 18), "#111111", dx, 0.52, dz).rotation.z = Math.PI / 2;
      for (const dx of [-0.6, 0.6]) pave(0.35, 0.16, 0.06, "#fef9c3", dx, 0.78, 1.82);
      groupe.position.set(x, 0, z);
      groupe.rotation.y = angle;
      scene.add(groupe);
    };

    places.forEach((p, i) => {
      const b = Math.floor(i / (colonnes * 2));
      const rang = Math.floor((i % (colonnes * 2)) / colonnes);
      const sens = rang ? -1 : 1; // vers l'allée ou la chaussée
      const x = ((i % colonnes) - (colonnes - 1) / 2) * (voirie ? LONG : L) + (voirie ? 1.5 : 0);
      const z = voirie
        ? -D / 2 + b * RUE + RUE / 2 - sens * (CHAUSSEE / 2 + LARGE / 2)
        : -D / 2 + 1.5 + b * bloc + P / 2 + rang * (P + ALLEE);
      const libre = p.etat === "LIBRE";
      const choix = p.id === choisie;
      const fond = choix ? marque : p.etat === "DEPASSEE" ? "#7f1d1d" : p.pmr ? COULEURS.pmr : libre ? COULEURS.libre : "#484e56";
      const sol = bloc3(voirie ? LONG - 0.25 : L - 0.25, 0.06, voirie ? LARGE - 0.2 : P - 0.25, fond, x, 0.08, z);
      sol.userData = { id: p.id, libre };
      cliquables.push(sol);
      if (voirie) {
        for (const c of [-LONG / 2, LONG / 2]) bloc3(0.12, 0.04, LARGE, "#f9fafb", x + c, 0.13, z);
        bloc3(LONG, 0.04, 0.09, "#f9fafb", x, 0.13, z + (sens * LARGE) / 2);
      } else {
        for (const c of [-L / 2, L / 2]) bloc3(0.09, 0.04, P, "#f9fafb", x + c, 0.13, z);
        bloc3(L, 0.04, 0.09, "#f9fafb", x, 0.13, z - (sens * P) / 2);
        bloc3(1.7, 0.22, 0.28, "#eab308", x, 0.22, z - sens * (P / 2 - 0.6)); // butée de roue
      }
      const numero = texte(p.pmr ? `♿ ${p.numero}` : String(p.numero), null, "#ffffff", 2.6, 1.5);
      numero.rotation.x = -Math.PI / 2;
      numeros.push(numero);
      // Place prise : le numéro est peint à côté de la voiture, sur la chaussée ou l'allée
      const ecart = voirie ? (libre ? 0 : LARGE / 2 + 0.9) : libre ? 0.3 : P / 2 - 0.65;
      numero.position.set(x, 0.16, z + sens * ecart);

      if (libre) return;
      const teinte = p.etat === "DEPASSEE" ? COULEURS.depassee : CARROSSERIES[p.numero % CARROSSERIES.length];
      // On roule à droite : chaque file stationne dans le sens de la circulation
      voiture(x, voirie ? z : z - sens * 0.2, voirie ? (sens * -Math.PI) / 2 : sens > 0 ? 0 : Math.PI, teinte);
      if (p.etat === "DEPASSEE") cone(voirie ? x + 2.6 : x + 1.1, voirie ? z + sens * 1.6 : z + sens * 2.3);
    });
    if (!voirie) cone(-W / 2 + 3.6, D / 2 - 0.9);

    scene.add(new THREE.HemisphereLight(0xffffff, 0x9ca3af, 2));
    const soleil = new THREE.DirectionalLight(0xffffff, 1.6);
    soleil.position.set(12, 24, 14);
    soleil.castShadow = true;
    soleil.shadow.mapSize.set(1024, 1024);
    const r = Math.max(W, D);
    Object.assign(soleil.shadow.camera, { left: -r, right: r, top: r, bottom: -r });
    scene.add(soleil);

    const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.1, 500);
    const controles = new OrbitControls(camera, rendu.domElement);
    controles.enablePan = false;
    controles.minZoom = 0.8;
    controles.maxZoom = 4;
    controles.maxPolarAngle = 1.2;
    // Un glissement vertical continue de faire défiler la page sur téléphone
    rendu.domElement.style.touchAction = "pan-y";
    const dessiner = () => rendu.render(scene, camera);
    controles.addEventListener("change", dessiner);

    let portraitVu: boolean | null = null;
    const memoriser = () => {
      if (portraitVu !== null) vue.current = { position: camera.position.clone(), zoom: camera.zoom, portrait: portraitVu, voirie };
    };
    const cadrer = () => {
      const { clientWidth: w, clientHeight: h } = el;
      if (!w || !h) return;
      rendu.setSize(w, h);
      const portrait = w / h < 1;
      memoriser(); // un redimensionnement garde l'angle en cours
      const garde = vue.current?.portrait === portrait && vue.current.voirie === voirie ? vue.current : null;
      portraitVu = portrait;
      // En portrait, le plus grand côté du parking est orienté vers le haut
      // Sur téléphone : vue plus verticale et presque alignée, pour agrandir les places
      const angle = portrait ? (W > D ? Math.PI * 0.46 : Math.PI * 0.04) : Math.PI * 0.1;
      const incline = portrait ? 0.45 : 0.82;
      if (garde) camera.position.copy(garde.position);
      else camera.position.setFromSphericalCoords(80, incline, angle);
      camera.zoom = garde?.zoom ?? 1;
      // Les numéros restent droits face à la vue de départ
      numeros.forEach((n) => { n.rotation.z = angle; });
      camera.lookAt(0, 0, 0);
      camera.updateMatrixWorld();
      // Cadrage calculé sur la vue de départ, pour que tout le parking tienne
      const depart = camera.clone();
      depart.position.setFromSphericalCoords(80, incline, angle);
      depart.lookAt(0, 0, 0);
      depart.updateMatrixWorld();
      let mx = 0, my = 0;
      for (const x of [-W / 2 - 1, W / 2 + 1]) for (const z of [-D / 2 - 1, D / 2 + 1]) for (const y of [0, 3]) {
        const v = new THREE.Vector3(x, y, z).applyMatrix4(depart.matrixWorldInverse);
        mx = Math.max(mx, Math.abs(v.x));
        my = Math.max(my, Math.abs(v.y));
      }
      const demi = Math.max(mx, my * (w / h)) * 1.03;
      Object.assign(camera, { left: -demi, right: demi, top: demi * (h / w), bottom: -demi * (h / w) });
      camera.updateProjectionMatrix();
      controles.update();
      dessiner();
    };
    recentrer.current = () => { vue.current = null; portraitVu = null; cadrer(); };
    const observateur = new ResizeObserver(cadrer);
    observateur.observe(el);

    // Un toucher choisit ; un glissement tourne la vue
    let debut = [0, 0];
    const bas = (e: PointerEvent) => { debut = e.isPrimary ? [e.clientX, e.clientY] : [-999, -999]; };
    const haut = (e: PointerEvent) => {
      if (Math.hypot(e.clientX - debut[0], e.clientY - debut[1]) > 8) return;
      const c = rendu.domElement.getBoundingClientRect();
      const rayon = new THREE.Raycaster();
      rayon.setFromCamera(new THREE.Vector2(((e.clientX - c.left) / c.width) * 2 - 1, -((e.clientY - c.top) / c.height) * 2 + 1), camera);
      const [touche] = rayon.intersectObjects(cliquables);
      if (touche?.object.userData.libre) action.current(touche.object.userData.id);
    };
    rendu.domElement.addEventListener("pointerdown", bas);
    rendu.domElement.addEventListener("pointerup", haut);

    return () => {
      memoriser();
      observateur.disconnect();
      controles.dispose();
      scene.traverse((o) => {
        if (!(o instanceof THREE.Mesh)) return;
        o.geometry.dispose();
        (o.material as THREE.MeshBasicMaterial).map?.dispose();
        (o.material as THREE.Material).dispose();
      });
      rendu.dispose();
      rendu.forceContextLoss();
      rendu.domElement.remove();
    };
  }, [places, choisie, voirie]);

  return (
    <div className="relative w-full">
      {/* Hauteur liée à l'écran : téléphone debout, téléphone couché, ordinateur */}
      <div ref={boite} role="img" aria-label={voirie ? "Plan 3D des places en bord de route" : "Plan 3D du parking"}
        className="relative h-[58dvh] max-h-[34rem] min-h-72 w-full overflow-hidden rounded-3xl max-lg:landscape:h-[72dvh] max-lg:landscape:min-h-56 lg:h-[34rem]" />
      {panne ? (
        <p className="absolute inset-0 grid place-items-center p-6 text-center text-sm">La 3D n’est pas disponible sur cet appareil. Choisissez une place dans la liste.</p>
      ) : (
        <button type="button" onClick={() => recentrer.current()} className="btn btn-sm absolute top-2 right-2 rounded-full border-0 bg-base-100/90 shadow">Recentrer</button>
      )}
    </div>
  );
}