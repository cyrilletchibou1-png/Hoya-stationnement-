// Lecture de la plaque sur une photo, dans le navigateur (la photo n’est pas envoyée au serveur).
// Format attendu : LT 123 AB. Le résultat doit toujours être vérifié par l’usager.
export function extrairePlaque(texte: string) {
  const net = texte.toUpperCase().replace(/[^A-Z0-9]+/g, " ");
  const m = net.match(/([A-Z]{2}) ?(\d{3,4}) ?([A-Z]{1,2})\b/);
  return m ? `${m[1]} ${m[2]} ${m[3]}` : "";
}

// Photo réduite, puis bande centrale : la plaque y est plus facile à lire
async function preparer(photo: File) {
  const image = await createImageBitmap(photo);
  const largeur = Math.min(1000, image.width);
  const hauteur = Math.round((image.height * largeur) / image.width);
  return [1, 0.4].map((part) => {
    const toile = document.createElement("canvas");
    toile.width = largeur;
    toile.height = Math.round(hauteur * part);
    toile.getContext("2d")!.drawImage(image, 0, -(hauteur - toile.height) / 2, largeur, hauteur);
    return toile;
  });
}

export async function lirePlaque(photo: File) {
  const { createWorker, PSM } = await import("tesseract.js");
  const lecteur = await createWorker("eng");
  try {
    const vues = await preparer(photo);
    for (const mode of [PSM.SINGLE_LINE, PSM.SINGLE_BLOCK]) {
      await lecteur.setParameters({ tessedit_pageseg_mode: mode });
      for (const vue of vues) {
        const { data } = await lecteur.recognize(vue);
        const plaque = extrairePlaque(data.text);
        if (plaque) return plaque;
      }
    }
    return "";
  } finally {
    await lecteur.terminate();
  }
}